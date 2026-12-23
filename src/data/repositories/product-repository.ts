import { isApiError } from "@/data/api/client";
import { toDeployment, toEnvironment, toProduct, toRelease, toService } from "@/data/api/mappers";
import { deploymentsApi, environmentsApi, productsApi, releasesApi, servicesApi } from "@/data/api/resources";
import type {
  Deployment,
  Environment,
  Product,
  Release,
  Service,
  TeamMember,
} from "@/domain/types";

export interface ProductInput {
  name: string;
  description: string | null;
  devOpsOwnerId: string;
  members: TeamMember[];
  setupDefaults?: boolean;
}

export type EnvironmentState = "healthy" | "deploying" | "failing" | "inactive";

export interface ProductEnvironmentStatus {
  id: string;
  name: string;
  slug: string;
  state: EnvironmentState;
  lastDeployedAt: string | null;
}

export interface ProductSummary extends Product {
  serviceCount: number;
  teamCount: number;
  releaseCount: number;
  environments: ProductEnvironmentStatus[];
}

export interface ProductWithData {
  product: Product;
  services: Service[];
  environments: Environment[];
  releases: Release[];
  deployments: Deployment[];
}

function teamSize(product: Product): number {
  const hasOwner =
    product.devOpsOwnerId &&
    product.members.some((member) => member.userId === product.devOpsOwnerId);
  return product.members.length + (product.devOpsOwnerId && !hasOwner ? 1 : 0);
}

function environmentState(status: Deployment["status"] | undefined): EnvironmentState {
  if (!status) return "inactive";
  if (status === "Failed" || status === "RolledBack") return "failing";
  if (status === "InProgress" || status === "Pending") return "deploying";
  return "healthy";
}

function latestDeployment(
  deployments: Deployment[],
  environmentId: string,
  serviceIds: Set<string>,
): Deployment | undefined {
  return deployments
    .filter(
      (deployment) =>
        deployment.environmentId === environmentId &&
        serviceIds.has(deployment.serviceId),
    )
    .sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )[0];
}

function toInput(input: ProductInput) {
  return {
    name: input.name,
    description: input.description,
    devOpsOwnerId: input.devOpsOwnerId || null,
    members: input.members,
    setupDefaults: input.setupDefaults !== false,
  };
}

export const productRepository = {
  async getAll(): Promise<ProductSummary[]> {
    const productDtos = await productsApi.list();
    const deployments = (await deploymentsApi.list()).map(toDeployment);

    return Promise.all(
      productDtos.map(async (dto) => {
        const [serviceDtos, environmentDtos, releaseDtos] = await Promise.all([
          servicesApi.list(dto.id),
          environmentsApi.list(dto.id),
          releasesApi.list(dto.id),
        ]);

        const product = toProduct(dto);
        const services = serviceDtos.map(toService);
        const serviceIds = new Set(services.map((service) => service.id));

        const environments = environmentDtos
          .map(toEnvironment)
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((environment) => {
            const latest = latestDeployment(deployments, environment.id, serviceIds);
            return {
              id: environment.id,
              name: environment.name,
              slug: environment.slug,
              state: environmentState(latest?.status),
              lastDeployedAt: latest?.createdAt ?? null,
            };
          });

        return {
          ...product,
          serviceCount: services.length,
          teamCount: teamSize(product),
          releaseCount: releaseDtos.length,
          environments,
        };
      }),
    );
  },

  async getWithData(id: string): Promise<ProductWithData | null> {
    let productDto;
    try {
      productDto = await productsApi.get(id);
    } catch (error) {
      if (isApiError(error, 404)) return null;
      throw error;
    }

    const [serviceDtos, environmentDtos, releaseDtos, deploymentDtos] = await Promise.all([
      servicesApi.list(id),
      environmentsApi.list(id),
      releasesApi.list(id),
      deploymentsApi.list(id),
    ]);

    return {
      product: toProduct(productDto),
      services: serviceDtos.map(toService),
      environments: environmentDtos
        .map(toEnvironment)
        .sort((a, b) => a.sortOrder - b.sortOrder),
      releases: releaseDtos.map(toRelease),
      deployments: deploymentDtos.map(toDeployment),
    };
  },

  async create(input: ProductInput): Promise<Product> {
    // The API builds and records the team-assignment email on the server.
    return toProduct(await productsApi.create(toInput(input)));
  },

  async update(id: string, input: ProductInput): Promise<Product | null> {
    const updated = toProduct(await productsApi.update(id, toInput(input)));
    return updated;
  },

  async remove(id: string): Promise<boolean> {
    await productsApi.remove(id);
    return true;
  },
};
