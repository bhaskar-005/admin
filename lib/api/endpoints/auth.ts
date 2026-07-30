import { USE_MOCKS } from "../config";
import { http } from "../http";
import { setAccessToken } from "../token";
import type { LoginResponse, MeResponse, Permission } from "../types";
import { CURRENT_ADMIN, DEMO_CREDENTIALS, team } from "@/lib/mock/db";
import { fail, latency } from "@/lib/mock/util";

/**
 * Auth endpoints. Each function has its real implementation and a mock branch guarded by
 * USE_MOCKS. Deleting the mock branch is the entire migration for this file.
 */

const PERMISSIONS: Record<"admin" | "superadmin", Permission[]> = {
  admin: [
    "users.read",
    "users.suspend",
    "reviews.review",
    "campaigns.send",
    "content.edit",
    "audit.read",
  ],
  superadmin: [
    "users.read",
    "users.suspend",
    "reviews.review",
    "campaigns.send",
    "content.edit",
    "audit.read",
    "team.manage",
  ],
};

/** Mock-only: which admin is "signed in". Survives navigation, not a reload. */
let session: { adminId: string } | null = null;

export async function login(email: string, password: string): Promise<LoginResponse> {
  if (!USE_MOCKS) {
    const res = await http.post<LoginResponse>("/auth/login", { email, password });
    setAccessToken(res.accessToken, res.expiresIn);
    return res;
  }

  await latency(500);
  const match = DEMO_CREDENTIALS.find(
    (c) => c.email.toLowerCase() === email.trim().toLowerCase(),
  );
  if (!match || match.password !== password) {
    // Deliberately does not distinguish unknown email from wrong password.
    fail(401, "ADMIN_INVALID_CREDENTIALS", "Incorrect email or password");
  }

  const member = team.find((t) => t.email === match.email);
  if (!member) fail(401, "ADMIN_INVALID_CREDENTIALS", "Incorrect email or password");
  if (member.status === "disabled") fail(403, "ADMIN_DISABLED", "Account disabled");

  session = { adminId: member.id };
  const token = `mock.${member.id}`;
  setAccessToken(token, 900);
  return {
    admin: {
      id: member.id,
      email: member.email,
      name: member.name,
      role: member.role,
      mustChangePassword: member.mustChangePassword,
      lastLoginAt: member.lastLoginAt,
    },
    accessToken: token,
    expiresIn: 900,
  };
}

/**
 * Re-mints an access token from the httpOnly refresh cookie. In mocks there is no cookie,
 * so a reload lands on the login screen, which is the honest behaviour to demo.
 */
export async function refreshSession(): Promise<LoginResponse> {
  if (!USE_MOCKS) {
    const res = await http.post<LoginResponse>("/auth/refresh");
    setAccessToken(res.accessToken, res.expiresIn);
    return res;
  }

  await latency(120);
  if (!session) fail(401, "ADMIN_TOKEN_INVALID", "No session");
  const member = team.find((t) => t.id === session!.adminId)!;
  const token = `mock.${member.id}`;
  setAccessToken(token, 900);
  return {
    admin: {
      id: member.id,
      email: member.email,
      name: member.name,
      role: member.role,
      mustChangePassword: member.mustChangePassword,
      lastLoginAt: member.lastLoginAt,
    },
    accessToken: token,
    expiresIn: 900,
  };
}

export async function me(): Promise<MeResponse> {
  if (!USE_MOCKS) return http.get<MeResponse>("/auth/me");

  await latency(140);
  if (!session) fail(401, "ADMIN_TOKEN_INVALID", "No session");
  const member = team.find((t) => t.id === session!.adminId)!;
  return {
    admin: {
      id: member.id,
      email: member.email,
      name: member.name,
      role: member.role,
      mustChangePassword: member.mustChangePassword,
      lastLoginAt: member.lastLoginAt,
    },
    permissions: PERMISSIONS[member.role],
  };
}

export async function logout(): Promise<void> {
  if (!USE_MOCKS) {
    await http.post<void>("/auth/logout");
    return;
  }
  await latency(120);
  session = null;
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  if (!USE_MOCKS) {
    await http.post<void>("/auth/password", { currentPassword, newPassword });
    return;
  }

  await latency(420);
  if (!session) fail(401, "ADMIN_TOKEN_INVALID", "No session");
  const member = team.find((t) => t.id === session!.adminId)!;
  const known = DEMO_CREDENTIALS.find((c) => c.email === member.email);
  if (known && currentPassword !== known.password) {
    fail(400, "BAD_REQUEST", "Current password is incorrect");
  }
  if (newPassword.length < 12) {
    fail(400, "BAD_REQUEST", "Password must be at least 12 characters");
  }
  member.mustChangePassword = false;
}

/** Mock-only helper so the demo can switch roles without a real second account. */
export function mockSignInAs(adminId: string): void {
  session = { adminId };
  setAccessToken(`mock.${adminId}`, 900);
}

export { CURRENT_ADMIN };
