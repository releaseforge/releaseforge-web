"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { usePendingApprovalCount } from "@/application/hooks/use-deployment-requests";

const navLinks = [
  { href: "/", label: "Dashboard" },
  { href: "/products", label: "Products" },
  { href: "/deployment-tracker", label: "Deployments" },
  { href: "/outbox", label: "Outbox" },
];

export function Navbar() {
  const pathname = usePathname();
  const { data: pendingCount } = usePendingApprovalCount();

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
        <div className="flex min-w-0 items-center gap-3 sm:gap-8">
          <Link href="/products" className="flex shrink-0 items-center gap-2 font-bold text-lg tracking-tight">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></svg>
            <span className="hidden sm:inline">ReleaseForge</span>
          </Link>
          <nav className="flex min-w-0 items-center gap-0.5 overflow-x-auto sm:gap-1">
            {navLinks.map((link) => {
              const isActive =
                link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium transition-colors sm:px-3 ${
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  }`}
                >
                  {link.label}
                  {link.href === "/outbox" && Boolean(pendingCount) && (
                    <span
                      className="inline-flex min-w-4 items-center justify-center rounded-full bg-amber-100 px-1 text-[10px] font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-400"
                      title={`${pendingCount} deployment approval${pendingCount === 1 ? "" : "s"} pending`}
                    >
                      {pendingCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ThemeSwitcher />
        </div>
      </div>
    </header>
  );
}
