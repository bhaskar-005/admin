"use client";

import {
  FileTextIcon,
  LayoutDashboardIcon,
  MegaphoneIcon,
  ScrollTextIcon,
  SettingsIcon,
  ShieldCheckIcon,
  UserCogIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Wordmark } from "@/components/brand";
import { NavMain, type NavItem } from "@/components/nav-main";
import { NavSecondary } from "@/components/nav-secondary";
import { NavUser } from "@/components/nav-user";
import { Badge } from "@/components/ui/badge";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { ENV_LABEL } from "@/lib/api/config";
import { useAdminAuth } from "@/lib/auth/admin-auth";

/**
 * The shadcn `sidebar-08` block, adapted per UI doc §1.2. Its two nav groups map onto the
 * Yarify structure exactly, which is why this block: primary work sections in the first
 * group, admin plumbing in the second.
 *
 * Nothing here is styled with custom CSS. The plum colour comes from the `--sidebar-*`
 * variables in tokens.css.
 */

const NAV_MAIN: NavItem[] = [
  { title: "Dashboard", url: "/", icon: <LayoutDashboardIcon /> },
  { title: "Users", url: "/users", icon: <UsersIcon /> },
  { title: "Reviews", url: "/reviews", icon: <ShieldCheckIcon />, badge: "pendingReviews" },
  {
    title: "Marketing",
    url: "/marketing/push",
    match: "/marketing",
    icon: <MegaphoneIcon />,
    items: [{ title: "Push notifications", url: "/marketing/push" }],
  },
  {
    title: "App content",
    url: "/content/prompts",
    match: "/content",
    icon: <FileTextIcon />,
    items: [
      { title: "Prompts", url: "/content/prompts" },
      { title: "Languages", url: "/content/languages" },
    ],
  },
];

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { admin, can } = useAdminAuth();

  // Team is superadmin only. The nav item hiding is convenience; the API is the control.
  const navSecondary = [
    ...(can("team.manage")
      ? [{ title: "Team", url: "/team", icon: <UserCogIcon /> }]
      : []),
    { title: "Audit log", url: "/audit", icon: <ScrollTextIcon /> },
    { title: "Settings", url: "/settings", icon: <SettingsIcon /> },
  ];

  return (
    <Sidebar variant="inset" collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/">
                <Wordmark />
                {/* A production badge in the chrome prevents "I thought this was staging". */}
                {ENV_LABEL !== "local" ? (
                  <Badge
                    variant="outline"
                    className="border-sidebar-border ml-auto text-[10px] capitalize group-data-[collapsible=icon]:hidden"
                  >
                    {ENV_LABEL}
                  </Badge>
                ) : null}
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <NavMain items={NAV_MAIN} label="Operations" />
        <NavSecondary items={navSecondary} label="Admin" className="mt-auto" />
      </SidebarContent>

      <SidebarFooter>
        <NavUser key={admin.id} />
      </SidebarFooter>
    </Sidebar>
  );
}
