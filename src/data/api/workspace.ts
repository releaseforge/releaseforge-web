import type { Environment, Product, Service } from "@/domain/types";
import { environmentsApi, deploymentsApi, productsApi, servicesApi } from "./resources";
import { toDeployment, toEnvironment, toProduct, toService } from "./mappers";
import type { Deployment } from "@/domain/types";

export interface WorkspaceStructure {
  products: Product[];
  services: Service[];
  environments: Environment[];
  deployments: Deployment[];
}

/**
 * Loads the products, their services and environments, plus deployments.
 * The API has no workspace endpoint, so one request per product is issued.
 */
export async function fetchStructure(productId?: string): Promise<WorkspaceStructure> {
  const productDtos = productId
    ? [await productsApi.get(productId)]
    : await productsApi.list();

  const rows = await Promise.all(
    productDtos.map(async (product) => ({
      services: await servicesApi.list(product.id),
      environments: await environmentsApi.list(product.id),
    })),
  );

  const deployments = await deploymentsApi.list(productId);

  return {
    products: productDtos.map(toProduct),
    services: rows.flatMap((row) => row.services.map(toService)),
    environments: rows.flatMap((row) => row.environments.map(toEnvironment)),
    deployments: deployments.map(toDeployment),
  };
}
