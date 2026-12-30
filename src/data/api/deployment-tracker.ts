import type {
  DeploymentRecipientDefaults,
  DeploymentTrackerDetail,
  DeploymentTrackerSummary,
  TrackerEmailPreview,
  TrackerRecipient,
  TrackerRecipientType,
  TrackerStatus,
  TrackerUpdate,
  TrackerUpdateStatus,
} from "@/domain/types";
import { apiDelete, apiDownload, apiGet, apiPost, apiPostForm, apiPut } from "./client";

export interface CreateTrackerBody {
  name: string;
  description: string | null;
  environment: string;
  scheduledAtUtc: string;
  recipients: { email: string; type: TrackerRecipientType }[];
  productId?: string | null;
  environmentId?: string | null;
  releaseId?: string | null;
}

export interface EditTrackerUpdateBody {
  summary: string;
  detailsHtml: string | null;
  notes: string | null;
  rowVersion: number;
}

export const deploymentTrackerApi = {
  recipientDefaults: () =>
    apiGet<DeploymentRecipientDefaults>("/api/deployment-tracker/recipient-defaults"),
  list: (status?: TrackerStatus) =>
    apiGet<DeploymentTrackerSummary[]>(
      `/api/deployment-tracker${status ? `?status=${status}` : ""}`,
    ),
  get: (id: string) => apiGet<DeploymentTrackerDetail>(`/api/deployment-tracker/${id}`),
  create: (body: CreateTrackerBody) =>
    apiPost<DeploymentTrackerSummary>("/api/deployment-tracker", body),
  start: (id: string) =>
    apiPost<DeploymentTrackerDetail>(`/api/deployment-tracker/${id}/start`, {}),
  close: (id: string, status: TrackerStatus) =>
    apiPost<DeploymentTrackerDetail>(`/api/deployment-tracker/${id}/close`, { status }),
  reschedule: (id: string, scheduledAtUtc: string, rowVersion: number) =>
    apiPut<DeploymentTrackerDetail>(`/api/deployment-tracker/${id}/schedule`, {
      scheduledAtUtc,
      rowVersion,
    }),
  addUpdate: (id: string, form: FormData) =>
    apiPostForm<DeploymentTrackerDetail>(`/api/deployment-tracker/${id}/updates`, form),
  editUpdate: (updateId: string, body: EditTrackerUpdateBody) =>
    apiPut<TrackerUpdate>(`/api/deployment-tracker/updates/${updateId}`, body),
  addRecipient: (id: string, email: string, type: TrackerRecipientType) =>
    apiPost<TrackerRecipient>(`/api/deployment-tracker/${id}/recipients`, {
      email,
      type,
    }),
  removeRecipient: (id: string, recipientId: string) =>
    apiDelete(`/api/deployment-tracker/${id}/recipients/${recipientId}`),
  emailPreview: (id: string, seq?: number) =>
    apiGet<TrackerEmailPreview>(
      `/api/deployment-tracker/${id}/email-preview${seq ? `?seq=${seq}` : ""}`,
    ),
  downloadAttachment: (contentUrl: string) => apiDownload(contentUrl),
};

export type { TrackerUpdateStatus };
