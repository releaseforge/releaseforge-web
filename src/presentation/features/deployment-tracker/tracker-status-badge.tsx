import type { ReactNode } from "react";
import type { TrackerStatus, TrackerUpdateStatus } from "@/domain/types";

interface PillStyle {
  label: string;
  className: string;
  icon: ReactNode;
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      {children}
    </svg>
  );
}

const checkIcon = (
  <Icon>
    <path d="M20 6 9 17l-5-5" />
  </Icon>
);

const updateStyles: Record<TrackerUpdateStatus, PillStyle> = {
  Done: {
    label: "Done",
    className:
      "border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400",
    icon: checkIcon,
  },
  InProgress: {
    label: "In progress",
    className:
      "border-transparent bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-400",
    icon: (
      <Icon>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </Icon>
    ),
  },
  Issue: {
    label: "Issue",
    className:
      "border-transparent bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-400",
    icon: (
      <Icon>
        <path d="M12 3 2 21h20z" />
        <path d="M12 10v4M12 17.5v.01" />
      </Icon>
    ),
  },
  Blocked: {
    label: "Blocked",
    className:
      "border-transparent bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400",
    icon: (
      <Icon>
        <circle cx="12" cy="12" r="9" />
        <path d="m5.7 5.7 12.6 12.6" />
      </Icon>
    ),
  },
  Verified: {
    label: "Verified",
    className:
      "border-transparent bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300",
    icon: (
      <Icon>
        <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />
        <path d="m9 12 2 2 4-4" />
      </Icon>
    ),
  },
};

const trackerStyles: Record<TrackerStatus, PillStyle> = {
  Scheduled: {
    label: "Scheduled",
    className: "border-transparent bg-secondary text-secondary-foreground",
    icon: (
      <Icon>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </Icon>
    ),
  },
  InProgress: {
    label: "In progress",
    className:
      "border-transparent bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-400",
    icon: (
      <Icon>
        <path d="m6 4 14 8-14 8z" />
      </Icon>
    ),
  },
  Success: {
    label: "Success",
    className:
      "border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400",
    icon: checkIcon,
  },
  Failed: {
    label: "Failed",
    className:
      "border-transparent bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400",
    icon: (
      <Icon>
        <path d="M18 6 6 18M6 6l12 12" />
      </Icon>
    ),
  },
  RolledBack: {
    label: "Rolled back",
    className:
      "border-transparent bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-400",
    icon: (
      <Icon>
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
        <path d="M3 3v5h5" />
      </Icon>
    ),
  },
};

function Pill({ style }: { style: PillStyle }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.className}`}
    >
      {style.icon}
      {style.label}
    </span>
  );
}

export function UpdateStatusBadge({ status }: { status: TrackerUpdateStatus }) {
  return <Pill style={updateStyles[status] ?? updateStyles.InProgress} />;
}

export function TrackerStatusBadge({ status }: { status: TrackerStatus }) {
  return <Pill style={trackerStyles[status] ?? trackerStyles.Scheduled} />;
}
