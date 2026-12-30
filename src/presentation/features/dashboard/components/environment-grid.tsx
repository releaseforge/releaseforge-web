"use client";

import { useState } from "react";
import Link from "next/link";
import { Skeleton } from "@/presentation/components/shared/skeleton";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { StatusBadge } from "@/presentation/components/shared/status-badge";
import type { EnvironmentHealth } from "@/domain/types";

interface EnvironmentGridProps {
  environments: EnvironmentHealth[] | undefined;
  isLoading: boolean;
  error?: unknown;
}

const statusMeta: Record<string, { label: string; color: string }> = {
  healthy: { label: "Healthy", color: "success" },
  degraded: { label: "Deploying", color: "warning" },
  down: { label: "Unhealthy", color: "destructive" },
  inactive: { label: "Inactive", color: "secondary" },
};

const statusDotColor: Record<string, string> = {
  healthy: "bg-emerald-500",
  degraded: "bg-amber-500",
  down: "bg-destructive",
  inactive: "bg-muted-foreground",
};

const statusRank: Record<EnvironmentHealth["status"], number> = {
  down: 0,
  degraded: 1,
  healthy: 2,
  inactive: 3,
};

export function EnvironmentGrid({ environments, isLoading, error }: EnvironmentGridProps) {
  const [filter, setFilter] = useState<"attention" | "all">("attention");

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-20 rounded-xl" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
        Unable to load environment health.
      </div>
    );
  }

  if (!environments || environments.length === 0) {
    return (
      <EmptyState
        icon={<LayersIcon />}
        title="No environments configured"
        description="Create environments to track deployment health across your infrastructure."
      />
    );
  }

  const sorted = [...environments].sort((a, b) => statusRank[a.status] - statusRank[b.status]);
  const attentionList = sorted.filter(
    (e) =>
      e.status === "down" ||
      e.status === "degraded" ||
      e.environmentSlug.includes("prod") ||
      e.environmentName.toLowerCase().includes("prod"),
  );
  const visible = filter === "attention" && attentionList.length > 0 ? attentionList : sorted;

  return (
    <div className="space-y-3">
      {attentionList.length > 0 && attentionList.length < sorted.length && (
        <div className="flex items-center gap-1 rounded-lg border bg-muted/40 p-1 text-xs">
          <button
            type="button"
            onClick={() => setFilter("attention")}
            className={`flex-1 rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
              filter === "attention"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Key &amp; Prod ({attentionList.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`flex-1 rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
              filter === "all"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            All ({sorted.length})
          </button>
        </div>
      )}

      <div className="space-y-2.5">
        {visible.map((env) => {
          const meta = statusMeta[env.status] ?? { label: env.status, color: "secondary" };
          const card = (
            <div className="rounded-xl border bg-card p-3.5 shadow-sm transition-colors hover:border-primary/40 hover:bg-accent/20">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${statusDotColor[env.status]}`} />
                    <span className="font-medium text-sm truncate">{env.environmentName}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground truncate">
                    {env.productName}
                  </p>
                </div>
                <StatusBadge label={meta.label} color={meta.color} />
              </div>
              {env.lastDeployment && (
                <p className="mt-2 truncate border-t pt-2 text-xs text-muted-foreground">
                  {env.lastServiceName ? `${env.lastServiceName}` : "Last deployed"}
                  {env.lastVersion ? ` (${env.lastVersion})` : ""} ·{" "}
                  {new Date(env.lastDeployment).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              )}
            </div>
          );

          return env.productId ? (
            <Link
              key={`${env.productName}-${env.environmentId}`}
              href={`/products/${env.productId}`}
              className="block"
            >
              {card}
            </Link>
          ) : (
            <div key={`${env.productName}-${env.environmentId}`}>{card}</div>
          );
        })}
      </div>
    </div>
  );
}

function LayersIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground">
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 17 12 22 22 17" />
      <polyline points="2 12 12 17 22 12" />
    </svg>
  );
}
