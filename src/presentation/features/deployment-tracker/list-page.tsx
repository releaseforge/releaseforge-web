"use client";

import { useState } from "react";
import Link from "next/link";
import { useDeploymentTrackers } from "@/application/hooks/use-deployment-trackers";
import { useSessionUser } from "@/application/hooks/use-current-user";
import { useProducts } from "@/application/hooks/use-products";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { Skeleton } from "@/presentation/components/shared/skeleton";
import type { TrackerStatus } from "@/domain/types";
import { CreateTrackerSheet } from "./create-tracker-sheet";
import { TrackerStatusBadge } from "./tracker-status-badge";
import { canManageTrackers, formatUtc } from "./utils";

const FILTERS: { value: TrackerStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "Scheduled", label: "Scheduled" },
  { value: "InProgress", label: "In progress" },
  { value: "Success", label: "Success" },
  { value: "Failed", label: "Failed" },
  { value: "RolledBack", label: "Rolled back" },
];

export default function DeploymentTrackerListPage() {
  const [filter, setFilter] = useState<TrackerStatus | "all">("all");
  const [createOpen, setCreateOpen] = useState(false);

  const { data: trackers, isLoading, error } = useDeploymentTrackers(
    filter === "all" ? undefined : filter,
  );
  const { data: products } = useProducts();
  const productMap = new Map((products ?? []).map((p) => [p.id, p.name]));
  const { data: session } = useSessionUser();
  const canManage = canManageTrackers(session?.roles);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 py-8 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Deployments</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            One tracker per deployment. Every update is emailed to its recipients in a
            single thread.
          </p>
        </div>
        {canManage && (
          <Button onClick={() => setCreateOpen(true)}>
            <PlusIcon />
            New deployment
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((item) => {
          const active = filter === item.value;
          return (
            <button
              key={item.value}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(item.value)}
              className={`inline-flex cursor-pointer items-center rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-accent"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-44 rounded-xl" />
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          Could not load deployments: {error.message}
        </div>
      )}

      {!isLoading && trackers && trackers.length === 0 && (
        <EmptyState
          icon={<RocketIcon />}
          title="No deployments yet"
          description="Create a deployment tracker to record its progress and send update emails."
          action={
            canManage ? (
              <Button onClick={() => setCreateOpen(true)}>New deployment</Button>
            ) : undefined
          }
        />
      )}

      {!isLoading && trackers && trackers.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {trackers.map((tracker) => (
            <Card
              key={tracker.id}
              className="flex flex-col transition-colors hover:border-primary/40"
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <CardTitle className="min-w-0">
                    <Link
                      href={`/deployment-tracker/${tracker.id}`}
                      className="line-clamp-2 hover:text-primary"
                    >
                      {tracker.name}
                    </Link>
                  </CardTitle>
                  <TrackerStatusBadge status={tracker.status} />
                </div>
                {tracker.productId && productMap.has(tracker.productId) && (
                  <Link
                    href={`/products/${tracker.productId}`}
                    className="inline-flex w-fit items-center rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/15"
                  >
                    {productMap.get(tracker.productId)}
                  </Link>
                )}
                {tracker.description && (
                  <p className="line-clamp-2 text-sm text-muted-foreground">
                    {tracker.description}
                  </p>
                )}
              </CardHeader>

              <CardContent className="mt-auto space-y-3">
                <dl className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border bg-muted/20 px-3 py-2">
                    <dt className="text-muted-foreground">Environment</dt>
                    <dd className="mt-0.5 truncate text-sm font-medium">
                      {tracker.environment}
                    </dd>
                  </div>
                  <div className="rounded-lg border bg-muted/20 px-3 py-2">
                    <dt className="text-muted-foreground">Updates</dt>
                    <dd className="mt-0.5 text-sm font-medium">
                      {tracker.updateCount}
                    </dd>
                  </div>
                </dl>

                <div className="flex items-center justify-between gap-2 border-t pt-3 text-xs">
                  <span className="text-muted-foreground">
                    Scheduled {formatUtc(tracker.scheduledAtUtc)}
                  </span>
                  <Link
                    href={`/deployment-tracker/${tracker.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    Open →
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <CreateTrackerSheet open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function RocketIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground" aria-hidden="true">
      <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
      <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
      <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
    </svg>
  );
}
