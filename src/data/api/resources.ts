import type { DeploymentStatus, TeamMember } from "@/domain/types";
import { apiDelete, apiGet, apiPost, apiPut } from "./client";
import type {
  ApiDeployment,
  ApiDeploymentRequest,
  ApiEmail,
  ApiEnvironment,
  ApiPipeline,
  ApiProduct,
  ApiRelease,
  ApiService,
  ApiTeamMember,
  ApiUser,
} from "./mappers";

export interface ProductBody {
  name: string;
  description: string | null;
  devOpsOwnerId: string | null;
  members: TeamMember[];
  setupDefaults: boolean;
}

export interface ServiceBody {
  productId: string;
  name: string;
  kind: string;
  description: string | null;
  repositoryUrl: string | null;
  defaultBranch: string | null;
  path: string | null;
  devOpsOwnerId: string | null;
  members: TeamMember[];
  setupDefaults: boolean;
}

export interface ReleaseBody {
  productId: string;
  version: string;
  title: string;
  description: string | null;
  items: { serviceId: string; version: string }[];
}

export interface DeploymentRequestBody {
  productId: string;
  releaseId: string;
  environmentId: string;
  serviceIds: string[];
  deploymentType: string;
  technologies: string[];
  contributors: { userId: string; role: string }[];
  preflightChecks: string[];
  notesHtml: string;
  devOpsOwnerId: string | null;
  approverIds: string[];
  notifyUserIds: string[];
  requestedById: string;
  scheduledAt: string | null;
}

function membersBody(members: TeamMember[] | undefined): ApiTeamMember[] {
  return (members ?? []).map((member) => ({
    userId: member.userId,
    role: member.role,
  }));
}

export const productsApi = {
  list: () => apiGet<ApiProduct[]>("/api/products"),
  get: (id: string) => apiGet<ApiProduct>(`/api/products/${id}`),
  create: (body: ProductBody) =>
    apiPost<ApiProduct>("/api/products", {
      ...body,
      members: membersBody(body.members),
    }),
  update: (id: string, body: ProductBody) =>
    apiPut<ApiProduct>(`/api/products/${id}`, {
      ...body,
      id,
      members: membersBody(body.members),
    }),
  remove: (id: string) => apiDelete(`/api/products/${id}`),
};

export const servicesApi = {
  list: (productId: string) =>
    apiGet<ApiService[]>(`/api/products/${productId}/services`),
  get: (id: string) => apiGet<ApiService>(`/api/services/${id}`),
  create: (body: ServiceBody) =>
    apiPost<ApiService>(`/api/products/${body.productId}/services`, {
      ...body,
      members: membersBody(body.members),
    }),
  update: (id: string, body: ServiceBody) =>
    apiPut<ApiService>(`/api/products/${body.productId}/services/${id}`, {
      ...body,
      id,
      members: membersBody(body.members),
    }),
  remove: (productId: string, id: string) =>
    apiDelete(`/api/products/${productId}/services/${id}`),
  deployments: (productId: string, id: string) =>
    apiGet<ApiDeployment[]>(
      `/api/products/${productId}/services/${id}/deployments`,
    ),
};

export const releasesApi = {
  list: (productId: string) =>
    apiGet<ApiRelease[]>(`/api/products/${productId}/releases`),
  get: (productId: string, id: string) =>
    apiGet<ApiRelease>(`/api/products/${productId}/releases/${id}`),
  create: (body: ReleaseBody) =>
    apiPost<ApiRelease>(`/api/products/${body.productId}/releases`, body),
  plan: (productId: string, id: string) =>
    apiPost<ApiRelease>(`/api/products/${productId}/releases/${id}/plan`, {}),
  deployments: (productId: string, id: string) =>
    apiGet<ApiDeployment[]>(
      `/api/products/${productId}/releases/${id}/deployments`,
    ),
};

export const deploymentsApi = {
  list: (productId?: string) =>
    apiGet<ApiDeployment[]>(
      `/api/deployments${productId ? `?productId=${productId}` : ""}`,
    ),
  changeStatus: (id: string, status: DeploymentStatus) => {
    const action: Record<string, string | null> = {
      InProgress: "start",
      Succeeded: "succeed",
      Failed: "fail",
      Cancelled: "cancel",
      RolledBack: "rollback",
      Pending: null,
    };
    const path = action[status];
    if (!path) throw new Error("A pending deployment cannot change status yet.");
    return apiPost<ApiDeployment>(`/api/deployments/${id}/${path}`, {});
  },
};

export const environmentsApi = {
  list: (productId: string) =>
    apiGet<ApiEnvironment[]>(`/api/products/${productId}/environments`),
  create: (productId: string, name: string) =>
    apiPost<ApiEnvironment>(`/api/products/${productId}/environments`, {
      productId,
      name,
    }),
};

export const pipelinesApi = {
  list: (serviceId: string) =>
    apiGet<ApiPipeline[]>(`/api/services/${serviceId}/pipelines`),
  create: (serviceId: string, name: string) =>
    apiPost<ApiPipeline>(`/api/services/${serviceId}/pipelines`, {
      serviceId,
      name,
    }),
};

export const deploymentRequestsApi = {
  listByProduct: (productId: string, releaseId?: string) =>
    apiGet<ApiDeploymentRequest[]>(
      `/api/products/${productId}/deployment-requests${
        releaseId ? `?releaseId=${releaseId}` : ""
      }`,
    ),
  list: (productId?: string) =>
    apiGet<ApiDeploymentRequest[]>(
      `/api/deployment-requests${productId ? `?productId=${productId}` : ""}`,
    ),
  create: (body: DeploymentRequestBody) =>
    apiPost<ApiDeploymentRequest>(
      `/api/products/${body.productId}/deployment-requests`,
      body,
    ),
  decide: (
    id: string,
    body: { status: string; decidedById: string; note: string },
  ) =>
    apiPost<ApiDeploymentRequest>(
      `/api/deployment-requests/${id}/decision`,
      body,
    ),
};

export const emailsApi = {
  // Email history is read-only for clients; the API composes and records mails itself.
  list: (productId?: string) =>
    apiGet<ApiEmail[]>(
      `/api/emails${productId ? `?productId=${productId}` : ""}`,
    ),
};

export interface SessionUser {
  userId: string;
  email: string;
  displayName: string | null;
  roles: string[];
}

export const usersApi = {
  list: () => apiGet<ApiUser[]>("/api/users"),
  me: () => apiGet<SessionUser>("/api/auth/me"),
};
