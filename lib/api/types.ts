/**
 * The admin API contract, hand-written to match docs/05-CHECKLIST-Admin-API.md exactly.
 *
 * When the API lands, this file is DELETED and replaced by the generated
 * `schema.d.ts` (`npm run api:types`), with these names re-exported from it. Nothing
 * else in the app should need to change, which is the whole point: every component and
 * hook imports its types from here and never from the mock layer.
 */

/* ---------------------------------- shared ---------------------------------- */

/** Every list endpoint is keyset paginated. Never an offset, never a page number. */
export type Page<T> = {
  items: T[];
  nextCursor: string | null;
};

export type ListQuery = {
  cursor?: string | null;
  limit?: number;
};

export type Gender = "woman" | "man" | "nonbinary" | "other";
export type UserStatus = "active" | "paused" | "suspended" | "deleted";
export type Membership = "free" | "gold";
export type OnboardingState = "in_progress" | "completed";

export type ReportReason =
  | "fake_profile"
  | "inappropriate_messages"
  | "inappropriate_photos"
  | "underage"
  | "harassment"
  | "other";

export type SuspensionReason = ReportReason | "suspected_bot";

/* ----------------------------------- auth ----------------------------------- */

export type AdminRole = "superadmin" | "admin";
export type AdminAccountStatus = "active" | "disabled";

export type Permission =
  | "users.read"
  | "users.suspend"
  | "reviews.review"
  | "campaigns.send"
  | "content.edit"
  | "audit.read"
  | "team.manage";

export type Admin = {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
};

export type LoginResponse = {
  admin: Admin;
  accessToken: string;
  /** Seconds. The client schedules a silent refresh at expiresIn - 60. */
  expiresIn: number;
};

export type MeResponse = {
  admin: Admin;
  permissions: Permission[];
};

/* ---------------------------------- metrics --------------------------------- */

export type MetricRange = "7d" | "30d" | "90d";

export type MetricCard = {
  value: number;
  /** Absolute change against the preceding window of the same length. */
  delta: number | null;
  deltaPct: number | null;
};

export type OverviewResponse = {
  range: MetricRange;
  generatedAt: string;
  cards: {
    totalUsers: MetricCard;
    activeUsers: MetricCard;
    signups: MetricCard;
    matches: MetricCard;
    messages: MetricCard;
    goldSubscribers: MetricCard;
    /** Queue depths are levels, not flows, so they carry no delta. */
    pendingReviews: MetricCard;
    openReports: MetricCard;
  };
  sparklines: Record<string, number[]>;
};

export type TimeseriesMetric =
  | "signups"
  | "activeUsers"
  | "swipes"
  | "likes"
  | "matches"
  | "messages"
  | "newSubscribers"
  | "verifySubmitted"
  | "verifyApproved"
  | "reportsOpened"
  | "suspensions";

export type TimeseriesResponse = {
  metric: TimeseriesMetric;
  bucket: "day" | "week";
  points: { t: string; v: number }[];
};

/** Two series in one response so the matches/messages chart is a single query. */
export type MultiTimeseriesResponse = {
  bucket: "day" | "week";
  series: { metric: TimeseriesMetric; points: { t: string; v: number }[] }[];
};

export type FunnelStep = {
  key: string;
  label: string;
  count: number;
  pct: number;
};

export type FunnelResponse = { steps: FunnelStep[] };

export type LiveResponse = {
  onlineNow: number;
  pendingReviews: number;
  inReviewClaimed: number;
  openReports: number;
  scheduledCampaigns: number;
};

/* ----------------------------------- users ---------------------------------- */

export type UserListItem = {
  id: string;
  name: string;
  age: number;
  gender: Gender | null;
  /** Masked by design. The full value is on the detail endpoint only. */
  phoneMasked: string | null;
  email: string | null;
  avatarUrl: string | null;
  status: UserStatus;
  membership: Membership;
  verified: boolean;
  onboardingState: OnboardingState;
  photoCount: number;
  locationLabel: string | null;
  lastActiveAt: string | null;
  createdAt: string;
  reportCount: number;
};

export type UserFilters = {
  q?: string;
  status?: UserStatus[];
  membership?: Membership[];
  gender?: Gender[];
  onboardingState?: OnboardingState[];
  verified?: boolean;
  hasPhotos?: boolean;
  createdFrom?: string;
  createdTo?: string;
  lastActiveWithinDays?: number;
  sort?: "newest" | "oldest" | "lastActive";
};

