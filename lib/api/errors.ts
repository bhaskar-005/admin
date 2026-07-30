/**
 * The error envelope and the one place API error codes become human copy.
 *
 * Never surface a raw API `message` or an HTTP status to a user. Unknown codes fall
 * back to a generic line plus a console warning, so an unmapped code is visible in
 * development without being ugly in production.
 */

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const MESSAGES: Record<string, string> = {
  // auth
  ADMIN_INVALID_CREDENTIALS: "Incorrect email or password.",
  ADMIN_DISABLED: "This account has been disabled. Contact a superadmin.",
  ADMIN_ACCOUNT_LOCKED: "Too many failed attempts. This account is temporarily locked.",
  ADMIN_PASSWORD_CHANGE_REQUIRED: "You need to change your password first.",
  ADMIN_TOKEN_INVALID: "Your session has expired. Please sign in again.",
  UNAUTHORIZED: "Your session has expired. Please sign in again.",
  RATE_LIMITED: "Too many attempts. Try again in a few minutes.",

  // team
  ADMIN_EMAIL_TAKEN: "A team member with this email already exists.",
  ADMIN_LAST_SUPERADMIN: "The last superadmin cannot be removed or demoted.",
  ADMIN_CANNOT_CHANGE_OWN_ROLE: "You cannot change your own role.",
  ADMIN_CANNOT_DISABLE_SELF: "You cannot disable your own account.",

  // users
  USER_ALREADY_SUSPENDED: "This account was already suspended.",
  USER_NOT_SUSPENDED: "This account is not suspended.",

  // reviews
  REVIEW_ALREADY_CLAIMED: "Another admin is reviewing this one.",
  REVIEW_ALREADY_RESOLVED: "This submission has already been reviewed.",
  REVIEW_NOT_CLAIMED_BY_YOU: "You need to claim this submission before resolving it.",

  // campaigns
  CAMPAIGN_NOT_EDITABLE: "Only drafts and scheduled campaigns can be edited.",
  CAMPAIGN_SCHEDULE_TOO_SOON: "Pick a time at least 5 minutes from now.",
  CAMPAIGN_EMPTY_AUDIENCE: "This audience matches no devices. Widen the filters.",
  CAMPAIGN_ALREADY_SENT: "This campaign has already been sent.",

  // content
  CONTENT_IN_USE: "Users have already selected this. Deactivate it instead of deleting.",
  CONTENT_CODE_TAKEN: "That language code already exists.",
  CONTENT_SLUG_TAKEN: "A prompt with this wording already exists.",
  CONTENT_REORDER_MISMATCH: "The list changed while you were reordering. Refreshing.",

  // generic
  NOT_FOUND: "Not found.",
  FORBIDDEN: "You do not have access to do that.",
  BAD_REQUEST: "That request was not valid.",
};

const FALLBACK = "Something went wrong. Please try again.";

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    const mapped = MESSAGES[err.code];
    if (mapped) return mapped;
    if (process.env.NODE_ENV !== "production") {
      console.warn(`[errors] unmapped API error code: ${err.code}`);
    }
    return FALLBACK;
  }
  if (err instanceof TypeError) return "Cannot reach the server. Check your connection.";
  return FALLBACK;
}

export function errorCode(err: unknown): string | null {
  return err instanceof ApiError ? err.code : null;
}
