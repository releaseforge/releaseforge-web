"use client";

import type { ReactNode } from "react";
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
import { Skeleton } from "@/presentation/components/shared/skeleton";
import { UserAvatar } from "@/presentation/components/shared/user-avatar";
import type { TeamMember, User } from "@/domain/types";

interface TeamPanelProps {
  ownerId: string | null;
  members: TeamMember[];
  title?: string;
  description?: string;
  emptyHint?: string;
  onManage?: () => void;
  footer?: ReactNode;
}

interface TeamRow {
  user: User;
  role: string;
  isOwner: boolean;
}

export function TeamPanel({
  ownerId,
  members,
  title = "Team & ownership",
  description = "Who builds, tests and approves deployments",
  emptyHint = "Assign a DevOps owner and the developers, QA and product people who deliver this work.",
  onManage,
  footer,
}: TeamPanelProps) {
  const { data: users, isLoading } = useUsers();

  if (isLoading) {
    return <Skeleton className="h-64 rounded-xl" />;
  }

  const byId = new Map((users ?? []).map((user) => [user.id, user]));
  const rows: TeamRow[] = [];
  const seen = new Set<string>();

  const owner = ownerId ? byId.get(ownerId) : undefined;

  if (owner) {
    rows.push({ user: owner, role: "DevOps", isOwner: true });
    seen.add(owner.id);
  }

  for (const member of members) {
    const user = byId.get(member.userId);
    if (!user || seen.has(user.id)) continue;
    seen.add(user.id);
    rows.push({ user, role: member.role, isOwner: false });
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription className="mt-1">{description}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary">
              {rows.length} {rows.length === 1 ? "member" : "members"}
            </Badge>
            {onManage && (
              <Button variant="outline" size="sm" onClick={onManage}>
                <EditIcon />
                Manage team
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {rows.length === 0 ? (
          <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed p-4">
            <p className="text-sm font-medium">No one assigned yet</p>
            <p className="text-xs text-muted-foreground">{emptyHint}</p>
            {onManage && (
              <Button variant="outline" size="sm" onClick={onManage}>
                Add team members
              </Button>
            )}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {rows.map(({ user, role, isOwner }) => (
              <div
                key={user.id}
                className={`flex items-start gap-3 rounded-lg border p-3 ${
                  isOwner ? "border-primary/30 bg-primary/5" : "bg-muted/20"
                }`}
              >
                <UserAvatar name={user.name} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-sm font-semibold">{user.name}</p>
                    {isOwner && (
                      <Badge variant="info" className="text-[10px]">
                        DevOps owner
                      </Badge>
                    )}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {user.title} · {role}
                  </p>
                  <a
                    href={`mailto:${user.email}`}
                    className="mt-1 block truncate text-xs text-primary hover:underline"
                  >
                    {user.email}
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}

        {footer && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
            {footer}
          </div>
        )}
      </CardContent>
    </Card>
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