export type UserPhoto = {
  id: string;
  url: string;
  position: number;
  moderationStatus: "pending" | "approved" | "rejected";
  createdAt: string;
};

export type UserDevice = {
  id: string;
  platform: "ios" | "android" | "web";
  lastSeenAt: string | null;
  pushEnabled: boolean;
  /** Never the token itself. */
  hasToken: boolean;
};

export type UserPromptAnswer = {
  id: string;
  question: string;
  answer: string;
};

export type UserProfileField = {
  label: string;
  value: string;
  /** True when the user has hidden this from other users. */
  hidden?: boolean;
};

export type UserCounters = {
  swipesGiven: number;
  swipesReceived: number;
  matches: number;
  messages: number;
  profileViews: number;
  likesReceived: number;
};

export type UserReport = {
  id: string;
  reason: ReportReason;
  details: string | null;
  status: "open" | "actioned" | "dismissed";
  counterpart: { id: string; name: string };
  createdAt: string;
};

export type UserVerificationHistoryItem = {
  id: string;
  status: VerificationStatus;
  selfieUrl: string | null;
  reviewer: { id: string; name: string } | null;
  rejectReason: VerificationRejectReason | null;
  createdAt: string;
  reviewedAt: string | null;
};

export type UserActivityEvent = {
  id: string;
  kind: "signup" | "match" | "report" | "suspension" | "verification" | "subscription";
  label: string;
  at: string;
};

export type UserDetail = {
  id: string;
  name: string;
  age: number;
  gender: Gender | null;
  /** Full contact details. Fetching this writes a `user.view_pii` audit row. */
  phone: string | null;
  email: string | null;
  avatarUrl: string | null;
  status: UserStatus;
  membership: Membership;
  verified: boolean;
  verifiedAt: string | null;
  onboardingState: OnboardingState;
  locationLabel: string | null;
  bio: string | null;
  language: string;
  appearance: string;
  createdAt: string;
  lastActiveAt: string | null;
  suspension: {
    reason: SuspensionReason;
    note: string | null;
    at: string;
    by: { id: string; name: string };
  } | null;
  counters: UserCounters;
  profileFields: UserProfileField[];
  prompts: UserPromptAnswer[];
  interests: string[];
  photos: UserPhoto[];
  devices: UserDevice[];
  reportsAgainst: UserReport[];
  reportsBy: UserReport[];
  verifications: UserVerificationHistoryItem[];
  activity: UserActivityEvent[];
  subscription: { tier: string; platform: string; expiresAt: string } | null;
};

export type SuspendBody = {
  reason: SuspensionReason;
  note?: string;
  notifyUser: boolean;
};

export type SuspendResponse = {
  id: string;
  status: UserStatus;
  suspendedAt: string;
  suspensionReason: SuspensionReason;
  suspendedBy: { id: string; name: string };
  sessionsRevoked: number;
  socketsClosed: number;
};

/* ------------------------------- verification ------------------------------- */

export type VerificationStatus = "pending" | "in_review" | "approved" | "rejected";

export type VerificationRejectReason =
  | "face_mismatch"
  | "pose_mismatch"
  | "low_quality"
  | "not_a_person"
  | "suspected_bot"
  | "inappropriate"
  | "other";

/**
 * The signals block is the point of the review screen: account age, reports, device
 * count and an abnormal first-hour swipe rate are what separate a bot from a person.
 */
export type ReviewSignals = {
  reportCount: number;
  photoModerationFlags: number;
  accountAgeHours: number;
  devices: number;
  duplicatePhoneAttempts: number;
  swipesInFirstHour: number;
};

export type ReviewQueueItem = {
  id: string;
  status: VerificationStatus;
  submittedAt: string;
  waitingMinutes: number;
  user: {
    id: string;
    name: string;
    age: number;
    gender: Gender | null;
    avatarUrl: string | null;
    photoCount: number;
    locationLabel: string | null;
    bio: string | null;
    createdAt: string;
    accountAgeHours: number;
  };
  posePrompt: string | null;
  /** Short-lived signed URL from a private bucket. Never cache or share it. */
  selfieUrl: string;
  photos: UserPhoto[];
  prompts: UserPromptAnswer[];
  signals: ReviewSignals;
  claimedBy: { id: string; name: string } | null;
  rejectReason: VerificationRejectReason | null;
  reviewNote: string | null;
  reviewer: { id: string; name: string } | null;
};

