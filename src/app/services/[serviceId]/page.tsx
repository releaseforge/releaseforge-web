"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import {
  useDeleteService,
  useServiceWithData,
} from "@/application/hooks/use-services";
import { useUsers } from "@/application/hooks/use-users";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/presentation/components/shared/skeleton";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { SectionHeader } from "@/presentation/components/shared/section-header";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { RelativeTime } from "@/presentation/components/shared/relative-time";
import { DeleteConfirmDialog } from "@/presentation/components/shared/delete-confirm-dialog";
import { ServiceFormSheet } from "@/presentation/features/services/service-form-sheet";
import { TeamPanel } from "@/presentation/features/team/team-panel";
import {
  DEPLOYMENT_STATUS_META,
  RELEASE_STATUS_META,
  SERVICE_KIND_META,
} from "@/domain/constants";
import { formatDateTime } from "@/lib/format";
import type { Deployment, Environment } from "@/domain/types";

function latestForEnvironment(
  deployments: Deployment[],
  environmentId: string,
): Deployment | undefined {
  return deployments
    .filter((deployment) => deployment.environmentId === environmentId)
    .sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )[0];
}

function EnvironmentState({
  environment,
  deployment,
}: {
  environment: Environment;
  deployment: Deployment | undefined;
}) {
  if (!deployment) {
    return (
      <div className="rounded-lg border border-dashed p-3">
        <p className="text-sm font-medium">{environment.name}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">Never deployed</p>
      </div>
    );
  }

  const meta = DEPLOYMENT_STATUS_META[deployment.status];
  return (
    <div className="rounded-lg border bg-muted/20 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{environment.name}</p>
        <StatusBadge
          label={meta.label}
          color={meta.color}
          pulse={deployment.status === "InProgress"}
        />
      </div>
      <p className="mt-1 font-mono text-xs font-semibold">{deployment.version}</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">
        <RelativeTime timestamp={deployment.createdAt} />
      </p>
    </div>
  );
}

