"use client";

import { useState, type FormEvent } from "react";
import { useCreateService, useUpdateService } from "@/application/hooks/use-services";
import { useUsers } from "@/application/hooks/use-users";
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
import { Skeleton } from "@/presentation/components/shared/skeleton";
import { UserAvatar } from "@/presentation/components/shared/user-avatar";
import { SERVICE_KIND_META, TEAM_ROLES } from "@/domain/constants";
import type {
  Product,
  Service,
  ServiceKind,
  TeamMember,
  TeamRole,
} from "@/domain/types";
import type { ServiceInput } from "@/data/repositories/service-repository";

const SERVICE_KINDS = Object.keys(SERVICE_KIND_META) as ServiceKind[];

interface ServiceFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product;
  service?: Service | null;
  onSaved?: (service: Service) => void;
}

export function ServiceFormSheet({
  open,
  onOpenChange,
  product,
  service,
  onSaved,
}: ServiceFormSheetProps) {
  const isEditing = Boolean(service);
  const { data: users, isLoading: usersLoading } = useUsers();
  const createService = useCreateService();
  const updateService = useUpdateService();

  const [name, setName] = useState(service?.name ?? "");
  const [kind, setKind] = useState<ServiceKind>(service?.kind ?? "Api");
  const [description, setDescription] = useState(service?.description ?? "");
  const [repositoryUrl, setRepositoryUrl] = useState(service?.repositoryUrl ?? "");
  const [defaultBranch, setDefaultBranch] = useState(service?.defaultBranch ?? "main");
  const [path, setPath] = useState(service?.path ?? "");
  const [ownerOverride, setOwnerOverride] = useState(service?.devOpsOwnerId ?? "");
  const [members, setMembers] = useState<TeamMember[]>(service?.members ?? []);
  const [setupDefaults, setSetupDefaults] = useState(!service);
  const [error, setError] = useState<string | null>(null);

  const isSaving = createService.isPending || updateService.isPending;
  const effectiveOwnerId = ownerOverride || null;

  const toggleMember = (userId: string, checked: boolean) => {
    setMembers((current) => {
      if (!checked) {
        return current.filter((member) => member.userId !== userId);
      }
      if (current.some((member) => member.userId === userId)) return current;
      return [
        ...current,
        {
          userId,
          role: userId === effectiveOwnerId ? "DevOps" : "Developer",
        },
      ];
    });
  };

  const changeMemberRole = (userId: string, role: TeamRole) => {
    setMembers((current) =>
      current.map((member) =>
        member.userId === userId ? { ...member, role } : member,
      ),
    );
  };

  const changeOwnerOverride = (userId: string) => {
    setOwnerOverride(userId);
    if (!userId) return;
    setMembers((current) => {
      const exists = current.some((member) => member.userId === userId);
      if (exists) {
        return current.map((member) =>
          member.userId === userId ? { ...member, role: "DevOps" } : member,
        );
      }
      return [...current, { userId, role: "DevOps" }];
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Service name is required.");
      return;
    }
    if (
      repositoryUrl.trim() &&
      !/^https?:\/\/\S+$/i.test(repositoryUrl.trim())
    ) {
      setError("Repository URL must start with http:// or https://.");
      return;
    }

    const normalizedMembers = effectiveOwnerId
      ? members.some((member) => member.userId === effectiveOwnerId)
        ? members.map((member) =>
            member.userId === effectiveOwnerId
              ? { ...member, role: "DevOps" as const }
              : member,
          )
        : [...members, { userId: effectiveOwnerId, role: "DevOps" as const }]
      : members;

    const input: ServiceInput = {
      productId: product.id,
      name: name.trim(),
      description: description.trim() || null,
      kind,
      repositoryUrl: repositoryUrl.trim() || null,
      defaultBranch: defaultBranch.trim() || null,
      path: path.trim() || null,
      devOpsOwnerId: effectiveOwnerId,
      members: normalizedMembers,
      setupDefaults,
    };

    try {
      const saved = service
        ? await updateService.mutateAsync({ id: service.id, input })
        : await createService.mutateAsync(input);

      if (saved) onSaved?.(saved);
      onOpenChange(false);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to save the service.",
      );
    }
  };

  const selectedKind = SERVICE_KIND_META[kind];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-xl p-0">
        <div className="flex items-start justify-between gap-4 border-b p-6">
          <div className="flex flex-col gap-1">
            <SheetTitle>
              {isEditing ? "Edit service" : "Add a service"}
            </SheetTitle>
            <SheetDescription>
              A service is one deployable unit of {product.name} — its own repo,
              pipeline and release cadence.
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
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_11rem]">
              <div className="space-y-2">
                <Label htmlFor="service-name">Service name</Label>
                <Input
                  id="service-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. ironfleet-api"
                  autoFocus
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="service-kind">Type</Label>
                <Select
                  id="service-kind"
                  value={kind}
                  onChange={(event) => setKind(event.target.value as ServiceKind)}
                >
                  {SERVICE_KINDS.map((option) => (
                    <option key={option} value={option}>
                      {SERVICE_KIND_META[option].label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <p className="-mt-3 text-xs text-muted-foreground">
              {selectedKind.description}
            </p>

            <div className="space-y-2">
              <Label htmlFor="service-description">Description</Label>
              <Textarea
                id="service-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What does this service own?"
                rows={2}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="service-repo">Repository URL</Label>
                <Input
                  id="service-repo"
                  value={repositoryUrl}
                  onChange={(event) => setRepositoryUrl(event.target.value)}
                  placeholder="https://github.com/org/ironfleet-api"
                  inputMode="url"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="service-branch">Default branch</Label>
                <Input
                  id="service-branch"
                  value={defaultBranch}
                  onChange={(event) => setDefaultBranch(event.target.value)}
                  placeholder="main"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="service-path">Path in repo (monorepo)</Label>
                <Input
                  id="service-path"
                  value={path}
                  onChange={(event) => setPath(event.target.value)}
                  placeholder="services/api"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="service-devops">Service DevOps owner</Label>
              <Select
                id="service-devops"
                value={ownerOverride}
                onChange={(event) => changeOwnerOverride(event.target.value)}
              >
                <option value="">Use product lead</option>
                {(users ?? []).map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name} — {user.title}
                  </option>
                ))}
              </Select>
              <p className="text-xs text-muted-foreground">
                Override the product lead when this service has a different
                owner.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <Label>Service team</Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  People who work on this service. Product team members keep
                  access automatically.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                {usersLoading &&
                  Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-16 rounded-lg" />
                  ))}

                {!usersLoading &&
                  (users ?? []).map((user) => {
                    const member = members.find(
                      (item) => item.userId === user.id,
                    );
                    const isOwner = user.id === effectiveOwnerId;
                    const isProductMember = product.members.some(
                      (item) => item.userId === user.id,
                    );

                    return (
                      <div
                        key={user.id}
                        className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 transition-colors ${
                          member ? "bg-muted/30" : ""
                        }`}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Add ${user.name} to the service team`}
                          checked={Boolean(member)}
                          disabled={isOwner}
                          onChange={(event) =>
                            toggleMember(user.id, event.target.checked)
                          }
                          className="h-4 w-4 cursor-pointer accent-[var(--primary)] disabled:cursor-not-allowed"
                        />
                        <UserAvatar name={user.name} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-medium">{user.name}</span>
                            {isOwner && (
                              <Badge variant="info" className="text-[10px]">
                                DevOps owner
                              </Badge>
                            )}
                            {isProductMember && !isOwner && (
                              <Badge variant="secondary" className="text-[10px]">
                                Product team
                              </Badge>
                            )}
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {user.title} · {user.email}
                          </p>
                        </div>
                        <div className="w-32 shrink-0">
                          <Select
                            aria-label={`${user.name} service role`}
                            value={member?.role ?? "Developer"}
                            disabled={!member}
                            onChange={(event) =>
                              changeMemberRole(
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

            {!isEditing && (
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border bg-muted/30 p-3">
                <input
                  type="checkbox"
                  checked={setupDefaults}
                  onChange={(event) => setSetupDefaults(event.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
                />
                <span className="text-sm">
                  <span className="font-medium">Create default pipeline</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Adds a CI/CD build &amp; deploy pipeline for this service.
                  </span>
                </span>
              </label>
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
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving
                ? "Saving…"
                : isEditing
                  ? "Save changes"
                  : "Add service"}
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
