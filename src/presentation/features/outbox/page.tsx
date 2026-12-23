"use client";

import { useMemo, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEmails } from "@/application/hooks/use-deployment-requests";
import { useProducts } from "@/application/hooks/use-products";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/presentation/components/shared/empty-state";
import { Skeleton } from "@/presentation/components/shared/skeleton";
import { formatDateTime } from "@/lib/format";
import type { EmailKind } from "@/domain/types";

const KIND_META: Record<EmailKind, { label: string; variant: "info" | "success" | "secondary" }> = {
  deployment_approval: { label: "Approval request", variant: "info" },
  deployment_decision: { label: "Decision", variant: "success" },
  team_assignment: { label: "Team assignment", variant: "secondary" },
};

const FILTERS: { id: "all" | EmailKind; label: string }[] = [
  { id: "all", label: "All email" },
  { id: "deployment_approval", label: "Approval requests" },
  { id: "deployment_decision", label: "Decisions" },
  { id: "team_assignment", label: "Team assignments" },
];

export default function OutboxPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl p-4 py-8 sm:p-8">
          <Skeleton className="h-96 rounded-xl" />
        </div>
      }
    >
      <OutboxContent />
    </Suspense>
  );
}

function OutboxContent() {
  const { data: emails, isLoading } = useEmails();
  const { data: products } = useProducts();
  const searchParams = useSearchParams();
  const [filter, setFilter] = useState<"all" | EmailKind>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [showText, setShowText] = useState(false);

  const productFilter = showAllProducts ? null : searchParams.get("product");

  const productNames = useMemo(
    () => new Map((products ?? []).map((product) => [product.id, product.name])),
    [products],
  );

  const visible = (emails ?? []).filter(
    (email) =>
      (filter === "all" || email.kind === filter) &&
      (!productFilter || email.productId === productFilter),
  );

  const selected = visible.find((email) => email.id === selectedId) ?? visible[0] ?? null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 py-8 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Email outbox</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every deployment approval request, decision and team assignment
            email produced by ReleaseForge.
          </p>
        </div>
        {productFilter && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowAllProducts(true)}
          >
            Showing {productNames.get(productFilter) ?? productFilter} · clear filter
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((item) => {
          const count =
            item.id === "all"
              ? (emails ?? []).length
              : (emails ?? []).filter((email) => email.kind === item.id).length;
          const active = filter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              aria-pressed={active}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-accent"
              }`}
            >
              {item.label}
              <span className="rounded-full bg-background px-1.5 text-[10px] font-semibold text-foreground">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {isLoading && <Skeleton className="h-96 rounded-xl" />}

      {!isLoading && visible.length === 0 && (
        <EmptyState
          icon={<MailIcon />}
          title="No email yet"
          description="Create a product or service, or request a deployment approval, and the generated email will appear here."
          action={
            <Link
              href="/products"
              className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium shadow-sm transition-colors hover:bg-accent"
            >
              Go to products
            </Link>
          }
        />
      )}

      {!isLoading && visible.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <div className="flex flex-col gap-2">
            {visible.map((email) => {
              const active = selected?.id === email.id;
              const meta = KIND_META[email.kind];
              return (
                <button
                  key={email.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(email.id);
                    setShowText(false);
                  }}
                  className={`cursor-pointer rounded-lg border p-3 text-left transition-colors ${
                    active
                      ? "border-primary/40 bg-primary/5"
                      : "bg-card hover:bg-muted/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={meta.variant} className="text-[10px]">
                      {meta.label}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">
                      {formatDateTime(email.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-sm font-medium">
                    {email.subject}
                  </p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    To {email.to.join(", ")}
                  </p>
                </button>
              );
            })}
          </div>

          {selected && (
            <Card className="overflow-hidden">
              <CardContent className="p-0">
                <div className="border-b p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-semibold">{selected.subject}</h2>
                    <div className="flex items-center gap-1 rounded-md border p-0.5">
                      <button
                        type="button"
                        onClick={() => setShowText(false)}
                        aria-pressed={!showText}
                        className={`cursor-pointer rounded px-2 py-1 text-xs font-medium ${
                          !showText ? "bg-primary/10 text-primary" : "text-muted-foreground"
                        }`}
                      >
                        HTML
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowText(true)}
                        aria-pressed={showText}
                        className={`cursor-pointer rounded px-2 py-1 text-xs font-medium ${
                          showText ? "bg-primary/10 text-primary" : "text-muted-foreground"
                        }`}
                      >
                        Plain text
                      </button>
                    </div>
                  </div>
                  <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                    <div>
                      <dt className="text-muted-foreground">To</dt>
                      <dd className="mt-0.5 font-medium">{selected.to.join(", ")}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Cc</dt>
                      <dd className="mt-0.5 font-medium">
                        {selected.cc.length ? selected.cc.join(", ") : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Product</dt>
                      <dd className="mt-0.5 font-medium">
                        <Link
                          href={`/products/${selected.productId}`}
                          className="text-primary hover:underline"
                        >
                          {productNames.get(selected.productId) ?? selected.productId}
                        </Link>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Sent</dt>
                      <dd className="mt-0.5 font-medium">
                        {formatDateTime(selected.createdAt)}
                      </dd>
                    </div>
                  </dl>
                </div>

                {showText ? (
                  <pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap p-5 font-mono text-xs text-muted-foreground">
                    {selected.text}
                  </pre>
                ) : (
                  <iframe
                    title={`Email preview: ${selected.subject}`}
                    srcDoc={selected.html}
                    sandbox=""
                    className="h-[32rem] w-full border-0 bg-white"
                  />
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

function MailIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground" aria-hidden="true">
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  );
}
