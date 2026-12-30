import { useQuery } from "@tanstack/react-query";
import { deploymentRepository } from "@/data/repositories/deployment-repository";
import { deploymentRequestRepository } from "@/data/repositories/deployment-request-repository";
import { deploymentRequestsApi, environmentsApi, productsApi } from "@/data/api/resources";
import { toDeploymentRequest } from "@/data/api/mappers";
import type { DashboardMetrics, DeploymentRequest } from "@/domain/types";

export interface PendingApprovalItem extends DeploymentRequest {
  productName: string;
  environmentName: string;
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function computeMetrics(): Promise<DashboardMetrics> {
  return (async () => {
    const [active, activity, health, pendingApprovals] = await Promise.all([
      deploymentRepository.getActive(),
      deploymentRepository.getRecentActivity(200),
      deploymentRepository.getEnvironmentHealth(),
      deploymentRequestRepository.getPendingCount(),
    ]);

    const now = Date.now();
    const last30d = activity.filter(
      (a) => now - new Date(a.timestamp).getTime() <= THIRTY_DAYS_MS,
    );
    const last7d = last30d.filter(
      (a) => now - new Date(a.timestamp).getTime() <= SEVEN_DAYS_MS,
    );

    const succeeded = last30d.filter((a) => a.status === "Succeeded").length;
    const failed = last30d.filter(
      (a) => a.status === "Failed" || a.status === "RolledBack",
    ).length;
    const total = succeeded + failed;
    const successRate = total === 0 ? 100 : Math.round((succeeded / total) * 100);

    const recentSuccesses = last7d.filter((a) => a.status === "Succeeded").length;
    const recentFailures = last7d.filter(
      (a) => a.status === "Failed" || a.status === "RolledBack",
    ).length;
    const recentTotal = recentSuccesses + recentFailures;
    const recentRate =
      recentTotal === 0 ? successRate : Math.round((recentSuccesses / recentTotal) * 100);

    return {
      activeDeployments: active.length,
      successRate,
      successRateTrend:
        recentRate > successRate ? "up" : recentRate < successRate ? "down" : "stable",
      totalEnvironments: health.length,
      healthyEnvironments: health.filter((h) => h.status === "healthy").length,
      pendingApprovals,
    };
  })();
}

async function fetchPendingApprovalItems(): Promise<PendingApprovalItem[]> {
  const [requests, products] = await Promise.all([
    deploymentRequestsApi.list(),
    productsApi.list(),
  ]);
  const pending = requests
    .filter((r) => r.status === "PendingApproval")
    .map(toDeploymentRequest);

  if (pending.length === 0) return [];

  const productMap = new Map(products.map((p) => [p.id, p.name]));
  const uniqueProductIds = Array.from(new Set(pending.map((r) => r.productId)));
  const envLists = await Promise.all(
    uniqueProductIds.map((pid) => environmentsApi.list(pid).catch(() => [])),
  );
  const envMap = new Map<string, string>();
  for (const list of envLists) {
    for (const env of list) {
      envMap.set(env.id, env.name);
    }
  }

  return pending
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((req) => ({
      ...req,
      productName: productMap.get(req.productId) ?? "Product",
      environmentName: envMap.get(req.environmentId) ?? "Environment",
    }));
}

const dashboardKeys = {
  all: ["dashboard"] as const,
  metrics: () => ["dashboard", "metrics"] as const,
  activity: () => ["dashboard", "activity"] as const,
  health: () => ["dashboard", "health"] as const,
  pendingApprovals: () => ["dashboard", "pending-approvals"] as const,
};

export function useDashboardMetrics() {
  return useQuery({
    queryKey: dashboardKeys.metrics(),
    queryFn: computeMetrics,
  });
}

export function useActiveDeployments() {
  return useQuery({
    queryKey: [...dashboardKeys.all, "active"],
    queryFn: () => deploymentRepository.getActive(),
    refetchInterval: 10_000,
  });
}

export function usePendingApprovalItems() {
  return useQuery({
    queryKey: dashboardKeys.pendingApprovals(),
    queryFn: fetchPendingApprovalItems,
    refetchInterval: 15_000,
  });
}

export function useRecentActivity(limit = 10) {
  return useQuery({
    queryKey: [...dashboardKeys.all, "recent", limit],
    queryFn: () => deploymentRepository.getRecentActivity(limit),
  });
}

export function useEnvironmentHealth() {
  return useQuery({
    queryKey: dashboardKeys.health(),
    queryFn: () => deploymentRepository.getEnvironmentHealth(),
  });
}
