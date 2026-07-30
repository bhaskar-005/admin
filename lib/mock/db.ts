import type {
  Admin,
  AuditEntry,
  AuditAction,
  Campaign,
  Gender,
  Language,
  Membership,
  Prompt,
  ReviewQueueItem,
  TeamMember,
  UserDetail,
  UserListItem,
  UserStatus,
  VerificationRejectReason,
  VerificationStatus,
} from "@/lib/api/types";
import { avatarUrl, photoUrl, selfieUrl } from "./media";
import {
  NOW,
  chance,
  daysAgo,
  hoursAgo,
  int,
  inMinutes,
  minutesAgo,
  mockId,
  pick,
  pickMany,
  rng,
} from "./rng";

/**
 * The mock dataset. In-memory, seeded, mutable within a session so the demo feels real:
 * suspending a user actually flips their row, approving a review actually clears it from
 * the queue, editing a prompt actually persists until reload.
 *
 * This module is the ONLY place that knows the data is fake. Every screen reads through
 * `lib/api/endpoints/*`, so replacing this with real HTTP calls touches nothing else.
 */

/* --------------------------------- vocabulary --------------------------------- */

const FIRST_NAMES = [
  "Aditi", "Rahul", "Priya", "Arjun", "Sneha", "Vikram", "Ananya", "Karthik",
  "Meera", "Rohan", "Divya", "Aryan", "Kavya", "Siddharth", "Ishita", "Nikhil",
  "Tanvi", "Aakash", "Riya", "Manish", "Pooja", "Varun", "Nisha", "Dev",
  "Shreya", "Aman", "Neha", "Kabir", "Anjali", "Yash", "Sanya", "Kunal",
  "Lakshmi", "Farhan", "Zoya", "Imran", "Sara", "Ayaan", "Naina", "Veer",
];

const LAST_NAMES = [
  "Sharma", "Verma", "Iyer", "Nair", "Reddy", "Patel", "Kapoor", "Bose",
  "Rao", "Gupta", "Menon", "Khan", "Joshi", "Desai", "Pillai", "Chopra",
];

const CITIES = [
  "Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Pune", "Chennai",
  "Kolkata", "Ahmedabad", "Jaipur", "Kochi", "Indore", "Chandigarh",
];

const OCCUPATIONS = [
  "Product designer", "Software engineer", "Doctor", "Teacher", "Architect",
  "Marketing lead", "Founder", "Data analyst", "Photographer", "Chef",
  "Physiotherapist", "Journalist", "Civil servant", "Musician",
];

const INTERESTS = [
  "Hiking", "Filter coffee", "Live music", "Cricket", "Street food", "Yoga",
  "Vinyl", "Trekking", "Board games", "Pottery", "Cycling", "Standup",
  "Film photography", "Baking", "Badminton", "Poetry",
];

const BIOS = [
  "Weekend trekker, weekday spreadsheet wrangler. Ask me about my filter coffee setup.",
  "Looking for someone to lose an argument to over board games.",
  "I will absolutely take a detour for good street food.",
  "Two cats, one guitar, zero sense of direction.",
  "Trying every dosa place in the city, one weekend at a time.",
  "Terrible at small talk, decent at long walks.",
  "Currently learning pottery. My mugs are structurally questionable.",
  "Will bring snacks. Non negotiable.",
];

const GENDERS: Gender[] = ["woman", "man", "nonbinary", "other"];

const PROMPT_SEED: [string, string][] = [
  ["About me", "My simple pleasures"],
  ["About me", "The way to win me over is"],
  ["About me", "A random fact I love is"],
  ["About me", "I geek out on"],
  ["About me", "My most irrational fear"],
  ["Story time", "The best trip I have taken"],
  ["Story time", "My most controversial opinion is"],
  ["Story time", "Two truths and a lie"],
  ["Story time", "A shower thought I had recently"],
  ["Looking for", "I am looking for someone who"],
  ["Looking for", "Our first date should be"],
  ["Looking for", "The dealbreaker for me is"],
  ["Looking for", "We will get along if"],
  ["Fun", "My go to karaoke song"],
  ["Fun", "Unusual skills I have"],
  ["Fun", "I am weirdly competitive about"],
  ["Fun", "The last thing that made me laugh"],
  ["Values", "What matters most to me is"],
  ["Values", "I am passionate about"],
  ["Values", "A cause I care about"],
];

