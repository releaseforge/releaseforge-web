"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useRelease } from "@/application/hooks/use-releases";
import { useUpdateDeploymentStatus } from "@/application/hooks/use-deployments";
import { useProductWithData } from "@/application/hooks/use-products";
import { useUsers } from "@/application/hooks/use-users";
import { Badge } from "@/components/ui/badge";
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
import { RelativeTime } from "@/presentation/components/shared/relative-time";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { SectionHeader } from "@/presentation/components/shared/section-header";
import { MetricCard } from "@/presentation/components/shared/metric-card";
import { DeploymentRequestSheet } from "@/presentation/features/releases/deployment-request-sheet";
import { DeploymentApprovals } from "@/presentation/features/releases/deployment-approvals";
import { DeploymentTriagePanel } from "@/presentation/features/releases/deployment-triage-panel";
import { Button } from "@/components/ui/button";
import {
  DEPLOYMENT_STATUS_META,
  RELEASE_STATUS_META,
  SERVICE_KIND_META,
} from "@/domain/constants";
import type {
  Deployment,
  DeploymentStatus,
  Environment,
  Service,
} from "@/domain/types";

const linkButtonClass =
  "inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDuration(seconds: number | null): string {
  if (seconds === null || Number.isNaN(seconds)) return "—";
  if (seconds < 60) return `${seconds}s`;

  const totalMinutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (totalMinutes < 60) {
    return remainingSeconds ? `${totalMinutes}m ${remainingSeconds}s` : `${totalMinutes}m`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
}

