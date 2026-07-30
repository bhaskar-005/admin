import { USE_MOCKS } from "../config";
import { http } from "../http";
import type { AdminRole, CreateTeamMemberResponse, TeamMember } from "../types";
import { audit, team } from "@/lib/mock/db";
import { fail, latency, notFound } from "@/lib/mock/util";
import { currentMockAdmin } from "./session";

function log(
  action: "team.create" | "team.update" | "team.reset_password" | "team.delete",
  member: TeamMember,
  meta: Record<string, unknown> | null = null,
) {
  const actor = currentMockAdmin();
  audit.unshift({
    id: `aud-live-${audit.length}`,
    action,
    actor: { id: actor.id, name: actor.name, role: actor.role },
    target: { type: "admin", id: member.id, label: member.name },
    meta,
    ip: "203.0.113.4",
    createdAt: new Date().toISOString(),
  });
}

/**
 * Temporary passwords use an unambiguous alphabet: no O/0, no l/1. An admin reads this
 * out loud or pastes it into a message, and a misread character means a support round trip.
 */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";

function generatePassword(): string {
  const bytes = new Uint8Array(15);
  crypto.getRandomValues(bytes);
  const chars = [...bytes].map((b) => ALPHABET[b % ALPHABET.length]);
  return `${chars.slice(0, 5).join("")}-${chars.slice(5, 10).join("")}-${chars.slice(10).join("")}`;
}

function activeSuperadmins(): TeamMember[] {
  return team.filter((t) => t.role === "superadmin" && t.status === "active");
}

export async function listTeam(): Promise<TeamMember[]> {
  if (!USE_MOCKS) {
    const res = await http.get<{ items: TeamMember[] }>("/team");
    return res.items;
  }

  await latency(260);
  const actor = currentMockAdmin();
  return team
    .map((t) => ({ ...t, isSelf: t.id === actor.id }))
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
}

export async function createTeamMember(input: {
  name: string;
  email: string;
  role: AdminRole;
}): Promise<CreateTeamMemberResponse> {
  if (!USE_MOCKS) return http.post<CreateTeamMemberResponse>("/team", input);

  await latency(560);
  const email = input.email.trim().toLowerCase();
  if (team.some((t) => t.email.toLowerCase() === email)) {
    fail(409, "ADMIN_EMAIL_TAKEN", "A team member with this email already exists");
  }

  const actor = currentMockAdmin();
  const member: TeamMember = {
    id: `018e0000-0000-7000-a000-${String(team.length + 100).padStart(12, "0")}`,
    email,
    name: input.name.trim(),
    role: input.role,
    status: "active",
    mustChangePassword: true,
    lastLoginAt: null,
    createdBy: { id: actor.id, name: actor.name },
    createdAt: new Date().toISOString(),
    isSelf: false,
  };
  team.push(member);
  log("team.create", member, { role: input.role });

  // The only response in the whole API that ever contains a password, and only once.
  return {
    admin: member,
    temporaryPassword: generatePassword(),
    warning: "Shown once. It cannot be retrieved again.",
  };
}

export async function updateTeamMember(
  id: string,
  patch: { name?: string; role?: AdminRole; status?: "active" | "disabled" },
): Promise<TeamMember> {
  if (!USE_MOCKS) return http.patch<TeamMember>(`/team/${id}`, patch);

  await latency(380);
  const member = team.find((t) => t.id === id);
  if (!member) notFound("Team member");
  const actor = currentMockAdmin();

  if (patch.role && id === actor.id) {
    fail(409, "ADMIN_CANNOT_CHANGE_OWN_ROLE", "You cannot change your own role");
  }
  if (patch.status === "disabled" && id === actor.id) {
    fail(409, "ADMIN_CANNOT_DISABLE_SELF", "You cannot disable your own account");
  }

  // Two concurrent demotions must not be able to lock everyone out of the panel.
  const demoting = patch.role === "admin" && member.role === "superadmin";
  const disabling = patch.status === "disabled" && member.role === "superadmin";
  if ((demoting || disabling) && activeSuperadmins().length <= 1) {
    fail(409, "ADMIN_LAST_SUPERADMIN", "The last superadmin cannot be demoted or disabled");
  }

  Object.assign(member, patch);
  log("team.update", member, patch as Record<string, unknown>);
  return member;
}

export async function resetTeamPassword(
  id: string,
): Promise<{ temporaryPassword: string; warning: string }> {
  if (!USE_MOCKS) {
    return http.post<{ temporaryPassword: string; warning: string }>(
      `/team/${id}/reset-password`,
    );
  }

  await latency(520);
  const member = team.find((t) => t.id === id);
  if (!member) notFound("Team member");
  member.mustChangePassword = true;
  log("team.reset_password", member);
  return {
    temporaryPassword: generatePassword(),
    warning: "Shown once. It cannot be retrieved again.",
  };
}

export async function deleteTeamMember(id: string): Promise<void> {
  if (!USE_MOCKS) {
    await http.del<void>(`/team/${id}`);
    return;
  }

  await latency(420);
  const i = team.findIndex((t) => t.id === id);
  if (i === -1) notFound("Team member");
  const member = team[i]!;
  const actor = currentMockAdmin();

  if (id === actor.id) {
    fail(409, "ADMIN_CANNOT_DISABLE_SELF", "You cannot remove your own account");
  }
  if (member.role === "superadmin" && activeSuperadmins().length <= 1) {
    fail(409, "ADMIN_LAST_SUPERADMIN", "The last superadmin cannot be removed");
  }

  log("team.delete", member);
  // Soft delete on the real API: audit rows reference the actor and must stay readable.
  team.splice(i, 1);
}
