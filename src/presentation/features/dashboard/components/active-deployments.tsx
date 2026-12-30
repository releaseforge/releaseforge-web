import Link from "next/link";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { RelativeTime } from "@/presentation/components/shared/relative-time";
import { Skeleton } from "@/presentation/components/shared/skeleton";
import { DEPLOYMENT_STATUS_META } from "@/domain/constants";
import type { ActiveDeployment } from "@/data/repositories/deployment-repository";
import type { PendingApprovalItem } from "@/application/hooks/use-dashboard";

interface ActiveDeploymentsProps {
  deployments: ActiveDeployment[] | undefined;
  pendingApprovals?: PendingApprovalItem[] | undefined;
  isLoading: boolean;
  error?: unknown;
}

export function ActiveDeployments({
  deployments,
  pendingApprovals,
  isLoading,
  error,
}: ActiveDeploymentsProps) {
  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
        Unable to load active deployments or pending approvals.
      </div>
    );
  }

  const activeList = deployments ?? [];
  const approvalList = pendingApprovals ?? [];

  if (activeList.length === 0 && approvalList.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-lg border bg-card/60 px-4 py-3 text-sm text-muted-foreground">
        <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
        <span>All clear — no deployments in progress and no approvals waiting.</span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {approvalList.map((req) => (
        <Link
          key={req.id}
          href={`/releases/${req.productId}/${req.releaseId}`}
          className="flex items-center gap-4 rounded-lg border border-amber-500/30 bg-card p-3.5 shadow-sm transition-colors hover:border-amber-500/60 hover:bg-accent/30"
        >
          <span className="inline-flex h-2 w-2 shrink-0 rounded-full bg-amber-500" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-medium text-sm">{req.productName}</span>
              <span className="text-xs text-muted-foreground">→ {req.environmentName}</span>
              <span className="text-xs text-muted-foreground">
                ({req.serviceIds.length} {req.serviceIds.length === 1 ? "service" : "services"})
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {req.deploymentType} deployment awaiting approval
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <StatusBadge label="Needs approval" color="warning" />
            <RelativeTime timestamp={req.createdAt} />
          </div>
        </Link>
      ))}

      {activeList.map((dep) => {
        const meta = DEPLOYMENT_STATUS_META[dep.status];
        const href =
          dep.releaseId && dep.productId
            ? `/releases/${dep.productId}/${dep.releaseId}`
            : `/services/${dep.serviceId}`;
        return (
          <Link
            key={dep.id}
            href={href}
            className="flex items-center gap-4 rounded-lg border bg-card p-3.5 shadow-sm transition-colors hover:border-primary/40 hover:bg-accent/30"
          >
            <div className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-2 w-2 animate-ping rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium text-sm">{dep.serviceName}</span>
                <span className="text-xs text-muted-foreground">{dep.productName}</span>
                <span className="font-mono text-xs text-muted-foreground">{dep.releaseVersion}</span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Deploying to {dep.environmentName}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <StatusBadge label={meta.label} color={meta.color} pulse />
              <RelativeTime timestamp={dep.startedAt ?? dep.createdAt} />
            </div>
          </Link>
        );
      })}
    </div>
  );
}
