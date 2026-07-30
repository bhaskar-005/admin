/**
 * The access token store. In memory only, never localStorage or sessionStorage: this
 * panel reads PII and can suspend accounts, so an XSS-readable token is not acceptable
 * (admin/CLAUDE.md §5.1).
 *
 * A reload loses the token, which is intended. The boot sequence in the dashboard layout
 * silently re-mints one from the httpOnly refresh cookie.
 */

let accessToken: string | null = null;
let expiresAtMs = 0;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;

/** Called after every refresh so the socket can re-authenticate with the new token. */
type Listener = (token: string | null) => void;
const listeners = new Set<Listener>();

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string, expiresInSeconds: number): void {
  accessToken = token;
  expiresAtMs = Date.now() + expiresInSeconds * 1000;
  scheduleSilentRefresh(expiresInSeconds);
  listeners.forEach((l) => l(token));
}

export function clearAccessToken(): void {
  accessToken = null;
  expiresAtMs = 0;
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = null;
  listeners.forEach((l) => l(null));
}

/** True inside the 30s window before expiry, so a request refreshes pre-emptively. */
export function isExpiring(): boolean {
  return accessToken !== null && Date.now() > expiresAtMs - 30_000;
}

export function onTokenChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Refresh 60s before expiry so a long read (a user detail page) never flickers.
 * Assigned by http.ts to avoid a circular import.
 */
let silentRefresh: (() => Promise<unknown>) | null = null;

export function registerSilentRefresh(fn: () => Promise<unknown>): void {
  silentRefresh = fn;
}

function scheduleSilentRefresh(expiresInSeconds: number): void {
  if (refreshTimer) clearTimeout(refreshTimer);
  const delay = Math.max(5, expiresInSeconds - 60) * 1000;
  refreshTimer = setTimeout(() => {
    void silentRefresh?.();
  }, delay);
}
