import { deploymentTrackerApi } from "@/data/api/deployment-tracker";

export const TRACKER_MANAGER_ROLES = ["Admin", "DevOps", "ReleaseManager"];
export const TRACKER_CONTRIBUTOR_ROLES = [
  ...TRACKER_MANAGER_ROLES,
  "QA",
  "Developer",
];

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const MAX_ATTACHMENTS = 5;

export function canManageTrackers(roles: string[] | undefined): boolean {
  return (roles ?? []).some((role) => TRACKER_MANAGER_ROLES.includes(role));
}

export function canContributeToTrackers(roles: string[] | undefined): boolean {
  return (roles ?? []).some((role) => TRACKER_CONTRIBUTOR_ROLES.includes(role));
}

export function canEditUpdate(
  roles: string[] | undefined,
  userId: string | undefined,
  authorId: string,
): boolean {
  const list = roles ?? [];
  return list.includes("Admin") || list.includes("DevOps") || userId === authorId;
}

export function authorRoleFor(roles: string[] | undefined): string {
  const list = roles ?? [];
  if (list.includes("DevOps")) return "DevOps";
  if (list.includes("QA")) return "QA";
  return "Dev";
}

export function formatUtc(value: string | null | undefined, fallback = "—"): string {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace(/\.0$/, "")} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, "")} MB`;
}

export function parseEmails(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(/[;,\s]+/)
        .map((part) => part.trim().toLowerCase())
        .filter(Boolean),
    ),
  );
}

export async function downloadAttachment(
  contentUrl: string,
  fileName: string,
): Promise<void> {
  const blob = await deploymentTrackerApi.downloadAttachment(contentUrl);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
