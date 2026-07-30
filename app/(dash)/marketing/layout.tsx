"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { PageHeader } from "@/components/page-header";
import { cn } from "@/lib/utils";

/** Subtab bar, so more marketing surfaces slot in without restructuring routes. */
const TABS = [{ label: "Push notifications", href: "/marketing/push" }];

export default function MarketingLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <>
      <PageHeader
        title="Marketing"
        description="Reach users on their devices. Suspended users and offer opt-outs are never targeted."
      />

      <div className="flex gap-1 border-b">
        {TABS.map((tab) => {
          const active = pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "border-primary text-foreground"
                  : "text-muted-foreground hover:text-foreground border-transparent",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {children}
    </>
  );
}