const LANGUAGE_SEED: [string, string, string | null][] = [
  ["en", "English", null],
  ["hi", "Hindi", "हिन्दी"],
  ["ta", "Tamil", "தமிழ்"],
  ["te", "Telugu", "తెలుగు"],
  ["kn", "Kannada", "ಕನ್ನಡ"],
  ["ml", "Malayalam", "മലയാളം"],
  ["mr", "Marathi", "मराठी"],
  ["bn", "Bengali", "বাংলা"],
  ["gu", "Gujarati", "ગુજરાતી"],
  ["pa", "Punjabi", "ਪੰਜਾਬੀ"],
  ["ur", "Urdu", "اردو"],
  ["or", "Odia", "ଓଡ଼ିଆ"],
  ["as", "Assamese", "অসমীয়া"],
  ["kok", "Konkani", "कोंकणी"],
  ["fr", "French", "Français"],
  ["es", "Spanish", "Español"],
];

const POSE_PROMPTS = [
  "Right hand raised beside your face",
  "Peace sign next to your chin",
  "Left hand on top of your head",
  "Thumbs up at shoulder height",
];

/* ----------------------------------- admins ----------------------------------- */

export const CURRENT_ADMIN: Admin = {
  id: "018e0000-0000-7000-a000-000000000001",
  email: "bhaskar@yarify.app",
  name: "Bhaskar",
  role: "superadmin",
  mustChangePassword: false,
  lastLoginAt: hoursAgo(1),
};

/** Demo credentials, shown on the login screen so the client can get in. */
export const DEMO_CREDENTIALS = [
  { email: "bhaskar@yarify.app", password: "yarify-demo-2026", role: "superadmin" },
  { email: "ops@yarify.app", password: "yarify-demo-2026", role: "admin" },
] as const;

export const team: TeamMember[] = [
  {
    id: CURRENT_ADMIN.id,
    email: "bhaskar@yarify.app",
    name: "Bhaskar",
    role: "superadmin",
    status: "active",
    mustChangePassword: false,
    lastLoginAt: hoursAgo(1),
    createdBy: null,
    createdAt: daysAgo(120),
    isSelf: true,
  },
  {
    id: "018e0000-0000-7000-a000-000000000002",
    email: "ops@yarify.app",
    name: "Nandini Rao",
    role: "admin",
    status: "active",
    mustChangePassword: false,
    lastLoginAt: hoursAgo(3),
    createdBy: { id: CURRENT_ADMIN.id, name: "Bhaskar" },
    createdAt: daysAgo(46),
    isSelf: false,
  },
  {
    id: "018e0000-0000-7000-a000-000000000003",
    email: "marketing@yarify.app",
    name: "Iqbal Sheikh",
    role: "admin",
    status: "active",
    mustChangePassword: true,
    lastLoginAt: null,
    createdBy: { id: CURRENT_ADMIN.id, name: "Bhaskar" },
    createdAt: daysAgo(4),
    isSelf: false,
  },
  {
    id: "018e0000-0000-7000-a000-000000000004",
    email: "trust@yarify.app",
    name: "Meghna Das",
    role: "admin",
    status: "active",
    mustChangePassword: false,
    lastLoginAt: hoursAgo(26),
    createdBy: { id: "018e0000-0000-7000-a000-000000000002", name: "Nandini Rao" },
    createdAt: daysAgo(31),
    isSelf: false,
  },
  {
    id: "018e0000-0000-7000-a000-000000000005",
    email: "intern@yarify.app",
    name: "Aditya Bhatt",
    role: "admin",
    status: "disabled",
    mustChangePassword: false,
    lastLoginAt: daysAgo(18),
    createdBy: { id: CURRENT_ADMIN.id, name: "Bhaskar" },
    createdAt: daysAgo(60),
    isSelf: false,
  },
];

