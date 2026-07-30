import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { humanize } from "@/lib/format";

/**
 * The one place a status string becomes a colour. Every screen uses this, so
 * "suspended" is never green somewhere. Mapping is UI doc §2.4.
 */

type Tone = "positive" | "caution" | "negative" | "neutral" | "brand";

const TONE_BY_STATUS: Record<string, Tone> = {
  // users
  active: "positive",
  paused: "caution",
  suspended: "negative",
  deleted: "neutral",
  // membership
  gold: "brand",
  free: "neutral",
  // verification
  pending: "caution",
  in_review: "caution",
  approved: "positive",
  rejected: "negative",
  // photos
  // campaigns
  draft: "neutral",
  scheduled: "caution",
  sending: "caution",
  sent: "positive",
  cancelled: "neutral",
  failed: "negative",
  // admin accounts
  disabled: "negative",
  // content
  inactive: "neutral",
  // reports
  open: "caution",
  actioned: "positive",
  dismissed: "neutral",
  // roles
  superadmin: "brand",
  admin: "neutral",
  // delivery
  delivered: "positive",
};

const TONE_CLASS: Record<Tone, string> = {
  positive: "bg-success-bg text-success-fg border-success/25",
  caution: "bg-warn-bg text-warn-fg border-warn/25",
  negative: "bg-danger-bg text-danger-fg border-danger/25",
  neutral: "bg-muted text-muted-foreground border-border",
  brand: "bg-accent text-accent-foreground border-primary/25",
};

export function StatusBadge({
  status,
  label,
  className,
  tone,
}: {
  status: string;
  label?: string;
  className?: string;
  /** Override when the same word means something different in context. */
  tone?: Tone;
}) {
  const resolved = tone ?? TONE_BY_STATUS[status] ?? "neutral";
  return (
    <Badge
      variant="outline"
      // Text as well as colour, always. Never colour alone (UI doc §9).
      className={cn("font-medium capitalize", TONE_CLASS[resolved], className)}
    >
      {label ?? humanize(status)}
    </Badge>
  );
}
