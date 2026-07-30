import type { Audience } from "@/lib/api/types";
import { humanize } from "@/lib/format";

/**
 * Renders an audience filter object as a readable sentence. Used in the campaign list and
 * detail, so nobody has to decode a JSON blob to know who a blast went to.
 */
export function audienceSentence(a: Audience): string {
  const parts: string[] = ["Active"];

  if (a.membership?.length) parts.push(a.membership.map(humanize).join(" or "));
  if (a.gender?.length) parts.push(a.gender.map(humanize).join(" or "));
  if (a.ageMin !== undefined || a.ageMax !== undefined) {
    parts.push(`${a.ageMin ?? 18} to ${a.ageMax ?? 99}`);
  }
  if (a.verified === true) parts.push("verified");
  if (a.verified === false) parts.push("not verified");
  if (a.onboardingState?.length === 1 && a.onboardingState[0] === "completed") {
    parts.push("onboarded");
  }
  if (a.lastActiveWithinDays != null) parts.push(`active in ${a.lastActiveWithinDays}d`);
  if (a.inactiveForDays != null) parts.push(`inactive ${a.inactiveForDays}d+`);
  if (a.language?.length) parts.push(a.language.map((l) => l.toUpperCase()).join("/"));
  if (a.platform?.length) parts.push(a.platform.join("/"));
  if (a.city) parts.push(`${a.city}${a.radiusKm ? ` ${a.radiusKm}km` : ""}`);
  if (a.userIds?.length) parts.push(`${a.userIds.length} specific users`);

  return parts.join(", ");
}

export function AudienceSummary({ audience }: { audience: Audience }) {
  return <span className="text-sm">{audienceSentence(audience)}</span>;
}
