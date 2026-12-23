"use client";

import { useState, type FormEvent } from "react";
import { useEditTrackerUpdate } from "@/application/hooks/use-deployment-trackers";
import { isApiError } from "@/data/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import type { TrackerUpdate } from "@/domain/types";

interface EditUpdateSheetProps {
  update: TrackerUpdate | null;
  onOpenChange: (open: boolean) => void;
}

export function EditUpdateSheet({ update, onOpenChange }: EditUpdateSheetProps) {
  const editUpdate = useEditTrackerUpdate();
  const [summary, setSummary] = useState(update?.summary ?? "");
  const [detailsHtml, setDetailsHtml] = useState(update?.detailsHtml ?? "");
  const [notes, setNotes] = useState(update?.notes ?? "");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!update) return;
    setError(null);

    if (!summary.trim()) {
      setError("A summary is required.");
      return;
    }

    try {
      await editUpdate.mutateAsync({
        updateId: update.id,
        body: {
          summary: summary.trim(),
          detailsHtml: isRichTextEmpty(detailsHtml)
            ? null
            : sanitizeHtml(detailsHtml),
          notes: notes.trim() || null,
          rowVersion: update.rowVersion,
        },
      });
      onOpenChange(false);
    } catch (submitError) {
      if (isApiError(submitError, 409)) {
        setError(
          "This was changed by someone else. The latest version was reloaded; close and reopen the update to review it.",
        );
        return;
      }
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to save the update.",
      );
    }
  };

  return (
    <Sheet open={update !== null} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-2xl p-0">
        <div className="border-b p-6">
          <SheetTitle>Edit update #{update?.seq}</SheetTitle>
          <SheetDescription>
            The previous text is kept as an older version. By default no email is sent
            for an edit.
          </SheetDescription>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="edit-summary">Summary</Label>
                <span className="text-xs text-muted-foreground">
                  {summary.length}/150
                </span>
              </div>
              <Input
                id="edit-summary"
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
                maxLength={150}
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Details</Label>
              <RichTextEditor
                value={detailsHtml}
                onChange={setDetailsHtml}
                ariaLabel="Update details"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-notes">Notes</Label>
              <Textarea
                id="edit-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={2}
              />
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
              disabled={editUpdate.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={editUpdate.isPending}>
              {editUpdate.isPending ? "Saving…" : "Save update"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