export type ReviewStats = {
  pending: number;
  inReview: number;
  approvedToday: number;
  rejectedToday: number;
  medianWaitMinutes: number;
  p90WaitMinutes: number;
};

/* --------------------------------- campaigns -------------------------------- */

export type CampaignStatus =
  | "draft"
  | "scheduled"
  | "sending"
  | "sent"
  | "cancelled"
  | "failed";

export type Audience = {
  /** Always forced to ["active"] server-side. Suspended users never get marketing. */
  status: UserStatus[];
  membership?: Membership[];
  gender?: Gender[];
  ageMin?: number;
  ageMax?: number;
  verified?: boolean;
  onboardingState?: OnboardingState[];
  lastActiveWithinDays?: number | null;
  inactiveForDays?: number | null;
  language?: string[];
  platform?: ("ios" | "android" | "web")[];
  city?: string | null;
  radiusKm?: number | null;
  userIds?: string[] | null;
};

export type AudiencePreview = {
  estimatedUsers: number;
  estimatedDevices: number;
  breakdown: { android: number; ios: number; web: number };
  /** Why reach is lower than the raw segment. Surfaced in the UI, not hidden. */
  excluded: { optedOut: number; noToken: number; suspended: number };
};

export type CampaignStats = {
  targeted: number;
  accepted: number;
  delivered: number;
  failed: number;
  deliveryRate: number;
  errors: Record<string, number>;
};

export type Campaign = {
  id: string;
  name: string;
  title: string;
  body: string;
  deepLink: string | null;
  data: Record<string, unknown> | null;
  audience: Audience;
  status: CampaignStatus;
  scheduledFor: string | null;
  sendStartedAt: string | null;
  sentAt: string | null;
  cancelledAt: string | null;
  createdBy: { id: string; name: string };
  createdAt: string;
  stats: CampaignStats;
  error: string | null;
};

export type CampaignDraft = {
  name: string;
  title: string;
  body: string;
  deepLink: string | null;
  data?: Record<string, unknown> | null;
  audience: Audience;
  scheduledFor?: string | null;
};

/* ---------------------------------- content --------------------------------- */

export type Prompt = {
  id: string;
  category: string;
  text: string;
  active: boolean;
  sortOrder: number;
  /** The number every destructive decision on this screen depends on. */
  usageCount: number;
  createdAt: string;
  updatedAt: string;
};

export type PromptCategory = {
  category: string;
  count: number;
  activeCount: number;
};

export type PromptFilters = {
  q?: string;
  category?: string;
  active?: boolean;
};

export type Language = {
  code: string;
  name: string;
  nativeName: string | null;
  active: boolean;
  sortOrder: number;
  usageCount: number;
};

/* ----------------------------------- team ----------------------------------- */

export type TeamMember = {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  status: AdminAccountStatus;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdBy: { id: string; name: string } | null;
  createdAt: string;
  isSelf: boolean;
};

/** The only response in the whole API that ever contains a password, and only once. */
export type CreateTeamMemberResponse = {
  admin: TeamMember;
  temporaryPassword: string;
  warning: string;
};

/* ----------------------------------- audit ---------------------------------- */

export type AuditAction =
  | "admin.login"
  | "admin.login_failed"
  | "admin.logout"
  | "admin.password_change"
  | "user.view_pii"
  | "user.suspend"
  | "user.reinstate"
  | "verification.claim"
  | "verification.approve"
  | "verification.reject"
  | "campaign.create"
  | "campaign.update"
  | "campaign.schedule"
  | "campaign.send"
  | "campaign.cancel"
  | "campaign.delete"
  | "campaign.test"
  | "content.prompt_create"
  | "content.prompt_update"
  | "content.prompt_delete"
  | "content.prompt_reorder"
  | "content.language_create"
  | "content.language_update"
  | "content.language_delete"
  | "content.language_reorder"
  | "team.create"
  | "team.update"
  | "team.reset_password"
  | "team.delete";

export type AuditEntry = {
  id: string;
  action: AuditAction;
  actor: { id: string; name: string; role: AdminRole };
  target: { type: string; id: string | null; label: string | null } | null;
  meta: Record<string, unknown> | null;
  ip: string | null;
  createdAt: string;
};

export type AuditFilters = {
  actorId?: string;
  action?: AuditAction[];
  targetType?: string;
  targetId?: string;
  from?: string;
  to?: string;
};
