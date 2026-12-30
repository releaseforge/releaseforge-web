"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  useCreateDeploymentTracker,
  useDeploymentRecipientDefaults,
} from "@/application/hooks/use-deployment-trackers";
import { useProducts, useProductWithData } from "@/application/hooks/use-products";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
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
  initialName?: string;
  initialEnvironment?: string;
  initialProductId?: string;
}

export function CreateTrackerSheet({
  open,
  onOpenChange,
  initialName = "",
  initialEnvironment = "Staging",
  initialProductId = "",
}: CreateTrackerSheetProps) {
  const router = useRouter();
  const createTracker = useCreateDeploymentTracker();
  const { data: products } = useProducts();
  const {
    data: defaultRecipients,
    isPending: defaultsPending,
    isError: defaultsError,
  } = useDeploymentRecipientDefaults(open);

  const defaultsLoading = open && defaultsPending;
  const hasDefaultRecipients =
    (defaultRecipients?.to.length ?? 0) + (defaultRecipients?.cc.length ?? 0) > 0;
  const recipientsOptional = !defaultsLoading && hasDefaultRecipients;

  const [productId, setProductId] = useState(initialProductId);
  const [environmentId, setEnvironmentId] = useState("");
  const [releaseId, setReleaseId] = useState("");
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState("");
  const [environment, setEnvironment] = useState(initialEnvironment);

  const { data: selectedProductData } = useProductWithData(productId, {
    enabled: open && Boolean(productId),
  });
  const productEnvironments = selectedProductData?.environments ?? [];
  const productReleases = selectedProductData?.releases ?? [];
  const [scheduledAt, setScheduledAt] = useState("");
  const [toEmails, setToEmails] = useState("");
  const [ccEmails, setCcEmails] = useState("");
  const [error, setError] = useState<string | null>(null);

  const parsedTo = parseEmails(toEmails);
  const parsedCc = parseEmails(ccEmails);
  const hasEnteredRecipients = parsedTo.length + parsedCc.length > 0;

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
      ...parsedTo.map((email) => ({ email, type: "To" as const })),
      ...parsedCc.map((email) => ({ email, type: "Cc" as const })),
    ];

    if (recipients.length === 0) {
      if (defaultsPending) {
        setError("Still checking the default recipients. Try again in a moment.");
        return;
      }
      if (defaultsError || !hasDefaultRecipients) {
        setError(
          defaultsError
            ? "Default recipients could not be loaded. Enter at least one To or Cc recipient."
            : "Enter at least one To or Cc recipient. No default recipients are configured.",
        );
        return;
      }
    }

    try {
      const matchedEnv = productEnvironments.find(
        (e) => e.id === environmentId || e.name.toLowerCase() === environment.trim().toLowerCase(),
      );

      const created = await createTracker.mutateAsync({
        name: name.trim(),
        description: description.trim() || null,
        environment: environment.trim(),
        scheduledAtUtc: date.toISOString(),
        recipients,
        productId: productId || null,
        environmentId: matchedEnv?.id ?? (environmentId || null),
        releaseId: releaseId || null,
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
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="tracker-product">Product (optional)</Label>
                <Select
                  id="tracker-product"
                  value={productId}
                  onChange={(event) => {
                    const nextPid = event.target.value;
                    setProductId(nextPid);
                    setEnvironmentId("");
                    setReleaseId("");
                  }}
                >
                  <option value="">Standalone (no product)</option>
                  {(products ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="tracker-release">Release (optional)</Label>
                <Select
                  id="tracker-release"
                  value={releaseId}
                  disabled={!productId || productReleases.length === 0}
                  onChange={(event) => setReleaseId(event.target.value)}
                >
                  <option value="">
                    {!productId
                      ? "Select a product first"
                      : productReleases.length === 0
                        ? "No releases yet"
                        : "Select a release"}
                  </option>
                  {productReleases.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.version} — {r.title}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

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
                {productEnvironments.length > 0 ? (
                  <Select
                    id="tracker-environment"
                    value={
                      productEnvironments.find(
                        (e) =>
                          e.id === environmentId ||
                          e.name.toLowerCase() === environment.toLowerCase(),
                      )?.id ?? ""
                    }
                    onChange={(event) => {
                      const picked = productEnvironments.find(
                        (e) => e.id === event.target.value,
                      );
                      setEnvironmentId(event.target.value);
                      if (picked) setEnvironment(picked.name);
                    }}
                  >
                    <option value="">Select environment</option>
                    {productEnvironments.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <Input
                    id="tracker-environment"
                    value={environment}
                    onChange={(event) => setEnvironment(event.target.value)}
                    placeholder="Production"
                    required
                  />
                )}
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
              <Label htmlFor="tracker-to">
                To recipients{recipientsOptional ? " (optional)" : ""}
              </Label>
              <Input
                id="tracker-to"
                value={toEmails}
                onChange={(event) => setToEmails(event.target.value)}
                placeholder="qa@example.com, lead@example.com"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="tracker-cc">
                Cc recipients{recipientsOptional ? " (optional)" : ""}
              </Label>
              <Input
                id="tracker-cc"
                value={ccEmails}
                onChange={(event) => setCcEmails(event.target.value)}
                placeholder="audit@example.com"
              />
            </div>

            <p className="text-xs text-muted-foreground">
              {defaultsLoading
                ? "Checking for configured default recipients…"
                : hasDefaultRecipients
                  ? "Leave both recipient fields empty to use the configured default recipients."
                  : defaultsError
                    ? "Default recipients could not be loaded; enter at least one To or Cc recipient."
                    : "At least one To or Cc recipient is required because no default recipients are configured."}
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
            <Button
              type="submit"
              disabled={
                createTracker.isPending ||
                (defaultsLoading && !hasEnteredRecipients)
              }
            >
              {createTracker.isPending ? "Creating…" : "Create tracker"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
