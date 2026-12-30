"use client";

import Link from "next/link";
import { useState } from "react";
import { useProducts } from "@/application/hooks/use-products";
import { useUsers } from "@/application/hooks/use-users";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/presentation/components/shared/skeleton";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { UserAvatar } from "@/presentation/components/shared/user-avatar";
import { ProductSetupWizard } from "@/presentation/features/products/product-setup-wizard";
import type { EnvironmentState } from "@/data/repositories/product-repository";

const stateMeta: Record<
  EnvironmentState,
  { label: string; dot: string; text: string }
> = {
  healthy: {
    label: "Healthy",
    dot: "bg-emerald-500",
    text: "text-emerald-700 dark:text-emerald-400",
  },
  deploying: {
    label: "Deploying",
    dot: "bg-amber-500 animate-pulse",
    text: "text-amber-700 dark:text-amber-400",
  },
  failing: {
    label: "Unhealthy",
    dot: "bg-destructive",
    text: "text-destructive",
  },
  inactive: {
    label: "Not deployed",
    dot: "bg-muted-foreground/40",
    text: "text-muted-foreground",
  },
};

export default function ProductsPage() {
  const { data: products, isLoading, error } = useProducts();
  const { data: users } = useUsers();
  const [formOpen, setFormOpen] = useState(false);

  const usersById = new Map((users ?? []).map((user) => [user.id, user]));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 py-8 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Products</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Each product groups the services you ship together — for example
            Ironfleet with its web, API and ingestor.
          </p>
        </div>
        <Button onClick={() => setFormOpen(true)}>
          <PlusIcon />
          New product
        </Button>
      </div>

      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-52 rounded-xl" />
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          Could not load products: {error.message}
        </div>
      )}

      {!isLoading && products && products.length === 0 && (
        <EmptyState
          icon={<BoxIcon />}
          title="No products yet"
          description="Create your first product, then add the services that make it up."
          action={<Button onClick={() => setFormOpen(true)}>Create product</Button>}
        />
      )}

      {!isLoading && products && products.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const owner = product.devOpsOwnerId
              ? usersById.get(product.devOpsOwnerId)
              : undefined;

            return (
              <Card
                key={product.id}
                className="flex flex-col transition-colors hover:border-primary/40"
              >
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="truncate">
                        <Link
                          href={`/products/${product.id}`}
                          className="hover:text-primary"
                        >
                          {product.name}
                        </Link>
                      </CardTitle>
                      <CardDescription className="mt-1 line-clamp-2">
                        {product.description ?? "No description yet."}
                      </CardDescription>
                    </div>
                    {owner && <UserAvatar name={owner.name} size="lg" />}
                  </div>
                </CardHeader>

                <CardContent className="mt-auto space-y-4">
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="rounded-lg border bg-muted/20 px-3 py-2">
                      <p className="text-xs text-muted-foreground">Services</p>
                      <p className="text-lg font-semibold">{product.serviceCount}</p>
                    </div>
                    <div className="rounded-lg border bg-muted/20 px-3 py-2">
                      <p className="text-xs text-muted-foreground">Team</p>
                      <p className="text-lg font-semibold">{product.teamCount}</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Environments
                    </p>
                    {product.environments.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No environments configured.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {product.environments.map((environment) => {
                          const meta = stateMeta[environment.state];
                          return (
                            <span
                              key={environment.id}
                              className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-[11px] font-medium"
                              title={`${environment.name}: ${meta.label}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${meta.dot}`}
                                aria-hidden="true"
                              />
                              <span className="capitalize">{environment.slug}</span>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t pt-3">
                    <span className="text-xs text-muted-foreground">
                      {product.releaseCount}{" "}
                      {product.releaseCount === 1 ? "release" : "releases"}
                    </span>
                    <Link
                      href={`/products/${product.id}`}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Open product →
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {formOpen && (
        <ProductSetupWizard open={formOpen} onOpenChange={setFormOpen} />
      )}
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

function BoxIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground" aria-hidden="true">
      <path d="M21 8v13H3V8" />
      <path d="M1 3h22v5H1z" />
      <path d="M10 12h4" />
    </svg>
  );
}
