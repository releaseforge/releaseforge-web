import type {
  DeploymentRequestStatus,
  DeploymentStatus,
  DeploymentType,
  ReleaseStatus,
  ServiceKind,
  TeamRole,
  TechnologyArea,
} from "./types";

export const RELEASE_STATUS_META: Record<ReleaseStatus, { label: string; color: string }> = {
  Draft: { label: "Draft", color: "secondary" },
  Planned: { label: "Planned", color: "info" },
  InProgress: { label: "In Progress", color: "warning" },
  Deployed: { label: "Deployed", color: "success" },
  RolledBack: { label: "Rolled Back", color: "destructive" },
  Cancelled: { label: "Cancelled", color: "destructive" },
};

export const DEPLOYMENT_STATUS_META: Record<DeploymentStatus, { label: string; color: string }> = {
  Pending: { label: "Pending", color: "secondary" },
  InProgress: { label: "In Progress", color: "warning" },
  Succeeded: { label: "Succeeded", color: "success" },
  Failed: { label: "Failed", color: "destructive" },
  Cancelled: { label: "Cancelled", color: "destructive" },
  RolledBack: { label: "Rolled Back", color: "info" },
};

export const TEAM_ROLES: TeamRole[] = [
  "Developer",
  "QA",
  "DevOps",
  "Product",
  "Designer",
  "Stakeholder",
];

export const SERVICE_KIND_META: Record<
  ServiceKind,
  {
    label: string;
    description: string;
    defaultTechnology: TechnologyArea;
    color: "info" | "warning" | "success" | "secondary";
  }
> = {
  Frontend: {
    label: "Frontend",
    description: "Browser or mobile UI that calls the backend.",
    defaultTechnology: "Frontend",
    color: "info",
  },
  Api: {
    label: "API",
    description: "HTTP/gRPC backend that serves clients and other services.",
    defaultTechnology: "Api",
    color: "success",
  },
  Worker: {
    label: "Worker",
    description: "Background jobs, queues and scheduled processing.",
    defaultTechnology: "Backend",
    color: "secondary",
  },
  Ingestor: {
    label: "Ingestor",
    description: "Streams or batch pipelines that pull and transform data.",
    defaultTechnology: "DataPipeline",
    color: "warning",
  },
  Database: {
    label: "Database",
    description: "Schemas, migrations and data stores owned by the product.",
    defaultTechnology: "Database",
    color: "warning",
  },
  Gateway: {
    label: "Gateway",
    description: "Edge routing, auth and traffic management.",
    defaultTechnology: "Infrastructure",
    color: "info",
  },
  Other: {
    label: "Other",
    description: "Anything that does not fit the categories above.",
    defaultTechnology: "Backend",
    color: "secondary",
  },
};

export const DEPLOYMENT_REQUEST_STATUS_META: Record<
  DeploymentRequestStatus,
  { label: string; color: string }
> = {
  PendingApproval: { label: "Pending approval", color: "warning" },
  Approved: { label: "Approved", color: "success" },
  Rejected: { label: "Rejected", color: "destructive" },
};

export const DEPLOYMENT_TYPE_META: Record<
  DeploymentType,
  {
    label: string;
    shortLabel: string;
    description: string;
    color: "info" | "warning" | "destructive";
    checklist: string[];
  }
> = {
  Application: {
    label: "Application release",
    shortLabel: "Application",
    description: "Frontend and/or backend code release for this version.",
    color: "info",
    checklist: [],
  },
  DatabaseMigration: {
    label: "Database migration",
    shortLabel: "DB migration",
    description: "Schema changes, backfills, index rebuilds or data fixes.",
    color: "warning",
    checklist: [
      "Database backup or snapshot verified",
      "Rollback / down script is ready",
      "Migration already ran successfully on staging",
    ],
  },
  DataExchange: {
    label: "Data exchange",
    shortLabel: "Data exchange",
    description: "Import/export, partner sync or one-off data transfer jobs.",
    color: "warning",
    checklist: [
      "Source and target systems confirmed",
      "Record counts / checksums validated",
      "The job is safe to re-run (idempotent)",
    ],
  },
  Configuration: {
    label: "Configuration change",
    shortLabel: "Configuration",
    description: "Config values, feature flags or environment variables only.",
    color: "info",
    checklist: [],
  },
  Infrastructure: {
    label: "Infrastructure change",
    shortLabel: "Infrastructure",
    description: "Scaling, networking, certificates or platform topology.",
    color: "warning",
    checklist: [
      "Change window agreed with the team",
      "Monitoring and alerts are in place",
      "Rollback path for infrastructure confirmed",
    ],
  },
  Hotfix: {
    label: "Production hotfix",
    shortLabel: "Hotfix",
    description: "Urgent fix with a narrow, well-understood blast radius.",
    color: "destructive",
    checklist: ["Incident or bug reference linked in the details"],
  },
};

export const TECHNOLOGY_AREAS: { id: TechnologyArea; label: string }[] = [
  { id: "Frontend", label: "Frontend" },
  { id: "Backend", label: "Backend" },
  { id: "Database", label: "Database" },
  { id: "Api", label: "API / integration" },
  { id: "DataPipeline", label: "Data pipeline" },
  { id: "Infrastructure", label: "Infrastructure" },
  { id: "Mobile", label: "Mobile" },
];
