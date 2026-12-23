import type {
  Deployment,
  DeploymentContributor,
  DeploymentRequest,
  DeploymentStatus,
  DeploymentType,
  EmailKind,
  EmailMessage,
  Environment,
  Pipeline,
  Product,
  Release,
  ReleaseItem,
  ReleaseStatus,
  Service,
  ServiceKind,
  TeamMember,
  TeamRole,
  TechnologyArea,
  User,
} from "@/domain/types";

export interface ApiTeamMember {
  userId: string;
  role: string;
}

export interface ApiProduct {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  devOpsOwnerId: string | null;
  createdAt: string;
  updatedAt: string | null;
  members: ApiTeamMember[];
}

export interface ApiService {
  id: string;
  productId: string;
  name: string;
  slug: string;
  kind: string;
  description: string | null;
  repositoryUrl: string | null;
  defaultBranch: string | null;
  path: string | null;
  devOpsOwnerId: string | null;
  createdAt: string;
  updatedAt: string | null;
  members: ApiTeamMember[];
}

export interface ApiReleaseItem {
  serviceId: string;
  version: string;
}

export interface ApiRelease {
  id: string;
  productId: string;
  version: string;
  title: string;
  description: string | null;
  status: string;
  createdAt: string;
  releasedAt: string | null;
  items: ApiReleaseItem[];
}

export interface ApiDeployment {
  id: string;
  serviceId: string;
  releaseId: string | null;
  environmentId: string;
  version: string;
  status: string;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface ApiEnvironment {
  id: string;
  productId: string;
  name: string;
  slug: string;
  sortOrder: number;
}

export interface ApiPipeline {
  id: string;
  serviceId: string;
  name: string;
  createdAt: string;
}

export interface ApiDeploymentRequest {
  id: string;
  productId: string;
  releaseId: string;
  environmentId: string;
  serviceIds: string[];
  status: string;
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
  createdAt: string;
  decidedAt: string | null;
  decidedById: string | null;
  decisionNote: string | null;
}

export interface ApiEmail {
  id: string;
  kind: string;
  productId: string | null;
  requestId: string | null;
  to: string[];
  cc: string[];
  subject: string;
  html: string;
  text: string;
  createdAt: string;
}

export interface ApiUser {
  id: string;
  name: string;
  email: string;
  title: string;
}

function toMembers(members: ApiTeamMember[] | undefined): TeamMember[] {
  return (members ?? []).map((member) => ({
    userId: member.userId,
    role: member.role as TeamRole,
  }));
}

export function toProduct(dto: ApiProduct): Product {
  return {
    id: dto.id,
    name: dto.name,
    slug: dto.slug,
    description: dto.description ?? null,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt ?? null,
    devOpsOwnerId: dto.devOpsOwnerId ?? null,
    members: toMembers(dto.members),
  };
}

export function toService(dto: ApiService): Service {
  return {
    id: dto.id,
    productId: dto.productId,
    name: dto.name,
    slug: dto.slug,
    kind: (dto.kind as ServiceKind) ?? "Other",
    description: dto.description ?? null,
    repositoryUrl: dto.repositoryUrl ?? null,
    defaultBranch: dto.defaultBranch ?? null,
    path: dto.path ?? null,
    devOpsOwnerId: dto.devOpsOwnerId ?? null,
    members: toMembers(dto.members),
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt ?? null,
  };
}

export function toRelease(dto: ApiRelease): Release {
  return {
    id: dto.id,
    productId: dto.productId,
    version: dto.version,
    title: dto.title,
    description: dto.description ?? null,
    status: dto.status as ReleaseStatus,
    createdBy: "",
    createdAt: dto.createdAt,
    releasedAt: dto.releasedAt ?? null,
    items: (dto.items ?? []).map(
      (item): ReleaseItem => ({ serviceId: item.serviceId, version: item.version }),
    ),
  };
}

export function toDeployment(dto: ApiDeployment): Deployment {
  const started = dto.startedAt ? new Date(dto.startedAt).getTime() : null;
  const completed = dto.completedAt ? new Date(dto.completedAt).getTime() : null;
  return {
    id: dto.id,
    serviceId: dto.serviceId,
    releaseId: dto.releaseId ?? null,
    environmentId: dto.environmentId,
    version: dto.version,
    status: dto.status as DeploymentStatus,
    triggeredBy: "",
    createdAt: dto.createdAt,
    startedAt: dto.startedAt ?? null,
    completedAt: dto.completedAt ?? null,
    duration:
      started !== null && completed !== null
        ? Math.max(0, Math.round((completed - started) / 1000))
        : null,
  };
}

export function toEnvironment(dto: ApiEnvironment): Environment {
  return {
    id: dto.id,
    productId: dto.productId,
    name: dto.name,
    slug: dto.slug,
    sortOrder: dto.sortOrder,
  };
}

export function toPipeline(dto: ApiPipeline): Pipeline {
  return {
    id: dto.id,
    serviceId: dto.serviceId,
    name: dto.name,
    createdAt: dto.createdAt,
  };
}

export function toDeploymentRequest(dto: ApiDeploymentRequest): DeploymentRequest {
  return {
    id: dto.id,
    productId: dto.productId,
    releaseId: dto.releaseId,
    environmentId: dto.environmentId,
    serviceIds: dto.serviceIds ?? [],
    status: dto.status as DeploymentRequest["status"],
    deploymentType: dto.deploymentType as DeploymentType,
    technologies: (dto.technologies ?? []) as TechnologyArea[],
    contributors: (dto.contributors ?? []).map(
      (contributor): DeploymentContributor => ({
        userId: contributor.userId,
        role: contributor.role as TeamRole,
      }),
    ),
    preflightChecks: dto.preflightChecks ?? [],
    notesHtml: dto.notesHtml ?? "",
    devOpsOwnerId: dto.devOpsOwnerId ?? "",
    approverIds: dto.approverIds ?? [],
    notifyUserIds: dto.notifyUserIds ?? [],
    requestedById: dto.requestedById,
    scheduledAt: dto.scheduledAt ?? null,
    createdAt: dto.createdAt,
    decidedAt: dto.decidedAt ?? null,
    decidedById: dto.decidedById ?? null,
    decisionNote: dto.decisionNote ?? null,
  };
}

export function toUser(dto: ApiUser): User {
  return {
    id: dto.id,
    name: dto.name,
    email: dto.email,
    avatar: null,
    title: dto.title,
    department: "",
  };
}

export function toEmail(dto: ApiEmail): EmailMessage {
  return {
    id: dto.id,
    kind: dto.kind as EmailKind,
    productId: dto.productId ?? "",
    requestId: dto.requestId ?? null,
    to: dto.to ?? [],
    cc: dto.cc ?? [],
    subject: dto.subject,
    html: dto.html,
    text: dto.text,
    createdAt: dto.createdAt,
  };
}
