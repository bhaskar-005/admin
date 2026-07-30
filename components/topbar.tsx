"use client";

import { BellIcon, SearchIcon, WifiOffIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { CommandPalette } from "@/components/command-palette";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useNotifications } from "@/lib/notifications/store";

const LABELS: Record<string, string> = {
  users: "Users",
  reviews: "Reviews",
  marketing: "Marketing",
  push: "Push notifications",
  content: "App content",
  prompts: "Prompts",
  languages: "Languages",
  team: "Team",
  audit: "Audit log",
  settings: "Settings",
  new: "New",
};

function useCrumbs() {
  const pathname = usePathname();
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return [{ label: "Dashboard", href: null }];

  return parts.map((part, i) => {
    const href = `/${parts.slice(0, i + 1).join("/")}`;
    const isId = !LABELS[part];
    return {
      label: isId ? "Detail" : LABELS[part]!,
      href: i === parts.length - 1 ? null : href,
    };
  });
}

export function Topbar() {
  const crumbs = useCrumbs();
  const [searchOpen, setSearchOpen] = useState(false);
  const { pendingReviews, connected } = useNotifications();

  return (
    <header className="bg-background/80 sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b px-4 backdrop-blur">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-1 h-4" />

      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/">Yarify</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          {crumbs.map((c, i) => (
            <span key={i} className="contents">
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {c.href ? (
                  <BreadcrumbLink asChild>
                    <Link href={c.href}>{c.label}</Link>
                  </BreadcrumbLink>
                ) : (
                  <BreadcrumbPage>{c.label}</BreadcrumbPage>
                )}
              </BreadcrumbItem>
            </span>
          ))}
        </BreadcrumbList>
      </Breadcrumb>

      <div className="ml-auto flex items-center gap-1">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSearchOpen(true)}
          className="text-muted-foreground hidden gap-2 font-normal lg:flex"
        >
          <SearchIcon className="size-3.5" />
          Search users
          <kbd className="bg-muted rounded px-1.5 py-0.5 font-mono text-[10px]">⌘K</kbd>
        </Button>

        {/* The socket is the primary signal; this dot tells the truth when it is down. */}
        {!connected ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="text-warn-fg bg-warn-bg mr-1 flex size-8 items-center justify-center rounded-md">
                <WifiOffIcon className="size-4" />
              </span>
            </TooltipTrigger>
            <TooltipContent>Live updates offline, reconnecting</TooltipContent>
          </Tooltip>
        ) : null}

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" asChild className="relative">
              <Link href="/reviews" aria-label={`${pendingReviews} profiles awaiting review`}>
                <BellIcon className="size-4" />
                {pendingReviews > 0 ? (
                  <Badge className="bg-primary text-primary-foreground tabular absolute -top-0.5 -right-0.5 h-4 min-w-4 justify-center px-1 text-[10px]">
                    {pendingReviews}
                  </Badge>
                ) : null}
              </Link>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {pendingReviews > 0
              ? `${pendingReviews} awaiting review`
              : "Review queue is clear"}
          </TooltipContent>
        </Tooltip>

        <ThemeToggle />
      </div>

      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  );
}
