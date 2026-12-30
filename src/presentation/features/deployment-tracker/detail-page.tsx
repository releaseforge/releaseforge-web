"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  useAddTrackerRecipient,
  useCloseDeploymentTracker,
  useDeploymentTracker,
  useRemoveTrackerRecipient,
  useStartDeploymentTracker,
} from "@/application/hooks/use-deployment-trackers";
import { useSessionUser } from "@/application/hooks/use-current-user";
import { useProducts } from "@/application/hooks/use-products";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/presentation/components/shared/skeleton";
import { Badge } from "@/components/ui/badge";
import { sanitizeHtml } from "@/lib/html";
import type { TrackerRecipientType, TrackerStatus, TrackerUpdate } from "@/domain/types";
import { AddUpdateSheet } from "./add-update-sheet";
import { EditUpdateSheet } from "./edit-update-sheet";
import { EmailPreviewDialog } from "./email-preview-dialog";
import { TrackerStatusBadge, UpdateStatusBadge } from "./tracker-status-badge";
import {
  authorRoleFor,
  canContributeToTrackers,
  canEditUpdate,
  canManageTrackers,
  downloadAttachment,
  formatBytes,
  formatUtc,
} from "./utils";

const CLOSE_STATUSES: { value: TrackerStatus; label: string }[] = [
  { value: "Success", label: "Success" },
  { value: "Failed", label: "Failed" },
  { value: "RolledBack", label: "Rolled back" },
];

