"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import type { Page } from "@/lib/api/types";

/**
 * Keyset pagination, the only kind this app does. The API has no backwards cursor, so we
 * keep a cursor stack to make Previous work.
 *
 * The stack is state, not a ref: `pageIndex` and the row range are rendered, so a ref
 * would leave the footer showing a stale page number after Next.
 *
 * Filters resetting to page one is handled during render rather than in an effect, since a
 * cursor from a different filter set is meaningless and must not survive even one paint.
 */
export function useCursorList<T extends { id: string }>({
  queryKey,
  fetcher,
  limit,
  filtersKey,
  enabled = true,
}: {
  queryKey: (cursor: string | null) => readonly unknown[];
  fetcher: (cursor: string | null, limit: number) => Promise<Page<T>>;
  limit: number;
  /** Any stable serialisation of the active filters. Changing it resets to page one. */
  filtersKey: string;
  enabled?: boolean;
}) {
  const [pages, setPages] = useState<{ stack: (string | null)[]; cursor: string | null }>({
    stack: [],
    cursor: null,
  });
  const [appliedFilters, setAppliedFilters] = useState(filtersKey);

  // The React-recommended alternative to a sync effect: adjust state during render when a
  // prop changes. Re-renders immediately, before anything is painted.
  let current = pages;
  if (appliedFilters !== filtersKey) {
    current = { stack: [], cursor: null };
    setAppliedFilters(filtersKey);
    setPages(current);
  }

  const query = useQuery({
    queryKey: queryKey(current.cursor),
    queryFn: () => fetcher(current.cursor, limit),
    enabled,
    // Stale rows stay on screen during a page change instead of flashing to skeleton.
    placeholderData: keepPreviousData,
  });

  const nextCursor = query.data?.nextCursor ?? null;

  const next = useCallback(() => {
    if (!nextCursor) return;
    setPages((p) => ({ stack: [...p.stack, p.cursor], cursor: nextCursor }));
  }, [nextCursor]);

  const prev = useCallback(() => {
    setPages((p) => {
      if (p.stack.length === 0) return p;
      const stack = p.stack.slice(0, -1);
      return { stack, cursor: p.stack[p.stack.length - 1] ?? null };
    });
  }, []);

  const reset = useCallback(() => setPages({ stack: [], cursor: null }), []);

  const pageIndex = current.stack.length;
  const count = query.data?.items.length ?? 0;

  return {
    items: query.data?.items ?? [],
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
    next,
    prev,
    reset,
    canNext: Boolean(nextCursor),
    canPrev: pageIndex > 0,
    pageIndex,
    rangeStart: count === 0 ? 0 : pageIndex * limit + 1,
    rangeEnd: pageIndex * limit + count,
  };
}
