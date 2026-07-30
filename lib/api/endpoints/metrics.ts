import { USE_MOCKS } from "../config";
import { http } from "../http";
import type {
  FunnelResponse,
  LiveResponse,
  MetricRange,
  MultiTimeseriesResponse,
  OverviewResponse,
  TimeseriesMetric,
  TimeseriesResponse,
  UserListItem,
} from "../types";
import { totals, users } from "@/lib/mock/db";
import { dayKey, rng } from "@/lib/mock/rng";
import { latency } from "@/lib/mock/util";

const RANGE_DAYS: Record<MetricRange, number> = { "7d": 7, "30d": 30, "90d": 90 };

/**
 * Deterministic series generator with a weekly rhythm and a mild upward trend, so the
 * charts look like a real product rather than noise. Weekends dip, which is what a dating
 * app actually does not do, so weekends lift slightly instead.
 */
function series(metric: TimeseriesMetric, days: number, base: number): number[] {
  const r = rng(4242 + metric.length * 977);
  const out: number[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(dayKey(-i));
    const dow = date.getUTCDay();
    const weekend = dow === 0 || dow === 5 || dow === 6 ? 1.18 : 1;
    const trend = 1 + (days - i) / (days * 9);
    const noise = 0.88 + r() * 0.24;
    out.push(Math.round(base * weekend * trend * noise));
  }
  return out;
}

const BASE: Record<TimeseriesMetric, number> = {
  signups: 58,
  activeUsers: 3100,
  swipes: 21400,
  likes: 6200,
  matches: 412,
  messages: 5900,
  newSubscribers: 9,
  verifySubmitted: 22,
  verifyApproved: 17,
  reportsOpened: 6,
  suspensions: 2,
};

function sum(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0);
}

function card(metric: TimeseriesMetric, days: number) {
  const current = series(metric, days, BASE[metric]);
  const previous = series(metric, days * 2, BASE[metric]).slice(0, days);
  const value = sum(current);
  const prev = sum(previous);
  const delta = value - prev;
  return {
    value,
    delta,
    deltaPct: prev === 0 ? null : Math.round((delta / prev) * 1000) / 10,
  };
}

export async function overview(range: MetricRange): Promise<OverviewResponse> {
  if (!USE_MOCKS) return http.get<OverviewResponse>("/metrics/overview", { range });

  await latency(340);
  const days = RANGE_DAYS[range];
  const activeAvg = Math.round(sum(series("activeUsers", days, BASE.activeUsers)) / days);
  const prevActiveAvg = Math.round(
    sum(series("activeUsers", days * 2, BASE.activeUsers).slice(0, days)) / days,
  );

  return {
    range,
    generatedAt: new Date().toISOString(),
    cards: {
      // Queue depths are levels, so no delta. See types.ts.
      pendingReviews: { value: totals.pendingReviews, delta: null, deltaPct: null },
      openReports: { value: totals.openReports, delta: null, deltaPct: null },
      signups: card("signups", days),
      activeUsers: {
        value: activeAvg,
        delta: activeAvg - prevActiveAvg,
        deltaPct:
          prevActiveAvg === 0
            ? null
            : Math.round(((activeAvg - prevActiveAvg) / prevActiveAvg) * 1000) / 10,
      },
      totalUsers: { value: 18432, delta: card("signups", days).value, deltaPct: 2.3 },
      matches: card("matches", days),
      messages: card("messages", days),
      goldSubscribers: { value: 214, delta: card("newSubscribers", days).value, deltaPct: 5.9 },
    },
    sparklines: {
      signups: series("signups", 7, BASE.signups),
      activeUsers: series("activeUsers", 7, BASE.activeUsers),
      totalUsers: series("signups", 7, BASE.signups),
      matches: series("matches", 7, BASE.matches),
      messages: series("messages", 7, BASE.messages),
      goldSubscribers: series("newSubscribers", 7, BASE.newSubscribers),
    },
  };
}

export async function timeseries(
  metric: TimeseriesMetric,
  range: MetricRange,
): Promise<TimeseriesResponse> {
  if (!USE_MOCKS)
    return http.get<TimeseriesResponse>("/metrics/timeseries", {
      metric,
      range,
      bucket: "day",
    });

  await latency(300);
  const days = RANGE_DAYS[range];
  const values = series(metric, days, BASE[metric]);
  return {
    metric,
    bucket: "day",
    points: values.map((v, i) => ({ t: dayKey(-(days - 1 - i)), v })),
  };
}

export async function multiTimeseries(
  metrics: TimeseriesMetric[],
  range: MetricRange,
): Promise<MultiTimeseriesResponse> {
  if (!USE_MOCKS)
    return http.get<MultiTimeseriesResponse>("/metrics/timeseries", {
      metric: metrics,
      range,
      bucket: "day",
    });

  await latency(320);
  const days = RANGE_DAYS[range];
  return {
    bucket: "day",
    series: metrics.map((metric) => ({
      metric,
      points: series(metric, days, BASE[metric]).map((v, i) => ({
        t: dayKey(-(days - 1 - i)),
        v,
      })),
    })),
  };
}

export async function funnel(range: MetricRange): Promise<FunnelResponse> {
  if (!USE_MOCKS) return http.get<FunnelResponse>("/metrics/funnel", { range });

  await latency(300);
  const days = RANGE_DAYS[range];
  const top = sum(series("signups", days, BASE.signups));
  const steps: [string, string, number][] = [
    ["phone_verified", "Phone verified", 1],
    ["name", "Name", 0.94],
    ["photos", "Photos", 0.69],
    ["prompts", "Prompts", 0.61],
    ["completed", "Completed", 0.583],
    ["first_swipe", "First swipe", 0.501],
    ["first_match", "First match", 0.302],
  ];
  return {
    steps: steps.map(([key, label, ratio]) => ({
      key,
      label,
      count: Math.round(top * ratio),
      pct: Math.round(ratio * 1000) / 10,
    })),
  };
}

export async function live(): Promise<LiveResponse> {
  if (!USE_MOCKS) return http.get<LiveResponse>("/metrics/live");

  await latency(120);
  return {
    onlineNow: 214,
    pendingReviews: totals.pendingReviews,
    inReviewClaimed: totals.inReview,
    openReports: totals.openReports,
    scheduledCampaigns: totals.scheduledCampaigns,
  };
}

export async function recentSignups(): Promise<UserListItem[]> {
  if (!USE_MOCKS) return http.get<UserListItem[]>("/metrics/recent-signups");

  await latency(260);
  return [...users]
    .filter((u) => u.status !== "deleted")
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, 8)
    .map((u) => u.listItem);
}
