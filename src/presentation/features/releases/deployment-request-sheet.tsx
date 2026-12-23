"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useCreateDeploymentRequest } from "@/application/hooks/use-deployment-requests";
import { useCurrentUser } from "@/application/hooks/use-current-user";
import { useUsers } from "@/application/hooks/use-users";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetTitle,
} from "@/components/ui/sheet";
import { RichTextEditor } from "@/components/editor/rich-text-editor";
import { UserAvatar } from "@/presentation/components/shared/user-avatar";
import { Badge } from "@/components/ui/badge";
import { isRichTextEmpty } from "@/lib/html";
import {
  DEPLOYMENT_TYPE_META,
  SERVICE_KIND_META,
  TECHNOLOGY_AREAS,
  TEAM_ROLES,
} from "@/domain/constants";
import type {
  DeploymentContributor,
  DeploymentType,
  Environment,
  Product,
  Release,
  Service,
  TeamRole,
  TechnologyArea,
} from "@/domain/types";

interface DeploymentRequestSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product;
  release: Release;
  services: Service[];
  environments: Environment[];
}

const DEPLOYMENT_TYPES = Object.keys(DEPLOYMENT_TYPE_META) as DeploymentType[];

function toggleValue<T>(list: T[], value: T, checked: boolean): T[] {
  return checked
    ? Array.from(new Set([...list, value]))
    : list.filter((item) => item !== value);
}

