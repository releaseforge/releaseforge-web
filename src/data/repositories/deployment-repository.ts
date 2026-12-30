import { toDeployment } from "@/data/api/mappers";
import { deploymentsApi, usersApi } from "@/data/api/resources";
import { fetchStructure } from "@/data/api/workspace";
import type {
  ActivityItem,
  Deployment,
  DeploymentStatus,
  EnvironmentHealth,
} from "@/domain/types";

export interface ActiveDeployment extends Deployment {
  productId: string;
  productName: string;
  serviceName: string;
  releaseVersion: string;
  environmentName: string;
}

export const deploymentRepository = {
  async getActive(): Promise<ActiveDeployment[]> {
    const { products, services, environments, deployments } = await fetchStructure();
    const active: ActiveDeployment[] = [];

    for (const deployment of deployments) {
      if (
        deployment.status !== "InProgress" &&
        deployment.status !== "Pending"
      ) {
        continue;
      }

      const service = services.find((item) => item.id === deployment.serviceId);
      const product = products.find((item) => item.id === service?.productId);
      const environment = environments.find(
        (item) => item.id === deployment.environmentId,
      );

      active.push({
        ...deployment,
        productId: product?.id ?? "",
        productName: product?.name ?? "Unknown",
        serviceName: service?.name ?? "Unknown",
        releaseVersion: deployment.version,
        environmentName: environment?.name ?? "Unknown",
      });
    }

    return active.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  },

  async updateStatus(
    id: string,
    status: DeploymentStatus,
  ): Promise<Deployment | null> {
    return toDeployment(await deploymentsApi.changeStatus(id, status));
  },

  async getRecentActivity(limit = 10): Promise<ActivityItem[]> {
    const [{ products, services, environments, deployments }, users] = await Promise.all([
      fetchStructure(),
      usersApi.list(),
    ]);
    const usersById = new Map(users.map((user) => [user.id, user]));
    const items: ActivityItem[] = [];

    for (const deployment of deployments) {
      const service = services.find((item) => item.id === deployment.serviceId);
      const product = products.find((item) => item.id === service?.productId);
      const environment = environments.find(
        (item) => item.id === deployment.environmentId,
      );
      const user = usersById.get(deployment.triggeredBy);

      let type: ActivityItem["type"] = "deployment_succeeded";
      if (deployment.status === "InProgress") type = "deployment_started";
      else if (deployment.status === "Failed") type = "deployment_failed";
      else if (deployment.status === "RolledBack") type = "rollback";

      items.push({
        id: deployment.id,
        type,
        productId: product?.id ?? "",
        productName: product?.name ?? "Unknown",
        serviceId: service?.id ?? "",
        serviceName: service?.name ?? "Unknown",
        releaseVersion: deployment.version,
        environmentName: environment?.name ?? "Unknown",
        environmentSlug: environment?.slug ?? "unknown",
        status: deployment.status,
        userId: deployment.triggeredBy,
        userName: user?.name ?? "",
        timestamp:
          deployment.completedAt ?? deployment.startedAt ?? deployment.createdAt,
        duration: deployment.duration,
      });
    }

    return items
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      )
      .slice(0, limit);
  },

  async getEnvironmentHealth(): Promise<EnvironmentHealth[]> {
    const { products, services, environments, deployments } = await fetchStructure();
    const health: EnvironmentHealth[] = [];

    for (const product of products) {
      const productEnvironments = environments
        .filter((environment) => environment.productId === product.id)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      const serviceIds = new Set(
        services
          .filter((service) => service.productId === product.id)
          .map((service) => service.id),
      );

      for (const environment of productEnvironments) {
        const recent = deployments
          .filter(
            (deployment) =>
              deployment.environmentId === environment.id &&
              serviceIds.has(deployment.serviceId),
          )
          .sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          );

        const latestPerService = new Map<string, (typeof recent)[number]>();
        for (const dep of recent) {
          if (!latestPerService.has(dep.serviceId)) {
            latestPerService.set(dep.serviceId, dep);
          }
        }

        const latestStatuses = Array.from(latestPerService.values()).map((d) => d.status);
        const lastDeployment = recent[0] ?? null;
        const lastService = lastDeployment
          ? services.find((s) => s.id === lastDeployment.serviceId)
          : null;

        let status: EnvironmentHealth["status"] = "inactive";
        if (latestStatuses.some((s) => s === "Failed" || s === "RolledBack")) {
          status = "down";
        } else if (latestStatuses.some((s) => s === "InProgress" || s === "Pending")) {
          status = "degraded";
        } else if (latestStatuses.some((s) => s === "Succeeded")) {
          status = "healthy";
        }

        health.push({
          environmentId: environment.id,
          environmentName: environment.name,
          environmentSlug: environment.slug,
          status,
          lastDeployment: lastDeployment?.createdAt ?? null,
          lastDeploymentStatus: lastDeployment?.status ?? null,
          productId: product.id,
          productName: product.name,
          lastServiceName: lastService?.name ?? null,
          lastVersion: lastDeployment?.version ?? null,
        });
      }
    }

    return health;
  },
};
