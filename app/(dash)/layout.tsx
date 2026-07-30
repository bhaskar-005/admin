"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2, MonitorIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { AppSidebar } from "@/components/app-sidebar";
import { Wordmark } from "@/components/brand";
import { Topbar } from "@/components/topbar";
import { Card } from "@/components/ui/card";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { me, refreshSession } from "@/lib/api/endpoints/auth";
import { registerUnauthorizedHandler } from "@/lib/api/http";
import { keys } from "@/lib/api/keys";
import { AdminAuthProvider } from "@/lib/auth/admin-auth";
import { NotificationProvider } from "@/lib/notifications/provider";

/**
 * The authenticated shell and the auth boot sequence (UI doc §4.1):
 *
 *   1. POST /auth/refresh    cookie rides along, 401 sends us to /login
 *   2. GET  /auth/me         mustChangePassword sends us to /force-password
 *   3. render the shell, connect notifications
 *
 * The access token is in memory only, so a reload loses it and step 1 re-mints one. That
 * is intended, not a bug.
 */
export default function DashLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [booted, setBooted] = useState(false);

  // A dead session anywhere in the app leaves the panel, once.
  useEffect(() => {
    registerUnauthorizedHandler(() => router.replace("/login"));
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await refreshSession();
        if (!cancelled) setBooted(true);
      } catch {
        if (!cancelled) {
          const next = encodeURIComponent(window.location.pathname);
          router.replace(`/login?next=${next}`);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const { data, isLoading, error } = useQuery({
    queryKey: keys.me,
    queryFn: me,
    enabled: booted,
    retry: false,
    staleTime: Infinity,
  });

  useEffect(() => {
    if (data?.admin.mustChangePassword) router.replace("/force-password");
  }, [data, router]);

  useEffect(() => {
    if (error) router.replace("/login");
  }, [error, router]);

  if (!booted || isLoading || !data) return <BootScreen />;
  if (data.admin.mustChangePassword) return <BootScreen />;

  return (
    <AdminAuthProvider admin={data.admin} permissions={data.permissions}>
      <NotificationProvider>
        <SmallScreenGuard>
          <SidebarProvider>
            <AppSidebar />
            <SidebarInset className="min-w-0">
              <Topbar />
              <main className="flex min-w-0 flex-1 flex-col gap-5 p-5">{children}</main>
            </SidebarInset>
          </SidebarProvider>
        </SmallScreenGuard>
      </NotificationProvider>
    </AdminAuthProvider>
  );
}

function BootScreen() {
  return (
    <div
      className="flex min-h-svh flex-col items-center justify-center gap-4"
      style={{ background: "var(--bg-gradient)" }}
    >
      <Wordmark showText={false} className="scale-125" />
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Loader2 className="size-4 animate-spin" />
        Signing you in…
      </div>
    </div>
  );
}

/**
 * Desktop first, and honest about it (UI doc §0.4). Below 1024px this shows a notice
 * instead of a broken half-responsive 11-column moderation table.
 */
function SmallScreenGuard({ children }: { children: ReactNode }) {
  const [width, setWidth] = useState<number | null>(null);

  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  if (width !== null && width < 1024) {
    return (
      <div className="flex min-h-svh items-center justify-center p-6">
        <Card className="max-w-sm items-center gap-3 p-6 text-center">
          <div className="bg-muted text-muted-foreground flex size-11 items-center justify-center rounded-full">
            <MonitorIcon className="size-5" />
          </div>
          <div className="space-y-1">
            <p className="font-medium">The admin panel needs a wider screen</p>
            <p className="text-muted-foreground text-sm">
              Moderation tables need at least 1024px. Your window is {width}px.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
