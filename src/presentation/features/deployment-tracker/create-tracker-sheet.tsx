"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useCreateDeploymentTracker } from "@/application/hooks/use-deployment-trackers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetTitle,
} from "@/components/ui/sheet";
import { parseEmails } from "./utils";

interface CreateTrackerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateTrackerSheet({ open, onOpenChange }: CreateTrackerSheetProps) {
  const router = useRouter();
  const createTracker = useCreateDeploymentTracker();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [environment, setEnvironment] = useState("Staging");
  const [scheduledAt, setScheduledAt] = useState("");
  const [toEmails, setToEmails] = useState("");
  const [ccEmails, setCcEmails] = useState("");
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setName("");
    setDescription("");
    setEnvironment("Staging");
    setScheduledAt("");
    setToEmails("");
    setCcEmails("");
    setError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("A deployment name is required.");
      return;
    }
    if (!environment.trim()) {
      setError("An environment is required.");
      return;
    }

    const date = new Date(scheduledAt);
    if (!scheduledAt || Number.isNaN(date.getTime())) {
      setError("Pick a scheduled date and time.");
      return;
    }

    const recipients = [
      ...parseEmails(toEmails).map((email) => ({ email, type: "To" as const })),
      ...parseEmails(ccEmails).map((email) => ({ email, type: "Cc" as const })),
    ];

    try {
      const created = await createTracker.mutateAsync({
        name: name.trim(),
        description: description.trim() || null,
        environment: environment.trim(),
        scheduledAtUtc: date.toISOString(),
        recipients,
      });

      reset();
      onOpenChange(false);
      router.push(`/deployment-tracker/${created.id}`);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to create the deployment tracker.",
      );
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-lg p-0">
        <div className="border-b p-6">
          <SheetTitle>New deployment tracker</SheetTitle>
          <SheetDescription>
            Track one deployment and email every update to its recipients in a single
            thread.
          </SheetDescription>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-6">
            <div className="space-y-2">
              <Label htmlFor="tracker-name">Name</Label>
              <Input
                id="tracker-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Checkout release 1.2.3"
                autoFocus
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="tracker-description">Description</Label>
              <Textarea
                id="tracker-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What ships in this deployment?"
                rows={3}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="tracker-environment">Environment</Label>
                <Input
                  id="tracker-environment"
                  value={environment}
                  onChange={(event) => setEnvironment(event.target.value)}
                  placeholder="Production"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tracker-scheduled">Scheduled start</Label>
                <Input
                  id="tracker-scheduled"
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(event) => setScheduledAt(event.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="tracker-to">To recipients (optional)</Label>
              <Input
                id="tracker-to"
                value={toEmails}
                onChange={(event) => setToEmails(event.target.value)}
                placeholder="qa@example.com, lead@example.com"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="tracker-cc">Cc recipients (optional)</Label>
              <Input
                id="tracker-cc"
                value={ccEmails}
                onChange={(event) => setCcEmails(event.target.value)}
                placeholder="audit@example.com"
              />
            </div>

            <p className="text-xs text-muted-foreground">
              Leave both recipient fields empty to use the configured default recipients.
            </p>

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
              disabled={createTracker.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={createTracker.isPending}>
              {createTracker.isPending ? "Creating…" : "Create tracker"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
