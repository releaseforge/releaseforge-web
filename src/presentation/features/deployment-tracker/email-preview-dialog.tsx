"use client";

import { useState } from "react";
import { useTrackerEmailPreview } from "@/application/hooks/use-deployment-trackers";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import type { TrackerUpdate } from "@/domain/types";

interface EmailPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trackerId: string;
  updates: TrackerUpdate[];
}

export function EmailPreviewDialog({
  open,
  onOpenChange,
  trackerId,
  updates,
}: EmailPreviewDialogProps) {
  const [seq, setSeq] = useState("");

  const selectedSeq = seq === "" ? undefined : Number(seq);
  const preview = useTrackerEmailPreview(trackerId, selectedSeq, open);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Email preview</DialogTitle>
          <DialogDescription>
            Rendered with the same builder the outbox worker uses.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Mail to preview"
              value={seq}
              onChange={(event) => setSeq(event.target.value)}
              className="w-full sm:w-64"
            >
              <option value="">Next mail (opening or closing)</option>
              {updates.map((update) => (
                <option key={update.id} value={String(update.seq)}>
                  Update #{update.seq}: {update.summary}
                </option>
              ))}
            </Select>
            {preview.data && (
              <span className="text-xs text-muted-foreground">
                {preview.data.kind} · {preview.data.subject}
              </span>
            )}
          </div>

          {preview.isLoading && (
            <div className="flex h-[28rem] items-center justify-center rounded-md border text-sm text-muted-foreground">
              Loading preview…
            </div>
          )}

          {preview.error && (
            <p role="alert" className="text-sm text-destructive">
              Could not load the preview: {preview.error.message}
            </p>
          )}

          {preview.data && (
            <>
              <dl className="grid gap-2 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">Subject</dt>
                  <dd className="mt-0.5 font-medium">{preview.data.subject}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">In-Reply-To</dt>
                  <dd className="mt-0.5 break-all font-mono">
                    {preview.data.inReplyTo ?? "— (thread root or reminder)"}
                  </dd>
                </div>
              </dl>
              <iframe
                title="Email preview"
                srcDoc={preview.data.htmlBody}
                sandbox=""
                className="h-[28rem] w-full rounded-md border bg-white"
              />
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
