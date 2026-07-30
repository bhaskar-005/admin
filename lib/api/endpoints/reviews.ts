import { USE_MOCKS } from "../config";
import { http } from "../http";
import type {
  ReviewQueueItem,
  ReviewStats,
  VerificationRejectReason,
  VerificationStatus,
} from "../types";
import { audit, reviews, users } from "@/lib/mock/db";
import { fail, latency, notFound } from "@/lib/mock/util";
import { currentMockAdmin } from "./session";

export type QueueFilter = "pending" | "in_review" | "resolved_today";

function statusesFor(filter: QueueFilter): VerificationStatus[] {
  if (filter === "pending") return ["pending"];
  if (filter === "in_review") return ["in_review"];
  return ["approved", "rejected"];
}

export async function listReviews(filter: QueueFilter): Promise<ReviewQueueItem[]> {
  if (!USE_MOCKS) {
    const res = await http.get<{ items: ReviewQueueItem[] }>("/reviews", {
      status: statusesFor(filter),
      limit: 50,
    });
    return res.items;
  }

  await latency(300);
  const allowed = statusesFor(filter);
  return reviews
    .filter((r) => allowed.includes(r.status))
    // Oldest first, so nobody waits forever.
    .sort((a, b) => b.waitingMinutes - a.waitingMinutes);
}

export async function getReview(id: string): Promise<ReviewQueueItem> {
  if (!USE_MOCKS) return http.get<ReviewQueueItem>(`/reviews/${id}`);

  await latency(240);
  const r = reviews.find((x) => x.id === id);
  if (!r) notFound("Verification");
  return r;
}

export async function reviewStats(): Promise<ReviewStats> {
  if (!USE_MOCKS) return http.get<ReviewStats>("/reviews/stats");

  await latency(180);
  const pending = reviews.filter((r) => r.status === "pending");
  const waits = pending.map((r) => r.waitingMinutes).sort((a, b) => a - b);
  const median = waits.length ? waits[Math.floor(waits.length / 2)]! : 0;
  const p90 = waits.length ? waits[Math.floor(waits.length * 0.9)]! : 0;
  return {
    pending: pending.length,
    inReview: reviews.filter((r) => r.status === "in_review").length,
    approvedToday: reviews.filter((r) => r.status === "approved").length,
    rejectedToday: reviews.filter((r) => r.status === "rejected").length,
    medianWaitMinutes: median,
    p90WaitMinutes: p90,
  };
}

export async function claimReview(id: string): Promise<ReviewQueueItem> {
  if (!USE_MOCKS) return http.post<ReviewQueueItem>(`/reviews/${id}/claim`);

  await latency(220);
  const r = reviews.find((x) => x.id === id);
  if (!r) notFound("Verification");
  const actor = currentMockAdmin();

  if (r.status === "approved" || r.status === "rejected") {
    fail(409, "REVIEW_ALREADY_RESOLVED", "Already reviewed");
  }
  if (r.claimedBy && r.claimedBy.id !== actor.id) {
    fail(409, "REVIEW_ALREADY_CLAIMED", `${r.claimedBy.name} is reviewing this one`);
  }

  r.status = "in_review";
  r.claimedBy = { id: actor.id, name: actor.name };
  return r;
}

export async function releaseReview(id: string): Promise<void> {
  if (!USE_MOCKS) {
    await http.post<void>(`/reviews/${id}/release`);
    return;
  }
  await latency(160);
  const r = reviews.find((x) => x.id === id);
  if (!r) return;
  if (r.status === "in_review") {
    r.status = "pending";
    r.claimedBy = null;
  }
}

function logReview(
  action: "verification.approve" | "verification.reject",
  r: ReviewQueueItem,
  meta: Record<string, unknown> | null,
) {
  const actor = currentMockAdmin();
  audit.unshift({
    id: `aud-live-${audit.length}`,
    action,
    actor: { id: actor.id, name: actor.name, role: actor.role },
    target: { type: "verification", id: r.id, label: r.user.name },
    meta,
    ip: "203.0.113.4",
    createdAt: new Date().toISOString(),
  });
}

export async function approveReview(id: string, note?: string): Promise<ReviewQueueItem> {
  if (!USE_MOCKS) return http.post<ReviewQueueItem>(`/reviews/${id}/approve`, { note });

  await latency(420);
  const r = reviews.find((x) => x.id === id);
  if (!r) notFound("Verification");
  if (r.status === "approved" || r.status === "rejected") {
    fail(409, "REVIEW_ALREADY_RESOLVED", "Already reviewed");
  }

  const actor = currentMockAdmin();
  const at = new Date().toISOString();
  r.status = "approved";
  r.reviewer = { id: actor.id, name: actor.name };
  r.claimedBy = null;
  r.reviewNote = note ?? null;
  r.rejectReason = null;

  // The badge. Same field the app reads: profiles.photo_verified_at.
  const u = users.find((x) => x.id === r.user.id);
  if (u) {
    u.verified = true;
    u.verifiedAt = at;
    u.listItem.verified = true;
    u.verifications.unshift({
      id: r.id,
      status: "approved",
      selfieUrl: r.selfieUrl,
      reviewer: { id: actor.id, name: actor.name },
      rejectReason: null,
      createdAt: r.submittedAt,
      reviewedAt: at,
    });
  }

  logReview("verification.approve", r, note ? { note } : null);
  return r;
}

export async function rejectReview(
  id: string,
  reason: VerificationRejectReason,
  note?: string,
): Promise<ReviewQueueItem> {
  if (!USE_MOCKS) {
    return http.post<ReviewQueueItem>(`/reviews/${id}/reject`, { reason, note });
  }

  await latency(420);
  const r = reviews.find((x) => x.id === id);
  if (!r) notFound("Verification");
  if (r.status === "approved" || r.status === "rejected") {
    fail(409, "REVIEW_ALREADY_RESOLVED", "Already reviewed");
  }

  const actor = currentMockAdmin();
  const at = new Date().toISOString();
  r.status = "rejected";
  r.reviewer = { id: actor.id, name: actor.name };
  r.claimedBy = null;
  r.rejectReason = reason;
  r.reviewNote = note ?? null;

  // Rejection does NOT set the badge and does NOT suspend. Suspending is a separate,
  // separately audited action.
  const u = users.find((x) => x.id === r.user.id);
  if (u) {
    u.verifications.unshift({
      id: r.id,
      status: "rejected",
      selfieUrl: r.selfieUrl,
      reviewer: { id: actor.id, name: actor.name },
      rejectReason: reason,
      createdAt: r.submittedAt,
      reviewedAt: at,
    });
  }

  logReview("verification.reject", r, { reason, note: note ?? null });
  return r;
}

/**
 * Mock-only: injects a new pending submission so the client can watch the live queue
 * update, the toast fire and the sidebar badge increment. On the real API this arrives as
 * a `review:new` socket event.
 */
export function mockInjectReview(): ReviewQueueItem {
  const template = reviews.find((r) => r.status === "approved") ?? reviews[0]!;
  const clone: ReviewQueueItem = {
    ...template,
    id: `ver-live-${Date.now()}`,
    status: "pending",
    submittedAt: new Date().toISOString(),
    waitingMinutes: 0,
    claimedBy: null,
    reviewer: null,
    rejectReason: null,
    reviewNote: null,
  };
  reviews.unshift(clone);
  return clone;
}