export default function ServiceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const serviceId = params.serviceId as string;

  const [isDeleting, setIsDeleting] = useState(false);

  // Freeze the detail query while deleting so its cache invalidation can't refetch
  // a service that no longer exists before this page navigates away.
  const { data, isLoading, error } = useServiceWithData(serviceId, {
    enabled: !isDeleting,
  });
  const { data: users } = useUsers();
  const deleteService = useDeleteService();

  const [formOpen, setFormOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-8">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-4 w-96" />
        <Separator />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-4 p-8 py-24">
        <p className="font-medium text-destructive">Failed to load service</p>
        <p className="text-sm text-muted-foreground">
          {error?.message ?? "Service not found"}
        </p>
        <Button variant="outline" onClick={() => router.push("/products")}>
          Back to products
        </Button>
      </div>
    );
  }

  const { service, product, environments, pipelines, releases, deployments } = data;
  const kindMeta = SERVICE_KIND_META[service.kind];
  const effectiveOwnerId = service.devOpsOwnerId ?? product.devOpsOwnerId;
  const owner = effectiveOwnerId
    ? (users ?? []).find((user) => user.id === effectiveOwnerId)
    : undefined;
  const usersById = new Map((users ?? []).map((user) => [user.id, user]));
  const sortedDeployments = [...deployments].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const sortedReleases = [...releases].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteService.mutateAsync(service.id);
    } catch (deleteError) {
      setIsDeleting(false);
      throw deleteError;
    }
    router.push(`/products/${product.id}`);
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col p-4 py-8 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <nav className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            <Link href="/products" className="transition-colors hover:text-foreground">
              Products
            </Link>
            <span aria-hidden="true">/</span>
            <Link
              href={`/products/${product.id}`}
              className="transition-colors hover:text-foreground"
            >
              {product.name}
            </Link>
          </nav>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight">{service.name}</h1>
            <Badge variant={kindMeta.color}>{kindMeta.label}</Badge>
            {service.devOpsOwnerId ? (
              <Badge variant="secondary" className="text-[10px]">
                Service DevOps lead
              </Badge>
            ) : (
              <Badge variant="secondary" className="text-[10px]">
                Product DevOps lead
              </Badge>
            )}
          </div>
          {service.description && (
            <p className="max-w-3xl text-sm text-muted-foreground">
              {service.description}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setFormOpen(true)}>
            <EditIcon />
            Edit service
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => setDeleteOpen(true)}
          >
            <TrashIcon />
            Delete
          </Button>
        </div>
      </div>

      <Separator className="my-6" />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Repository</CardDescription>
          </CardHeader>
          <CardContent>
            {service.repositoryUrl ? (
              <a
                href={service.repositoryUrl}
                target="_blank"
                rel="noreferrer"
                className="block truncate font-mono text-xs text-primary hover:underline"
              >
                {service.repositoryUrl}
              </a>
            ) : (
              <p className="text-sm text-muted-foreground">Not set</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Default branch</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-sm font-medium">
              {service.defaultBranch ?? "—"}
            </p>
            {service.path && (
              <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                /{service.path}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>DevOps owner</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-medium">{owner?.name ?? "Unassigned"}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {service.devOpsOwnerId ? "Service owner" : "Inherited from product"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pipelines</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-medium">{pipelines.length}</p>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
              {pipelines.map((pipeline) => pipeline.name).join(", ") || "None"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Separator className="my-6" />

      <section className="flex flex-col gap-4">
        <SectionHeader
          title="Current version per environment"
          description={`The latest deployment of ${service.name} in each environment`}
        />
        {environments.length === 0 ? (
          <EmptyState
            icon={<LayersIcon />}
            title="No environments"
            description={`${product.name} has no environments yet.`}
            action={
              <Link
                href={`/products/${product.id}`}
                className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium shadow-sm transition-colors hover:bg-accent"
              >
                Open product
              </Link>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {environments.map((environment) => (
              <EnvironmentState
                key={environment.id}
                environment={environment}
                deployment={latestForEnvironment(deployments, environment.id)}
              />
            ))}
          </div>
        )}
      </section>

      <Separator className="my-6" />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col gap-4">
          <SectionHeader
            title="Releases"
            description="Product releases that include this service"
          />
          {sortedReleases.length === 0 ? (
            <EmptyState
              icon={<ReleaseIcon />}
              title="Not part of a release yet"
              description="This service will appear here once a product release includes it."
            />
          ) : (
            <div className="overflow-hidden rounded-xl border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Product version</th>
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Service version</th>
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedReleases.map((release) => {
                    const item = release.items.find(
                      (entry) => entry.serviceId === service.id,
                    );
                    const meta = RELEASE_STATUS_META[release.status];
                    return (
                      <tr key={release.id} className="border-b last:border-0">
                        <td className="px-4 py-2.5">
                          <Link
                            href={`/releases/${product.id}/${release.id}`}
                            className="font-mono text-xs font-semibold text-primary hover:underline"
                          >
                            {release.version}
                          </Link>
                          <p className="text-[11px] text-muted-foreground">
                            {release.title}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs">
                          {item?.version ?? "—"}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge label={meta.label} color={meta.color} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-4">
          <SectionHeader
            title="Recent deployments"
            description="Latest activity for this service"
          />
          {sortedDeployments.length === 0 ? (
            <EmptyState
              icon={<RocketIcon />}
              title="No deployments yet"
              description="Deployments of this service will be listed here."
            />
          ) : (
            <div className="overflow-hidden rounded-xl border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Environment</th>
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Version</th>
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Status</th>
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">When</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedDeployments.slice(0, 10).map((deployment) => {
                    const environment = environments.find(
                      (item) => item.id === deployment.environmentId,
                    );
                    const meta = DEPLOYMENT_STATUS_META[deployment.status];
                    const actor = usersById.get(deployment.triggeredBy);
                    return (
                      <tr key={deployment.id} className="border-b last:border-0">
                        <td className="px-4 py-2.5 font-medium">
                          {environment?.name ?? deployment.environmentId}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs">
                          {deployment.version}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge label={meta.label} color={meta.color} />
                        </td>
                        <td className="px-4 py-2.5 text-[11px] text-muted-foreground">
                          <span title={formatDateTime(deployment.createdAt)}>
                            <RelativeTime timestamp={deployment.createdAt} />
                          </span>
                          <span className="block">by {actor?.name ?? deployment.triggeredBy}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <Separator className="my-6" />

      <TeamPanel
        ownerId={effectiveOwnerId}
        members={service.members}
        title="Service team & ownership"
        description={`People who work on ${service.name}. ${product.name} members keep access automatically.`}
        emptyHint="Assign the developers, QA engineers and DevOps owner for this service."
        onManage={() => setFormOpen(true)}
        footer={
          <>
            <span>Product: {product.name}</span>
            <span>
              Product lead:{" "}
              {product.devOpsOwnerId
                ? (usersById.get(product.devOpsOwnerId)?.name ?? "Unassigned")
                : "Unassigned"}
            </span>
            <Link
              href={`/products/${product.id}`}
              className="text-primary hover:underline"
            >
              Manage product access
            </Link>
          </>
        }
      />

      {formOpen && (
        <ServiceFormSheet
          open={formOpen}
          onOpenChange={setFormOpen}
          product={product}
          service={service}
        />
      )}

      {deleteOpen && (
        <DeleteConfirmDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          title={`Delete ${service.name}?`}
          description={`This removes the service, its pipelines, deployments and release entries from ${product.name}.`}
          name={service.name}
          confirmLabel="Delete service"
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}

function EditIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5" />
    </svg>
  );
}

function LayersIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground" aria-hidden="true">
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 17 12 22 22 17" />
      <polyline points="2 12 12 17 22 12" />
    </svg>
  );
}

function ReleaseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground" aria-hidden="true">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}

function RocketIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground" aria-hidden="true">
      <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
      <path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
      <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
      <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
    </svg>
  );
}
