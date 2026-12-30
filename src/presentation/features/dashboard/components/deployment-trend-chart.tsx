"use client";

import { useMemo, useState } from "react";
import { Skeleton } from "@/presentation/components/shared/skeleton";
import type { ActivityItem } from "@/domain/types";

interface DeploymentTrendChartProps {
  items: ActivityItem[] | undefined;
  isLoading: boolean;
  error?: unknown;
}

type RangeDays = 7 | 14 | 30;

interface DayBucket {
  key: string;
  label: string;
  succeeded: number;
  failed: number;
  other: number;
  total: number;
}

function buildBuckets(items: ActivityItem[], days: RangeDays): DayBucket[] {
  const now = new Date();
  const buckets = new Map<string, DayBucket>();

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    buckets.set(key, { key, label, succeeded: 0, failed: 0, other: 0, total: 0 });
  }

  for (const item of items) {
    const key = new Date(item.timestamp).toISOString().slice(0, 10);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.total += 1;
    if (item.status === "Succeeded") {
      bucket.succeeded += 1;
    } else if (item.status === "Failed" || item.status === "RolledBack") {
      bucket.failed += 1;
    } else {
      bucket.other += 1;
    }
  }

  return Array.from(buckets.values());
}

export function DeploymentTrendChart({
  items,
  isLoading,
  error,
}: DeploymentTrendChartProps) {
  const [range, setRange] = useState<RangeDays>(14);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const buckets = useMemo(() => buildBuckets(items ?? [], range), [items, range]);

  const totals = useMemo(() => {
    return buckets.reduce(
      (acc, b) => ({
        total: acc.total + b.total,
        succeeded: acc.succeeded + b.succeeded,
        failed: acc.failed + b.failed,
      }),
      { total: 0, succeeded: 0, failed: 0 },
    );
  }, [buckets]);

  if (isLoading) {
    return <Skeleton className="h-56 w-full rounded-xl" />;
  }

  if (error) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
        Unable to load deployment trend data.
      </div>
    );
  }

  const maxTotal = Math.max(1, ...buckets.map((b) => b.total));
  const hovered = buckets.find((b) => b.key === hoveredKey) ?? null;

  return (
    <div className="rounded-xl border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-primary" />
            <span className="text-muted-foreground">Succeeded</span>
            <span className="font-semibold text-foreground">{totals.succeeded}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-destructive" />
            <span className="text-muted-foreground">Failed / Rolled back</span>
            <span className="font-semibold text-foreground">{totals.failed}</span>
          </div>
          <div className="text-muted-foreground">
            Total <span className="font-semibold text-foreground">{totals.total}</span>
          </div>
        </div>

        <div
          role="group"
          aria-label="Chart time range"
          className="inline-flex items-center rounded-lg border bg-muted/40 p-0.5 text-xs"
        >
          {([7, 14, 30] as RangeDays[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setRange(d)}
              className={`rounded-md px-2.5 py-1 font-medium transition-all cursor-pointer ${
                range === d
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      {/* Interactive SVG Bar Chart */}
      <div className="relative mt-5">
        <div className="flex h-36 items-end gap-1.5 border-b border-border pb-1">
          {buckets.map((bucket) => {
            const heightPct = (bucket.total / maxTotal) * 100;
            const succPct = bucket.total > 0 ? (bucket.succeeded / bucket.total) * 100 : 0;
            const failPct = bucket.total > 0 ? (bucket.failed / bucket.total) * 100 : 0;
            const isHovered = hoveredKey === bucket.key;

            return (
              <div
                key={bucket.key}
                onMouseEnter={() => setHoveredKey(bucket.key)}
                onMouseLeave={() => setHoveredKey(null)}
                className="group relative flex h-full flex-1 flex-col justify-end"
              >
                <div
                  style={{ height: `${Math.max(bucket.total > 0 ? 8 : 2, heightPct)}%` }}
                  className={`flex w-full flex-col-reverse overflow-hidden rounded-t-sm transition-all duration-200 ${
                    bucket.total === 0
                      ? "bg-muted/60"
                      : isHovered
                        ? "ring-2 ring-ring ring-offset-1 ring-offset-background"
                        : "opacity-90 hover:opacity-100"
                  }`}
                >
                  {bucket.succeeded > 0 && (
                    <div
                      style={{ height: `${succPct}%` }}
                      className="w-full bg-primary transition-all duration-200"
                    />
                  )}
                  {bucket.failed > 0 && (
                    <div
                      style={{ height: `${failPct}%` }}
                      className="w-full bg-destructive transition-all duration-200"
                    />
                  )}
                  {bucket.other > 0 && (
                    <div className="w-full flex-1 bg-amber-500/80" />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* X-axis labels */}
        <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
          <span>{buckets[0]?.label}</span>
          {hovered ? (
            <span className="font-medium text-foreground">
              {hovered.label}: {hovered.succeeded} succeeded, {hovered.failed} failed
              {hovered.other > 0 ? `, ${hovered.other} active` : ""}
            </span>
          ) : (
            <span>Hover a bar for daily breakdown</span>
          )}
          <span>{buckets[buckets.length - 1]?.label}</span>
        </div>
      </div>
    </div>
  );
}
