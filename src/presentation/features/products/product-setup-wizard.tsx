"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useUsers } from "@/application/hooks/use-users";
import {
  environmentsApi,
  productsApi,
  releasesApi,
  servicesApi,
} from "@/data/api/resources";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetTitle,
} from "@/components/ui/sheet";
import { UserAvatar } from "@/presentation/components/shared/user-avatar";
import { SERVICE_KIND_META, TEAM_ROLES } from "@/domain/constants";
import type { ServiceKind, TeamMember, TeamRole } from "@/domain/types";

interface ProductSetupWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface WizardServiceDraft {
  id: string;
  name: string;
  kind: ServiceKind;
  repositoryUrl: string;
  defaultBranch: string;
}

const STEPS = [
  { id: 1, title: "Product & Team" },
  { id: 2, title: "Environments" },
  { id: 3, title: "Services" },
  { id: 4, title: "Release & Review" },
] as const;

const SERVICE_KINDS = Object.keys(SERVICE_KIND_META) as ServiceKind[];

export function ProductSetupWizard({
  open,
  onOpenChange,
}: ProductSetupWizardProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: users } = useUsers();

  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Step 1: Product & Team
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [devOpsOwnerId, setDevOpsOwnerId] = useState("");
  const [members, setMembers] = useState<TeamMember[]>([]);

  // Step 2: Environments
  const [environments, setEnvironments] = useState<string[]>([
    "Development",
    "Staging",
    "Production",
  ]);
  const [newEnvName, setNewEnvName] = useState("");

  // Step 3: Services
  const [services, setServices] = useState<WizardServiceDraft[]>([
    {
      id: "svc-1",
      name: "",
      kind: "Api",
      repositoryUrl: "",
      defaultBranch: "main",
    },
  ]);

  // Step 4: Optional Initial Release
  const [createRelease, setCreateRelease] = useState(true);
  const [releaseVersion, setReleaseVersion] = useState("1.0.0");
  const [releaseTitle, setReleaseTitle] = useState("Initial release");
  const [releaseStatus, setReleaseStatus] = useState<"Draft" | "Planned">("Planned");

  const resetAll = () => {
    setStep(1);
    setError(null);
    setName("");
    setDescription("");
    setDevOpsOwnerId("");
    setMembers([]);
    setEnvironments(["Development", "Staging", "Production"]);
    setNewEnvName("");
    setServices([
      { id: "svc-1", name: "", kind: "Api", repositoryUrl: "", defaultBranch: "main" },
    ]);
    setCreateRelease(true);
    setReleaseVersion("1.0.0");
    setReleaseTitle("Initial release");
    setReleaseStatus("Planned");
  };

  const changeDevOpsOwner = (userId: string) => {
    setDevOpsOwnerId(userId);
    setMembers((current) => {
      const exists = current.some((m) => m.userId === userId);
      if (exists) {
        return current.map((m) => (m.userId === userId ? { ...m, role: "DevOps" } : m));
      }
      return [...current, { userId, role: "DevOps" }];
    });
  };

  const toggleMember = (userId: string, checked: boolean) => {
    setMembers((current) => {
      if (!checked) return current.filter((m) => m.userId !== userId);
      if (current.some((m) => m.userId === userId)) return current;
      return [
        ...current,
        { userId, role: userId === devOpsOwnerId ? "DevOps" : "Developer" },
      ];
    });
  };

  const changeMemberRole = (userId: string, role: TeamRole) => {
    setMembers((current) =>
      current.map((m) => (m.userId === userId ? { ...m, role } : m)),
    );
  };

  const addEnvironment = () => {
    const trimmed = newEnvName.trim();
    if (!trimmed) return;
    if (environments.some((e) => e.toLowerCase() === trimmed.toLowerCase())) {
      setError(`Environment "${trimmed}" is already in the list.`);
      return;
    }
    setError(null);
    setEnvironments((prev) => [...prev, trimmed]);
    setNewEnvName("");
  };

  const addServiceRow = () => {
    setServices((prev) => [
      ...prev,
      {
        id: `svc-${Date.now()}`,
        name: "",
        kind: "Frontend",
        repositoryUrl: "",
        defaultBranch: "main",
      },
    ]);
  };

  const updateServiceRow = (
    id: string,
    patch: Partial<WizardServiceDraft>,
  ) => {
    setServices((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const removeServiceRow = (id: string) => {
    setServices((prev) => prev.filter((s) => s.id !== id));
  };

  const validateStep = (targetStep: number): boolean => {
    setError(null);
    if (step === 1 && targetStep > 1) {
      if (!name.trim()) {
        setError("Product name is required.");
        return false;
      }
      if (!devOpsOwnerId) {
        setError("Select one product-level DevOps lead.");
        return false;
      }
      if (members.filter((m) => m.userId !== devOpsOwnerId).length === 0) {
        setError("Assign at least one additional team member.");
        return false;
      }
    }
    if (step === 2 && targetStep > 2) {
      if (environments.length === 0) {
        setError("Add at least one environment (e.g. Staging or Production).");
        return false;
      }
    }
    if (step === 3 && targetStep > 3) {
      const filled = services.filter((s) => s.name.trim().length > 0);
      if (createRelease && filled.length === 0) {
        setError("Add at least one service or disable initial release on the next step.");
        return false;
      }
    }
    return true;
  };

  const goToStep = (next: number) => {
    if (validateStep(next)) {
      setStep(next);
    }
  };

  const validServices = services.filter((s) => s.name.trim().length > 0);

  const handleFinish = async () => {
    setError(null);
    if (createRelease && validServices.length > 0) {
      if (!releaseVersion.trim() || !releaseTitle.trim()) {
        setError("Release version and title are required when creating an initial release.");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const normalizedMembers = members.some((m) => m.userId === devOpsOwnerId)
        ? members.map((m) =>
            m.userId === devOpsOwnerId ? { ...m, role: "DevOps" as const } : m,
          )
        : [...members, { userId: devOpsOwnerId, role: "DevOps" as const }];

      // 1. Create Product (with setupDefaults: false so we create exact chosen envs/services)
      const createdProduct = await productsApi.create({
        name: name.trim(),
        description: description.trim() || null,
        devOpsOwnerId,
        members: normalizedMembers,
        setupDefaults: false,
      });

      // 2. Create Environments in order
      for (const envName of environments) {
        await environmentsApi.create(createdProduct.id, envName);
      }

      // 3. Create Services
      const createdServices = [];
      for (const svc of validServices) {
        const createdSvc = await servicesApi.create({
          productId: createdProduct.id,
          name: svc.name.trim(),
          kind: svc.kind,
          description: null,
          repositoryUrl: svc.repositoryUrl.trim() || null,
          defaultBranch: svc.defaultBranch.trim() || "main",
          path: null,
          devOpsOwnerId: null,
          members: [],
          setupDefaults: true,
        });
        createdServices.push(createdSvc);
      }

      // 4. Optional Initial Release
      if (createRelease && createdServices.length > 0) {
        const createdRelease = await releasesApi.create({
          productId: createdProduct.id,
          version: releaseVersion.trim(),
          title: releaseTitle.trim(),
          description: null,
          items: createdServices.map((svc) => ({
            serviceId: svc.id,
            version: releaseVersion.trim(),
          })),
        });
        if (releaseStatus === "Planned") {
          await releasesApi.plan(createdProduct.id, createdRelease.id);
        }
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["services"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["releases"] }),
      ]);

      resetAll();
      onOpenChange(false);
      router.push(`/products/${createdProduct.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to complete product setup.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-2xl p-0">
        {/* Header */}
        <div className="border-b p-6 pb-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <SheetTitle>Product Setup Wizard</SheetTitle>
              <SheetDescription>
                Create a product, its environments, services, and first release in one guided flow.
              </SheetDescription>
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={() => onOpenChange(false)}
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              ✕
            </button>
          </div>

          {/* Stepper */}
          <div className="mt-4 grid grid-cols-4 gap-2">
            {STEPS.map((s) => {
              const isCurrent = step === s.id;
              const isDone = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    if (s.id < step || validateStep(s.id)) setStep(s.id);
                  }}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                    isCurrent
                      ? "border-primary bg-primary/10 text-primary font-semibold"
                      : isDone
                        ? "border-emerald-500/40 bg-emerald-500/5 text-foreground"
                        : "border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                      isCurrent
                        ? "bg-primary text-primary-foreground"
                        : isDone
                          ? "bg-emerald-500 text-white"
                          : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {isDone ? "✓" : s.id}
                  </span>
                  <span className="truncate">{s.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {step === 1 && (
            <>
              <div className="space-y-2">
                <Label htmlFor="wiz-name">Product name</Label>
                <Input
                  id="wiz-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ironfleet"
                  autoFocus
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="wiz-desc">Description</Label>
                <Textarea
                  id="wiz-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What does this product do?"
                  rows={2}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="wiz-devops">Product DevOps lead</Label>
                <Select
                  id="wiz-devops"
                  value={devOpsOwnerId}
                  onChange={(e) => changeDevOpsOwner(e.target.value)}
                >
                  <option value="">Select a DevOps engineer</option>
                  {(users ?? []).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} — {u.title}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Product team</Label>
                <div className="max-h-52 divide-y overflow-y-auto rounded-lg border">
                  {(users ?? []).map((user) => {
                    const isOwner = user.id === devOpsOwnerId;
                    const member = members.find((m) => m.userId === user.id);
                    const checked = Boolean(member);
                    return (
                      <div key={user.id} className="flex items-center justify-between gap-3 p-2.5">
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={isOwner}
                            onChange={(e) => toggleMember(user.id, e.target.checked)}
                            className="h-4 w-4 accent-primary"
                          />
                          <UserAvatar name={user.name} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{user.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{user.title}</p>
                          </div>
                        </label>
                        {checked && (
                          <Select
                            value={member?.role ?? "Developer"}
                            disabled={isOwner}
                            onChange={(e) => changeMemberRole(user.id, e.target.value as TeamRole)}
                            className="h-8 w-36 text-xs"
                          >
                            {TEAM_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </Select>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <Label>Deployment environments (in order)</Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  Customize the environments shared by all services in {name || "this product"}.
                </p>
              </div>

              <div className="flex gap-2">
                <Input
                  value={newEnvName}
                  onChange={(e) => setNewEnvName(e.target.value)}
                  placeholder="Add environment (e.g. QA, UAT, Canary)"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addEnvironment();
                    }
                  }}
                />
                <Button type="button" variant="outline" onClick={addEnvironment}>
                  Add
                </Button>
              </div>

              <div className="space-y-2">
                {environments.map((env, idx) => (
                  <div
                    key={env}
                    className="flex items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-[10px]">
                        #{idx + 1}
                      </Badge>
                      <span className="text-sm font-medium">{env}</span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setEnvironments((prev) => prev.filter((item) => item !== env))
                      }
                      className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Initial services</Label>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Add one or more deployable services (leave name blank to skip).
                  </p>
                </div>
                <Button type="button" variant="soft" size="sm" onClick={addServiceRow}>
                  + Add service
                </Button>
              </div>

              <div className="space-y-3">
                {services.map((svc, idx) => (
                  <div key={svc.id} className="space-y-3 rounded-xl border bg-card p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-muted-foreground">
                        Service #{idx + 1}
                      </span>
                      {services.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeServiceRow(svc.id)}
                          className="h-6 px-2 text-xs text-muted-foreground hover:text-destructive"
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Service name</Label>
                        <Input
                          value={svc.name}
                          onChange={(e) => updateServiceRow(svc.id, { name: e.target.value })}
                          placeholder="e.g. ironfleet-api"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Kind</Label>
                        <Select
                          value={svc.kind}
                          onChange={(e) =>
                            updateServiceRow(svc.id, { kind: e.target.value as ServiceKind })
                          }
                        >
                          {SERVICE_KINDS.map((k) => (
                            <option key={k} value={k}>
                              {SERVICE_KIND_META[k].label}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="space-y-1 sm:col-span-2">
                        <Label className="text-xs">Repository URL (optional)</Label>
                        <Input
                          value={svc.repositoryUrl}
                          onChange={(e) =>
                            updateServiceRow(svc.id, { repositoryUrl: e.target.value })
                          }
                          placeholder="https://github.com/org/repo"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Default branch</Label>
                        <Input
                          value={svc.defaultBranch}
                          onChange={(e) =>
                            updateServiceRow(svc.id, { defaultBranch: e.target.value })
                          }
                          placeholder="main"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div className="rounded-xl border bg-muted/20 p-4 space-y-2.5 text-sm">
                <p className="font-semibold">Setup summary</p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <span className="text-muted-foreground">Product:</span>
                  <span className="font-medium">{name}</span>
                  <span className="text-muted-foreground">Team members:</span>
                  <span className="font-medium">{members.length} assigned</span>
                  <span className="text-muted-foreground">Environments:</span>
                  <span className="font-medium">{environments.join(" → ")}</span>
                  <span className="text-muted-foreground">Services:</span>
                  <span className="font-medium">
                    {validServices.length > 0
                      ? validServices.map((s) => s.name.trim()).join(", ")
                      : "None (add later)"}
                  </span>
                </div>
              </div>

              {validServices.length > 0 && (
                <div className="space-y-3 rounded-xl border p-4">
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={createRelease}
                      onChange={(e) => setCreateRelease(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    Create initial release now
                  </label>

                  {createRelease && (
                    <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Version</Label>
                        <Input
                          value={releaseVersion}
                          onChange={(e) => setReleaseVersion(e.target.value)}
                          placeholder="1.0.0"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Title</Label>
                        <Input
                          value={releaseTitle}
                          onChange={(e) => setReleaseTitle(e.target.value)}
                          placeholder="Initial release"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Initial status</Label>
                        <Select
                          value={releaseStatus}
                          onChange={(e) =>
                            setReleaseStatus(e.target.value as "Draft" | "Planned")
                          }
                        >
                          <option value="Planned">Planned</option>
                          <option value="Draft">Draft</option>
                        </Select>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <SheetFooter className="justify-between">
          <div>
            {step > 1 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => goToStep(step - 1)}
                disabled={isSubmitting}
              >
                Back
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step < 4 ? (
              <Button type="button" onClick={() => goToStep(step + 1)}>
                Next: {STEPS[step]?.title}
              </Button>
            ) : (
              <Button type="button" loading={isSubmitting} onClick={handleFinish}>
                Create everything
              </Button>
            )}
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
