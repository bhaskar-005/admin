"use client";

import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import { useNotifications } from "@/lib/notifications/store";

/**
 * The block's NavMain, adapted: next/link instead of <a>, active state from the pathname,
 * and an optional live badge on Reviews. The collapsible sub-nav is the block's own
 * behaviour, kept as-is.
 */

export type NavItem = {
  title: string;
  url: string;
  icon: React.ReactNode;
  /** Pathname prefix that marks this item active. Defaults to `url`. */
  match?: string;
  /** Renders the live pending-review count. */
  badge?: "pendingReviews";
  items?: { title: string; url: string }[];
};

export function NavMain({
  items,
  label = "Platform",
}: {
  items: NavItem[];
  label?: string;
}) {
  const pathname = usePathname();
  const pendingReviews = useNotifications((s) => s.pendingReviews);

  const isActive = (item: NavItem) => {
    const prefix = item.match ?? item.url;
    return prefix === "/" ? pathname === "/" : pathname.startsWith(prefix);
  };

  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => {
          const active = isActive(item);
          const badgeCount = item.badge === "pendingReviews" ? pendingReviews : 0;

          return (
            <Collapsible key={item.title} asChild defaultOpen={active}>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip={item.title} isActive={active}>
                  <Link href={item.url}>
                    {item.icon}
                    <span>{item.title}</span>
                    {badgeCount > 0 ? (
                      <Badge
                        className="bg-primary text-primary-foreground tabular ml-auto h-5 min-w-5 justify-center px-1 text-[11px] group-data-[collapsible=icon]:hidden"
                        aria-label={`${badgeCount} awaiting review`}
                      >
                        {badgeCount}
                      </Badge>
                    ) : null}
                  </Link>
                </SidebarMenuButton>

                {item.items?.length ? (
                  <>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuAction className="data-[state=open]:rotate-90">
                        <ChevronRightIcon />
                        <span className="sr-only">Toggle {item.title}</span>
                      </SidebarMenuAction>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <SidebarMenuSub>
                        {item.items.map((sub) => (
                          <SidebarMenuSubItem key={sub.title}>
                            <SidebarMenuSubButton asChild isActive={pathname === sub.url}>
                              <Link href={sub.url}>
                                <span>{sub.title}</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        ))}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </>
                ) : null}
              </SidebarMenuItem>
            </Collapsible>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}