function defaultScheduledAt(): string {
  const date = new Date();
  date.setMinutes(0, 0, 0);
  date.setHours(date.getHours() + 1);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultContributors(product: Product): DeploymentContributor[] {
  const entries = product.members
    .filter((member) => ["Developer", "QA", "DevOps"].includes(member.role))
    .map((member) => ({ userId: member.userId, role: member.role }));

  if (
    product.devOpsOwnerId &&
    !entries.some((entry) => entry.userId === product.devOpsOwnerId)
  ) {
    entries.unshift({ userId: product.devOpsOwnerId, role: "DevOps" });
  }

  return entries;
}

export function DeploymentRequestSheet({
  open,
  onOpenChange,
  product,
  release,
  services,
  environments,
}: DeploymentRequestSheetProps) {
  const { data: users } = useUsers();
  const { data: currentUser } = useCurrentUser();
  const createRequest = useCreateDeploymentRequest();

  const sortedEnvironments = useMemo(
    () => [...environments].sort((a, b) => a.sortOrder - b.sortOrder),
    [environments],
  );

  const releaseItems = release.items;

  const releaseEntries = useMemo(
    () =>
      releaseItems
        .map((item) => ({
          item,
          service: services.find((service) => service.id === item.serviceId),
        }))
        .filter(
          (entry): entry is { item: (typeof releaseItems)[number]; service: Service } =>
            Boolean(entry.service),
        ),
    [releaseItems, services],
  );

  const defaultServiceIds = releaseEntries.map((entry) => entry.service.id);

  const defaultTechnologies = Array.from(
    new Set(
      releaseEntries.map(
        (entry) => SERVICE_KIND_META[entry.service.kind].defaultTechnology,
      ),
    ),
  );

  const [environmentId, setEnvironmentId] = useState(
    sortedEnvironments[sortedEnvironments.length - 1]?.id ?? "",
  );
  const effectiveEnvironmentId =
    environmentId || sortedEnvironments[sortedEnvironments.length - 1]?.id || "";
  const [scheduledAt, setScheduledAt] = useState(defaultScheduledAt);
  const [notesHtml, setNotesHtml] = useState("");
  const [devOpsOwnerId, setDevOpsOwnerId] = useState(product.devOpsOwnerId ?? "");
  const [approverIds, setApproverIds] = useState<string[]>(
    product.devOpsOwnerId ? [product.devOpsOwnerId] : [],
  );
  const [notifyUserIds, setNotifyUserIds] = useState<string[]>(
    product.members
      .map((member) => member.userId)
      .filter((id) => id !== currentUser?.id),
  );
  const [serviceIds, setServiceIds] = useState<string[]>(defaultServiceIds);
  const [deploymentType, setDeploymentType] = useState<DeploymentType>("Application");
  const [technologies, setTechnologies] = useState<TechnologyArea[]>(defaultTechnologies);
  const [contributors, setContributors] = useState<DeploymentContributor[]>(() =>
    defaultContributors(product),
  );
  const [confirmedChecks, setConfirmedChecks] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ recipients: number } | null>(null);

  const toggleService = (id: string, checked: boolean) =>
    setServiceIds((current) => toggleValue(current, id, checked));

  const toggleTechnology = (technology: TechnologyArea, checked: boolean) =>
    setTechnologies((current) => toggleValue(current, technology, checked));

  const toggleApprover = (id: string, checked: boolean) =>
    setApproverIds((current) => toggleValue(current, id, checked));

  const toggleNotify = (id: string, checked: boolean) =>
    setNotifyUserIds((current) => toggleValue(current, id, checked));

  const toggleContributor = (userId: string, checked: boolean) => {
    setContributors((current) => {
      if (!checked) return current.filter((entry) => entry.userId !== userId);
      if (current.some((entry) => entry.userId === userId)) return current;
      const productMember = product.members.find(
        (member) => member.userId === userId,
      );
      return [
        ...current,
        { userId, role: productMember?.role ?? "Developer" },
      ];
    });
  };

  const changeContributorRole = (userId: string, role: TeamRole) => {
    setContributors((current) =>
      current.map((entry) =>
        entry.userId === userId ? { ...entry, role } : entry,
      ),
    );
  };

  const toggleCheck = (check: string, checked: boolean) =>
    setConfirmedChecks((current) => toggleValue(current, check, checked));

  const typeMeta = DEPLOYMENT_TYPE_META[deploymentType];

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!currentUser) {
      setError("Your session is still loading. Try again in a moment.");
      return;
    }
    if (!effectiveEnvironmentId) {
      setError("Choose the environment you want to deploy to.");
      return;
    }
    if (serviceIds.length === 0) {
      setError("Select at least one service from this release.");
      return;
    }
    if (technologies.length === 0) {
      setError(
        "Select the technology areas this deployment touches (frontend, backend, database…).",
      );
      return;
    }
    if (contributors.length === 0) {
      setError(
        "Add at least one developer, QA engineer or DevOps person who worked on this deployment.",
      );
      return;
    }
    if (!devOpsOwnerId) {
      setError("Select the DevOps person responsible for this deployment.");
      return;
    }
    if (approverIds.length === 0) {
      setError("Select at least one person to approve the deployment.");
      return;
    }
    if (isRichTextEmpty(notesHtml)) {
      setError(
        "Add the deployment details: what changes, which services are included and any risk notes.",
      );
      return;
    }
    const missingChecks = typeMeta.checklist.filter(
      (check) => !confirmedChecks.includes(check),
    );
    if (missingChecks.length > 0) {
      setError(
        `Confirm the pre-deployment checks for a ${typeMeta.label.toLowerCase()} before sending.`,
      );
      return;
    }

    const selectedServices = releaseEntries.filter((entry) =>
      serviceIds.includes(entry.service.id),
    );

    const servicesSection =
      selectedServices.length > 0
        ? `<p><strong>Services in this deployment:</strong></p><ul>${selectedServices
            .map(
              (entry) =>
                `<li><strong>${entry.service.name}</strong> — ${entry.item.version}</li>`,
            )
            .join("")}</ul>`
        : "";

    try {
      await createRequest.mutateAsync({
        productId: product.id,
        releaseId: release.id,
        environmentId: effectiveEnvironmentId,
        serviceIds,
        deploymentType,
        technologies,
        contributors,
        preflightChecks: confirmedChecks,
        notesHtml: `${notesHtml}${servicesSection}`,
        devOpsOwnerId,
        approverIds,
        notifyUserIds,
        requestedById: currentUser?.id ?? "",
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
      });

      setSent({ recipients: new Set([...approverIds, ...notifyUserIds]).size });
      setNotesHtml("");
      setServiceIds(defaultServiceIds);
      setTechnologies(defaultTechnologies);
      setDeploymentType("Application");
      setConfirmedChecks([]);
      setContributors(defaultContributors(product));
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to send the deployment request.",
      );
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) setSent(null);
        onOpenChange(next);
      }}
    >
      <SheetContent className="max-w-2xl p-0">
        <div className="flex items-start justify-between gap-4 border-b p-6">
          <div className="flex flex-col gap-1">
            <SheetTitle>Request deployment approval</SheetTitle>
            <SheetDescription>
              Describe the deployment in detail and choose who must approve it.
              Everyone listed is emailed a copy of these details.
            </SheetDescription>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={() => {
              setSent(null);
              onOpenChange(false);
            }}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {sent ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </span>
            <h3 className="text-lg font-semibold">Approval request sent</h3>
            <p className="max-w-sm text-sm text-muted-foreground">
              An email with the deployment details, the DevOps owner and the
              approval request was sent to {sent.recipients}{" "}
              {sent.recipients === 1 ? "person" : "people"}. Track responses in
              the deployment approvals panel.
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              <Button type="button" onClick={() => onOpenChange(false)}>
                Done
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setSent(null)}
              >
                Send another request
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="request-environment">Environment</Label>
                  <Select
                    id="request-environment"
                    value={effectiveEnvironmentId}
                    onChange={(event) => setEnvironmentId(event.target.value)}
                    required
                  >
                    <option value="">Select environment</option>
                    {sortedEnvironments.map((environment) => (
                      <option key={environment.id} value={environment.id}>
                        {environment.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="request-schedule">Planned deployment time</Label>
                  <Input
                    id="request-schedule"
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(event) => setScheduledAt(event.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>What kind of deployment is this?</Label>
                <p className="text-xs text-muted-foreground">
                  Not every deploy is a code release — migrations, data
                  transfers and config changes are handled differently.
                </p>
                <div
                  role="radiogroup"
                  aria-label="Deployment type"
                  className="grid gap-2 sm:grid-cols-2"
                >
                  {DEPLOYMENT_TYPES.map((type) => {
                    const meta = DEPLOYMENT_TYPE_META[type];
                    const active = deploymentType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setDeploymentType(type);
                          setConfirmedChecks([]);
                        }}
                        className={`cursor-pointer rounded-lg border p-3 text-left transition-colors ${
                          active
                            ? "border-primary/50 bg-primary/5"
                            : "hover:bg-muted/40"
                        }`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium">
                            {meta.label}
                          </span>
                          {active && <CheckIcon className="text-primary" />}
                        </span>
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {meta.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Services in this deployment</Label>
                <p className="text-xs text-muted-foreground">
                  Everything in {product.name} {release.version} that moves with
                  this deployment, with the exact version of each service.
                </p>
                <div className="flex flex-col gap-2">
                  {releaseEntries.map((entry) => {
                    const kindMeta = SERVICE_KIND_META[entry.service.kind];
                    return (
                      <label
                        key={entry.service.id}
                        className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={serviceIds.includes(entry.service.id)}
                          onChange={(event) =>
                            toggleService(entry.service.id, event.target.checked)
                          }
                          className="h-4 w-4 cursor-pointer accent-[var(--primary)]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="font-medium">{entry.service.name}</span>
                          <span className="ml-1.5 text-xs text-muted-foreground">
                            {kindMeta.label}
                          </span>
                        </span>
                        <span className="font-mono text-xs font-semibold">
                          {entry.item.version}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Technology areas</Label>
                <p className="text-xs text-muted-foreground">
                  Pick everything this deployment touches, so approvers know the
                  blast radius. Suggested from the services you selected.
                </p>
                <div className="flex flex-wrap gap-2">
                  {TECHNOLOGY_AREAS.map((technology) => {
                    const active = technologies.includes(technology.id);
                    return (
                      <button
                        key={technology.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          toggleTechnology(technology.id, !active)
                        }
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? "border-primary/40 bg-primary/10 text-primary"
                            : "text-muted-foreground hover:bg-accent"
                        }`}
                      >
                        {active && <CheckIcon />}
                        {technology.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Deployment details</Label>
                <p className="text-xs text-muted-foreground">
                  Use bold, italic and bullet points to explain what is being
                  deployed, who worked on it and anything reviewers must check.
                </p>
                <RichTextEditor
                  value={notesHtml}
                  onChange={setNotesHtml}
                  ariaLabel="Deployment details"
                  placeholder="e.g. Deploys lead scoring engine v2. Includes the migration from 0024 and the API contract change…"
                />
              </div>

              <div className="space-y-3">
                <div>
                  <Label>Who worked on this deployment?</Label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Developers, QA and DevOps who built, tested or are running
                    this change. Their names and roles go into the approval
                    email.
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  {(users ?? []).map((user) => {
                    const contributor = contributors.find(
                      (entry) => entry.userId === user.id,
                    );
                    return (
                      <div
                        key={user.id}
                        className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 transition-colors ${
                          contributor ? "bg-muted/30" : ""
                        }`}
                      >
                        <input
                          type="checkbox"
                          aria-label={`${user.name} worked on this deployment`}
                          checked={Boolean(contributor)}
                          onChange={(event) =>
                            toggleContributor(user.id, event.target.checked)
                          }
                          className="h-4 w-4 cursor-pointer accent-[var(--primary)]"
                        />
                        <UserAvatar name={user.name} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {user.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {user.title} · {user.email}
                          </p>
                        </div>
                        <div className="w-32 shrink-0">
                          <Select
                            aria-label={`${user.name} deployment role`}
                            value={contributor?.role ?? "Developer"}
                            disabled={!contributor}
                            onChange={(event) =>
                              changeContributorRole(
                                user.id,
                                event.target.value as TeamRole,
                              )
                            }
                          >
                            {TEAM_ROLES.map((role) => (
                              <option key={role} value={role}>
                                {role}
                              </option>
                            ))}
                          </Select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {typeMeta.checklist.length > 0 && (
                <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/60 p-3 dark:border-amber-900/50 dark:bg-amber-950/20">
                  <div>
                    <Label>Pre-deployment checks</Label>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Required for a {typeMeta.label.toLowerCase()}. They are
                      recorded in the approval email.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    {typeMeta.checklist.map((check) => (
                      <label
                        key={check}
                        className="flex cursor-pointer items-start gap-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={confirmedChecks.includes(check)}
                          onChange={(event) =>
                            toggleCheck(check, event.target.checked)
                          }
                          className="mt-0.5 h-4 w-4 cursor-pointer accent-[var(--primary)]"
                        />
                        {check}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="request-devops">DevOps owner</Label>
                <Select
                  id="request-devops"
                  value={devOpsOwnerId}
                  onChange={(event) => {
                    const next = event.target.value;
                    setDevOpsOwnerId(next);
                    if (next && !approverIds.includes(next)) {
                      setApproverIds((current) => [...current, next]);
                    }
                  }}
                  required
                >
                  <option value="">Select DevOps engineer</option>
                  {(users ?? []).map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name} — {user.title}
                    </option>
                  ))}
                </Select>
                <p className="text-xs text-muted-foreground">
                  Owns the deployment on the day and is copied on the approval
                  email.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <Label>Approvers</Label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    At least one person must approve before this deployment is
                    allowed to run.
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  {(users ?? []).map((user) => {
                    const checked = approverIds.includes(user.id);
                    return (
                      <label
                        key={user.id}
                        className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors ${
                          checked ? "bg-muted/30" : ""
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) =>
                            toggleApprover(user.id, event.target.checked)
                          }
                          className="h-4 w-4 cursor-pointer accent-[var(--primary)]"
                        />
                        <UserAvatar name={user.name} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium">
                            {user.name}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {user.title} · {user.email}
                          </span>
                        </span>
                        {user.id === devOpsOwnerId && (
                          <Badge variant="info" className="text-[10px]">
                            DevOps owner
                          </Badge>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <Label>Also notify</Label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    These teammates receive the deployment details by email but
                    do not need to approve.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(users ?? []).map((user) => {
                    const checked = notifyUserIds.includes(user.id);
                    return (
                      <button
                        key={user.id}
                        type="button"
                        aria-pressed={checked}
                        onClick={() =>
                          toggleNotify(user.id, !checked)
                        }
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                          checked
                            ? "border-primary/40 bg-primary/10 text-primary"
                            : "text-muted-foreground hover:bg-accent"
                        }`}
                      >
                        <UserAvatar name={user.name} size="sm" />
                        {user.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
                <strong className="text-foreground">What happens next:</strong>{" "}
                the selected approvers and DevOps owner receive an email with the
                deployment type, technology areas, contributors, pre-deployment
                checks and your formatted details. Once approved, everyone who
                was notified gets a follow-up email with the decision.
              </div>

              {error && (
                <p role="alert" className="text-sm font-medium text-destructive">
                  {error}
                </p>
              )}
            </div>

            <SheetFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={createRequest.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createRequest.isPending}>
                {createRequest.isPending
                  ? "Sending request…"
                  : "Send for approval"}
              </Button>
            </SheetFooter>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}

function CheckIcon({ className = "" }: { className?: string }) {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
