"use client";

import { useState, type FormEvent } from "react";
import { useCreateProduct, useUpdateProduct } from "@/application/hooks/use-products";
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
import { TEAM_ROLES } from "@/domain/constants";
import type { Product, TeamMember, TeamRole } from "@/domain/types";
import type { ProductInput } from "@/data/repositories/product-repository";

interface ProductFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product?: Product | null;
  onSaved?: (product: Product) => void;
}

export function ProductFormSheet({
  open,
  onOpenChange,
  product,
  onSaved,
}: ProductFormSheetProps) {
  const isEditing = Boolean(product);
  const { data: users, isLoading: usersLoading } = useUsers();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();

  const [name, setName] = useState(product?.name ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [devOpsOwnerId, setDevOpsOwnerId] = useState(product?.devOpsOwnerId ?? "");
  const [members, setMembers] = useState<TeamMember[]>(product?.members ?? []);
  const [setupDefaults, setSetupDefaults] = useState(!product);
  const [error, setError] = useState<string | null>(null);

  const isSaving = createProduct.isPending || updateProduct.isPending;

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
          role: userId === devOpsOwnerId ? "DevOps" : "Developer",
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

  const changeDevOpsOwner = (userId: string) => {
    setDevOpsOwnerId(userId);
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
      setError("Product name is required.");
      return;
    }
    if (!devOpsOwnerId) {
      setError("Select one product-level DevOps lead.");
      return;
    }
    if (members.filter((member) => member.userId !== devOpsOwnerId).length === 0) {
      setError("Assign at least one additional team member.");
      return;
    }

    const normalizedMembers = members.some(
      (member) => member.userId === devOpsOwnerId,
    )
      ? members.map((member) =>
          member.userId === devOpsOwnerId
            ? { ...member, role: "DevOps" as const }
            : member,
        )
      : [...members, { userId: devOpsOwnerId, role: "DevOps" as const }];

    const input: ProductInput = {
      name: name.trim(),
      description: description.trim() || null,
      devOpsOwnerId,
      members: normalizedMembers,
      setupDefaults,
    };

    try {
      const saved = product
        ? await updateProduct.mutateAsync({ id: product.id, input })
        : await createProduct.mutateAsync(input);

      if (saved) onSaved?.(saved);
      onOpenChange(false);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to save the product.",
      );
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-xl p-0">
        <div className="flex items-start justify-between gap-4 border-b p-6">
          <div className="flex flex-col gap-1">
            <SheetTitle>
              {isEditing ? "Edit product" : "Create a new product"}
            </SheetTitle>
            <SheetDescription>
              {isEditing
                ? "Update the product, its DevOps lead and team access."
                : "Group the services you ship together, e.g. Ironfleet with its web, API and ingestor services."}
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
            <div className="space-y-2">
              <Label htmlFor="product-name">Product name</Label>
              <Input
                id="product-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Ironfleet"
                autoFocus
                required
              />
              <p className="text-xs text-muted-foreground">
                The business-level system. Individual repositories and
                pipelines live on its services.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-description">Description</Label>
              <Textarea
                id="product-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What does this product do and who does it serve?"
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-devops">Product DevOps lead</Label>
              <Select
                id="product-devops"
                value={devOpsOwnerId}
                onChange={(event) => changeDevOpsOwner(event.target.value)}
                required
              >
                <option value="">Select a DevOps engineer</option>
                {(users ?? []).map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name} — {user.title}
                  </option>
                ))}
              </Select>
              <p className="text-xs text-muted-foreground">
                The default owner for every service in this product. Individual
                services can override it.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <Label>Product team</Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  People with access across all services: product, QA, DevOps
                  and stakeholders.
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
                    const isOwner = user.id === devOpsOwnerId;

                    return (
                      <div
                        key={user.id}
                        className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 transition-colors ${
                          member ? "bg-muted/30" : ""
                        }`}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Add ${user.name} to the product team`}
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
                                DevOps lead
                              </Badge>
                            )}
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {user.title} · {user.email}
                          </p>
                        </div>
                        <div className="w-32 shrink-0">
                          <Select
                            aria-label={`${user.name} product role`}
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
                  <span className="font-medium">
                    Create Development, Staging and Production environments
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Environments are shared by every service in the product.
                  </span>
                </span>
              </label>
            )}

            <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
              <strong className="text-foreground">Automatic email:</strong>{" "}
              {isEditing
                ? "changing the DevOps lead or team sends an updated assignment email to everyone."
                : "the DevOps lead and all selected team members receive a product assignment email with their roles."}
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
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving
                ? "Saving…"
                : isEditing
                  ? "Save changes"
                  : "Create product"}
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
