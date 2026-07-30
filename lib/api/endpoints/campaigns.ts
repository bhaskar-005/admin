import { USE_MOCKS } from "../config";
import { http } from "../http";
import type {
  Audience,
  AudiencePreview,
  Campaign,
  CampaignDraft,
  CampaignStatus,
} from "../types";
import { audit, campaigns, users } from "@/lib/mock/db";
import { NOW } from "@/lib/mock/rng";
import { fail, latency, notFound } from "@/lib/mock/util";
import { currentMockAdmin } from "./session";

export async function listCampaigns(status?: CampaignStatus): Promise<Campaign[]> {
  if (!USE_MOCKS) {
    const res = await http.get<{ items: Campaign[] }>("/marketing/campaigns", { status });
    return res.items;
  }

  await latency(280);
  return campaigns
    .filter((c) => !status || c.status === status)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function getCampaign(id: string): Promise<Campaign> {
  if (!USE_MOCKS) return http.get<Campaign>(`/marketing/campaigns/${id}`);

  await latency(240);
  const c = campaigns.find((x) => x.id === id);
  if (!c) notFound("Campaign");
  return c;
}

/**
 * Audience resolution. Three rules are enforced here exactly as the API enforces them,
 * so the reach number the client sees in the demo is the number they would really get:
 *   1. only active users
 *   2. only users with notif_offers on (the marketing consent column)
 *   3. only devices with push enabled and a live token
 */
export async function previewAudience(audience: Audience): Promise<AudiencePreview> {
  if (!USE_MOCKS) {
    return http.post<AudiencePreview>("/marketing/campaigns/audience", { audience });
  }

  await latency(360);

  let suspended = 0;
  let optedOut = 0;
  let noToken = 0;
  const matched: typeof users = [];

  for (const u of users) {
    if (u.status !== "active") {
      // Only counts as "excluded" if they would otherwise have matched the segment.
      if (u.status === "suspended" && segmentMatches(u, audience)) suspended++;
      continue;
    }
    if (!segmentMatches(u, audience)) continue;

    // Stand-in for user_settings.notif_offers, derived deterministically from the id.
    const optedIn = u.id.charCodeAt(u.id.length - 1) % 10 !== 0;
    if (!optedIn) {
      optedOut++;
      continue;
    }
    const pushable = u.devices.filter((d) => d.pushEnabled && d.hasToken);
    if (pushable.length === 0) {
      noToken++;
      continue;
    }
    matched.push(u);
  }

  const devices = matched.flatMap((u) => u.devices.filter((d) => d.pushEnabled && d.hasToken));
  const platform = (p: string) => devices.filter((d) => d.platform === p).length;

  // Scale to a plausible production-size number, since the mock set is 240 users.
  const scale = 22;
  return {
    estimatedUsers: matched.length * scale,
    estimatedDevices: devices.length * scale,
    breakdown: {
      android: platform("android") * scale,
      ios: platform("ios") * scale,
      web: platform("web") * scale,
    },
    excluded: {
      optedOut: optedOut * scale,
      noToken: noToken * scale,
      suspended: suspended * scale,
    },
  };
}

function segmentMatches(u: (typeof users)[number], a: Audience): boolean {
  if (a.membership?.length && !a.membership.includes(u.membership)) return false;
  if (a.gender?.length && (!u.gender || !a.gender.includes(u.gender))) return false;
  if (a.ageMin !== undefined && u.age < a.ageMin) return false;
  if (a.ageMax !== undefined && u.age > a.ageMax) return false;
  if (a.verified !== undefined && u.verified !== a.verified) return false;
  if (a.onboardingState?.length && !a.onboardingState.includes(u.onboardingState)) return false;
  if (a.language?.length && !a.language.includes(u.language)) return false;
  if (a.platform?.length && !u.devices.some((d) => a.platform!.includes(d.platform))) return false;
  if (a.city && u.locationLabel !== a.city) return false;
  if (a.userIds?.length && !a.userIds.includes(u.id)) return false;

  if (a.lastActiveWithinDays != null && u.lastActiveAt) {
    const cutoff = NOW.getTime() - a.lastActiveWithinDays * 86_400_000;
    if (new Date(u.lastActiveAt).getTime() < cutoff) return false;
  }
  if (a.inactiveForDays != null && u.lastActiveAt) {
    const cutoff = NOW.getTime() - a.inactiveForDays * 86_400_000;
    if (new Date(u.lastActiveAt).getTime() >= cutoff) return false;
  }
  return true;
}

function logCampaign(
  action:
    | "campaign.create"
    | "campaign.update"
    | "campaign.schedule"
    | "campaign.send"
    | "campaign.cancel"
    | "campaign.delete"
    | "campaign.test",
  c: Campaign,
  meta: Record<string, unknown> | null = null,
) {
  const actor = currentMockAdmin();
  audit.unshift({
    id: `aud-live-${audit.length}`,
    action,
    actor: { id: actor.id, name: actor.name, role: actor.role },
    target: { type: "campaign", id: c.id, label: c.name },
    meta,
    ip: "203.0.113.4",
    createdAt: new Date().toISOString(),
  });
}

const EMPTY_STATS = {
  targeted: 0,
  accepted: 0,
  delivered: 0,
  failed: 0,
  deliveryRate: 0,
  errors: {},
};

export async function createCampaign(draft: CampaignDraft): Promise<Campaign> {
  if (!USE_MOCKS) return http.post<Campaign>("/marketing/campaigns", draft);

  await latency(420);
  const actor = currentMockAdmin();
  const c: Campaign = {
    id: `cmp-${String(campaigns.length + 1).padStart(3, "0")}`,
    name: draft.name,
    title: draft.title,
    body: draft.body,
    deepLink: draft.deepLink,
    data: draft.data ?? null,
    audience: draft.audience,
    status: draft.scheduledFor ? "scheduled" : "draft",
    scheduledFor: draft.scheduledFor ?? null,
    sendStartedAt: null,
    sentAt: null,
    cancelledAt: null,
    createdBy: { id: actor.id, name: actor.name },
    createdAt: new Date().toISOString(),
    stats: EMPTY_STATS,
    error: null,
  };
  campaigns.unshift(c);
  logCampaign("campaign.create", c);
  return c;
}

export async function updateCampaign(
  id: string,
  patch: Partial<CampaignDraft>,
): Promise<Campaign> {
  if (!USE_MOCKS) return http.patch<Campaign>(`/marketing/campaigns/${id}`, patch);

  await latency(380);
  const c = campaigns.find((x) => x.id === id);
  if (!c) notFound("Campaign");
  if (c.status !== "draft" && c.status !== "scheduled") {
    fail(409, "CAMPAIGN_NOT_EDITABLE", "Only drafts and scheduled campaigns can be edited");
  }
  Object.assign(c, patch);
  logCampaign("campaign.update", c);
  return c;
}

export async function deleteCampaign(id: string): Promise<void> {
  if (!USE_MOCKS) {
    await http.del<void>(`/marketing/campaigns/${id}`);
    return;
  }
  await latency(320);
  const i = campaigns.findIndex((x) => x.id === id);
  if (i === -1) notFound("Campaign");
  if (campaigns[i]!.status !== "draft") {
    fail(409, "CAMPAIGN_NOT_EDITABLE", "Only drafts can be deleted");
  }
  logCampaign("campaign.delete", campaigns[i]!);
  campaigns.splice(i, 1);
}

export async function scheduleCampaign(id: string, scheduledFor: string): Promise<Campaign> {
  if (!USE_MOCKS) {
    return http.post<Campaign>(`/marketing/campaigns/${id}/schedule`, { scheduledFor });
  }

  await latency(420);
  const c = campaigns.find((x) => x.id === id);
  if (!c) notFound("Campaign");
  if (c.status !== "draft" && c.status !== "scheduled") {
    fail(409, "CAMPAIGN_NOT_EDITABLE", "Only drafts and scheduled campaigns can be scheduled");
  }
  if (new Date(scheduledFor).getTime() < Date.now() + 5 * 60_000) {
    fail(400, "CAMPAIGN_SCHEDULE_TOO_SOON", "Pick a time at least 5 minutes from now");
  }
  c.status = "scheduled";
  c.scheduledFor = scheduledFor;
  const preview = await previewAudience(c.audience);
  c.stats = { ...EMPTY_STATS, targeted: preview.estimatedDevices };
  logCampaign("campaign.schedule", c, { scheduledFor });
  return c;
}

export async function sendCampaign(id: string): Promise<Campaign> {
  if (!USE_MOCKS) return http.post<Campaign>(`/marketing/campaigns/${id}/send`);

  await latency(600);
  const c = campaigns.find((x) => x.id === id);
  if (!c) notFound("Campaign");
  if (c.status === "sent") fail(409, "CAMPAIGN_ALREADY_SENT", "Already sent");
  if (c.status === "sending") fail(409, "CAMPAIGN_NOT_EDITABLE", "Already sending");

  const preview = await previewAudience(c.audience);
  if (preview.estimatedDevices === 0) {
    fail(400, "CAMPAIGN_EMPTY_AUDIENCE", "This audience matches no devices");
  }

  const now = new Date().toISOString();
  c.status = "sending";
  c.sendStartedAt = now;
  c.scheduledFor = c.scheduledFor ?? now;
  c.stats = { ...EMPTY_STATS, targeted: preview.estimatedDevices };
  logCampaign("campaign.send", c, { targeted: preview.estimatedDevices });

  // Walks the send the way the real BullMQ worker does: batches, then receipts.
  simulateSend(c);
  return c;
}

/** Mock-only: drives `campaign:progress` and `campaign:done` so the UI can be seen live. */
function simulateSend(c: Campaign) {
  const targeted = c.stats.targeted;
  let sent = 0;
  const step = Math.max(1, Math.round(targeted / 12));

  const tick = setInterval(() => {
    sent = Math.min(targeted, sent + step);
    const accepted = Math.round(sent * 0.97);
    const delivered = Math.round(accepted * 0.93);
    const failed = sent - delivered;
    c.stats = {
      targeted,
      accepted,
      delivered,
      failed,
      deliveryRate: Math.round((delivered / targeted) * 1000) / 10,
      errors: {
        DeviceNotRegistered: Math.round(failed * 0.85),
        MessageRateExceeded: Math.round(failed * 0.15),
      },
    };
    if (sent >= targeted) {
      clearInterval(tick);
      c.status = "sent";
      c.sentAt = new Date().toISOString();
    }
  }, 1200);
}

export async function cancelCampaign(id: string): Promise<Campaign> {
  if (!USE_MOCKS) return http.post<Campaign>(`/marketing/campaigns/${id}/cancel`);

  await latency(380);
  const c = campaigns.find((x) => x.id === id);
  if (!c) notFound("Campaign");
  if (c.status !== "scheduled" && c.status !== "sending") {
    fail(409, "CAMPAIGN_NOT_EDITABLE", "Only scheduled or sending campaigns can be cancelled");
  }
  const alreadySent = c.stats.delivered;
  c.status = "cancelled";
  c.cancelledAt = new Date().toISOString();
  logCampaign("campaign.cancel", c, { alreadySent });
  return c;
}

export async function testCampaign(
  id: string,
  target: { userId?: string; expoPushToken?: string },
): Promise<{ ok: true }> {
  if (!USE_MOCKS) return http.post<{ ok: true }>(`/marketing/campaigns/${id}/test`, target);

  await latency(520);
  const c = campaigns.find((x) => x.id === id);
  if (!c) notFound("Campaign");
  if (!target.userId && !target.expoPushToken) {
    fail(400, "BAD_REQUEST", "Provide a user ID or an Expo push token");
  }
  logCampaign("campaign.test", c, target);
  return { ok: true };
}
