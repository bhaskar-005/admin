import { DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT, USE_MOCKS } from "../config";
import { http } from "../http";
import type { AuditEntry, AuditFilters, ListQuery, Page } from "../types";
import { audit, team } from "@/lib/mock/db";
import { latency, paginate } from "@/lib/mock/util";

export async function listAudit(
  filters: AuditFilters,
  query: ListQuery = {},
): Promise<Page<AuditEntry>> {
  const limit = Math.min(query.limit ?? DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT);
  if (!USE_MOCKS) {
    return http.get<Page<AuditEntry>>("/audit", {
      ...filters,
      cursor: query.cursor,
      limit,
    });
  }

  await latency(280);
  const rows = audit.filter((e) => {
    if (filters.actorId && e.actor.id !== filters.actorId) return false;
    if (filters.action?.length && !filters.action.includes(e.action)) return false;
    if (filters.targetType && e.target?.type !== filters.targetType) return false;
    if (filters.targetId && e.target?.id !== filters.targetId) return false;
    if (filters.from && e.createdAt < filters.from) return false;
    if (filters.to && e.createdAt > filters.to) return false;
    return true;
  });
  return paginate(rows, query.cursor, limit);
}

export async function auditActors(): Promise<{ id: string; name: string }[]> {
  if (!USE_MOCKS) return http.get<{ id: string; name: string }[]>("/audit/actors");

  await latency(140);
  return team.map((t) => ({ id: t.id, name: t.name }));
}
