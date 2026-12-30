"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import {
  useDeleteProduct,
  useProductWithData,
} from "@/application/hooks/use-products";
import { useUsers } from "@/application/hooks/use-users";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/presentation/components/shared/skeleton";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import { SectionHeader } from "@/presentation/components/shared/section-header";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { DeleteConfirmDialog } from "@/presentation/components/shared/delete-confirm-dialog";
import { ProductFormSheet } from "@/presentation/features/products/product-form-sheet";
import { ServiceFormSheet } from "@/presentation/features/services/service-form-sheet";
import { ReleaseFormSheet } from "@/presentation/features/releases/release-form-sheet";
import { TeamPanel } from "@/presentation/features/team/team-panel";
import {
  DEPLOYMENT_STATUS_META,
  RELEASE_STATUS_META,
  SERVICE_KIND_META,
} from "@/domain/constants";
import type { Deployment, Service } from "@/domain/types";

function latestDeployment(
  deployments: Deployment[],
  serviceId: string,
  environmentId: string,
): Deployment | undefined {
  return deployments
    .filter(
      (deployment) =>
        deployment.serviceId === serviceId &&
        deployment.environmentId === environmentId,
    )
    .sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )[0];
}

function PageSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-8">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-4 w-96" />
      <Separator />
      <Skeleton className="h-64 rounded-xl" />
      <Skeleton className="h-40 rounded-xl" />
    </div>
  );
}

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params.productId as string;

  const [isDeleting, setIsDeleting] = useState(false);

  // Freeze the detail query while deleting so its cache invalidation can't refetch
  // a product that no longer exists before this page navigates away.
  const { data, isLoading, error } = useProductWithData(productId, {
    enabled: !isDeleting,
  });
  const { data: users } = useUsers();
  const deleteProduct = useDeleteProduct();

  const [productFormOpen, setProductFormOpen] = useState(false);
  const [serviceFormOpen, setServiceFormOpen] = useState(false);
  const [releaseFormOpen, setReleaseFormOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (isLoading) return <PageSkeleton />;

  if (error || !data) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-4 p-8 py-24">
        <p className="font-medium text-destructive">Failed to load product</p>
        <p className="text-sm text-muted-foreground">
          {error?.message ?? "Product not found"}
        </p>
        <Button variant="outline" onClick={() => router.push("/products")}>
          Back to products
        </Button>
      </div>
    );
  }

  const { product, services, environments, releases, deployments } = data;
  const usersById = new Map((users ?? []).map((user) => [user.id, user]));
  const sortedReleases = [...releases].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  const openCreateService = () => {
    setEditingService(null);
    setServiceFormOpen(true);
  };

  const openEditService = (service: Service) => {
    setEditingService(service);
    setServiceFormOpen(true);
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteProduct.mutateAsync(product.id);
    } catch (deleteError) {
      setIsDeleting(false);
      throw deleteError;
    }
    router.push("/products");
  };

  const serviceOwner = (service: Service) => {
    const ownerId = service.devOpsOwnerId ?? product.devOpsOwnerId;
    return ownerId ? usersById.get(ownerId) : undefined;
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col p-4 py-8 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <Link
            href="/products"
            className="flex w-fit items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronLeftIcon />
            Products
          </Link>
          <h1 className="text-3xl font-bold tracking-tight">{product.name}</h1>
          {product.description && (
            <p className="max-w-3xl text-sm text-muted-foreground">
              {product.description}
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span>{services.length} services</span>
            <span>{releases.length} releases</span>
            <span>{environments.length} environments</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setProductFormOpen(true)}>
            <EditIcon />
            Edit product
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

      {/* Services */}
      <section className="flex flex-col gap-4">
        <SectionHeader
          title="Services"
          description="The deployable units that make up this product"
          action={
            <Button size="sm" onClick={openCreateService}>
              <PlusIcon />
              Add service
            </Button>
          }
        />

        {services.length === 0 ? (
          <EmptyState
            icon={<BoxIcon />}
            title="No services yet"
            description="Add the repositories and deployable units that belong to this product."
            action={<Button onClick={openCreateService}>Add the first service</Button>}
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Service</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Type</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Repository</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">DevOps owner</th>
                  <th className="px-4 py-3 text-right font-medium text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {services.map((service) => {
                  const kindMeta = SERVICE_KIND_META[service.kind];
                  const owner = serviceOwner(service);
                  return (
                    <tr key={service.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <Link
                          href={`/services/${service.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {service.name}
                        </Link>
                        {service.description && (
                          <p className="max-w-[22rem] truncate text-xs text-muted-foreground">
                            {service.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={kindMeta.color}>{kindMeta.label}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        {service.repositoryUrl ? (
                          <a
                            href={service.repositoryUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="block max-w-[18rem] truncate font-mono text-xs text-muted-foreground hover:text-foreground"
                          >
                            {service.repositoryUrl}
                          </a>
                        ) : (
                          <span className="text-xs text-muted-foreground">Not set</span>
                        )}
                        {(service.defaultBranch || service.path) && (
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {service.defaultBranch ?? "—"}
                            {service.path ? ` · ${service.path}` : ""}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {owner ? (
                          <span className="text-sm">
                            {owner.name}
                            {!service.devOpsOwnerId && (
                              <span className="ml-1 text-[11px] text-muted-foreground">
                                (product lead)
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/services/${service.id}`}
                            className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                          >
                            Open
                          </Link>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditService(service)}
                          >
                            Edit
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Separator className="my-6" />

      {/* What is running */}
      <section className="flex flex-col gap-4">
        <SectionHeader
          title="What is running right now"
          description="Latest deployment of each service per environment"
        />

        {services.length === 0 || environments.length === 0 ? (
          <EmptyState
            icon={<LayersIcon />}
            title="Nothing deployed yet"
            description="Once services and environments exist, their current versions appear here."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Service</th>
                  {environments.map((environment) => (
                    <th
                      key={environment.id}
                      className="px-4 py-3 text-center font-medium text-muted-foreground"
                    >
                      {environment.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {services.map((service) => (
                  <tr key={service.id} className="border-b last:border-0">
                    <td className="px-4 py-3">
                      <Link
                        href={`/services/${service.id}`}
                        className="font-medium hover:text-primary hover:underline"
                      >
                        {service.name}
                      </Link>
                    </td>
                    {environments.map((environment) => {
                      const deployment = latestDeployment(
                        deployments,
                        service.id,
                        environment.id,
                      );
                      if (!deployment) {
                        return (
                          <td key={environment.id} className="px-4 py-3 text-center">
                            <span className="text-xs text-muted-foreground">—</span>
                          </td>
                        );
                      }
                      const meta = DEPLOYMENT_STATUS_META[deployment.status];
                      return (
                        <td key={environment.id} className="px-4 py-3">
                          <div className="flex flex-col items-center gap-1">
                            <span className="font-mono text-xs font-semibold">
                              {deployment.version}
                            </span>
                            <StatusBadge
                              label={meta.label}
                              color={meta.color}
                              pulse={deployment.status === "InProgress"}
                            />
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Separator className="my-6" />

      {/* Releases */}
      <section className="flex flex-col gap-4">
        <SectionHeader
          title="Releases"
          description="Bundles of service versions that ship together"
          action={
            <Button size="sm" onClick={() => setReleaseFormOpen(true)}>
              <PlusIcon />
              New release
            </Button>
          }
        />

        {sortedReleases.length === 0 ? (
          <EmptyState
            icon={<ReleaseIcon />}
            title="No releases yet"
            description="A release records exactly which service versions belong to a product version."
            action={
              <Button onClick={() => setReleaseFormOpen(true)}>
                Create the first release
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Version</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Title</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Services</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Deployments</th>
                  <th className="px-4 py-3 text-right font-medium text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedReleases.map((release) => {
                  const meta = RELEASE_STATUS_META[release.status];
                  const releaseDeployments = deployments.filter(
                    (deployment) => deployment.releaseId === release.id,
                  );
                  return (
                    <tr key={release.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <Link
                          href={`/releases/${product.id}/${release.id}`}
                          className="font-mono text-xs font-semibold text-primary hover:underline"
                        >
                          {release.version}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{release.title}</p>
                        {release.description && (
                          <p className="max-w-[22rem] truncate text-xs text-muted-foreground">
                            {release.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge label={meta.label} color={meta.color} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {release.items.map((item) => {
                            const service = services.find(
                              (candidate) => candidate.id === item.serviceId,
                            );
                            return (
                              <span
                                key={item.serviceId}
                                className="inline-flex items-center gap-1 rounded-full border bg-background px-2 py-0.5 text-[11px]"
                              >
                                {service?.name ?? item.serviceId}
                                <span className="font-mono text-muted-foreground">
                                  {item.version}
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {releaseDeployments.length}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/releases/${product.id}/${release.id}`}
                          className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Separator className="my-6" />

      <TeamPanel
        ownerId={product.devOpsOwnerId}
        members={product.members}
        title="Product team & ownership"
        description="The product-level DevOps lead and everyone with access across all services"
        emptyHint="Assign a product DevOps lead and the people who own the product end to end."
        onManage={() => setProductFormOpen(true)}
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Environments</CardTitle>
            <CardDescription>Shared by every service in this product</CardDescription>
          </CardHeader>
          <CardContent>
            {environments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No environments configured.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {environments.map((environment) => (
                  <li
                    key={environment.id}
                    className="flex items-center justify-between gap-2 rounded-md border bg-muted/20 px-3 py-2 text-sm"
                  >
                    <span className="font-medium">{environment.name}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {environment.slug}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pipelines</CardTitle>
            <CardDescription>One build &amp; deploy pipeline per service</CardDescription>
          </CardHeader>
          <CardContent>
            {services.length === 0 ? (
              <p className="text-sm text-muted-foreground">No services yet.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {services.map((service) => (
                  <li
                    key={service.id}
                    className="flex items-center gap-2 rounded-md border bg-muted/20 px-3 py-2 text-sm"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">
                      {service.name} · CI/CD
                    </span>
                    <Link
                      href={`/services/${service.id}`}
                      className="text-xs text-primary hover:underline"
                    >
                      Open
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {productFormOpen && (
        <ProductFormSheet
          open={productFormOpen}
          onOpenChange={setProductFormOpen}
          product={product}
        />
      )}

      {releaseFormOpen && (
        <ReleaseFormSheet
          open={releaseFormOpen}
          onOpenChange={setReleaseFormOpen}
          product={product}
          services={services}
          releases={releases}
          deployments={deployments}
          onSaved={(release) =>
            router.push(`/releases/${product.id}/${release.id}`)
          }
        />
      )}

      {serviceFormOpen && (
        <ServiceFormSheet
          open={serviceFormOpen}
          onOpenChange={(open) => {
            setServiceFormOpen(open);
            if (!open) setEditingService(null);
          }}
          product={product}
          service={editingService}
        />
      )}

      {deleteOpen && (
        <DeleteConfirmDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          title={`Delete ${product.name}?`}
          description="This removes the product, its services, releases, deployments and related emails. This cannot be undone."
          name={product.name}
          confirmLabel="Delete product"
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}

function ChevronLeftIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m15 18-6-6 6-6" />
    </svg>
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

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function BoxIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground" aria-hidden="true">
      <path d="M21 8v13H3V8" />
      <path d="M1 3h22v5H1z" />
      <path d="M10 12h4" />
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
