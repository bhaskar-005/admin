import { Wordmark } from "@/components/brand";
import { cn } from "@/lib/utils";

/**
 * Android and iOS notification mocks, rendering the real title and body, so truncation is
 * visible before sending rather than after.
 */
export function PushPreview({
  title,
  body,
  className,
}: {
  title: string;
  body: string;
  className?: string;
}) {
  const t = title || "Notification title";
  const b = body || "Your message shows up here.";

  return (
    <div className={cn("space-y-3", className)}>
      <div className="space-y-1.5">
        <p className="text-muted-foreground text-xs font-medium">Android</p>
        <div className="bg-card rounded-xl border p-3 shadow-sm">
          <div className="flex items-center gap-2">
            <Wordmark showText={false} className="scale-75" />
            <span className="text-muted-foreground text-[11px]">Yarify · now</span>
          </div>
          <p className="mt-1.5 line-clamp-1 text-sm font-semibold">{t}</p>
          <p className="text-muted-foreground line-clamp-2 text-xs">{b}</p>
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="text-muted-foreground text-xs font-medium">iOS</p>
        <div className="bg-muted/70 rounded-2xl border p-3 backdrop-blur">
          <div className="flex items-start gap-2.5">
            <Wordmark showText={false} className="scale-90" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="line-clamp-1 text-sm font-semibold">{t}</p>
                <span className="text-muted-foreground shrink-0 text-[11px]">now</span>
              </div>
              <p className="text-muted-foreground line-clamp-2 text-xs">{b}</p>
            </div>
          </div>
        </div>
      </div>

      <p className="text-muted-foreground text-[11px]">
        Both platforms truncate in the tray. What you see here is what a user sees.
      </p>
    </div>
  );
}