/* ------------------------------------ users ----------------------------------- */

export type MockUser = UserDetail & {
  /** Denormalised for the list, computed once at seed time. */
  listItem: UserListItem;
};

const TOTAL_USERS = 240;

function maskPhone(phone: string): string {
  return `${phone.slice(0, 3)} ••••• ••${phone.slice(-3)}`;
}

function buildUser(i: number): MockUser {
  const r = rng(1000 + i * 7919);
  const first = pick(r, FIRST_NAMES);
  const last = pick(r, LAST_NAMES);
  const name = first;
  const fullName = `${first} ${last}`;
  const id = mockId(r, TOTAL_USERS - i);
  const age = int(r, 21, 41);
  const gender = pick(r, GENDERS);
  const city = pick(r, CITIES);

  // A realistic spread: mostly active, a few paused, a handful suspended.
  const roll = r() * 100;
  const status: UserStatus =
    roll < 4 ? "suspended" : roll < 9 ? "paused" : roll < 11 ? "deleted" : "active";

  const onboardingState = chance(r, 82) ? "completed" : "in_progress";
  const membership: Membership = chance(r, 12) ? "gold" : "free";
  const verified = onboardingState === "completed" && chance(r, 38);
  const photoCount = onboardingState === "completed" ? int(r, 3, 6) : int(r, 0, 2);
  const createdDaysAgo = int(r, 0, 180);
  const reportCount = chance(r, 8) ? int(r, 1, 4) : 0;
  const phone = `+91${int(r, 70000, 99999)}${int(r, 10000, 99999)}`;
  const lastActiveHours = status === "active" ? int(r, 0, 300) : int(r, 200, 900);

  const photos = Array.from({ length: photoCount }, (_, p) => ({
    id: `${id}-p${p}`,
    url: photoUrl(id, p),
    position: p,
    moderationStatus: (chance(r, 6) ? "pending" : "approved") as
      | "pending"
      | "approved"
      | "rejected",
    createdAt: daysAgo(createdDaysAgo - int(r, 0, 2)),
  }));

  const prompts = pickMany(r, PROMPT_SEED, 3).map(([, text], k) => ({
    id: `${id}-q${k}`,
    question: text,
    answer: pick(r, [
      "Filter coffee at 7am and nowhere to be.",
      "Losing at carrom, repeatedly, cheerfully.",
      "Being the person who always has an umbrella.",
      "Long drives with a very specific playlist.",
      "Sunday markets and no shopping list.",
      "Rain on a tin roof and nothing scheduled.",
    ]),
  }));

  const suspension =
    status === "suspended"
      ? {
          reason: pick(r, [
            "fake_profile",
            "harassment",
            "inappropriate_photos",
            "suspected_bot",
          ] as const),
          note: pick(r, [
            "Selfie did not match profile photos, plus two reports.",
            "Multiple harassment reports from separate matches.",
            "Automated swipe pattern, 400 swipes in under an hour.",
            null,
          ]),
          at: daysAgo(int(r, 1, 30)),
          by: pick(r, [
            { id: team[1]!.id, name: team[1]!.name },
            { id: team[3]!.id, name: team[3]!.name },
            { id: CURRENT_ADMIN.id, name: CURRENT_ADMIN.name },
          ]),
        }
      : null;

  const listItem: UserListItem = {
    id,
    name,
    age,
    gender,
    phoneMasked: maskPhone(phone),
    email: chance(r, 30) ? `${first.toLowerCase()}.${last.toLowerCase()}@gmail.com` : null,
    avatarUrl: photoCount > 0 ? photoUrl(id, 0) : avatarUrl(fullName, id),
    status,
    membership,
    verified,
    onboardingState,
    photoCount,
    locationLabel: city,
    lastActiveAt: hoursAgo(lastActiveHours),
    createdAt: daysAgo(createdDaysAgo),
    reportCount,
  };

  return {
    ...listItem,
    phone,
    verifiedAt: verified ? daysAgo(int(r, 1, 60)) : null,
    bio: onboardingState === "completed" ? pick(r, BIOS) : null,
    language: pick(r, ["en", "hi", "ta", "kn", "ml"]),
    appearance: pick(r, ["system", "light", "dark"]),
    suspension,
    counters: {
      swipesGiven: int(r, 20, 2400),
      swipesReceived: int(r, 10, 1800),
      matches: int(r, 0, 90),
      messages: int(r, 0, 1200),
      profileViews: int(r, 5, 900),
      likesReceived: int(r, 0, 320),
    },
    profileFields: [
      { label: "Pronouns", value: gender === "woman" ? "she/her" : gender === "man" ? "he/him" : "they/them" },
      { label: "Height", value: `${int(r, 152, 190)} cm` },
      { label: "Work", value: pick(r, OCCUPATIONS), hidden: chance(r, 15) },
      { label: "Education", value: pick(r, ["BITS Pilani", "NIT Trichy", "Delhi University", "IIM Bangalore", "Not specified"]), hidden: chance(r, 20) },
      { label: "Intention", value: pick(r, ["Long term", "Long term, open to short", "Figuring it out", "New friends"]), hidden: chance(r, 10) },
      { label: "Religion", value: pick(r, ["Hindu", "Muslim", "Christian", "Sikh", "Spiritual", "Prefer not to say"]), hidden: chance(r, 30) },
      { label: "Children", value: pick(r, ["Want someday", "Do not want", "Open to it", "Have children"]), hidden: chance(r, 18) },
      { label: "Drinks", value: pick(r, ["Never", "Socially", "Often"]) },
      { label: "Smokes", value: pick(r, ["Never", "Socially", "Often"]) },
      { label: "Hometown", value: pick(r, CITIES), hidden: chance(r, 25) },
    ],
    prompts,
    interests: pickMany(r, INTERESTS, int(r, 3, 6)),
    photos,
    devices: Array.from({ length: int(r, 1, 3) }, (_, d) => ({
      id: `${id}-d${d}`,
      platform: pick(r, ["android", "android", "ios", "web"] as const),
      lastSeenAt: hoursAgo(lastActiveHours + d * 6),
      pushEnabled: chance(r, 80),
      hasToken: chance(r, 88),
    })),
    reportsAgainst: Array.from({ length: reportCount }, (_, k) => ({
      id: `${id}-ra${k}`,
      reason: pick(r, [
        "fake_profile",
        "inappropriate_messages",
        "harassment",
        "inappropriate_photos",
      ] as const),
      details: chance(r, 60) ? "Reported from the chat screen." : null,
      status: pick(r, ["open", "actioned", "dismissed"] as const),
      counterpart: { id: mockId(r, i + 500), name: pick(r, FIRST_NAMES) },
      createdAt: daysAgo(int(r, 1, 40)),
    })),
    reportsBy: chance(r, 15)
      ? [
          {
            id: `${id}-rb0`,
            reason: pick(r, ["harassment", "inappropriate_messages"] as const),
            details: "Reported after unmatching.",
            status: "actioned" as const,
            counterpart: { id: mockId(r, i + 900), name: pick(r, FIRST_NAMES) },
            createdAt: daysAgo(int(r, 2, 50)),
          },
        ]
      : [],
    verifications: verified
      ? [
          {
            id: `${id}-v0`,
            status: "approved" as VerificationStatus,
            selfieUrl: selfieUrl(id),
            reviewer: { id: team[3]!.id, name: team[3]!.name },
            rejectReason: null,
            createdAt: daysAgo(int(r, 2, 62)),
            reviewedAt: daysAgo(int(r, 1, 60)),
          },
        ]
      : [],
    activity: [
      { id: `${id}-a0`, kind: "signup" as const, label: "Signed up", at: daysAgo(createdDaysAgo) },
      ...(onboardingState === "completed"
        ? [{ id: `${id}-a1`, kind: "signup" as const, label: "Completed onboarding", at: daysAgo(createdDaysAgo - 1) }]
        : []),
      ...(verified
        ? [{ id: `${id}-a2`, kind: "verification" as const, label: "Profile verified", at: daysAgo(int(r, 1, 40)) }]
        : []),
      ...(membership === "gold"
        ? [{ id: `${id}-a3`, kind: "subscription" as const, label: "Subscribed to Gold", at: daysAgo(int(r, 1, 50)) }]
        : []),
      ...(suspension
        ? [{ id: `${id}-a4`, kind: "suspension" as const, label: `Suspended: ${suspension.reason.replace(/_/g, " ")}`, at: suspension.at }]
        : []),
    ].sort((a, b) => (a.at < b.at ? 1 : -1)),
    subscription:
      membership === "gold"
        ? {
            tier: "gold",
            platform: pick(r, ["play", "stripe"]),
            expiresAt: daysAgo(-int(r, 5, 300)),
          }
        : null,
    listItem,
  };
}

