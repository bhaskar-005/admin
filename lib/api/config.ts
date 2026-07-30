/**
 * The single switch between the mock layer and the real API.
 *
 * While the client is reviewing the UI this stays true. When the admin endpoints land,
 * each function in `lib/api/endpoints/*.ts` gets its real `client.GET(...)` branch and
 * this flips to false via NEXT_PUBLIC_USE_MOCKS=false. Nothing in `app/` or
 * `lib/hooks/` changes.
 */
export const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS !== "false";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
export const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? API_URL;
export const ENV_LABEL = process.env.NEXT_PUBLIC_ENV_LABEL ?? "local";

/** Matches the API's MAX_PAGE_LIMIT. A client cannot ask for more. */
export const MAX_PAGE_LIMIT = 50;
export const DEFAULT_PAGE_LIMIT = 20;

/** Copy limits enforced by the campaign composer, from the API's validation. */
export const PUSH_TITLE_MAX = 64;
export const PUSH_BODY_MAX = 178;
