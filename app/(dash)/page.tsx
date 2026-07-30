"use client";

import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheckIcon,
  CrownIcon,
  FlagIcon,
  HeartHandshakeIcon,
  MessageCircleIcon,
  ShieldAlertIcon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { useQueryState } from "nuqs";

import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { StatusBadge } from "@/components/status-badge";
import { ErrorState, StatCardSkeleton } from "@/components/states";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SignupsChart, EngagementChart, FunnelChart, VerificationChart } from "./charts";
import { listAudit } from "@/lib/api/endpoints/audit";
import { overview, recentSignups } from "@/lib/api/endpoints/metrics";
import { keys } from "@/lib/api/keys";
import type { MetricRange } from "@/lib/api/types";
import { humanize, initials, relative } from "@/lib/format";

const RANGES: MetricRange[] = ["7d", "30d", "90d"];

export default function DashboardPage() {
  const [range, setRange] = useQueryState<MetricRange>("range", {
    defaultValue: "7d",
    parse: (v) => (RANGES.includes(v as MetricRange) ? (v as MetricRange) : "7d"),
  });

  const kpis = useQuery({
    queryKey: keys.metrics.overview(range),
    queryFn: () => overview(range),
  });

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="How Yarify is doing, and what needs attention."
        actions={
          <ToggleGroup
            type="single"
            value={range}
            onValueChange={(v) => v && setRange(v as MetricRange)}
            variant="outline"
            size="sm"
          >
            {RANGES.map((r) => (
              <ToggleGroupItem key={r} value={r} className="px-3">
                {r}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        }
      />

      {/* Row 1: KPI tiles, most actionable first. Queue depths escalate by threshold. */}
      {kpis.isLoading ? (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <StatCardSkeleton key={i} />
          ))}
        </div>
      ) : kpis.error ? (
        <ErrorState error={kpis.error} onRetry={() => void kpis.refetch()} />
      ) : kpis.data ? (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <StatCard
            label="Pending reviews"
            metric={kpis.data.cards.pendingReviews}
            icon={ShieldAlertIcon}
            href="/reviews"
            tone={
              kpis.data.cards.pendingReviews.value > 50
                ? "danger"
                : kpis.data.cards.pendingReviews.value > 25
                  ? "warn"
                  : "default"
            }
          />
          <StatCard
            label="Open reports"
            metric={kpis.data.cards.openReports}
            icon={FlagIcon}
            href="/users?status=active"
            tone={kpis.data.cards.openReports.value > 20 ? "warn" : "default"}
          />
          <StatCard
            label="Signups"
            metric={kpis.data.cards.signups}
            sparkline={kpis.data.sparklines.signups}
            icon={UserPlusIcon}
          />
          <StatCard
            label="Active users"
            metric={kpis.data.cards.activeUsers}
            sparkline={kpis.data.sparklines.activeUsers}
            icon={UsersIcon}
          />
          <StatCard
            label="Total users"
            metric={kpis.data.cards.totalUsers}
            sparkline={kpis.data.sparklines.totalUsers}
            icon={UsersIcon}
            href="/users"
          />
          <StatCard
            label="Matches"
            metric={kpis.data.cards.matches}
            sparkline={kpis.data.sparklines.matches}
            icon={HeartHandshakeIcon}
          />
          <StatCard
            label="Messages"
            metric={kpis.data.cards.messages}
            sparkline={kpis.data.sparklines.messages}
            icon={MessageCircleIcon}
          />
          <StatCard
            label="Gold subscribers"
            metric={kpis.data.cards.goldSubscribers}
            sparkline={kpis.data.sparklines.goldSubscribers}
            icon={CrownIcon}
          />
        </div>
      ) : null}

      {/* Row 2: growth and the funnel. The funnel is the most useful chart here. */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Signups over time</CardTitle>
            <CardDescription>New accounts per day</CardDescription>
          </CardHeader>
          <CardContent>
            <SignupsChart range={range} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Onboarding funnel</CardTitle>
            <CardDescription>Where people drop off</CardDescription>
          </CardHeader>
          <CardContent>
            <FunnelChart range={range} />
          </CardContent>
        </Card>
      </div>

      {/* Row 3: engagement and trust. */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Matches and messages</CardTitle>
            <CardDescription>Core loop activity</CardDescription>
          </CardHeader>
          <CardContent>
            <EngagementChart range={range} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Verifications</CardTitle>
            <CardDescription>Submitted against approved</CardDescription>
          </CardHeader>
          <CardContent>
            <VerificationChart range={range} />
          </CardContent>
        </Card>
      </div>

      {/* Row 4: recent activity. */}
      <div className="grid gap-4 lg:grid-cols-2">
        <RecentSignups />
        <RecentActions />
      </div>
    </>
  );
}

function RecentSignups() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: keys.metrics.recentSignups,
    queryFn: recentSignups,
  });

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base">Recent signups</CardTitle>
          <CardDescription>Newest accounts</CardDescription>
        </div>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/users">View all</Link>
        </Button>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-8 rounded-full" />
                <Skeleton className="h-4 w-32" />
                <Skeleton className="ml-auto h-4 w-16" />
              </div>
            ))}
          </div>
        ) : error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : (
          <ul className="divide-y">
            {data?.map((u) => (
              <li key={u.id}>
                <Link
                  href={`/users/${u.id}`}
                  className="hover:bg-accent -mx-2 flex items-center gap-3 rounded px-2 py-2 transition-colors"
                >
                  <Avatar className="size-8">
                    <AvatarImage src={u.avatarUrl ?? undefined} alt="" />
                    <AvatarFallback className="text-xs">{initials(u.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {u.name}, {u.age}
                    </p>
                    <p className="text-muted-foreground truncate text-xs">
                      {u.locationLabel ?? "No location"}
                    </p>
                  </div>
                  {u.verified ? (
                    <BadgeCheckIcon className="text-success size-4 shrink-0" />
                  ) : null}
                  <span className="text-muted-foreground ml-auto shrink-0 text-xs">
                    {relative(u.createdAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function RecentActions() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: keys.audit.list({}, null, 8),
    queryFn: () => listAudit({}, { limit: 8 }),
  });

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base">Recent admin actions</CardTitle>
          <CardDescription>Who did what</CardDescription>
        </div>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/audit">View log</Link>
        </Button>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="ml-auto h-4 w-16" />
              </div>
            ))}
          </div>
        ) : error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : (
          <ul className="divide-y">
            {data?.items.map((e) => (
              <li key={e.id} className="flex items-center gap-2 py-2 text-sm">
                <StatusBadge
                  status={e.action.split(".")[0]!}
                  label={humanize(e.action.split(".")[1] ?? e.action)}
                  tone={
                    e.action.includes("suspend") || e.action.includes("reject")
                      ? "negative"
                      : e.action.includes("approve")
                        ? "positive"
                        : "neutral"
                  }
                  className="shrink-0 text-[10px]"
                />
                <span className="min-w-0 truncate">
                  <span className="font-medium">{e.actor.name}</span>
                  {e.target?.label ? (
                    <span className="text-muted-foreground"> · {e.target.label}</span>
                  ) : null}
                </span>
                <span className="text-muted-foreground ml-auto shrink-0 text-xs">
                  {relative(e.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