export const users: MockUser[] = Array.from({ length: TOTAL_USERS }, (_, i) => buildUser(i));

/* -------------------------------- verifications ------------------------------- */

export type MockReview = ReviewQueueItem;

function buildReview(i: number, status: VerificationStatus): MockReview {
  const r = rng(50_000 + i * 3571);
  // Draw the subject from the unverified, completed users so the data is coherent.
  const pool = users.filter((u) => !u.verified && u.onboardingState === "completed");
  const u = pool[(i * 13) % pool.length]!;
  const accountAgeHours = int(r, 1, 400);
  const suspicious = chance(r, 30);

  const reviewer =
    status === "in_review"
      ? { id: team[3]!.id, name: team[3]!.name }
      : status === "approved" || status === "rejected"
        ? pick(r, [
            { id: team[1]!.id, name: team[1]!.name },
            { id: team[3]!.id, name: team[3]!.name },
          ])
        : null;

  const waiting = status === "pending" ? int(r, 2, 900) : int(r, 20, 600);

  return {
    id: `ver-${String(i).padStart(3, "0")}`,
    status,
    submittedAt: minutesAgo(waiting),
    waitingMinutes: waiting,
    user: {
      id: u.id,
      name: u.name,
      age: u.age,
      gender: u.gender,
      avatarUrl: u.avatarUrl,
      photoCount: u.photos.length,
      locationLabel: u.locationLabel,
      bio: u.bio,
      createdAt: hoursAgo(accountAgeHours),
      accountAgeHours,
    },
    posePrompt: pick(r, POSE_PROMPTS),
    selfieUrl: selfieUrl(u.id),
    photos: u.photos,
    prompts: u.prompts,
    signals: {
      reportCount: suspicious ? int(r, 1, 3) : 0,
      photoModerationFlags: suspicious && chance(r, 40) ? 1 : 0,
      accountAgeHours,
      devices: suspicious && chance(r, 50) ? int(r, 4, 7) : int(r, 1, 2),
      duplicatePhoneAttempts: suspicious && chance(r, 30) ? int(r, 1, 3) : 0,
      swipesInFirstHour: suspicious ? int(r, 160, 480) : int(r, 4, 90),
    },
    claimedBy: status === "in_review" ? reviewer : null,
    rejectReason:
      status === "rejected"
        ? pick(r, [
            "face_mismatch",
            "not_a_person",
            "suspected_bot",
            "low_quality",
          ] as VerificationRejectReason[])
        : null,
    reviewNote:
      status === "rejected"
        ? "Selfie does not match the profile photos."
        : status === "approved"
          ? null
          : null,
    reviewer: status === "approved" || status === "rejected" ? reviewer : null,
  };
}

