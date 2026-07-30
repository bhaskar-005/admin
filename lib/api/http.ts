import { API_URL } from "./config";
import { ApiError } from "./errors";
import {
  clearAccessToken,
  getAccessToken,
  isExpiring,
  registerSilentRefresh,
  setAccessToken,
} from "./token";

/**
 * The real HTTP transport. Written now, unreachable while NEXT_PUBLIC_USE_MOCKS is on.
 *
 * It exists in finished form on purpose: when the admin endpoints land, flipping the flag
 * is the whole migration. There is no dummy transport to rewrite, only mock branches in
 * `endpoints/*` to delete.
 */

type Query = Record<string, string | number | boolean | string[] | null | undefined>;

let onUnauthorized: (() => void) | null = null;

/** The layout registers a hard-logout handler so a dead session leaves the panel. */
export function registerUnauthorizedHandler(fn: () => void): void {
  onUnauthorized = fn;
}

function buildUrl(path: string, query?: Query): string {
  const url = new URL(`${API_URL}/v1/admin${path}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v === null || v === undefined || v === "") continue;
      if (Array.isArray(v)) v.forEach((item) => url.searchParams.append(k, String(item)));
      else url.searchParams.set(k, String(v));
    }
  }
  return url.toString();
}

async function toApiError(res: Response): Promise<ApiError> {
  let code = "BAD_REQUEST";
  let message = res.statusText;
  try {
    const body = (await res.json()) as { error?: { code?: string; message?: string } };
    code = body.error?.code ?? code;
    message = body.error?.message ?? message;
  } catch {
    // Non-JSON error body. Keep the status text; never surface it to the user directly.
  }
  return new ApiError(res.status, code, message);
}

/* --------------------------- single-flight refresh --------------------------- */

let inFlight: Promise<boolean> | null = null;

export function refresh(): Promise<boolean> {
  inFlight ??= doRefresh().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function doRefresh(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/v1/admin/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    if (!res.ok) {
      clearAccessToken();
      return false;
    }
    const body = (await res.json()) as { accessToken: string; expiresIn: number };
    setAccessToken(body.accessToken, body.expiresIn);
    return true;
  } catch {
    clearAccessToken();
    return false;
  }
}

registerSilentRefresh(refresh);

/* ---------------------------------- request ---------------------------------- */

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  query?: Query;
  body?: unknown;
  /** Internal: prevents an infinite refresh loop. */
  retried?: boolean;
};

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = "GET", query, body, retried = false } = opts;

  // Refresh pre-emptively rather than eating a guaranteed 401.
  if (isExpiring() && !retried) await refresh();

  const token = getAccessToken();
  const res = await fetch(buildUrl(path, query), {
    method,
    credentials: "include",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && !retried) {
    const ok = await refresh();
    if (ok) return request<T>(path, { ...opts, retried: true });
    onUnauthorized?.();
    throw new ApiError(401, "ADMIN_TOKEN_INVALID", "Session expired");
  }

  if (!res.ok) {
    const err = await toApiError(res);
    // A disabled account mid-session is a hard logout, same as a dead session.
    if (err.status === 403 && err.code === "ADMIN_DISABLED") onUnauthorized?.();
    throw err;
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const http = {
  get: <T>(path: string, query?: Query) => request<T>(path, { query }),
  post: <T>(path: string, body?: unknown, query?: Query) =>
    request<T>(path, { method: "POST", body, query }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: "PATCH", body }),
  del: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};
