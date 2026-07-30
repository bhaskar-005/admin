"use client";

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import * as authApi from "@/lib/api/endpoints/auth";
import { clearAccessToken } from "@/lib/api/token";
import type { Admin, Permission } from "@/lib/api/types";

/**
 * Who is signed in, and what they may do.
 *
 * Permissions come from GET /auth/me, never from decoding the token and never from a role
 * string compared inline. Client gates are courtesy; the server is the control
 * (admin/CLAUDE.md §5.1).
 */

type AdminAuthValue = {
  admin: Admin;
  permissions: Permission[];
  can: (permission: Permission) => boolean;
  logout: () => Promise<void>;
};

const AdminAuthContext = createContext<AdminAuthValue | null>(null);

export function AdminAuthProvider({
  admin,
  permissions,
  children,
}: {
  admin: Admin;
  permissions: Permission[];
  children: ReactNode;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearAccessToken();
      // Clear, not invalidate: the cache holds PII.
      queryClient.clear();
      router.replace("/login");
    }
  }, [queryClient, router]);

  const value = useMemo<AdminAuthValue>(
    () => ({
      admin,
      permissions,
      can: (permission) => permissions.includes(permission),
      logout,
    }),
    [admin, permissions, logout],
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth(): AdminAuthValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error("useAdminAuth must be used inside AdminAuthProvider");
  return ctx;
}

export function usePermission(permission: Permission): boolean {
  return useAdminAuth().can(permission);
}

/** Renders children only when the permission is held. No inline role checks anywhere. */
export function Can({
  do: permission,
  fallback = null,
  children,
}: {
  do: Permission;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  return usePermission(permission) ? <>{children}</> : <>{fallback}</>;
}
