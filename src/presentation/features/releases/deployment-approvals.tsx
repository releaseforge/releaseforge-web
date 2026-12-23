"use client";

import { useState } from "react";
import Link from "next/link";
import {
  useDecideDeploymentRequest,
  useDeploymentRequests,
} from "@/application/hooks/use-deployment-requests";
import { useSessionUser } from "@/application/hooks/use-current-user";
import { useUsers } from "@/application/hooks/use-users";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  DEPLOYMENT_REQUEST_STATUS_META,
  DEPLOYMENT_TYPE_META,
  TECHNOLOGY_AREAS,
} from "@/domain/constants";
import { sanitizeHtml } from "@/lib/html";
import { formatDateTime } from "@/lib/format";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { UserAvatar } from "@/presentation/components/shared/user-avatar";
import type {
  DeploymentRequest,
  Environment,
  Service,
  User,
} from "@/domain/types";

interface DeploymentApprovalsProps {
  productId: string;
  releaseId: string;
  releaseVersion: string;
  environments: Environment[];
  services: Service[];
}

function RequestCard({
  request,
  environments,
  services,
  releaseVersion,
}: {
  request: DeploymentRequest;
  environments: Environment[];
  services: Service[];
  releaseVersion: string;
}) {
  const { data: users } = useUsers();
  const { data: session } = useSessionUser();
  const decide = useDecideDeploymentRequest();
  const [decisionNote, setDecisionNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showNotes, setShowNotes] = useState(true);

  const byId = new Map((users ?? []).map((user) => [user.id, user]));
  const environment = environments.find((item) => item.id === request.environmentId);
  const requester = byId.get(request.requestedById);
  const owner = byId.get(request.devOpsOwnerId);
  const meta = DEPLOYMENT_REQUEST_STATUS_META[request.status];
  const typeMeta = DEPLOYMENT_TYPE_META[request.deploymentType];
  const technologyLabel = (technology: string) =>
    TECHNOLOGY_AREAS.find((area) => area.id === technology)?.label ?? technology;
  const approvers = request.approverIds
    .map((id) => byId.get(id))
    .filter((user): user is NonNullable<typeof user> => Boolean(user));
  const contributors: { userId: string; role: string; user: User }[] = [];
  for (const entry of request.contributors) {
    const user = byId.get(entry.userId);
    if (user) contributors.push({ ...entry, user });
  }

  // Decisions are recorded against the signed-in user. A listed approver or an Admin may
  // decide; the requester never can.
  const currentUserId = session?.userId ?? "";
  const isApprover = request.approverIds.includes(currentUserId);
  const isAdmin = session?.roles.includes("Admin") ?? false;
  const isRequester = request.requestedById === currentUserId;
  const canDecide =
    request.status === "PendingApproval" &&
    (isApprover || isAdmin) &&
    !isRequester;

  const handleDecision = async (status: "Approved" | "Rejected") => {
    setError(null);
    if (!currentUserId) {
      setError("The signed-in user could not be resolved.");
      return;
    }

    try {
      await decide.mutateAsync({
        requestId: request.id,
        status,
        decidedById: currentUserId,
        note: decisionNote,
      });
      setDecisionNote("");
    } catch (decisionError) {
      setError(
        decisionError instanceof Error
          ? decisionError.message
          : "Unable to record the decision.",
      );
    }
  };

  return (
    <div className="rounded-lg border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b p-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold">{releaseVersion}</span>
            <span aria-hidden="true" className="text-muted-foreground">
              →
            </span>
            <span className="text-sm font-semibold">
              {environment?.name ?? request.environmentId}
            </span>
            <StatusBadge label={meta.label} color={meta.color} />
            <Badge variant={typeMeta.color}>{typeMeta.shortLabel}</Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Requested by {requester?.name ?? request.requestedById} ·{" "}
            {formatDateTime(request.createdAt)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNotes((value) => !value)}
          className="cursor-pointer text-xs font-medium text-primary hover:underline"
        >
          {showNotes ? "Hide details" : "Show details"}
        </button>
      </div>

      <div className="space-y-4 p-4">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-4">
          <div>
            <dt className="text-muted-foreground">DevOps owner</dt>
            <dd className="mt-0.5 font-medium">{owner?.name ?? "Unassigned"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Planned</dt>
            <dd className="mt-0.5 font-medium">{formatDateTime(request.scheduledAt)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Approvers</dt>
            <dd className="mt-0.5 font-medium">{request.approverIds.length}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Notified</dt>
            <dd className="mt-0.5 font-medium">{request.notifyUserIds.length}</dd>
          </div>
        </dl>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Services:</span>
          {request.serviceIds.length > 0 ? (
            request.serviceIds.map((serviceId) => {
              const service = services.find((item) => item.id === serviceId);
              return (
                <span
                  key={serviceId}
                  className="rounded-full border bg-background px-2 py-0.5 text-[11px] font-medium"
                >
                  {service?.name ?? serviceId}
                </span>
              );
            })
          ) : (
            <span className="text-xs text-muted-foreground">not specified</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Touches:</span>
          {request.technologies.length > 0 ? (
            request.technologies.map((technology) => (
              <span
                key={technology}
                className="rounded-full border bg-background px-2 py-0.5 text-[11px] font-medium"
              >
                {technologyLabel(technology)}
              </span>
            ))
          ) : (
            <span className="text-xs text-muted-foreground">not specified</span>
          )}
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Worked on this deployment
          </p>
          {contributors.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {contributors.map(({ user, role }) => (
                <span
                  key={user.id}
                  className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-xs"
                >
                  <UserAvatar name={user.name} size="sm" />
                  <span className="font-medium">{user.name}</span>
                  <span className="text-muted-foreground">· {role}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              No contributors were recorded.
            </p>
          )}
        </div>

        {request.preflightChecks.length > 0 && (
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Pre-deployment checks
            </p>
            <ul className="flex flex-col gap-1 text-xs">
              {request.preflightChecks.map((check) => (
                <li key={check} className="flex items-start gap-1.5">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                  {check}
                </li>
              ))}
            </ul>
          </div>
        )}

        {showNotes && (
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Deployment details
            </p>
            <div
              className="rich-text-content rounded-md border bg-muted/20 p-3 text-sm"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(request.notesHtml) }}
            />
          </div>
        )}

        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Approvers
          </p>
          <div className="flex flex-wrap gap-2">
            {approvers.map((user) => (
              <span
                key={user.id}
                className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-xs"
              >
                <UserAvatar name={user.name} size="sm" />
                {user.name}
                {request.status !== "PendingApproval" &&
                  request.decidedById === user.id && (
                    <Badge
                      variant={request.status === "Approved" ? "success" : "destructive"}
                      className="ml-0.5 text-[10px]"
                    >
                      {request.status}
                    </Badge>
                  )}
              </span>
            ))}
          </div>
        </div>

        {request.status === "PendingApproval" ? (
          canDecide ? (
          <div className="rounded-md border bg-muted/20 p-3">
            <div className="space-y-2">
              <Label htmlFor={`note-${request.id}`} className="text-xs">
                Decision note
              </Label>
              <Textarea
                id={`note-${request.id}`}
                aria-label="Decision note"
                value={decisionNote}
                onChange={(event) => setDecisionNote(event.target.value)}
                placeholder="Optional note for the approval email (what you verified, conditions, follow-ups)"
                rows={2}
              />
            </div>

            {error && (
              <p role="alert" className="mt-2 text-sm font-medium text-destructive">
                {error}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => handleDecision("Approved")}
                disabled={decide.isPending}
              >
                Approve deployment
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => handleDecision("Rejected")}
                disabled={decide.isPending}
              >
                Reject
              </Button>
              <span className="text-xs text-muted-foreground">
                Emails the decision to the requester, DevOps owner and approvers.
              </span>
            </div>
          </div>
          ) : (
            <div className="rounded-md border bg-muted/20 p-3 text-sm text-muted-foreground">
              {isRequester
                ? "You requested this deployment. Another listed approver or an Admin must decide it."
                : "Only a listed approver or an Admin can decide this deployment request."}
            </div>
          )
        ) : (
          <div
            className={`rounded-md border p-3 text-sm ${
              request.status === "Approved"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
                : "border-red-200 bg-red-50 text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
            }`}
          >
            <p className="font-semibold">
              {request.status} by {byId.get(request.decidedById ?? "")?.name ?? "unknown"} ·{" "}
              {formatDateTime(request.decidedAt)}
            </p>
            {request.decisionNote && <p className="mt-1">{request.decisionNote}</p>}
            <p className="mt-1 text-xs opacity-80">
              A decision email was sent to everyone who was notified.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export function DeploymentApprovals({
  productId,
  releaseId,
  releaseVersion,
  environments,
  services,
}: DeploymentApprovalsProps) {
  const { data: requests, isLoading } = useDeploymentRequests(productId, releaseId);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Deployment approvals</CardTitle>
            <CardDescription className="mt-1">
              Requests and decisions for this release
            </CardDescription>
          </div>
          <Link
            href={`/outbox?product=${productId}`}
            className="text-xs font-medium text-primary hover:underline"
          >
            View sent emails
          </Link>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading && (
          <p className="text-sm text-muted-foreground">Loading approvals…</p>
        )}

        {!isLoading && (!requests || requests.length === 0) && (
          <EmptyState
            icon={<InboxIcon />}
            title="No approval requests yet"
            description="Request a deployment to email the team the formatted details and collect approval."
          />
        )}

        {!isLoading &&
          requests?.map((request, index) => (
            <div key={request.id}>
              {index > 0 && <Separator className="my-3" />}
              <RequestCard
                request={request}
                environments={environments}
                services={services}
                releaseVersion={releaseVersion}
              />
            </div>
          ))}
      </CardContent>
    </Card>
  );
}

function InboxIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground" aria-hidden="true">
      <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
      <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
    </svg>
  );
}
