export type ReleaseStatus = "Draft" | "Planned" | "InProgress" | "Deployed" | "RolledBack" | "Cancelled";
export type DeploymentStatus = "Pending" | "InProgress" | "Succeeded" | "Failed" | "Cancelled" | "RolledBack";

export type TeamRole =
  | "Developer"
  | "QA"
  | "DevOps"
  | "Product"
  | "Designer"
  | "Stakeholder";

export interface TeamMember {
  userId: string;
  role: TeamRole;
}

/**
 * Business-level system, e.g. "Ironfleet". Owns the team and the shared
 * deployment environments; contains one or more deployable services.
 */
export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  createdAt: string;
  updatedAt: string | null;
  devOpsOwnerId: string | null;
  members: TeamMember[];
}

export type ServiceKind =
  | "Frontend"
  | "Api"
  | "Worker"
  | "Ingestor"
  | "Database"
  | "Gateway"
  | "Other";

/**
 * A deployable unit, e.g. "ironfleet-api". Owns its repository, pipeline and
 * team. Deployments are always recorded against a service.
 */
export interface Service {
  id: string;
  productId: string;
  name: string;
  slug: string;
  kind: ServiceKind;
  description: string | null;
  repositoryUrl: string | null;
  defaultBranch: string | null;
  path: string | null;
  devOpsOwnerId: string | null;
  members: TeamMember[];
  createdAt: string;
  updatedAt: string | null;
}

export interface Environment {
  id: string;
  productId: string;
  name: string;
  slug: string;
  sortOrder: number;
}

export interface Pipeline {
  id: string;
  serviceId: string;
  name: string;
  createdAt: string;
}

/** One service version included in a product release. */
export interface ReleaseItem {
  serviceId: string;
  version: string;
}

/**
 * Product-level bundle. A release groups the versions of every service that
 * ship together; deployments then move each service version to an environment.
 */
export interface Release {
  id: string;
  productId: string;
  version: string;
  title: string;
  description: string | null;
  status: ReleaseStatus;
  createdBy: string;
  createdAt: string;
  releasedAt: string | null;
  items: ReleaseItem[];
}

/** One service version moving to one environment. */
export interface Deployment {
  id: string;
  serviceId: string;
  releaseId: string | null;
  environmentId: string;
  version: string;
  status: DeploymentStatus;
  triggeredBy: string;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  duration: number | null;
}

export type TriageStatus = "Pending" | "Ready" | "Failed";
export type TriageConfidence = "low" | "medium" | "high";

/** AI failure triage of one failed deployment. Advice only. */
export interface DeploymentTriage {
  id: string;
  probableCause: string | null;
  category: string | null;
  confidence: TriageConfidence | null;
  evidence: string[];
  suggestedAction: string | null;
  status: TriageStatus;
  model: string;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  title: string;
  department: string;
}

export type DeploymentRequestStatus = "PendingApproval" | "Approved" | "Rejected";

export type DeploymentType =
  | "Application"
  | "DatabaseMigration"
  | "DataExchange"
  | "Configuration"
  | "Infrastructure"
  | "Hotfix";

export type TechnologyArea =
  | "Frontend"
  | "Backend"
  | "Database"
  | "Api"
  | "DataPipeline"
  | "Infrastructure"
  | "Mobile";

export interface DeploymentContributor {
  userId: string;
  role: TeamRole;
}

export interface DeploymentRequest {
  id: string;
  productId: string;
  releaseId: string;
  environmentId: string;
  serviceIds: string[];
  status: DeploymentRequestStatus;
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
  createdAt: string;
  decidedAt: string | null;
  decidedById: string | null;
  decisionNote: string | null;
}

export type EmailKind = "deployment_approval" | "deployment_decision" | "team_assignment";

export interface EmailMessage {
  id: string;
  kind: EmailKind;
  productId: string;
  requestId: string | null;
  to: string[];
  cc: string[];
  subject: string;
  html: string;
  text: string;
  createdAt: string;
}

export interface DashboardMetrics {
  activeDeployments: number;
  successRate: number;
  successRateTrend: "up" | "down" | "stable";
  totalEnvironments: number;
  healthyEnvironments: number;
  pendingApprovals: number;
}

export interface ActivityItem {
  id: string;
  type:
    | "deployment_started"
    | "deployment_succeeded"
    | "deployment_failed"
    | "release_created"
    | "release_deployed"
    | "rollback";
  productId: string;
  productName: string;
  serviceId: string;
  serviceName: string;
  releaseVersion: string;
  environmentName: string;
  environmentSlug: string;
  status: DeploymentStatus | ReleaseStatus;
  userId: string;
  userName: string;
  timestamp: string;
  duration: number | null;
}

export type TrackerStatus = "Scheduled" | "InProgress" | "Success" | "Failed" | "RolledBack";
export type TrackerUpdateStatus = "InProgress" | "Done" | "Issue" | "Blocked" | "Verified";
export type TrackerRecipientType = "To" | "Cc";

export interface TrackerRecipient {
  id: string;
  email: string;
  type: TrackerRecipientType;
}

export interface TrackerAttachment {
  id: string;
  updateId: string | null;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  sha256: string;
  description: string | null;
  uploadedBy: string;
  uploadedAt: string;
  isImage: boolean;
  contentUrl: string;
}

export interface TrackerUpdate {
  id: string;
  seq: number;
  timeUtc: string;
  updatedBy: string;
  updatedById: string;
  updatedByRole: string;
  component: string | null;
  status: TrackerUpdateStatus;
  summary: string;
  detailsHtml: string | null;
  notes: string | null;
  version: number;
  createdAt: string;
  attachments: TrackerAttachment[];
  rowVersion: number;
}

export interface DeploymentTrackerSummary {
  id: string;
  name: string;
  description: string | null;
  environment: string;
  scheduledAtUtc: string;
  startedAtUtc: string | null;
  endedAtUtc: string | null;
  status: TrackerStatus;
  threadRootMessageId: string | null;
  createdBy: string;
  createdAt: string;
  updateCount: number;
  recipients: TrackerRecipient[];
  rowVersion: number;
  productId?: string | null;
  environmentId?: string | null;
  releaseId?: string | null;
}

export interface DeploymentTrackerDetail
  extends Omit<DeploymentTrackerSummary, "updateCount"> {
  updates: TrackerUpdate[];
}

export interface TrackerEmailPreview {
  kind: string;
  subject: string;
  htmlBody: string;
  inReplyTo: string | null;
  references: string | null;
}

/** Default recipients a new deployment tracker inherits when none are entered. */
export interface DeploymentRecipientDefaults {
  to: string[];
  cc: string[];
}

export interface EnvironmentHealth {
  environmentId: string;
  environmentName: string;
  environmentSlug: string;
  status: "healthy" | "degraded" | "down" | "inactive";
  lastDeployment: string | null;
  lastDeploymentStatus: DeploymentStatus | null;
  productId?: string;
  productName: string;
  lastServiceName?: string | null;
  lastVersion?: string | null;
}
