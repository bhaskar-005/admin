"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ChevronRightIcon,
  FileTextIcon,
  MegaphoneIcon,
  ScrollTextIcon,
  ShieldCheckIcon,
  UserCogIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { parseAsArrayOf, parseAsString, useQueryStates } from "nuqs";
import { useMemo, useState } from "react";

import { DataTable, type Column } from "@/components/data-table";
import { FilterBar, MultiSelectFilter } from "@/components/filter-bar";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { auditActors, listAudit } from "@/lib/api/endpoints/audit";
import { keys } from "@/lib/api/keys";
import type { AuditAction, AuditEntry, AuditFilters } from "@/lib/api/types";
import { absolute, humanize, relative } from "@/lib/format";
import { useCursorList } from "@/lib/hooks/use-cursor-list";
import { cn } from "@/lib/utils";

/** Grouped by domain, so the filter is scannable rather than a flat list of 28 strings. */
const ACTION_GROUPS: { label: string; icon: typeof UsersIcon; actions: AuditAction[] }[] = [
  {
    label: "Admin",
    icon: UserCogIcon,
    actions: ["admin.login", "admin.login_failed", "admin.logout", "admin.password_change"],
  },
  {
    label: "Users",
    icon: UsersIcon,
    actions: ["user.view_pii", "user.suspend", "user.reinstate"],
  },
  {
    label: "Verification",
    icon: ShieldCheckIcon,
    actions: ["verification.claim", "verification.approve", "verification.reject"],
  },
  {
    label: "Campaigns",
    icon: MegaphoneIcon,
    actions: [
      "campaign.create",
      "campaign.update",
      "campaign.schedule",
      "campaign.send",
      "campaign.cancel",
      "campaign.delete",
      "campaign.test",
    ],
  },
  {
    label: "Content",
    icon: FileTextIcon,
    actions: [
      "content.prompt_create",
      "content.prompt_update",
      "content.prompt_delete",
      "content.prompt_reorder",
      "content.language_create",
      "content.language_update",
      "content.language_delete",
      "content.language_reorder",
    ],
  },
  {
    label: "Team",
    icon: UserCogIcon,
    actions: ["team.create", "team.update", "team.reset_password", "team.delete"],
  },
];

const DOMAIN_ICON: Record<string, typeof UsersIcon> = {
  admin: UserCogIcon,
  user: UsersIcon,
  verification: ShieldCheckIcon,
  campaign: MegaphoneIcon,
  content: FileTextIcon,
  team: UserCogIcon,
};

function targetHref(entry: AuditEntry): string | null {
  if (!entry.target?.id) return null;
  switch (entry.target.type) {
    case "user":
      return `/users/${entry.target.id}`;
    case "campaign":
      return `/marketing/push/${entry.target.id}`;
    case "verification":
      return `/reviews?id=${entry.target.id}`;
    case "prompt":
      return "/content/prompts";
    case "language":
      return "/content/languages";
    default:
      return null;
  }
}

function metaSummary(meta: Record<string, unknown> | null): string {
  if (!meta) return "";
  return Object.entries(meta)
    .filter(([, v]) => v !== null && v !== undefined)
    .map(([k, v]) => `${humanize(k)}: ${String(v)}`)
    .join(" · ");
}

