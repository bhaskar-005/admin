import { Suspense } from "react";

import { Wordmark } from "@/components/brand";
import { LoginForm } from "@/components/login-form";
import { ThemeToggle } from "@/components/theme-toggle";
import { Skeleton } from "@/components/ui/skeleton";
import { ENV_LABEL } from "@/lib/api/config";

/** The only unauthenticated route in the app. */
export default function LoginPage() {
  return (
    <div
      className="relative flex min-h-svh w-full items-center justify-center p-6 md:p-10"
      style={{ background: "var(--bg-gradient)" }}
    >
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-2">
          <Wordmark showText={false} className="scale-125" />
          <div className="text-center">
            <p className="text-base font-semibold tracking-tight">Yarify Admin</p>
            {ENV_LABEL !== "production" ? (
              <p className="text-muted-foreground text-xs capitalize">{ENV_LABEL}</p>
            ) : null}
          </div>
        </div>

        <Suspense fallback={<Skeleton className="h-72 w-full rounded-lg" />}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
