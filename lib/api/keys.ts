import type {
  AuditFilters,
  Audience,
  CampaignStatus,
  MetricRange,
  PromptFilters,
  UserFilters,
  VerificationStatus,
} from "./types";

/**
 * One query-key factory so invalidation is never guesswork. A mutation invalidates by
 * prefix (`["users"]`) and every dependent list refetches.
 */
export const keys = {
  me: ["me"] as const,

  metrics: {
    overview: (range: MetricRange) => ["metrics", "overview", range] as const,
    signups: (range: MetricRange) => ["metrics", "signups", range] as const,
    engagement: (range: MetricRange) => ["metrics", "engagement", range] as const,
    verifications: (range: MetricRange) => ["metrics", "verifications", range] as const,
    funnel: (range: MetricRange) => ["metrics", "funnel", range] as const,
    live: ["metrics", "live"] as const,
    recentSignups: ["metrics", "recent-signups"] as const,
  },

  users: {
    all: ["users"] as const,
    list: (filters: UserFilters, cursor: string | null, limit: number) =>
      ["users", "list", filters, cursor, limit] as const,
    count: (filters: UserFilters) => ["users", "count", filters] as const,
    detail: (id: string) => ["users", "detail", id] as const,
    search: (q: string) => ["users", "search", q] as const,
  },

  reviews: {
    all: ["reviews"] as const,
    queue: (status: VerificationStatus | "resolved_today") =>
      ["reviews", "queue", status] as const,
    detail: (id: string) => ["reviews", "detail", id] as const,
    stats: ["reviews", "stats"] as const,
  },

  campaigns: {
    all: ["campaigns"] as const,
    list: (status?: CampaignStatus) => ["campaigns", "list", status ?? "all"] as const,
    detail: (id: string) => ["campaigns", "detail", id] as const,
    audience: (audience: Audience) => ["campaigns", "audience", audience] as const,
  },

  content: {
    all: ["content"] as const,
    prompts: (filters: PromptFilters) => ["content", "prompts", filters] as const,
    promptCategories: ["content", "prompt-categories"] as const,
    languages: (q?: string, active?: boolean) =>
      ["content", "languages", q ?? "", active ?? null] as const,
  },

  team: {
    all: ["team"] as const,
    list: ["team", "list"] as const,
  },

  audit: {
    all: ["audit"] as const,
    list: (filters: AuditFilters, cursor: string | null, limit: number) =>
      ["audit", "list", filters, cursor, limit] as const,
    actors: ["audit", "actors"] as const,
  },
};
