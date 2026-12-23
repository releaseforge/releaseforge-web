import { isApiError } from "@/data/api/client";
import { toDeployment, toRelease } from "@/data/api/mappers";
import { releasesApi } from "@/data/api/resources";
import type {
  Deployment,
  Release,
  ReleaseItem,
  ReleaseStatus,
} from "@/domain/types";

export interface ReleaseWithDeployments {
  release: Release;
  deployments: Deployment[];
}

export interface CreateReleaseInput {
  productId: string;
  version: string;
  title: string;
  description: string | null;
  status: Extract<ReleaseStatus, "Draft" | "Planned">;
  createdBy: string;
  items: ReleaseItem[];
}

export const releaseRepository = {
  async getById(
    productId: string,
    id: string,
  ): Promise<ReleaseWithDeployments | null> {
    let release;
    try {
      release = toRelease(await releasesApi.get(productId, id));
    } catch (error) {
      if (isApiError(error, 404)) return null;
      throw error;
    }

    const deployments = await releasesApi.deployments(productId, id);

    return {
      release,
      deployments: deployments.map(toDeployment),
    };
  },

  async create(input: CreateReleaseInput): Promise<Release> {
    const body = {
      productId: input.productId,
      version: input.version.trim(),
      title: input.title.trim(),
      description: input.description,
      items: input.items.map((item) => ({
        serviceId: item.serviceId,
        version: item.version.trim(),
      })),
    };

    let release = await releasesApi.create(body);

    if (input.status === "Planned")
      release = await releasesApi.plan(input.productId, release.id);

    return toRelease(release);
  },
};
