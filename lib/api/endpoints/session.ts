import { CURRENT_ADMIN, team } from "@/lib/mock/db";
import { getAccessToken } from "../token";
import type { AdminRole } from "../types";

/**
 * Mock-only: resolves which admin is acting, so audit rows and "suspended by" credit the
 * right person when the demo switches accounts.
 *
 * On the real API the server knows the actor from the token, so this file is deleted
 * along with the mock branches.
 */
export function currentMockAdmin(): { id: string; name: string; role: AdminRole } {
  const token = getAccessToken();
  const id = token?.startsWith("mock.") ? token.slice(5) : CURRENT_ADMIN.id;
  const member = team.find((t) => t.id === id);
  return member
    ? { id: member.id, name: member.name, role: member.role }
    : { id: CURRENT_ADMIN.id, name: CURRENT_ADMIN.name, role: CURRENT_ADMIN.role };
}
