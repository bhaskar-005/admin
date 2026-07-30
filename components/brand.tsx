import { cn } from "@/lib/utils";

/** The Yarify wordmark. A rose heart glyph plus the name, no external asset. */
export function Wordmark({
  className,
  showText = true,
}: {
  className?: string;
  showText?: boolean;
}) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span className="bg-primary text-primary-foreground flex size-7 shrink-0 items-center justify-center rounded-md">
        <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
          <path d="M12 20.5s-7.5-4.7-7.5-9.6A4.4 4.4 0 0 1 12 8.3a4.4 4.4 0 0 1 7.5 2.6c0 4.9-7.5 9.6-7.5 9.6Z" />
        </svg>
      </span>
      {showText ? (
        <span className="flex flex-col leading-none">
          <span className="text-sm font-semibold tracking-tight">Yarify</span>
          <span className="text-[10px] opacity-70">Admin</span>
        </span>
      ) : null}
    </span>
  );
}

export function ThemeToggleIcon() {
  return null;
}