export const reviews: MockReview[] = [
  ...Array.from({ length: 23 }, (_, i) => buildReview(i, "pending")),
  ...Array.from({ length: 3 }, (_, i) => buildReview(100 + i, "in_review")),
  ...Array.from({ length: 9 }, (_, i) => buildReview(200 + i, "approved")),
  ...Array.from({ length: 4 }, (_, i) => buildReview(300 + i, "rejected")),
].sort((a, b) => b.waitingMinutes - a.waitingMinutes);

/* ---------------------------------- campaigns --------------------------------- */

function stats(targeted: number, seed: number) {
  const r = rng(seed);
  const accepted = Math.round(targeted * (0.94 + r() * 0.05));
  const delivered = Math.round(accepted * (0.88 + r() * 0.09));
  const failed = targeted - delivered;
  return {
    targeted,
    accepted,
    delivered,
    failed,
    deliveryRate: Math.round((delivered / targeted) * 1000) / 10,
    errors: {
      DeviceNotRegistered: Math.round(failed * 0.82),
      MessageRateExceeded: Math.round(failed * 0.11),
      InvalidCredentials: Math.max(0, failed - Math.round(failed * 0.93)),
    },
  };
}

const EMPTY_STATS = {
  targeted: 0,
  accepted: 0,
  delivered: 0,
  failed: 0,
  deliveryRate: 0,
  errors: {},
};

