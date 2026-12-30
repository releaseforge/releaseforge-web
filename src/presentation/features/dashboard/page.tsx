"use client";

import { useState } from "react";
import { MetricBar } from "@/presentation/features/dashboard/components/metric-bar";
import { ActiveDeployments } from "@/presentation/features/dashboard/components/active-deployments";
import { ActivityFeed } from "@/presentation/features/dashboard/components/activity-feed";
import { EnvironmentGrid } from "@/presentation/features/dashboard/components/environment-grid";
import { DeploymentTrendChart } from "@/presentation/features/dashboard/components/deployment-trend-chart";
import { QuickDeployCarousel } from "@/presentation/features/dashboard/components/quick-deploy-carousel";
import { CreateTrackerSheet } from "@/presentation/features/deployment-tracker/create-tracker-sheet";
import { SectionHeader } from "@/presentation/components/shared/section-header";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { useProducts } from "@/application/hooks/use-products";
import {
  useDashboardMetrics,
  useActiveDeployments,
  usePendingApprovalItems,
  useRecentActivity,
  useEnvironmentHealth,
} from "@/application/hooks/use-dashboard";

export default function DashboardPage() {
  const [deployOpen, setDeployOpen] = useState(false);
  const [deployPreset, setDeployPreset] = useState<{
    productId: string;
    name: string;
    environment: string;
  } | null>(null);

  const { data: products, isLoading: productsLoading } = useProducts();
  const { data: metrics, isLoading: metricsLoading, error: metricsError } = useDashboardMetrics();
  const {
    data: activeDeployments,
    isLoading: activeLoading,
    error: activeError,
  } = useActiveDeployments();
  const {
    data: pendingApprovals,
    isLoading: approvalsLoading,
    error: approvalsError,
  } = usePendingApprovalItems();
  const {
    data: recentActivity,
    isLoading: activityLoading,
    error: activityError,
  } = useRecentActivity(150);
  const {
    data: environments,
    isLoading: envsLoading,
    error: envsError,
  } = useEnvironmentHealth();

  if (metricsError) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-4 p-8 py-24">
        <p className="text-destructive font-medium">Failed to load dashboard</p>
        <p className="text-sm text-muted-foreground">Something went wrong. Please try again.</p>
        <Button variant="outline" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 p-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Live deployment status, pending approvals, and environment health
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            size="sm"
            onClick={() => {
              setDeployPreset(null);
              setDeployOpen(true);
            }}
          >
            <PlusIcon />
            New deployment
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <MetricBar metrics={metrics} isLoading={metricsLoading} />

      {/* 1-Click Quick Deploy Carousel */}
      <QuickDeployCarousel
        products={products}
        environments={environments}
        isLoading={productsLoading || envsLoading}
        onQuickDeploy={(preset) => {
          setDeployPreset(preset);
          setDeployOpen(true);
        }}
      />

      {/* Action Needed & In Progress */}
      <section id="action-needed" className="flex flex-col gap-3">
        <SectionHeader
          title="Action Needed & In Progress"
          description="Pending approval requests and currently running deployments"
        />
        <ActiveDeployments
          deployments={activeDeployments}
          pendingApprovals={pendingApprovals}
          isLoading={activeLoading || approvalsLoading}
          error={activeError ?? approvalsError}
        />
      </section>

      {/* Deployment Trend Chart */}
      <section className="flex flex-col gap-3">
        <SectionHeader
          title="Deployment Volume & Outcomes"
          description="Daily deployment outcomes matched to your active theme"
        />
        <DeploymentTrendChart
          items={recentActivity}
          isLoading={activityLoading}
          error={activityError}
        />
      </section>

      <Separator />

      {/* Main 2-column body */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <section className="flex flex-col gap-4 lg:col-span-2">
          <SectionHeader
            title="Recent Activity"
            description="Latest deployments across all services"
          />
          <ActivityFeed
            items={recentActivity?.slice(0, 8)}
            isLoading={activityLoading}
            error={activityError}
          />
        </section>

        <section id="environments" className="flex flex-col gap-4 lg:col-span-1">
          <SectionHeader
            title="Environment Health"
            description="Unhealthy & production environments first"
          />
          <EnvironmentGrid
            environments={environments}
            isLoading={envsLoading}
            error={envsError}
          />
        </section>
      </div>

      <CreateTrackerSheet
        key={`${deployPreset?.productId ?? "none"}-${deployPreset?.name ?? "default"}-${deployPreset?.environment ?? "Staging"}`}
        open={deployOpen}
        onOpenChange={setDeployOpen}
        initialProductId={deployPreset?.productId}
        initialName={deployPreset?.name}
        initialEnvironment={deployPreset?.environment}
      />
    </div>
  );
}

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}
