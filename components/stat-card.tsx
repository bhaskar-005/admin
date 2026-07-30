"use client";

import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Area, AreaChart, ResponsiveContainer } from "recharts";

import { Card } from "@/components/ui/card";
import type { MetricCard } from "@/lib/api/types";
import { num, pct } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * A KPI tile. Delta chips only appear for flow metrics; queue depths are levels and a
 * delta on them misleads, so the API sends null and we render nothing.
 *
 * `tone` lets a queue tile escalate: amber above one threshold, red above another. A
 * dashboard that does not tell you what needs doing is wallpaper.
 */
export function StatCard({
  label,
  metric,
  sparkline,
  icon: Icon,
  href,
  tone = "default",
  format = num,
}: {
  label: string;
  metric: MetricCard;
  sparkline?: number[];
  icon?: LucideIcon;
  href?: string;
  tone?: "default" | "warn" | "danger";
  format?: (n: number) => string;
}) {
  const up = (metric.delta ?? 0) > 0;
  const down = (metric.delta ?? 0) < 0;

  const body = (
    <Card
      className={cn(
        "gap-0 p-4 transition-colors",
        href && "hover:border-primary/40 cursor-pointer",
        tone === "warn" && "border-warn/50 bg-warn-bg/40",
        tone === "danger" && "border-danger/50 bg-danger-bg/40",
      )}
    >
      <div className="text-muted-foreground flex items-center gap-1.5 text-xs font-medium">
        {Icon ? <Icon className="size-3.5" /> : null}
        {label}
      </div>

      <div className="mt-2 flex items-end justify-between gap-3">
        <span className="tabular text-2xl leading-none font-semibold">
          {format(metric.value)}
        </span>

        {metric.deltaPct !== null ? (
          <span
            className={cn(
              "tabular inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-xs font-medium",
              up && "bg-success-bg text-success-fg",
              down && "bg-danger-bg text-danger-fg",
              !up && !down && "bg-muted text-muted-foreground",
            )}
          >
            {up ? <ArrowUpRight className="size-3" /> : null}
            {down ? <ArrowDownRight className="size-3" /> : null}
            {pct(metric.deltaPct)}
          </span>
        ) : null}
      </div>

      {sparkline && sparkline.length > 1 ? (
        <div className="mt-3 h-8">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkline.map((v, i) => ({ i, v }))}>
              <defs>
                <linearGradient id={`spark-${label}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="v"
                stroke="var(--chart-1)"
                strokeWidth={1.5}
                fill={`url(#spark-${label})`}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="text-muted-foreground mt-3 flex h-8 items-end text-xs">
          {href ? "View" : null}
        </div>
      )}
    </Card>
  );

  return href ? (
    <Link href={href} className="block">
      {body}
    </Link>
  ) : (
    body
  );
}
