import { toDeploymentRequest, toEmail, toRelease, toService } from "@/data/api/mappers";
import {
  deploymentRequestsApi,
  emailsApi,
  releasesApi,
  servicesApi,
} from "@/data/api/resources";
import type {
  DeploymentContributor,
  DeploymentRequest,
  DeploymentRequestStatus,
  DeploymentType,
  EmailMessage,
  TechnologyArea,
} from "@/domain/types";
import { sanitizeHtml } from "@/lib/html";

export interface CreateDeploymentRequestInput {
  productId: string;
  releaseId: string;
  environmentId: string;
  serviceIds: string[];
  deploymentType: DeploymentType;
  technologies: TechnologyArea[];
  contributors: DeploymentContributor[];
  preflightChecks: string[];
  notesHtml: string;
  devOpsOwnerId: string;
  approverIds: string[];
  notifyUserIds: string[];
  requestedById: string;
  scheduledAt: string | null;
}

export const deploymentRequestRepository = {
  async getByRelease(
    productId: string,
    releaseId: string,
  ): Promise<DeploymentRequest[]> {
    const requests = await deploymentRequestsApi.listByProduct(productId, releaseId);
    return requests.map(toDeploymentRequest);
  },

  async create(input: CreateDeploymentRequestInput): Promise<DeploymentRequest> {
    // The API builds and sanitizes the approval email in the same transaction.
    return toDeploymentRequest(
      await deploymentRequestsApi.create({
        ...input,
        devOpsOwnerId: input.devOpsOwnerId || null,
        notesHtml: sanitizeHtml(input.notesHtml),
      }),
    );
  },

  async decide(
    requestId: string,
    status: Extract<DeploymentRequestStatus, "Approved" | "Rejected">,
    decidedById: string,
    note: string,
  ): Promise<DeploymentRequest> {
    // The API builds and sanitizes the decision email on the server.
    return toDeploymentRequest(
      await deploymentRequestsApi.decide(requestId, {
        status,
        decidedById,
        note,
      }),
    );
  },

  async getEmails(): Promise<EmailMessage[]> {
    return (await emailsApi.list()).map(toEmail);
  },

  async getPendingCount(): Promise<number> {
    const requests = await deploymentRequestsApi.list();
    return requests.filter((request) => request.status === "PendingApproval").length;
  },
};

/** Resolves the services (and versions) covered by a request. */
export async function resolveRequestServices(request: DeploymentRequest) {
  const [releaseDto, serviceDtos] = await Promise.all([
    releasesApi.get(request.productId, request.releaseId),
    servicesApi.list(request.productId),
  ]);
  const services = serviceDtos.map(toService);
  const release = toRelease(releaseDto);

  return release.items
    .filter((item) => request.serviceIds.includes(item.serviceId))
    .map((item) => ({
      service: services.find((candidate) => candidate.id === item.serviceId),
      version: item.version,
    }))
    .filter(
      (entry): entry is { service: NonNullable<typeof entry.service>; version: string } =>
        Boolean(entry.service),
    );
}
