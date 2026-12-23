import { isApiError } from "@/data/api/client";
import { toDeployment, toEnvironment, toPipeline, toProduct, toRelease, toService } from "@/data/api/mappers";
import {
  environmentsApi,
  pipelinesApi,
  productsApi,
  releasesApi,
  servicesApi,
} from "@/data/api/resources";
import type {
  Deployment,
  Environment,
  Pipeline,
  Product,
  Release,
  Service,
  TeamMember,
} from "@/domain/types";

export interface ServiceInput {
  productId: string;
  name: string;
  description: string | null;
  kind: Service["kind"];
  repositoryUrl: string | null;
  defaultBranch: string | null;
  path: string | null;
  devOpsOwnerId: string | null;
  members: TeamMember[];
  setupDefaults?: boolean;
}

export interface ServiceWithData {
  service: Service;
  product: Product;
  environments: Environment[];
  pipelines: Pipeline[];
  releases: Release[];
  deployments: Deployment[];
}

async function loadService(id: string): Promise<Service | null> {
  try {
    return toService(await servicesApi.get(id));
  } catch (error) {
    if (isApiError(error, 404)) return null;
    throw error;
  }
}

function toBody(input: ServiceInput) {
  return {
    ...input,
    devOpsOwnerId: input.devOpsOwnerId || null,
    setupDefaults: input.setupDefaults !== false,
  };
}

export const serviceRepository = {
  async getWithData(id: string): Promise<ServiceWithData | null> {
    const service = await loadService(id);
    if (!service) return null;

    let product: Product;
    try {
      product = toProduct(await productsApi.get(service.productId));
    } catch (error) {
      if (isApiError(error, 404)) return null;
      throw error;
    }

    const [environmentDtos, pipelineDtos, releaseDtos, deploymentDtos] = await Promise.all([
      environmentsApi.list(product.id),
      pipelinesApi.list(service.id),
      releasesApi.list(product.id),
      servicesApi.deployments(product.id, service.id),
    ]);

    return {
      service,
      product,
      environments: environmentDtos
        .map(toEnvironment)
        .sort((a, b) => a.sortOrder - b.sortOrder),
      pipelines: pipelineDtos.map(toPipeline),
      releases: releaseDtos
        .map(toRelease)
        .filter((release) =>
          release.items.some((item) => item.serviceId === service.id),
        ),
      deployments: deploymentDtos.map(toDeployment),
    };
  },

  async create(input: ServiceInput): Promise<Service> {
    // The API builds and records the team-assignment email on the server.
    return toService(await servicesApi.create(toBody(input)));
  },

  async update(id: string, input: ServiceInput): Promise<Service | null> {
    const updated = toService(await servicesApi.update(id, toBody(input)));
    return updated;
  },

  async remove(id: string): Promise<boolean> {
    const service = await loadService(id);
    if (!service) return false;
    await servicesApi.remove(service.productId, id);
    return true;
  },
};
