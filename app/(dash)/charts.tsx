"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";

import { ChartSkeleton, ErrorState } from "@/components/states";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { funnel, multiTimeseries, timeseries } from "@/lib/api/endpoints/metrics";
import { keys } from "@/lib/api/keys";
import type { MetricRange } from "@/lib/api/types";
import { num } from "@/lib/format";

/**
 * All charts go through shadcn's `chart` wrapper with a named ChartConfig, so recharts
 * inherits the theme and tooltips are consistent. No raw recharts styling, and every
 * colour is a --chart-N token.
 */

const CHART_HEIGHT = 240;

function shortDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function SignupsChart({ range }: { range: MetricRange }) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: keys.metrics.signups(range),
    queryFn: () => timeseries("signups", range),
  });

  const config = {
    v: { label: "Signups", color: "var(--chart-1)" },
  } satisfies ChartConfig;

  if (isLoading) return <ChartSkeleton height={CHART_HEIGHT} />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;

  return (
    <ChartContainer config={config} className="w-full" style={{ height: CHART_HEIGHT }}>
      <AreaChart data={data?.points ?? []} margin={{ left: 4, right: 8, top: 8 }}>
        <defs>
          <linearGradient id="signupsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-v)" stopOpacity={0.3} />
            <stop offset="100%" stopColor="var(--color-v)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis
          dataKey="t"
          tickFormatter={shortDate}
          tickLine={false}
          axisLine={false}
          minTickGap={24}
          fontSize={11}
        />
        <YAxis tickLine={false} axisLine={false} width={36} fontSize={11} />
        <ChartTooltip
          content={<ChartTooltipContent labelFormatter={(l) => shortDate(String(l))} />}
        />
        <Area
          type="monotone"
          dataKey="v"
          stroke="var(--color-v)"
          strokeWidth={2}
          fill="url(#signupsFill)"
        />
      </AreaChart>
    </ChartContainer>
  );
}

export function EngagementChart({ range }: { range: MetricRange }) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: keys.metrics.engagement(range),
    queryFn: () => multiTimeseries(["matches", "messages"], range),
  });

  const config = {
    matches: { label: "Matches", color: "var(--chart-1)" },
    messages: { label: "Messages", color: "var(--chart-2)" },
  } satisfies ChartConfig;

  if (isLoading) return <ChartSkeleton height={CHART_HEIGHT} />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;

  // Merge the two series into one row per day so the tooltip is shared.
  const rows =
    data?.series[0]?.points.map((p, i) => ({
      t: p.t,
      matches: p.v,
      messages: data.series[1]?.points[i]?.v ?? 0,
    })) ?? [];

  return (
    <ChartContainer config={config} className="w-full" style={{ height: CHART_HEIGHT }}>
      <LineChart data={rows} margin={{ left: 4, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis
          dataKey="t"
          tickFormatter={shortDate}
          tickLine={false}
          axisLine={false}
          minTickGap={24}
          fontSize={11}
        />
        <YAxis tickLine={false} axisLine={false} width={44} fontSize={11} />
        <ChartTooltip
          content={<ChartTooltipContent labelFormatter={(l) => shortDate(String(l))} />}
        />
        <ChartLegend content={<ChartLegendContent />} />
        <Line
          type="monotone"
          dataKey="matches"
          stroke="var(--color-matches)"
          strokeWidth={2}
          dot={false}
        />
        <Line
          type="monotone"
          dataKey="messages"
          stroke="var(--color-messages)"
          strokeWidth={2}
          dot={false}
        />
      </LineChart>
    </ChartContainer>
  );
}

export function VerificationChart({ range }: { range: MetricRange }) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: keys.metrics.verifications(range),
    queryFn: () => multiTimeseries(["verifySubmitted", "verifyApproved"], range),
  });

  const config = {
    verifySubmitted: { label: "Submitted", color: "var(--chart-3)" },
    verifyApproved: { label: "Approved", color: "var(--chart-4)" },
  } satisfies ChartConfig;

  if (isLoading) return <ChartSkeleton height={CHART_HEIGHT} />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;

  const rows =
    data?.series[0]?.points.map((p, i) => ({
      t: p.t,
      verifySubmitted: p.v,
      verifyApproved: data.series[1]?.points[i]?.v ?? 0,
    })) ?? [];

  return (
    <ChartContainer config={config} className="w-full" style={{ height: CHART_HEIGHT }}>
      <BarChart data={rows} margin={{ left: 4, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis
          dataKey="t"
          tickFormatter={shortDate}
          tickLine={false}
          axisLine={false}
          minTickGap={24}
          fontSize={11}
        />
        <YAxis tickLine={false} axisLine={false} width={32} fontSize={11} />
        <ChartTooltip
          content={<ChartTooltipContent labelFormatter={(l) => shortDate(String(l))} />}
        />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="verifySubmitted" fill="var(--color-verifySubmitted)" radius={3} />
        <Bar dataKey="verifyApproved" fill="var(--color-verifyApproved)" radius={3} />
      </BarChart>
    </ChartContainer>
  );
}

/**
 * The funnel is a plain list rather than a recharts bar, because horizontal bars with
 * labels and links read better here than an axis, and each step links into the users list
 * filtered to that state.
 */
export function FunnelChart({ range }: { range: MetricRange }) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: keys.metrics.funnel(range),
    queryFn: () => funnel(range),
  });

  if (isLoading) return <ChartSkeleton height={CHART_HEIGHT} />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;

  const hrefFor = (key: string) =>
    key === "completed"
      ? "/users?onboardingState=completed"
      : key === "phone_verified"
        ? "/users"
        : "/users?onboardingState=in_progress";

  return (
    <div className="space-y-2.5" style={{ minHeight: CHART_HEIGHT }}>
      {data?.steps.map((step) => (
        <Link key={step.key} href={hrefFor(step.key)} className="group block">
          <div className="mb-1 flex items-baseline justify-between text-xs">
            <span className="group-hover:text-primary font-medium transition-colors">
              {step.label}
            </span>
            <span className="text-muted-foreground tabular">
              {num(step.count)} · {step.pct}%
            </span>
          </div>
          <div className="bg-muted h-2 overflow-hidden rounded-full">
            <div
              className="bg-primary h-full rounded-full transition-all"
              style={{ width: `${step.pct}%`, opacity: 0.45 + (step.pct / 100) * 0.55 }}
            />
          </div>
        </Link>
      ))}
    </div>
  );
}