function EnvironmentTimeline({
  environment,
  deployments,
  services,
  serviceName,
  userName,
  last,
  onStatusChange,
  busyId,
}: {
  environment: Environment;
  deployments: Deployment[];
  services: Service[];
  serviceName: (serviceId: string) => string;
  userName: (userId: string) => string;
  last: boolean;
  onStatusChange: (deployment: Deployment, status: DeploymentStatus) => void;
  busyId: string | null;
}) {
  const latest = [...deployments].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )[0];
  const statusMeta = latest ? DEPLOYMENT_STATUS_META[latest.status] : null;

  return (
    <div className="flex gap-4">
      <div className="flex w-5 shrink-0 flex-col items-center">
        <span
          className={`mt-1 h-3 w-3 rounded-full ${
            !latest
              ? "border border-border bg-background"
              : latest.status === "Succeeded"
                ? "bg-emerald-500"
                : latest.status === "InProgress"
                  ? "bg-amber-500 animate-pulse"
                  : latest.status === "Failed" || latest.status === "RolledBack"
                    ? "bg-destructive"
                    : "bg-muted-foreground"
          }`}
        />
        {!last && <span className="mt-1 w-px flex-1 bg-border" />}
      </div>
      <div className={`min-w-0 flex-1 ${last ? "pb-1" : "pb-6"}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">{environment.name}</h3>
            <span className="font-mono text-xs text-muted-foreground">
              {environment.slug}
            </span>
          </div>
          {statusMeta ? (
            <StatusBadge
              label={statusMeta.label}
              color={statusMeta.color}
              pulse={latest?.status === "InProgress"}
            />
          ) : (
            <span className="text-xs text-muted-foreground">Not deployed</span>
          )}
        </div>

        {deployments.length === 0 ? (
          <p className="mt-1 text-xs text-muted-foreground">
            None of the services in this release reached {environment.name} yet.
          </p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {deployments.map((deployment) => {
              const meta = DEPLOYMENT_STATUS_META[deployment.status];
              const service = services.find((item) => item.id === deployment.serviceId);
              return (
                <li
                  key={deployment.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border bg-muted/20 px-3 py-2 text-xs"
                >
                  <span className="font-medium">{serviceName(deployment.serviceId)}</span>
                  {service && (
                    <Badge variant={SERVICE_KIND_META[service.kind].color} className="text-[10px]">
                      {SERVICE_KIND_META[service.kind].label}
                    </Badge>
                  )}
                  <span className="font-mono font-semibold">{deployment.version}</span>
                  <StatusBadge label={meta.label} color={meta.color} />
                  <span className="text-muted-foreground">
                    {deployment.triggeredBy && <>{userName(deployment.triggeredBy)} · </>}
                    {formatDuration(deployment.duration)} ·{" "}
                    <RelativeTime timestamp={deployment.createdAt} />
                  </span>
                  {deployment.status === "Failed" && (
                    <div className="w-full">
                      <DeploymentTriagePanel deploymentId={deployment.id} />
                    </div>
                  )}
                  {(deployment.status === "Pending" ||
                    deployment.status === "InProgress") && (
                    <span className="ml-auto flex items-center gap-1">
                      {deployment.status === "Pending" && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-[11px]"
                          disabled={busyId === deployment.id}
                          onClick={() => onStatusChange(deployment, "InProgress")}
                        >
                          Start
                        </Button>
                      )}
                      {deployment.status === "InProgress" && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 px-2 text-[11px]"
                            disabled={busyId === deployment.id}
                            onClick={() => onStatusChange(deployment, "Succeeded")}
                          >
                            Mark succeeded
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-[11px] text-destructive hover:bg-destructive/10 hover:text-destructive"
                            disabled={busyId === deployment.id}
                            onClick={() => onStatusChange(deployment, "Failed")}
                          >
                            Mark failed
                          </Button>
                        </>
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function ReleaseDetailPage() {
  const params = useParams();
  const productId = params.productId as string;
  const releaseId = params.releaseId as string;
  const [requestOpen, setRequestOpen] = useState(false);

  const { data, isLoading, error } = useRelease(productId, releaseId);
  const { data: productData, isLoading: productLoading } = useProductWithData(productId);
  const { data: users } = useUsers();
  const updateStatus = useUpdateDeploymentStatus();
  const [busyId, setBusyId] = useState<string | null>(null);

  const changeStatus = async (
    deployment: Deployment,
    status: DeploymentStatus,
  ) => {
    setBusyId(deployment.id);
    try {
      await updateStatus.mutateAsync({ id: deployment.id, status });
    } finally {
      setBusyId(null);
    }
  };

  if (isLoading || productLoading) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 py-8 sm:p-8">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-4 p-8 py-24">
        <p className="font-medium text-destructive">Failed to load release</p>
        <p className="text-sm text-muted-foreground">{error.message}</p>
        <Link href="/products" className={linkButtonClass}>
          Back to Products
        </Link>
      </div>
    );
  }

  const release = data?.release ?? null;
  const deployments = data?.deployments ?? [];
  const product = productData?.product ?? null;
  const services = productData?.services ?? [];
  const environments = [...(productData?.environments ?? [])].sort(
    (a, b) => a.sortOrder - b.sortOrder,
  );

  if (!release) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col p-4 py-8 sm:p-8">
        <EmptyState
          icon={<SearchIcon />}
          title="Release not found"
          description={`No release with ID "${releaseId}" exists in this product. It may have been deleted or the link is incorrect.`}
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Link href={`/products/${productId}`} className={linkButtonClass}>
                Back to Product
              </Link>
              <Link href="/products" className={linkButtonClass}>
                All Products
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const statusMeta = RELEASE_STATUS_META[release.status];
  const userNames = new Map((users ?? []).map((user) => [user.id, user.name]));
  const userName = (id: string) => userNames.get(id) ?? id;
  const serviceName = (id: string) =>
    services.find((service) => service.id === id)?.name ?? id;

  const succeeded = deployments.filter((d) => d.status === "Succeeded").length;
  const failed = deployments.filter(
    (d) => d.status === "Failed" || d.status === "RolledBack",
  ).length;
  const totalDuration = deployments.reduce((sum, d) => sum + (d.duration ?? 0), 0);
  const successRate = deployments.length
    ? Math.round((succeeded / deployments.length) * 100)
    : null;
  const coveredEnvironments = environments.filter((environment) =>
    deployments.some((deployment) => deployment.environmentId === environment.id),
  ).length;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col p-4 py-8 sm:p-8">
      {/* Header */}
      <div className="flex flex-col gap-3">
        <nav className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          <Link href="/products" className="transition-colors hover:text-foreground">
            Products
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            href={`/products/${productId}`}
            className="max-w-[16rem] truncate transition-colors hover:text-foreground"
          >
            {product?.name ?? productId}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-mono text-foreground">{release.version}</span>
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm text-muted-foreground">{release.version}</span>
          <StatusBadge label={statusMeta.label} color={statusMeta.color} />
          <Button
            type="button"
            size="sm"
            className="ml-auto"
            onClick={() => setRequestOpen(true)}
          >
            <RocketIcon />
            Request deployment approval
          </Button>
        </div>

        <div>
          <h1 className="text-3xl font-bold tracking-tight">{release.title}</h1>
          {release.description && (
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">{release.description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {release.createdBy && (
            <>
              <span>Created by {userName(release.createdBy)}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="flex items-center gap-1">
            Created <RelativeTime timestamp={release.createdAt} />
          </span>
          {release.releasedAt && (
            <>
              <span aria-hidden="true">·</span>
              <span className="flex items-center gap-1">
                Released <RelativeTime timestamp={release.releasedAt} />
              </span>
            </>
          )}
        </div>
      </div>

      <Separator className="my-6" />

      {/* Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard label="Services" value={release.items.length} icon={<BoxIcon />} />
        <MetricCard label="Deployments" value={deployments.length} icon={<RocketIcon />} />
        <MetricCard
          label="Environments"
          value={
            environments.length ? `${coveredEnvironments}/${environments.length}` : "—"
          }
          icon={<LayersIcon />}
        />
        <MetricCard
          label="Success Rate"
          value={successRate === null ? "—" : `${successRate}%`}
          trend={successRate === null ? undefined : successRate === 100 ? "up" : "down"}
          icon={<CheckCircleIcon />}
        />
      </div>

      {/* Body */}
      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <section className="flex flex-col gap-4 lg:col-span-2">
          <SectionHeader
            title="Deployment pipeline"
            description="Each service version in this release, per product environment"
          />

          <Card>
            <CardContent className="pt-6">
              {environments.length === 0 ? (
                <EmptyState
                  icon={<LayersIcon />}
                  title="No environments configured"
                  description="This product has no environments yet, so there is nothing to deploy to."
                  action={
                    <Link href={`/products/${productId}`} className={linkButtonClass}>
                      Open Product
                    </Link>
                  }
                />
              ) : (
                <div className="flex flex-col">
                  {environments.map((environment, index) => (
                    <EnvironmentTimeline
                      key={environment.id}
                      environment={environment}
                      deployments={deployments
                        .filter(
                          (deployment) => deployment.environmentId === environment.id,
                        )
                        .sort(
                          (a, b) =>
                            new Date(b.createdAt).getTime() -
                            new Date(a.createdAt).getTime(),
                        )}
                      services={services}
                      serviceName={serviceName}
                      userName={userName}
                      last={index === environments.length - 1}
                      onStatusChange={changeStatus}
                      busyId={busyId}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <DeploymentApprovals
            productId={productId}
            releaseId={releaseId}
            releaseVersion={release.version}
            environments={environments}
            services={services}
          />

          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/products/${productId}`} className={linkButtonClass}>
              <ChevronLeftIcon />
              Back to {product?.name ?? "Product"}
            </Link>
            <Link href="/products" className={linkButtonClass}>
              All Products
            </Link>
            {deployments.length > 0 && (
              <span className="text-xs text-muted-foreground">
                Total run time {formatDuration(totalDuration)}
              </span>
            )}
          </div>
        </section>

        <aside className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Release details</CardTitle>
              <CardDescription>Metadata and lifecycle information</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col divide-y text-sm">
                <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0">
                  <dt className="text-muted-foreground">Product</dt>
                  <dd className="max-w-[60%] truncate text-right font-medium">
                    <Link href={`/products/${productId}`} className="text-primary hover:underline">
                      {product?.name ?? productId}
                    </Link>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-muted-foreground">Version</dt>
                  <dd className="font-mono text-xs font-medium">{release.version}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-muted-foreground">Status</dt>
                  <dd>
                    <StatusBadge label={statusMeta.label} color={statusMeta.color} />
                  </dd>
                </div>
                {release.createdBy && (
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-muted-foreground">Created by</dt>
                    <dd className="text-right font-medium">{userName(release.createdBy)}</dd>
                  </div>
                )}
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-muted-foreground">Created</dt>
                  <dd className="text-right font-medium">{formatDateTime(release.createdAt)}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-muted-foreground">Released</dt>
                  <dd className="text-right font-medium">{formatDateTime(release.releasedAt)}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-muted-foreground">Deployments</dt>
                  <dd className="text-right font-medium">
                    {succeeded} succeeded · {failed} failed
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5 last:pb-0">
                  <dt className="text-muted-foreground">Release ID</dt>
                  <dd className="truncate font-mono text-xs">{release.id}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Services in this release</CardTitle>
              <CardDescription>The exact service versions in this bundle</CardDescription>
            </CardHeader>
            <CardContent>
              {release.items.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No services were added to this release.
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {release.items.map((item) => {
                    const service = services.find(
                      (candidate) => candidate.id === item.serviceId,
                    );
                    return (
                      <li
                        key={item.serviceId}
                        className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2 text-sm"
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-primary"
                          aria-hidden="true"
                        />
                        <Link
                          href={`/services/${item.serviceId}`}
                          className="min-w-0 flex-1 truncate font-medium hover:text-primary hover:underline"
                        >
                          {service?.name ?? item.serviceId}
                        </Link>
                        <span className="font-mono text-xs text-muted-foreground">
                          {item.version}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>

      {product && (
        <DeploymentRequestSheet
          open={requestOpen}
          onOpenChange={setRequestOpen}
          product={product}
          release={release}
          services={services}
          environments={environments}
        />
      )}
    </div>
  );
}

function RocketIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
      <path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
      <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
      <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
    </svg>
  );
}

function LayersIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 17 12 22 22 17" />
      <polyline points="2 12 12 17 22 12" />
    </svg>
  );
}

function BoxIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 8v13H3V8" />
      <path d="M1 3h22v5H1z" />
      <path d="M10 12h4" />
    </svg>
  );
}

function CheckCircleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground" aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

function ChevronLeftIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}
