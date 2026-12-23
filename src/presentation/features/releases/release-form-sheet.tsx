"use client";

import { useState, type FormEvent } from "react";
import { useCreateRelease } from "@/application/hooks/use-releases";
import { useCurrentUser } from "@/application/hooks/use-current-user";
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
import { Badge } from "@/components/ui/badge";
import { SERVICE_KIND_META } from "@/domain/constants";
import type {
  Deployment,
  Product,
  Release,
  Service,
} from "@/domain/types";

interface ReleaseFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product;
  services: Service[];
  releases: Release[];
  deployments: Deployment[];
  onSaved?: (release: Release) => void;
}

function nextVersion(releases: Release[]): string {
  const latest = [...releases]
    .filter((release) => /^\d+\.\d+\.\d+$/.test(release.version))
    .sort((a, b) => {
      const left = a.version.split(".").map(Number);
      const right = b.version.split(".").map(Number);
      for (let index = 0; index < 3; index += 1) {
        if (left[index] !== right[index]) return right[index] - left[index];
      }
      return 0;
    })[0];

  if (!latest) return "1.0.0";
  const [major, minor] = latest.version.split(".").map(Number);
  return `${major}.${minor + 1}.0`;
}

function latestServiceVersion(
  deployments: Deployment[],
  serviceId: string,
): string {
  const latest = deployments
    .filter((deployment) => deployment.serviceId === serviceId)
    .sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )[0];
  return latest?.version ?? "1.0.0";
}

export function ReleaseFormSheet({
  open,
  onOpenChange,
  product,
  services,
  releases,
  deployments,
  onSaved,
}: ReleaseFormSheetProps) {
  const createRelease = useCreateRelease();
  const { data: currentUser } = useCurrentUser();

  const [version, setVersion] = useState(() => nextVersion(releases));
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"Draft" | "Planned">("Draft");
  const [selected, setSelected] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(services.map((service) => [service.id, true])),
  );
  const [serviceVersions, setServiceVersions] = useState<Record<string, string>>(
    () =>
      Object.fromEntries(
        services.map((service) => [
          service.id,
          latestServiceVersion(deployments, service.id),
        ]),
      ),
  );
  const [error, setError] = useState<string | null>(null);

  const chosenServices = services.filter((service) => selected[service.id]);

  const toggleService = (serviceId: string, checked: boolean) => {
    setSelected((current) => ({ ...current, [serviceId]: checked }));
  };

  const changeServiceVersion = (serviceId: string, value: string) => {
    setServiceVersions((current) => ({ ...current, [serviceId]: value }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!version.trim()) {
      setError("Release version is required.");
      return;
    }
    if (!title.trim()) {
      setError("Release title is required.");
      return;
    }
    if (chosenServices.length === 0) {
      setError("Select at least one service for this release.");
      return;
    }
    if (chosenServices.some((service) => !serviceVersions[service.id]?.trim())) {
      setError("Every selected service needs a version.");
      return;
    }

    try {
      const saved = await createRelease.mutateAsync({
        productId: product.id,
        version: version.trim(),
        title: title.trim(),
        description: description.trim() || null,
        status,
        createdBy: currentUser?.id ?? "",
        items: chosenServices.map((service) => ({
          serviceId: service.id,
          version: serviceVersions[service.id].trim(),
        })),
      });

      onSaved?.(saved);
      onOpenChange(false);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to save the release.",
      );
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-xl p-0">
        <div className="flex items-start justify-between gap-4 border-b p-6">
          <div className="flex flex-col gap-1">
            <SheetTitle>New release for {product.name}</SheetTitle>
            <SheetDescription>
              A release records exactly which service versions ship together.
              Deployments then move each service version to an environment.
            </SheetDescription>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={() => onOpenChange(false)}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-6 overflow-y-auto p-6">
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
              <div className="space-y-2">
                <Label htmlFor="release-title">Release title</Label>
                <Input
                  id="release-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Faster order sync"
                  autoFocus
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="release-version">Version</Label>
                <Input
                  id="release-version"
                  value={version}
                  onChange={(event) => setVersion(event.target.value)}
                  placeholder="1.0.0"
                  className="font-mono"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="release-description">Description</Label>
              <Textarea
                id="release-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What changes for users in this release?"
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="release-status">Status</Label>
              <Select
                id="release-status"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as "Draft" | "Planned")
                }
              >
                <option value="Draft">Draft</option>
                <option value="Planned">Planned</option>
              </Select>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <Label>Services in this release</Label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Set the version each service contributes. Versions default
                    to the latest deployment.
                  </p>
                </div>
                <Badge variant="secondary">
                  {chosenServices.length}/{services.length}
                </Badge>
              </div>

              {services.length === 0 ? (
                <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
                  This product has no services yet. Add a service first.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {services.map((service) => {
                    const isSelected = Boolean(selected[service.id]);
                    const kindMeta = SERVICE_KIND_META[service.kind];
                    return (
                      <div
                        key={service.id}
                        className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 transition-colors ${
                          isSelected ? "bg-muted/30" : ""
                        }`}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Include ${service.name} in the release`}
                          checked={isSelected}
                          onChange={(event) =>
                            toggleService(service.id, event.target.checked)
                          }
                          className="h-4 w-4 cursor-pointer accent-[var(--primary)]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-medium">
                              {service.name}
                            </span>
                            <Badge variant={kindMeta.color} className="text-[10px]">
                              {kindMeta.label}
                            </Badge>
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {service.repositoryUrl ?? "No repository"}
                          </p>
                        </div>
                        <div className="w-28 shrink-0">
                          <Input
                            aria-label={`${service.name} version`}
                            value={serviceVersions[service.id] ?? ""}
                            disabled={!isSelected}
                            onChange={(event) =>
                              changeServiceVersion(service.id, event.target.value)
                            }
                            className="h-8 font-mono text-xs"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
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
              disabled={createRelease.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createRelease.isPending || services.length === 0}
            >
              {createRelease.isPending ? "Creating…" : "Create release"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}
