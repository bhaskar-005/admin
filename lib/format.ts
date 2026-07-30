import { formatDistanceToNowStrict, format, parseISO } from "date-fns";

/** Formatting helpers. Absolute times are UTC, relative times are for scanning. */

export function relative(iso: string | null | undefined): string {
  if (!iso) return "—";
  return `${formatDistanceToNowStrict(parseISO(iso))} ago`;
}

export function relativeFuture(iso: string | null | undefined): string {
  if (!iso) return "—";
  return `in ${formatDistanceToNowStrict(parseISO(iso))}`;
}

export function absolute(iso: string | null | undefined): string {
  if (!iso) return "—";
  return `${format(parseISO(iso), "d MMM yyyy, HH:mm")} UTC`;
}

export function dateOnly(iso: string | null | undefined): string {
  if (!iso) return "—";
  return format(parseISO(iso), "d MMM yyyy");
}

export function num(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return n.toLocaleString("en-IN");
}

export function pct(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;
}

/** "fake_profile" to "Fake profile". Used for every enum shown to a human. */
export function humanize(s: string): string {
  const t = s.replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function durationMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  if (h < 24) return `${h}h ${minutes % 60}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}
