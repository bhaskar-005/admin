"use client";

import { useQuery } from "@tanstack/react-query";
import { BadgeCheckIcon, MoreHorizontalIcon, UsersIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { parseAsArrayOf, parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useMemo, useState } from "react";

import { DataTable, type Column } from "@/components/data-table";
import { FilterBar, MultiSelectFilter, TriStateFilter } from "@/components/filter-bar";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { countUsers, listUsers } from "@/lib/api/endpoints/users";
import { keys } from "@/lib/api/keys";
import type { UserFilters, UserListItem } from "@/lib/api/types";
import { absolute, humanize, initials, num, relative } from "@/lib/format";
import { useCursorList } from "@/lib/hooks/use-cursor-list";
import { cn } from "@/lib/utils";

const STATUSES = ["active", "paused", "suspended", "deleted"] as const;
const MEMBERSHIPS = ["free", "gold"] as const;
const GENDERS = ["woman", "man", "nonbinary", "other"] as const;
const ONBOARDING = ["completed", "in_progress"] as const;

export default function UsersPage() {
  const router = useRouter();
  const [limit, setLimit] = useState(20);
  const [hidden, setHidden] = useState<string[]>([]);

  const [q, setQ] = useQueryStates({
    q: parseAsString.withDefault(""),
    status: parseAsArrayOf(parseAsString).withDefault([]),
    membership: parseAsArrayOf(parseAsString).withDefault([]),
    gender: parseAsArrayOf(parseAsString).withDefault([]),
    onboardingState: parseAsArrayOf(parseAsString).withDefault([]),
    verified: parseAsString,
    hasPhotos: parseAsString,
    lastActiveWithinDays: parseAsInteger,
    sort: parseAsString.withDefault("newest"),
  });

  const filters = useMemo<UserFilters>(
    () => ({
      q: q.q || undefined,
      status: q.status.length ? (q.status as UserFilters["status"]) : undefined,
      membership: q.membership.length
        ? (q.membership as UserFilters["membership"])
        : undefined,
      gender: q.gender.length ? (q.gender as UserFilters["gender"]) : undefined,
      onboardingState: q.onboardingState.length
        ? (q.onboardingState as UserFilters["onboardingState"])
        : undefined,
      verified: q.verified === null ? undefined : q.verified === "true",
      hasPhotos: q.hasPhotos === null ? undefined : q.hasPhotos === "true",
      lastActiveWithinDays: q.lastActiveWithinDays ?? undefined,
      sort: q.sort as UserFilters["sort"],
    }),
    [q],
  );

  const filtersKey = JSON.stringify(filters);

  const list = useCursorList<UserListItem>({
    queryKey: (cursor) => keys.users.list(filters, cursor, limit),
    fetcher: (cursor, l) => listUsers(filters, { cursor, limit: l }),
    limit,
    filtersKey,
  });

  const count = useQuery({
    queryKey: keys.users.count(filters),
    queryFn: () => countUsers(filters),
  });

  const hasFilters =
    Boolean(q.q) ||
    q.status.length > 0 ||
    q.membership.length > 0 ||
    q.gender.length > 0 ||
    q.onboardingState.length > 0 ||
    q.verified !== null ||
    q.hasPhotos !== null ||
    q.lastActiveWithinDays !== null;

  const chips = [
    ...q.status.map((s) => ({
      key: `status-${s}`,
      label: `Status: ${humanize(s)}`,
      onRemove: () => void setQ({ status: q.status.filter((x) => x !== s) }),
    })),
    ...q.membership.map((s) => ({
      key: `membership-${s}`,
      label: `Plan: ${humanize(s)}`,
      onRemove: () => void setQ({ membership: q.membership.filter((x) => x !== s) }),
    })),
    ...q.gender.map((s) => ({
      key: `gender-${s}`,
      label: `Gender: ${humanize(s)}`,
      onRemove: () => void setQ({ gender: q.gender.filter((x) => x !== s) }),
    })),
    ...q.onboardingState.map((s) => ({
      key: `onb-${s}`,
      label: `Onboarding: ${humanize(s)}`,
      onRemove: () =>
        void setQ({ onboardingState: q.onboardingState.filter((x) => x !== s) }),
    })),
    ...(q.verified !== null
      ? [
          {
            key: "verified",
            label: q.verified === "true" ? "Verified" : "Not verified",
            onRemove: () => void setQ({ verified: null }),
          },
        ]
      : []),
    ...(q.hasPhotos !== null
      ? [
          {
            key: "hasPhotos",
            label: q.hasPhotos === "true" ? "Has photos" : "No photos",
            onRemove: () => void setQ({ hasPhotos: null }),
          },
        ]
      : []),
    ...(q.lastActiveWithinDays !== null
      ? [
          {
            key: "lastActive",
            label: `Active in ${q.lastActiveWithinDays}d`,
            onRemove: () => void setQ({ lastActiveWithinDays: null }),
          },
        ]
      : []),
  ];

  const columns: Column<UserListItem>[] = [
    {
      id: "user",
      header: "User",
      sticky: true,
      hideable: false,
      className: "min-w-[200px]",
      cell: (u) => (
        <div className="flex items-center gap-2.5">
          <Avatar className="size-8">
            <AvatarImage src={u.avatarUrl ?? undefined} alt="" />
            <AvatarFallback className="text-xs">{initials(u.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate font-medium">
              {u.name}
              {u.age ? <span className="text-muted-foreground">, {u.age}</span> : null}
            </p>
            <p className="text-muted-foreground truncate text-xs capitalize">
              {u.gender ?? "Not set"}
            </p>
          </div>
        </div>
      ),
    },
    { id: "status", header: "Status", cell: (u) => <StatusBadge status={u.status} /> },
    {
      id: "verified",
      header: "Verified",
      className: "text-center",
      headClassName: "text-center",
      cell: (u) =>
        u.verified ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <BadgeCheckIcon className="text-success mx-auto size-4" />
            </TooltipTrigger>
            <TooltipContent>Photo verified</TooltipContent>
          </Tooltip>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "membership",
      header: "Plan",
      cell: (u) => <StatusBadge status={u.membership} />,
    },
    {
      id: "contact",
      header: "Contact",
      className: "text-muted-foreground text-xs",
      cell: (u) => (
        // Masked by design. The full value is on the detail screen, and that read is
        // audited server-side.
        <span className="tabular">{u.email ?? u.phoneMasked ?? "—"}</span>
      ),
    },
    {
      id: "location",
      header: "Location",
      cell: (u) => u.locationLabel ?? <span className="text-muted-foreground">—</span>,
    },
    {
      id: "photos",
      header: "Photos",
      className: "text-center tabular",
      headClassName: "text-center",
      cell: (u) => (
        <span className={cn(u.photoCount === 0 && "text-warn-fg font-medium")}>
          {u.photoCount}
        </span>
      ),
    },
    {
      id: "reports",
      header: "Reports",
      className: "text-center tabular",
      headClassName: "text-center",
      cell: (u) => (
        <span className={cn(u.reportCount > 0 && "text-danger-fg font-medium")}>
          {u.reportCount || "—"}
        </span>
      ),
    },
    {
      id: "lastActive",
      header: "Last active",
      className: "text-muted-foreground text-xs whitespace-nowrap",
      cell: (u) => (
        <Tooltip>
          <TooltipTrigger asChild>
            <span>{relative(u.lastActiveAt)}</span>
          </TooltipTrigger>
          <TooltipContent>{absolute(u.lastActiveAt)}</TooltipContent>
        </Tooltip>
      ),
    },
    {
      id: "createdAt",
      header: "Joined",
      className: "text-muted-foreground text-xs whitespace-nowrap",
      cell: (u) => (
        <Tooltip>
          <TooltipTrigger asChild>
            <span>{relative(u.createdAt)}</span>
          </TooltipTrigger>
          <TooltipContent>{absolute(u.createdAt)}</TooltipContent>
        </Tooltip>
      ),
    },
    {
      id: "actions",
      header: "",
      hideable: false,
      className: "w-10",
      cell: (u) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
            <Button variant="ghost" size="icon" className="size-7">
              <MoreHorizontalIcon className="size-4" />
              <span className="sr-only">Actions for {u.name}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenuItem onClick={() => router.push(`/users/${u.id}`)}>
              View profile
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => router.push(`/users/${u.id}?action=suspend`)}
              className={u.status === "suspended" ? "" : "text-destructive"}
            >
              {u.status === "suspended" ? "Reinstate" : "Suspend"}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => void navigator.clipboard.writeText(u.id)}>
              Copy ID
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Users"
        description={
          count.data
            ? `${num(count.data.count)} accounts match the current filters.`
            : "Search, filter and moderate accounts."
        }
      />

      <FilterBar
        search={{
          value: q.q,
          onChange: (v) => void setQ({ q: v || null }),
          placeholder: "Name, phone, email or ID",
        }}
        chips={chips}
        onClearAll={
          hasFilters
            ? () =>
                void setQ({
                  q: null,
                  status: null,
                  membership: null,
                  gender: null,
                  onboardingState: null,
                  verified: null,
                  hasPhotos: null,
                  lastActiveWithinDays: null,
                })
            : undefined
        }
      >
        <MultiSelectFilter
          label="Status"
          options={STATUSES}
          selected={q.status}
          onChange={(v) => void setQ({ status: v.length ? v : null })}
        />
        <MultiSelectFilter
          label="Plan"
          options={MEMBERSHIPS}
          selected={q.membership}
          onChange={(v) => void setQ({ membership: v.length ? v : null })}
        />
        <MultiSelectFilter
          label="Gender"
          options={GENDERS}
          selected={q.gender}
          onChange={(v) => void setQ({ gender: v.length ? v : null })}
        />
        <MultiSelectFilter
          label="Onboarding"
          options={ONBOARDING}
          selected={q.onboardingState}
          onChange={(v) => void setQ({ onboardingState: v.length ? v : null })}
        />
        <TriStateFilter
          label="Verified"
          value={q.verified === null ? null : q.verified === "true"}
          onChange={(v) => void setQ({ verified: v === null ? null : String(v) })}
        />
        <TriStateFilter
          label="Photos"
          value={q.hasPhotos === null ? null : q.hasPhotos === "true"}
          onChange={(v) => void setQ({ hasPhotos: v === null ? null : String(v) })}
          yesLabel="Has photos"
          noLabel="None"
        />

        <Select
          value={q.lastActiveWithinDays === null ? "any" : String(q.lastActiveWithinDays)}
          onValueChange={(v) =>
            void setQ({ lastActiveWithinDays: v === "any" ? null : Number(v) })
          }
        >
          <SelectTrigger size="sm" className="h-9 w-[150px]">
            <SelectValue placeholder="Last active" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="any">Active: any time</SelectItem>
            <SelectItem value="1">Active: today</SelectItem>
            <SelectItem value="7">Active: 7 days</SelectItem>
            <SelectItem value="30">Active: 30 days</SelectItem>
          </SelectContent>
        </Select>

        <Select value={q.sort} onValueChange={(v) => void setQ({ sort: v })}>
          <SelectTrigger size="sm" className="ml-auto h-9 w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Newest first</SelectItem>
            <SelectItem value="oldest">Oldest first</SelectItem>
            <SelectItem value="lastActive">Recently active</SelectItem>
          </SelectContent>
        </Select>
      </FilterBar>

      <DataTable
        columns={columns}
        rows={list.items}
        rowKey={(u) => u.id}
        isLoading={list.isLoading}
        isFetching={list.isFetching && !list.isLoading}
        error={list.error}
        onRetry={() => void list.refetch()}
        onRowClick={(u) => router.push(`/users/${u.id}`)}
        hiddenColumns={hidden}
        onHiddenColumnsChange={setHidden}
        empty={{
          icon: UsersIcon,
          title: hasFilters ? "No users match these filters" : "No users yet",
          description: hasFilters
            ? "Try widening the filters or clearing the search."
            : "Accounts appear here as people sign up.",
          action: hasFilters ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                void setQ({
                  q: null,
                  status: null,
                  membership: null,
                  gender: null,
                  onboardingState: null,
                  verified: null,
                  hasPhotos: null,
                  lastActiveWithinDays: null,
                })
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
          total: count.data?.count,
          limit,
          onLimitChange: setLimit,
        }}
      />
    </>
  );
}