export const campaigns: Campaign[] = [
  {
    id: "cmp-001",
    name: "Weekend re-engagement",
    title: "Someone new is waiting 👀",
    body: "3 new people matched your vibe this week. Take a look.",
    deepLink: "yarify://explore",
    data: { campaign: "weekend-reengage" },
    audience: {
      status: ["active"],
      membership: ["free"],
      ageMin: 21,
      ageMax: 35,
      lastActiveWithinDays: 30,
      onboardingState: ["completed"],
      city: "Bengaluru",
      radiusKm: 50,
    },
    status: "sent",
    scheduledFor: daysAgo(2),
    sendStartedAt: daysAgo(2),
    sentAt: daysAgo(2),
    cancelledAt: null,
    createdBy: { id: team[2]!.id, name: team[2]!.name },
    createdAt: daysAgo(3),
    stats: stats(5310, 7),
    error: null,
  },
  {
    id: "cmp-002",
    name: "Gold launch push",
    title: "Yarify Gold is here ✨",
    body: "See who liked you, rewind your last swipe, and get a weekly boost.",
    deepLink: "yarify://gold",
    data: { campaign: "gold-launch" },
    audience: {
      status: ["active"],
      membership: ["free"],
      verified: true,
      onboardingState: ["completed"],
      lastActiveWithinDays: 14,
    },
    status: "sent",
    scheduledFor: daysAgo(9),
    sendStartedAt: daysAgo(9),
    sentAt: daysAgo(9),
    cancelledAt: null,
    createdBy: { id: team[2]!.id, name: team[2]!.name },
    createdAt: daysAgo(11),
    stats: stats(11840, 11),
    error: null,
  },
  {
    id: "cmp-003",
    name: "Friday night nudge",
    title: "Free tonight?",
    body: "Your matches are online right now.",
    deepLink: "yarify://messages",
    data: null,
    audience: {
      status: ["active"],
      lastActiveWithinDays: 7,
      onboardingState: ["completed"],
    },
    status: "scheduled",
    scheduledFor: inMinutes(320),
    sendStartedAt: null,
    sentAt: null,
    cancelledAt: null,
    createdBy: { id: team[2]!.id, name: team[2]!.name },
    createdAt: hoursAgo(20),
    stats: { ...EMPTY_STATS, targeted: 8420 },
    error: null,
  },
  {
    id: "cmp-004",
    name: "Dormant win-back",
    title: "It has been a while 💭",
    body: "New people joined near you since you were last here.",
    deepLink: "yarify://explore",
    data: { campaign: "winback-30d" },
    audience: {
      status: ["active"],
      inactiveForDays: 30,
      onboardingState: ["completed"],
    },
    status: "sending",
    scheduledFor: minutesAgo(4),
    sendStartedAt: minutesAgo(4),
    sentAt: null,
    cancelledAt: null,
    createdBy: { id: team[1]!.id, name: team[1]!.name },
    createdAt: hoursAgo(30),
    stats: {
      targeted: 6200,
      accepted: 2480,
      delivered: 2210,
      failed: 270,
      deliveryRate: 35.6,
      errors: { DeviceNotRegistered: 240, MessageRateExceeded: 30 },
    },
    error: null,
  },
  {
    id: "cmp-005",
    name: "Verification nudge",
    title: "Get your blue tick",
    body: "Verified profiles get 2x more matches. It takes 30 seconds.",
    deepLink: "yarify://profile",
    data: null,
    audience: {
      status: ["active"],
      verified: false,
      onboardingState: ["completed"],
      lastActiveWithinDays: 14,
    },
    status: "draft",
    scheduledFor: null,
    sendStartedAt: null,
    sentAt: null,
    cancelledAt: null,
    createdBy: { id: CURRENT_ADMIN.id, name: CURRENT_ADMIN.name },
    createdAt: hoursAgo(6),
    stats: EMPTY_STATS,
    error: null,
  },
  {
    id: "cmp-006",
    name: "Diwali greeting",
    title: "Happy Diwali from Yarify 🪔",
    body: "May your matches be as bright as your diyas.",
    deepLink: null,
    data: null,
    audience: { status: ["active"] },
    status: "cancelled",
    scheduledFor: daysAgo(20),
    sendStartedAt: null,
    sentAt: null,
    cancelledAt: daysAgo(21),
    createdBy: { id: team[2]!.id, name: team[2]!.name },
    createdAt: daysAgo(24),
    stats: EMPTY_STATS,
    error: null,
  },
  {
    id: "cmp-007",
    name: "Tamil Nadu launch",
    title: "Yarify is live in Chennai",
    body: "Be one of the first here. Your profile gets a free boost this week.",
    deepLink: "yarify://explore",
    data: { campaign: "chennai-launch" },
    audience: {
      status: ["active"],
      city: "Chennai",
      radiusKm: 40,
      language: ["ta", "en"],
    },
    status: "failed",
    scheduledFor: daysAgo(14),
    sendStartedAt: daysAgo(14),
    sentAt: null,
    cancelledAt: null,
    createdBy: { id: team[1]!.id, name: team[1]!.name },
    createdAt: daysAgo(15),
    stats: { ...EMPTY_STATS, targeted: 940, failed: 940, errors: { InvalidCredentials: 940 } },
    error: "Expo credentials rejected. Push certificate expired at the time of send.",
  },
];

