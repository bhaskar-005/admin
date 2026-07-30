import { ApiError } from "@/lib/api/errors";
import type { Page } from "@/lib/api/types";

/**
 * Mock-transport helpers. Latency is simulated on purpose: without it the skeletons and
 * empty states are never visible, and those are exactly what the client is reviewing.
 */

const BASE_LATENCY = 260;
const JITTER = 180;

export function latency(ms = BASE_LATENCY): Promise<void> {
  const jitter = Math.random() * JITTER;
  return new Promise((resolve) => setTimeout(resolve, ms + jitter));
}

/** Mirrors the API's opaque base64url cursor over a row id. */
export function encodeCursor(id: string): string {
  return btoa(id).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeCursor(cursor: string | null | undefined): string | null {
  if (!cursor) return null;
  try {
    return atob(cursor.replace(/-/g, "+").replace(/_/g, "/"));
  } catch {
    return null;
  }
}

/**
 * Keyset pagination over an in-memory array, with the same semantics as the API:
 * over-fetch by one to decide whether a next page exists, no COUNT, no offset.
 */
export function paginate<T extends { id: string }>(
  rows: T[],
  cursor: string | null | undefined,
  limit: number,
): Page<T> {
  const afterId = decodeCursor(cursor);
  const start = afterId ? rows.findIndex((r) => r.id === afterId) + 1 : 0;
  const slice = rows.slice(start, start + limit + 1);
  if (slice.length <= limit) return { items: slice, nextCursor: null };
  const items = slice.slice(0, limit);
  return { items, nextCursor: encodeCursor(items[items.length - 1]!.id) };
}

/** Throw the same envelope the real API would, so error handling is exercised. */
export function fail(status: number, code: string, message: string): never {
  throw new ApiError(status, code, message);
}

export function notFound(what: string): never {
  fail(404, "NOT_FOUND", `${what} not found`);
}
