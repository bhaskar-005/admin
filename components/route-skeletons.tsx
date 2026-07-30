import { Skeleton } from "@/components/ui/skeleton";

/**
 * Route-level skeletons for `loading.tsx`. The page title renders instantly (it needs no
 * data), which is what makes navigation feel immediate while the body fills in.
 */

export function ListRouteSkeleton({
  columns = 8,
  showFilters = true,
}: {
  columns?: number;
  showFilters?: boolean;
}) {
  return (
    <>
      <div className="space-y-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-72" />
      </div>

      {showFilters ? (
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-9 w-80" />
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-24" />
          ))}
        </div>
      ) : null}

      <div className="bg-card overflow-hidden rounded-lg border">
        <div className="bg-muted/60 flex h-10 items-center gap-4 border-b px-4">
          {Array.from({ length: columns }).map((_, i) => (
            <Skeleton key={i} className="h-3 w-16" />
          ))}
        </div>
        {/* 44px rows, matching the real table, so nothing jumps when data lands. */}
        {Array.from({ length: 10 }).map((_, r) => (
          <div key={r} className="flex h-11 items-center gap-4 border-b px-4 last:border-0">
            {Array.from({ length: columns }).map((_, c) => (
              <Skeleton
                key={c}
                className="h-4"
                style={{ width: c === 0 ? 140 : 60 + ((r + c) % 3) * 20 }}
              />
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

export function DashboardRouteSkeleton() {
  return (
    <>
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-36" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-8 w-32" />
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="bg-card rounded-lg border p-4">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="mt-3 h-7 w-20" />
            <Skeleton className="mt-3 h-8 w-full" />
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-80 lg:col-span-2" />
        <Skeleton className="h-80" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
    </>
  );
}

export function DetailRouteSkeleton() {
  return (
    <>
      <Skeleton className="h-8 w-20" />
      <div className="flex items-start gap-3">
        <Skeleton className="size-14 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-5 w-56" />
        </div>
      </div>
      <Skeleton className="h-9 w-full max-w-2xl" />
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-64 lg:col-span-2" />
        <Skeleton className="h-64" />
      </div>
      <Skeleton className="h-72" />
    </>
  );
}

export function SplitRouteSkeleton() {
  return (
    <>
      <div className="space-y-2">
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-16" />
        ))}
      </div>
      <Skeleton className="h-9 w-72" />
      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <Skeleton className="h-[calc(100vh-24rem)]" />
        <Skeleton className="h-[calc(100vh-24rem)]" />
      </div>
    </>
  );
}
