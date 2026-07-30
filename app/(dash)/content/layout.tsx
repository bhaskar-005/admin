"use client";

import { InfoIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useLocalFlag } from "@/lib/hooks/use-local-flag";
import { cn } from "@/lib/utils";

const TABS = [
  { label: "Prompts", href: "/content/prompts" },
  { label: "Languages", href: "/content/languages" },
];

const DISMISS_KEY = "yarify-admin.content-notice-dismissed";

export default function ContentLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // Remembered per browser, so the notice does not nag on every visit. Defaults to
  // dismissed on the server so it cannot flash in before hydration.
  const [dismissed, setDismissed] = useLocalFlag(DISMISS_KEY, true);

  return (
    <>
      <PageHeader
        title="App content"
        description="The pickers users see during onboarding."
      />

      {/* The first question any admin asks, answered before they ask it. */}
      {!dismissed ? (
        <Alert>
          <InfoIcon />
          <AlertDescription className="flex items-start gap-3">
            <span>
              Changes here affect the onboarding pickers immediately. Deactivating an item
              removes it from the picker for new users but never changes what existing users
              already selected.
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Dismiss"
              className="-mt-1 ml-auto size-6 shrink-0"
              onClick={() => setDismissed(true)}
            >
              <XIcon className="size-3.5" />
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Subtab bar, so more content surfaces slot in without restructuring routes. */}
      <div className="flex gap-1 border-b">
        {TABS.map((tab) => {
          const active = pathname === tab.href;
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