/* ----------------------------------- content ---------------------------------- */

export const prompts: Prompt[] = PROMPT_SEED.map(([category, text], i) => {
  const r = rng(9000 + i * 131);
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return {
    id: slug,
    category,
    text,
    active: !chance(r, 12),
    sortOrder: (i + 1) * 10,
    usageCount: chance(r, 15) ? 0 : int(r, 40, 2400),
    createdAt: daysAgo(120),
    updatedAt: daysAgo(int(r, 1, 90)),
  };
});

export const languages: Language[] = LANGUAGE_SEED.map(([code, name, nativeName], i) => {
  const r = rng(7000 + i * 271);
  return {
    code,
    name,
    nativeName,
    active: !chance(r, 10),
    sortOrder: (i + 1) * 10,
    usageCount: i < 2 ? int(r, 6000, 12000) : chance(r, 12) ? 0 : int(r, 120, 4200),
  };
});

/* ------------------------------------ audit ----------------------------------- */

const AUDIT_TEMPLATES: [AuditAction, string, string][] = [
  ["user.suspend", "user", "Suspended an account"],
  ["user.reinstate", "user", "Reinstated an account"],
  ["user.view_pii", "user", "Viewed contact details"],
  ["verification.approve", "verification", "Approved a verification"],
  ["verification.reject", "verification", "Rejected a verification"],
  ["verification.claim", "verification", "Claimed a verification"],
  ["campaign.send", "campaign", "Sent a campaign"],
  ["campaign.schedule", "campaign", "Scheduled a campaign"],
  ["campaign.create", "campaign", "Created a campaign"],
  ["content.prompt_update", "prompt", "Updated a prompt"],
  ["content.prompt_create", "prompt", "Created a prompt"],
  ["content.language_update", "language", "Updated a language"],
  ["team.create", "admin", "Added a team member"],
  ["team.reset_password", "admin", "Reset a password"],
  ["admin.login", "admin", "Signed in"],
  ["admin.login_failed", "admin", "Failed sign in"],
];