export default function DeploymentTrackerDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";

  const { data: tracker, isLoading, error } = useDeploymentTracker(id);
  const { data: products } = useProducts();
  const linkedProduct = tracker?.productId
    ? products?.find((p) => p.id === tracker.productId)
    : undefined;
  const { data: session } = useSessionUser();
  const roles = session?.roles;
  const userId = session?.userId;

  const startTracker = useStartDeploymentTracker();
  const closeTracker = useCloseDeploymentTracker();
  const addRecipient = useAddTrackerRecipient();
  const removeRecipient = useRemoveTrackerRecipient();

  const [addOpen, setAddOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [editing, setEditing] = useState<TrackerUpdate | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [closeStatus, setCloseStatus] = useState<TrackerStatus>("Success");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [recipientType, setRecipientType] = useState<TrackerRecipientType>("To");
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-6xl p-4 py-8 sm:p-8">
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  if (error || !tracker) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 py-8 sm:p-8">
        <Link href="/deployment-tracker" className="text-sm text-primary hover:underline">
          ← Back to deployments
        </Link>
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          {error ? `Could not load the deployment: ${error.message}` : "Deployment not found."}
        </div>
      </div>
    );
  }

  const isManager = canManageTrackers(roles);
  const isContributor = canContributeToTrackers(roles);
  const isEnded =
    tracker.status === "Success" ||
    tracker.status === "Failed" ||
    tracker.status === "RolledBack";

  const toggleExpanded = (updateId: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(updateId)) next.delete(updateId);
      else next.add(updateId);
      return next;
    });
  };

  const runAction = async (action: () => Promise<unknown>) => {
    setActionError(null);
    setBusy(true);
    try {
      await action();
    } catch (actionFailure) {
      setActionError(
        actionFailure instanceof Error
          ? actionFailure.message
          : "The action failed.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleAddRecipient = async () => {
    if (!recipientEmail.trim()) {
      setActionError("Enter an email address.");
      return;
    }
    await runAction(async () => {
      await addRecipient.mutateAsync({
        id,
        email: recipientEmail.trim(),
        type: recipientType,
      });
      setRecipientEmail("");
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 py-8 sm:p-8">
      <div>
        <Link
          href="/deployment-tracker"
          className="text-sm text-primary hover:underline"
        >
          ← Back to deployments
        </Link>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-2xl">{tracker.name}</CardTitle>
                {linkedProduct && (
                  <Link
                    href={`/products/${linkedProduct.id}`}
                    className="inline-flex items-center rounded-md bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/15"
                  >
                    {linkedProduct.name}
                  </Link>
                )}
                <TrackerStatusBadge status={tracker.status} />
              </div>
              {tracker.description && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {tracker.description}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isManager && tracker.status === "Scheduled" && (
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => runAction(() => startTracker.mutateAsync(id))}
                >
                  Start deployment
                </Button>
              )}

              {isManager && tracker.status === "InProgress" && (
                <>
                  <Select
                    aria-label="Closing status"
                    value={closeStatus}
                    onChange={(event) =>
                      setCloseStatus(event.target.value as TrackerStatus)
                    }
                    className="h-8 w-36 text-xs"
                  >
                    {CLOSE_STATUSES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </Select>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={busy}
                    onClick={() =>
                      runAction(() =>
                        closeTracker.mutateAsync({ id, status: closeStatus }),
                      )
                    }
                  >
                    Close deployment
                  </Button>
                </>
              )}

              {isContributor && tracker.status === "InProgress" && (
                <Button size="sm" variant="outline" onClick={() => setAddOpen(true)}>
                  Add update
                </Button>
              )}

              <Button size="sm" variant="outline" onClick={() => setPreviewOpen(true)}>
                Email preview
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <dl className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border bg-muted/20 px-3 py-2">
              <dt className="text-muted-foreground">Environment</dt>
              <dd className="mt-0.5 text-sm font-medium">{tracker.environment}</dd>
            </div>
            <div className="rounded-lg border bg-muted/20 px-3 py-2">
              <dt className="text-muted-foreground">Scheduled</dt>
              <dd className="mt-0.5 text-sm font-medium">
                {formatUtc(tracker.scheduledAtUtc)}
              </dd>
            </div>
            <div className="rounded-lg border bg-muted/20 px-3 py-2">
              <dt className="text-muted-foreground">Started</dt>
              <dd className="mt-0.5 text-sm font-medium">
                {formatUtc(tracker.startedAtUtc)}
              </dd>
            </div>
            <div className="rounded-lg border bg-muted/20 px-3 py-2">
              <dt className="text-muted-foreground">Ended</dt>
              <dd className="mt-0.5 text-sm font-medium">
                {formatUtc(tracker.endedAtUtc)}
              </dd>
            </div>
          </dl>

          {actionError && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {actionError}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recipients</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {tracker.recipients.length === 0 && (
              <p className="text-sm text-muted-foreground">No recipients yet.</p>
            )}
            {tracker.recipients.map((recipient) => (
              <span
                key={recipient.id}
                className="inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs"
              >
                <Badge variant={recipient.type === "To" ? "info" : "secondary"} className="text-[10px]">
                  {recipient.type}
                </Badge>
                <span className="font-medium">{recipient.email}</span>
                {isManager && !isEnded && tracker.recipients.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${recipient.email}`}
                    title="Remove recipient"
                    disabled={busy}
                    onClick={() =>
                      runAction(() =>
                        removeRecipient.mutateAsync({
                          id,
                          recipientId: recipient.id,
                        }),
                      )
                    }
                    className="cursor-pointer text-muted-foreground hover:text-destructive"
                  >
                    ×
                  </button>
                )}
              </span>
            ))}
          </div>

          {isManager && !isEnded && (
            <div className="flex flex-wrap items-center gap-2">
              <Input
                aria-label="New recipient email"
                type="email"
                value={recipientEmail}
                onChange={(event) => setRecipientEmail(event.target.value)}
                placeholder="person@example.com"
                className="w-full sm:w-64"
              />
              <Select
                aria-label="Recipient type"
                value={recipientType}
                onChange={(event) =>
                  setRecipientType(event.target.value as TrackerRecipientType)
                }
                className="w-24"
              >
                <option value="To">To</option>
                <option value="Cc">Cc</option>
              </Select>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy || !recipientEmail.trim()}
                onClick={handleAddRecipient}
              >
                Add recipient
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Updates</CardTitle>
            <span className="text-xs text-muted-foreground">
              Refreshes every few seconds
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {tracker.updates.length === 0 ? (
            <p className="p-6 pt-0 text-sm text-muted-foreground">
              No updates yet. Start the deployment to open the thread.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-y bg-muted/30 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Ref</th>
                    <th className="px-3 py-2">Time (UTC)</th>
                    <th className="px-3 py-2">Updated by</th>
                    <th className="px-3 py-2">Component</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Summary</th>
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {tracker.updates.map((update) => {
                    const isOpen = expanded.has(update.id);
                    const canEdit = canEditUpdate(roles, userId, update.updatedById);
                    return (
                      <UpdateRows
                        key={update.id}
                        update={update}
                        isOpen={isOpen}
                        canEdit={canEdit}
                        onToggle={() => toggleExpanded(update.id)}
                        onEdit={() => setEditing(update)}
                        onDownloadError={setActionError}
                      />
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <AddUpdateSheet
        open={addOpen}
        onOpenChange={setAddOpen}
        trackerId={id}
        authorRole={authorRoleFor(roles)}
      />

      {editing && (
        <EditUpdateSheet
          key={`${editing.id}-${editing.version}`}
          update={editing}
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
        />
      )}

      <EmailPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        trackerId={id}
        updates={tracker.updates}
      />
    </div>
  );
}

function UpdateRows({
  update,
  isOpen,
  canEdit,
  onToggle,
  onEdit,
  onDownloadError,
}: {
  update: TrackerUpdate;
  isOpen: boolean;
  canEdit: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDownloadError: (message: string) => void;
}) {
  return (
    <>
      <tr id={`update-${update.seq}`} className="border-b align-top">
        <td className="px-3 py-3 font-semibold">
          #{update.seq}
          {update.version > 1 && (
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              (edited v{update.version})
            </span>
          )}
        </td>
        <td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground">
          {formatUtc(update.timeUtc)}
        </td>
        <td className="px-3 py-3">
          <div className="font-medium">{update.updatedBy}</div>
          <div className="text-xs text-muted-foreground">{update.updatedByRole}</div>
        </td>
        <td className="px-3 py-3">{update.component ?? "—"}</td>
        <td className="px-3 py-3">
          <UpdateStatusBadge status={update.status} />
        </td>
        <td className="min-w-[14rem] px-3 py-3">{update.summary}</td>
        <td className="whitespace-nowrap px-3 py-3 text-right">
          <div className="inline-flex items-center gap-1">
            {canEdit && (
              <Button type="button" size="sm" variant="ghost" onClick={onEdit}>
                Edit
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-expanded={isOpen}
              onClick={onToggle}
            >
              {isOpen ? "Hide" : "Details"}
            </Button>
          </div>
        </td>
      </tr>

      {isOpen && (
        <tr className="border-b bg-muted/20">
          <td colSpan={7} className="px-4 py-4">
            <div className="flex flex-col gap-3 text-sm">
              {update.detailsHtml ? (
                <div
                  className="rich-text-content rounded-md border bg-background p-3"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(update.detailsHtml) }}
                />
              ) : (
                <p className="text-muted-foreground">No rich details were recorded.</p>
              )}

              {update.notes && (
                <div className="rounded-md border border-l-2 bg-background p-2 whitespace-pre-wrap">
                  {update.notes}
                </div>
              )}

              {update.attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {update.attachments.map((attachment) => (
                    <button
                      key={attachment.id}
                      type="button"
                      onClick={() =>
                        downloadAttachment(attachment.contentUrl, attachment.fileName).catch(
                          (downloadFailure) =>
                            onDownloadError(
                              downloadFailure instanceof Error
                                ? downloadFailure.message
                                : "Could not download the attachment.",
                            ),
                        )
                      }
                      className="inline-flex cursor-pointer flex-col items-start rounded-md border bg-background px-3 py-2 text-left text-xs transition-colors hover:border-primary/40"
                    >
                      <span className="font-semibold">{attachment.fileName}</span>
                      <span className="text-muted-foreground">
                        {formatBytes(attachment.sizeBytes)}
                        {attachment.description ? ` · ${attachment.description}` : ""}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
