import { DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT, USE_MOCKS } from "../config";
import { http } from "../http";
import type {
  ListQuery,
  Page,
  SuspendBody,
  SuspendResponse,
  UserDetail,
  UserFilters,
  UserListItem,
  UserStatus,
} from "../types";
import { audit, team, users } from "@/lib/mock/db";
import { NOW } from "@/lib/mock/rng";
import { fail, latency, notFound, paginate } from "@/lib/mock/util";
import { currentMockAdmin } from "./session";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * `q` is routed by shape rather than a blanket ILIKE across four columns, matching the
 * API design: uuid means id, digits mean phone, an @ means email, otherwise name.
 */
function matchesQuery(u: UserListItem & { phone: string }, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  if (UUID_RE.test(needle)) return u.id.toLowerCase() === needle;
  if (needle.includes("@")) return (u.email ?? "").toLowerCase() === needle;
  if (/^\+?\d[\d\s]*$/.test(needle)) {
    return u.phone.replace(/\D/g, "").includes(needle.replace(/\D/g, ""));
  }
  return u.name.toLowerCase().includes(needle);
}

function applyFilters(filters: UserFilters) {
  return users.filter((u) => {
    const li = u.listItem;
    if (filters.q && !matchesQuery({ ...li, phone: u.phone ?? "" }, filters.q)) return false;
    if (filters.status?.length && !filters.status.includes(li.status)) return false;
    if (filters.membership?.length && !filters.membership.includes(li.membership)) return false;
    if (filters.gender?.length && (!li.gender || !filters.gender.includes(li.gender))) return false;
    if (
      filters.onboardingState?.length &&
      !filters.onboardingState.includes(li.onboardingState)
    ) {
      return false;
    }
    if (filters.verified !== undefined && li.verified !== filters.verified) return false;
    if (filters.hasPhotos !== undefined && li.photoCount > 0 !== filters.hasPhotos) return false;
    if (filters.createdFrom && li.createdAt < filters.createdFrom) return false;
    if (filters.createdTo && li.createdAt > filters.createdTo) return false;
    if (filters.lastActiveWithinDays !== undefined && li.lastActiveAt) {
      const cutoff = NOW.getTime() - filters.lastActiveWithinDays * 86_400_000;
      if (new Date(li.lastActiveAt).getTime() < cutoff) return false;
    }
    return true;
  });
}

function sortUsers(rows: typeof users, sort: UserFilters["sort"]) {
  const copy = [...rows];
  if (sort === "oldest") return copy.sort((a, b) => (a.createdAt > b.createdAt ? 1 : -1));
  if (sort === "lastActive") {
    return copy.sort((a, b) => ((a.lastActiveAt ?? "") < (b.lastActiveAt ?? "") ? 1 : -1));
  }
  return copy.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function listUsers(
  filters: UserFilters,
  query: ListQuery = {},
): Promise<Page<UserListItem>> {
  const limit = Math.min(query.limit ?? DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT);
  if (!USE_MOCKS) {
    return http.get<Page<UserListItem>>("/users", {
      ...filters,
      cursor: query.cursor,
      limit,
    });
  }

  await latency();
  const rows = sortUsers(applyFilters(filters), filters.sort);
  const page = paginate(rows, query.cursor, limit);
  return { items: page.items.map((u) => u.listItem), nextCursor: page.nextCursor };
}

export async function countUsers(
  filters: UserFilters,
): Promise<{ count: number; approximate: boolean }> {
  if (!USE_MOCKS) {
    return http.get<{ count: number; approximate: boolean }>("/users/count", { ...filters });
  }
  await latency(180);
  return { count: applyFilters(filters).length, approximate: false };
}

export async function getUser(id: string): Promise<UserDetail> {
  if (!USE_MOCKS) return http.get<UserDetail>(`/users/${id}`);

  await latency(320);
  const u = users.find((x) => x.id === id);
  if (!u) notFound("User");
  // Reading full contact details is an audited event on the real API.
  return u;
}

export async function searchUsers(q: string): Promise<UserListItem[]> {
  if (!USE_MOCKS) return http.get<UserListItem[]>("/users", { q, limit: 8 });

  await latency(160);
  if (q.trim().length < 2) return [];
  return applyFilters({ q })
    .slice(0, 8)
    .map((u) => u.listItem);
}

export async function suspendUser(
  id: string,
  body: SuspendBody,
): Promise<SuspendResponse> {
  if (!USE_MOCKS) return http.post<SuspendResponse>(`/users/${id}/suspend`, body);

  await latency(520);
  const u = users.find((x) => x.id === id);
  if (!u) notFound("User");
  if (u.status === "suspended") {
    fail(409, "USER_ALREADY_SUSPENDED", "This account is already suspended");
  }

  const actor = currentMockAdmin();
  const at = new Date().toISOString();
  const sessionsRevoked = u.devices.length;

  u.status = "suspended";
  u.listItem.status = "suspended";
  u.suspension = { reason: body.reason, note: body.note ?? null, at, by: { id: actor.id, name: actor.name } };
  u.activity.unshift({
    id: `${u.id}-sus-${at}`,
    kind: "suspension",
    label: `Suspended: ${body.reason.replace(/_/g, " ")}`,
    at,
  });

  audit.unshift({
    id: `aud-live-${audit.length}`,
    action: "user.suspend",
    actor: { id: actor.id, name: actor.name, role: actor.role },
    target: { type: "user", id: u.id, label: u.name },
    meta: { reason: body.reason, note: body.note ?? null, sessionsRevoked },
    ip: "203.0.113.4",
    createdAt: at,
  });

  return {
    id: u.id,
    status: u.status,
    suspendedAt: at,
    suspensionReason: body.reason,
    suspendedBy: { id: actor.id, name: actor.name },
    sessionsRevoked,
    socketsClosed: Math.min(1, sessionsRevoked),
  };
}

export async function reinstateUser(
  id: string,
  note?: string,
): Promise<{ id: string; status: UserStatus }> {
  if (!USE_MOCKS) {
    return http.post<{ id: string; status: UserStatus }>(`/users/${id}/reinstate`, { note });
  }

  await latency(460);
  const u = users.find((x) => x.id === id);
  if (!u) notFound("User");
  if (u.status !== "suspended") fail(409, "USER_NOT_SUSPENDED", "This account is not suspended");

  const actor = currentMockAdmin();
  const at = new Date().toISOString();
  u.status = "active";
  u.listItem.status = "active";
  u.suspension = null;
  u.activity.unshift({ id: `${u.id}-rei-${at}`, kind: "suspension", label: "Reinstated", at });

  audit.unshift({
    id: `aud-live-${audit.length}`,
    action: "user.reinstate",
    actor: { id: actor.id, name: actor.name, role: actor.role },
    target: { type: "user", id: u.id, label: u.name },
    meta: note ? { note } : null,
    ip: "203.0.113.4",
    createdAt: at,
  });

  return { id: u.id, status: u.status };
}

export { team };
