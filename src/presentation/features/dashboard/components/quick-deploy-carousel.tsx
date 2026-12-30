"use client";

import { useRef } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/presentation/components/shared/skeleton";
import type { EnvironmentHealth, Product } from "@/domain/types";

interface QuickDeployCarouselProps {
  products: Product[] | undefined;
  environments: EnvironmentHealth[] | undefined;
  isLoading: boolean;
  onQuickDeploy: (preset: {
    productId: string;
    name: string;
    environment: string;
  }) => void;
}

export function QuickDeployCarousel({
  products,
  environments,
  isLoading,
  onQuickDeploy,
}: QuickDeployCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  const scroll = (dir: "left" | "right") => {
    const el = trackRef.current;
    if (!el) return;
    const offset = dir === "left" ? -320 : 320;
    el.scrollBy({ left: offset, behavior: "smooth" });
  };

  if (isLoading) {
    return (
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-32 w-64 shrink-0 rounded-xl" />
        ))}
      </div>
    );
  }

  if (!products || products.length === 0) {
    return null;
  }

  return (
    <div className="relative">
      <div className="mb-3 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Quick Deploy</h2>
          <p className="text-xs text-muted-foreground">
            Start a tracked deployment for any product in one click
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Scroll left"
            onClick={() => scroll("left")}
            className="h-8 w-8 rounded-full"
          >
            <ChevronLeft />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Scroll right"
            onClick={() => scroll("right")}
            className="h-8 w-8 rounded-full"
          >
            <ChevronRight />
          </Button>
        </div>
      </div>

      <div
        ref={trackRef}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {products.map((product) => {
          const prodEnvs = (environments ?? []).filter(
            (e) => e.productId === product.id || e.productName === product.name,
          );
          const targetEnv =
            prodEnvs.find((e) => e.environmentName.toLowerCase().includes("stag"))
              ?.environmentName ??
            prodEnvs.find((e) => e.environmentName.toLowerCase().includes("prod"))
              ?.environmentName ??
            prodEnvs[0]?.environmentName ??
            "Staging";

          return (
            <div
              key={product.id}
              className="flex w-68 shrink-0 snap-start flex-col justify-between gap-3 rounded-xl border bg-card p-4 shadow-sm transition-colors hover:border-primary/40"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/products/${product.id}`}
                    className="font-semibold text-sm hover:text-primary transition-colors truncate"
                  >
                    {product.name}
                  </Link>
                  <Badge variant="secondary" className="shrink-0 text-[10px]">
                    {targetEnv}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2 min-h-[2rem]">
                  {product.description || `${prodEnvs.length} environments configured`}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 border-t pt-3">
                <span className="text-[11px] text-muted-foreground">
                  {prodEnvs.length} {prodEnvs.length === 1 ? "env" : "envs"}
                </span>
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    onQuickDeploy({
                      productId: product.id,
                      name: `${product.name} ${targetEnv} deploy`,
                      environment: targetEnv,
                    })
                  }
                >
                  <RocketIcon />
                  Deploy
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ChevronLeft() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function RocketIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
      <path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
    </svg>
  );
}
