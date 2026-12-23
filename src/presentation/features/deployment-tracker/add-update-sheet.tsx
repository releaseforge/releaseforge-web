"use client";

import { useState, type FormEvent } from "react";
import { useAddTrackerUpdate } from "@/application/hooks/use-deployment-trackers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { RichTextEditor } from "@/components/editor/rich-text-editor";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetTitle,
} from "@/components/ui/sheet";
import { isRichTextEmpty, sanitizeHtml } from "@/lib/html";
import type { TrackerUpdateStatus } from "@/domain/types";
import {
  formatBytes,
  MAX_ATTACHMENTS,
  MAX_ATTACHMENT_BYTES,
} from "./utils";

const UPDATE_STATUSES: { value: TrackerUpdateStatus; label: string }[] = [
  { value: "InProgress", label: "In progress" },
  { value: "Done", label: "Done" },
  { value: "Verified", label: "Verified" },
  { value: "Issue", label: "Issue" },
  { value: "Blocked", label: "Blocked" },
];

interface PickedFile {
  file: File;
  description: string;
}

interface AddUpdateSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trackerId: string;
  authorRole: string;
}

export function AddUpdateSheet({
  open,
  onOpenChange,
  trackerId,
  authorRole,
}: AddUpdateSheetProps) {
  const addUpdate = useAddTrackerUpdate();

  const [component, setComponent] = useState("");
  const [status, setStatus] = useState<TrackerUpdateStatus>("InProgress");
  const [summary, setSummary] = useState("");
  const [detailsHtml, setDetailsHtml] = useState("");
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setComponent("");
    setStatus("InProgress");
    setSummary("");
    setDetailsHtml("");
    setNotes("");
    setFiles([]);
    setPreview(false);
    setError(null);
  };

  const handleFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (selected.length === 0) return;

    const tooBig = selected.find((file) => file.size > MAX_ATTACHMENT_BYTES);
    if (tooBig) {
      setError(`${tooBig.name} is larger than 5 MB.`);
      return;
    }

    if (files.length + selected.length > MAX_ATTACHMENTS) {
      setError(`An update can carry at most ${MAX_ATTACHMENTS} files.`);
      return;
    }

    setFiles((current) => [
      ...current,
      ...selected.map((file) => ({ file, description: "" })),
    ]);
  };

  const removeFile = (index: number) => {
    setFiles((current) => current.filter((_, i) => i !== index));
  };

  const setFileDescription = (index: number, description: string) => {
    setFiles((current) =>
      current.map((item, i) => (i === index ? { ...item, description } : item)),
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!summary.trim()) {
      setError("A summary is required.");
      return;
    }
    if (summary.trim().length > 150) {
      setError("The summary must be 150 characters or less.");
      return;
    }

    const form = new FormData();
    form.append("UpdatedByRole", authorRole);
    form.append("Status", status);
    if (component.trim()) form.append("Component", component.trim());
    form.append("Summary", summary.trim());
    if (!isRichTextEmpty(detailsHtml)) {
      form.append("DetailsHtml", sanitizeHtml(detailsHtml));
    }
    if (notes.trim()) form.append("Notes", notes.trim());
    for (const item of files) {
      form.append("Files", item.file, item.file.name);
      form.append("FileDescriptions", item.description.trim());
    }

    try {
      await addUpdate.mutateAsync({ id: trackerId, form });
      reset();
      onOpenChange(false);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to post the update.",
      );
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-2xl p-0">
        <div className="border-b p-6">
          <SheetTitle>Add update</SheetTitle>
          <SheetDescription>
            Post a timestamped update. It is emailed to every recipient in the
            deployment thread.
          </SheetDescription>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-6">
            {preview ? (
              <div className="space-y-4 rounded-lg border bg-muted/20 p-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Preview
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="rounded-full border bg-background px-2 py-0.5 text-xs font-medium">
                      {UPDATE_STATUSES.find((item) => item.value === status)?.label ?? status}
                    </span>
                    {component.trim() && (
                      <span className="rounded-full border bg-background px-2 py-0.5 text-xs font-medium">
                        {component.trim()}
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground">
                      as {authorRole}
                    </span>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Summary
                  </p>
                  <p className="mt-1 text-sm font-medium">{summary.trim() || "—"}</p>
                </div>

                {!isRichTextEmpty(detailsHtml) && (
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Details
                    </p>
                    <div
                      className="rich-text-content mt-1 rounded-md border bg-background p-3 text-sm"
                      dangerouslySetInnerHTML={{ __html: sanitizeHtml(detailsHtml) }}
                    />
                  </div>
                )}

                {notes.trim() && (
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Notes
                    </p>
                    <p className="mt-1 whitespace-pre-wrap rounded-md border border-l-2 bg-background p-2 text-sm">
                      {notes.trim()}
                    </p>
                  </div>
                )}

                {files.length > 0 && (
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Attachments
                    </p>
                    <ul className="mt-1 flex flex-col gap-1 text-sm">
                      {files.map((item, index) => (
                        <li key={`${item.file.name}-${index}`}>
                          <span className="font-medium">{item.file.name}</span>{" "}
                          <span className="text-muted-foreground">
                            ({formatBytes(item.file.size)})
                          </span>
                          {item.description.trim() && (
                            <span className="text-muted-foreground">
                              {" "}
                              — {item.description.trim()}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="update-component">Component</Label>
                    <Input
                      id="update-component"
                      value={component}
                      onChange={(event) => setComponent(event.target.value)}
                      placeholder="e.g. checkout-api"
                      maxLength={100}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="update-status">Status</Label>
                    <Select
                      id="update-status"
                      value={status}
                      onChange={(event) =>
                        setStatus(event.target.value as TrackerUpdateStatus)
                      }
                    >
                      {UPDATE_STATUSES.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="update-summary">Summary</Label>
                    <span
                      className={`text-xs ${
                        summary.length > 150
                          ? "font-medium text-destructive"
                          : "text-muted-foreground"
                      }`}
                    >
                      {summary.length}/150
                    </span>
                  </div>
                  <Input
                    id="update-summary"
                    value={summary}
                    onChange={(event) => setSummary(event.target.value)}
                    placeholder="Short headline shown in the mail table"
                    maxLength={150}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label>Details</Label>
                  <RichTextEditor
                    value={detailsHtml}
                    onChange={setDetailsHtml}
                    placeholder="What changed? Add details for the email."
                    ariaLabel="Update details"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="update-notes">Notes</Label>
                  <Textarea
                    id="update-notes"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Optional plain-text note"
                    rows={2}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="update-files">Attachments</Label>
                    <span className="text-xs text-muted-foreground">
                      {files.length}/{MAX_ATTACHMENTS} files · 5 MB max each
                    </span>
                  </div>
                  <Input
                    id="update-files"
                    type="file"
                    multiple
                    onChange={handleFiles}
                    disabled={files.length >= MAX_ATTACHMENTS}
                  />

                  {files.length > 0 && (
                    <div className="flex flex-col gap-2">
                      {files.map((item, index) => (
                        <div
                          key={`${item.file.name}-${index}`}
                          className="flex flex-wrap items-center gap-2 rounded-md border p-2"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">
                              {item.file.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatBytes(item.file.size)}
                            </p>
                          </div>
                          <Input
                            aria-label={`Description for ${item.file.name}`}
                            value={item.description}
                            onChange={(event) =>
                              setFileDescription(index, event.target.value)
                            }
                            placeholder="Description (optional)"
                            className="w-full sm:w-56"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeFile(index)}
                          >
                            Remove
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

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
              disabled={addUpdate.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPreview((current) => !current)}
              disabled={addUpdate.isPending}
            >
              {preview ? "Back to edit" : "Preview"}
            </Button>
            <Button
              type="submit"
              disabled={addUpdate.isPending || !summary.trim()}
            >
              {addUpdate.isPending ? "Posting…" : "Post update"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