export default function AuditPage() {
  const [limit] = useState(20);
  const [expanded, setExpanded] = useState<string | null>(null);

  const [q, setQ] = useQueryStates({
    actorId: parseAsString,
    action: parseAsArrayOf(parseAsString).withDefault([]),
    targetType: parseAsString,
    targetId: parseAsString,
  });

  const filters = useMemo<AuditFilters>(
    () => ({
      actorId: q.actorId ?? undefined,
      action: q.action.length ? (q.action as AuditAction[]) : undefined,
      targetType: q.targetType ?? undefined,
      targetId: q.targetId ?? undefined,
    }),
    [q],
  );

  const actors = useQuery({ queryKey: keys.audit.actors, queryFn: auditActors });

  const list = useCursorList<AuditEntry>({
    queryKey: (cursor) => keys.audit.list(filters, cursor, limit),
    fetcher: (cursor, l) => listAudit(filters, { cursor, limit: l }),
    limit,
    filtersKey: JSON.stringify(filters),
  });

  const hasFilters =
    Boolean(q.actorId) || q.action.length > 0 || Boolean(q.targetType) || Boolean(q.targetId);

  const columns: Column<AuditEntry>[] = [
    {
      id: "time",
      header: "Time",
      className: "text-muted-foreground text-xs whitespace-nowrap align-top",
      cell: (e) => (
        <Tooltip>
          <TooltipTrigger asChild>
            <span>{absolute(e.createdAt)}</span>
          </TooltipTrigger>
          <TooltipContent>{relative(e.createdAt)}</TooltipContent>
        </Tooltip>
      ),
    },
    {
      id: "actor",
      header: "Actor",
      className: "align-top",
      cell: (e) => (
        <div>
          <p className="font-medium">{e.actor.name}</p>
          <p className="text-muted-foreground text-xs capitalize">{e.actor.role}</p>
        </div>
      ),
    },
    {
      id: "action",
      header: "Action",
      className: "align-top",
      hideable: false,
      cell: (e) => {
        const domain = e.action.split(".")[0]!;
        const Icon = DOMAIN_ICON[domain] ?? ScrollTextIcon;
        const destructive =
          e.action.includes("suspend") ||
          e.action.includes("reject") ||
          e.action.includes("delete") ||
          e.action === "admin.login_failed";
        return (
          <span className="flex items-center gap-2">
            <Icon
              className={cn(
                "size-4 shrink-0",
                destructive ? "text-danger" : "text-muted-foreground",
              )}
            />
            <span className="whitespace-nowrap">
              {humanize(e.action.split(".")[1] ?? e.action)}
            </span>
          </span>
        );
      },
    },
    {
      id: "target",
      header: "Target",
      className: "align-top",
      cell: (e) => {
        if (!e.target) return <span className="text-muted-foreground">—</span>;
        const href = targetHref(e);
        return (
          <div className="flex items-center gap-1.5">
            <Badge variant="outline" className="text-[10px] font-normal capitalize">
              {e.target.type}
            </Badge>
            {href ? (
              <Link
                href={href}
                className="hover:text-primary max-w-[180px] truncate hover:underline"
              >
                {e.target.label ?? e.target.id}
              </Link>
            ) : (
              <span className="max-w-[180px] truncate">{e.target.label ?? e.target.id}</span>
            )}
          </div>
        );
      },
    },
    {
      id: "details",
      header: "Details",
      className: "align-top max-w-[280px]",
      cell: (e) => {
        if (!e.meta) return <span className="text-muted-foreground text-xs">—</span>;
        const isOpen = expanded === e.id;
        return (
          <div>
            <button
              type="button"
              onClick={(ev) => {
                ev.stopPropagation();
                setExpanded(isOpen ? null : e.id);
              }}
              className="hover:text-foreground text-muted-foreground flex items-start gap-1 text-left text-xs"
            >
              <ChevronRightIcon
                className={cn("mt-0.5 size-3 shrink-0 transition-transform", isOpen && "rotate-90")}
              />
              <span className={cn(!isOpen && "line-clamp-1")}>{metaSummary(e.meta)}</span>
            </button>
            {isOpen ? (
              <pre className="bg-muted mt-1.5 overflow-x-auto rounded p-2 font-mono text-[11px]">
                {JSON.stringify(e.meta, null, 2)}
              </pre>
            ) : null}
          </div>
        );
      },
    },
    {
      id: "ip",
      header: "IP",
      className: "text-muted-foreground font-mono text-xs align-top",
      cell: (e) => e.ip ?? "—",
    },
  ];

  return (
    <>
      <PageHeader
        title="Audit log"
        description="Every admin action, append only. Read-only, and not exportable."
      />

      <FilterBar
        chips={[
          ...(q.actorId
            ? [
                {
                  key: "actor",
                  label: `Actor: ${actors.data?.find((a) => a.id === q.actorId)?.name ?? q.actorId}`,
                  onRemove: () => void setQ({ actorId: null }),
                },
              ]
            : []),
          ...q.action.map((a) => ({
            key: `action-${a}`,
            label: humanize(a.replace(".", " ")),
            onRemove: () => void setQ({ action: q.action.filter((x) => x !== a) }),
          })),
          ...(q.targetId
            ? [
                {
                  key: "targetId",
                  label: `Target: ${q.targetId.slice(0, 8)}…`,
                  onRemove: () => void setQ({ targetId: null }),
                },
              ]
            : []),
        ]}
        onClearAll={
          hasFilters
            ? () => void setQ({ actorId: null, action: null, targetType: null, targetId: null })
            : undefined
        }
      >
        <Select
          value={q.actorId ?? "all"}
          onValueChange={(v) => void setQ({ actorId: v === "all" ? null : v })}
        >
          <SelectTrigger size="sm" className="h-9 w-[170px]">
            <SelectValue placeholder="Actor" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All actors</SelectItem>
            {actors.data?.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {ACTION_GROUPS.map((group) => (
          <MultiSelectFilter
            key={group.label}
            label={group.label}
            options={group.actions}
            selected={q.action.filter((a) => group.actions.includes(a as AuditAction))}
            onChange={(v) => {
              const others = q.action.filter(
                (a) => !group.actions.includes(a as AuditAction),
              );
              const merged = [...others, ...v];
              void setQ({ action: merged.length ? merged : null });
            }}
            formatOption={(a) => humanize(a.split(".")[1] ?? a)}
          />
        ))}

        <Select
          value={q.targetType ?? "all"}
          onValueChange={(v) => void setQ({ targetType: v === "all" ? null : v })}
        >
          <SelectTrigger size="sm" className="h-9 w-[150px]">
            <SelectValue placeholder="Target type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All targets</SelectItem>
            {["user", "verification", "campaign", "prompt", "language", "admin"].map((t) => (
              <SelectItem key={t} value={t} className="capitalize">
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FilterBar>

      <DataTable
        columns={columns}
        rows={list.items}
        rowKey={(e) => e.id}
        isLoading={list.isLoading}
        isFetching={list.isFetching && !list.isLoading}
        error={list.error}
        onRetry={() => void list.refetch()}
        empty={{
          icon: ScrollTextIcon,
          title: hasFilters ? "No entries match these filters" : "No admin actions yet",
          description: hasFilters
            ? "Try widening the filters."
            : "Every suspension, review and campaign shows up here.",
          action: hasFilters ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                void setQ({ actorId: null, action: null, targetType: null, targetId: null })
              }
            >
              Clear all filters
            </Button>
          ) : undefined,
        }}
        page={{
          canPrev: list.canPrev,
          canNext: list.canNext,
          prev: list.prev,
          next: list.next,
          rangeStart: list.rangeStart,
          rangeEnd: list.rangeEnd,
          limit,
        }}
      />
    </>
  );
}
