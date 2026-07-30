"use client";

import type { LucideIcon } from "lucide-react";
import { AlertCircle, RotateCw } from "lucide-react";
import type { ReactNode } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TableBody, TableCell, TableRow } from "@/components/ui/table";
import { errorMessage } from "@/lib/api/errors";
import { cn } from "@/lib/utils";

/**
 * The four states every screen must have (UI doc §6). Centralised so no screen invents
 * its own spinner, and so a skeleton always matches the real dimensions.
 */

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 py-14 text-center",
        className,
      )}
    >
      <div className="bg-muted text-muted-foreground flex size-11 items-center justify-center rounded-full">
        <Icon className="size-5" />
      </div>
      <div className="space-y-1">
        <p className="font-medium">{title}</p>
        {description ? (
          <p className="text-muted-foreground mx-auto max-w-sm text-sm">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

/** Scoped to the region that failed. Never a whole-page error for one widget. */
export function ErrorState({
  error,
  onRetry,
  className,
}: {
  error: unknown;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <Alert variant="destructive" className={className}>
      <AlertCircle />
      <AlertTitle>Could not load this</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-2">
        <span>{errorMessage(error)}</span>
        {onRetry ? (
          <Button size="sm" variant="outline" onClick={onRetry}>
            <RotateCw className="size-3.5" />
            Retry
          </Button>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}

/**
 * Table rows are 44px, so skeleton rows are 44px. A skeleton at the wrong height causes
 * a jump when data lands, which is worse than a spinner.
 */
export function TableSkeleton({ columns, rows = 10 }: { columns: number; rows?: number }) {
  return (
    <TableBody>
      {Array.from({ length: rows }).map((_, r) => (
        <TableRow key={r} className="h-11">
          {Array.from({ length: columns }).map((_, c) => (
            <TableCell key={c}>
              <Skeleton
                className="h-4"
                style={{ width: c === 0 ? "70%" : `${40 + ((r + c) % 4) * 12}%` }}
              />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </TableBody>
  );
}

/** Keeps stale content visible during a refetch instead of flashing back to skeleton. */
export function StaleOverlay({
  active,
  children,
}: {
  active: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "transition-opacity",
        active && "pointer-events-none opacity-60",
      )}
    >
      {children}
    </div>
  );
}

/** Card-shaped skeleton for the dashboard tiles, matching StatCard's real height. */
export function StatCardSkeleton() {
  return (
    <div className="bg-card rounded-lg border p-4">
      <Skeleton className="h-3.5 w-24" />
      <Skeleton className="mt-3 h-7 w-20" />
      <Skeleton className="mt-3 h-8 w-full" />
    </div>
  );
}

/** Chart-shaped skeleton with a faint axis, not a blank box. */
export function ChartSkeleton({ height = 240 }: { height?: number }) {
  return (
    <div className="relative w-full" style={{ height }}>
      <Skeleton className="size-full" />
      <div className="absolute inset-x-4 bottom-8 border-b border-dashed opacity-40" />
      <div className="absolute inset-y-4 left-10 border-l border-dashed opacity-40" />
    </div>
  );
}
