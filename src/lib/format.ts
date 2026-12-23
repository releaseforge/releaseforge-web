const SHORT_OPTIONS: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
};

const LONG_OPTIONS: Intl.DateTimeFormatOptions = {
  ...SHORT_OPTIONS,
  weekday: "short",
};

export function formatDateTime(value: string | null, fallback = "—"): string {
  if (!value) return fallback;
  return new Date(value).toLocaleString(undefined, SHORT_OPTIONS);
}

export function formatDateTimeWithWeekday(
  value: string | null,
  fallback = "Not scheduled",
): string {
  if (!value) return fallback;
  return new Date(value).toLocaleString(undefined, LONG_OPTIONS);
}