export const audit: AuditEntry[] = Array.from({ length: 90 }, (_, i) => {
  const r = rng(30_000 + i * 617);
  const [action, targetType] = pick(r, AUDIT_TEMPLATES);
  const actor = pick(r, [team[0]!, team[1]!, team[3]!, team[2]!]);
  const targetUser = users[int(r, 0, users.length - 1)]!;

  let target: AuditEntry["target"] = null;
  let meta: Record<string, unknown> | null = null;

  if (targetType === "user") {
    target = { type: "user", id: targetUser.id, label: targetUser.name };
    if (action === "user.suspend") {
      meta = { reason: pick(r, ["fake_profile", "harassment", "suspected_bot"]), sessionsRevoked: int(r, 1, 4) };
    }
  } else if (targetType === "verification") {
    const v = reviews[int(r, 0, reviews.length - 1)]!;
    target = { type: "verification", id: v.id, label: v.user.name };
    if (action === "verification.reject") meta = { reason: "face_mismatch" };
  } else if (targetType === "campaign") {
    const c = campaigns[int(r, 0, campaigns.length - 1)]!;
    target = { type: "campaign", id: c.id, label: c.name };
    if (action === "campaign.send") meta = { targeted: c.stats.targeted };
  } else if (targetType === "prompt") {
    const p = prompts[int(r, 0, prompts.length - 1)]!;
    target = { type: "prompt", id: p.id, label: p.text };
    if (action === "content.prompt_update") {
      meta = { before: p.text, after: p.text, usageCount: p.usageCount };
    }
  } else if (targetType === "language") {
    const l = languages[int(r, 0, languages.length - 1)]!;
    target = { type: "language", id: l.code, label: l.name };
  } else {
    const t = pick(r, team);
    target = { type: "admin", id: t.id, label: t.name };
    if (action === "admin.login_failed") meta = { attempts: int(r, 1, 4) };
  }

  return {
    id: `aud-${String(900 - i).padStart(4, "0")}`,
    action,
    actor: { id: actor.id, name: actor.name, role: actor.role },
    target,
    meta,
    ip: `203.0.113.${int(r, 2, 240)}`,
    createdAt: minutesAgo(i * int(r, 7, 90) + int(r, 1, 20)),
  };
}).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

/* ---------------------------------- aggregates -------------------------------- */

export const totals = {
  get users() {
    return users.filter((u) => u.status !== "deleted").length;
  },
  get suspended() {
    return users.filter((u) => u.status === "suspended").length;
  },
  get verified() {
    return users.filter((u) => u.verified).length;
  },
  get gold() {
    return users.filter((u) => u.membership === "gold").length;
  },
  get pendingReviews() {
    return reviews.filter((v) => v.status === "pending").length;
  },
  get inReview() {
    return reviews.filter((v) => v.status === "in_review").length;
  },
  get openReports() {
    return users.reduce(
      (n, u) => n + u.reportsAgainst.filter((r) => r.status === "open").length,
      0,
    );
  },
  get scheduledCampaigns() {
    return campaigns.filter((c) => c.status === "scheduled").length;
  },
};

export { NOW };
