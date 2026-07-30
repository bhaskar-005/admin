"use client";

import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { USE_MOCKS } from "@/lib/api/config";
import { login } from "@/lib/api/endpoints/auth";
import { errorCode, errorMessage } from "@/lib/api/errors";
import { DEMO_CREDENTIALS } from "@/lib/mock/db";
import { cn } from "@/lib/utils";

/**
 * Adapted from the shadcn `login-01` block, with three deliberate removals (UI doc §1.3):
 *   - no Sign up link, there is no admin registration
 *   - no Forgot password link, self-service reset on a staff account that can suspend
 *     users and read PII is an attack surface, not a feature
 *   - no social login button, admin auth is email plus password only
 */
export function LoginForm({ className, ...props }: React.ComponentProps<"div">) {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await login(email, password);
      if (res.admin.mustChangePassword) {
        router.replace("/force-password");
        return;
      }
      router.replace(next ?? "/");
    } catch (err) {
      setError(err);
      setPending(false);
    }
  }

  const code = errorCode(error);

  return (
    <div className={cn("flex flex-col gap-5", className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Sign in to Yarify Admin</CardTitle>
          <CardDescription>
            Staff access only. Use the email a superadmin issued you.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} noValidate>
            <FieldGroup>
              {error ? (
                <Alert variant="destructive">
                  <AlertCircle />
                  <AlertDescription className="flex flex-col gap-1">
                    <span>{errorMessage(error)}</span>
                    {code === "ADMIN_ACCOUNT_LOCKED" ? (
                      <span className="text-xs opacity-80">
                        Try again in 15 minutes, or ask a superadmin to reset it.
                      </span>
                    ) : null}
                  </AlertDescription>
                </Alert>
              ) : null}

              <Field>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder="you@yarify.app"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={pending}
                  required
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={pending}
                    required
                    className="pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    tabIndex={-1}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute top-1/2 right-1 size-7 -translate-y-1/2"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </Button>
                </div>
              </Field>

              <Field>
                <Button type="submit" disabled={pending}>
                  {pending ? <Loader2 className="size-4 animate-spin" /> : null}
                  {pending ? "Signing in…" : "Sign in"}
                </Button>
                {/* Static text, not a link: recovery is a superadmin action. */}
                <FieldDescription className="text-center">
                  Lost access? Ask a superadmin to reset your password.
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>

      {USE_MOCKS ? (
        <div className="bg-card/70 text-muted-foreground space-y-1 rounded-lg border p-3 text-xs backdrop-blur">
          <p className="text-foreground mb-2 font-medium">Demo accounts</p>
          {DEMO_CREDENTIALS.map((c) => (
            <button
              key={c.email}
              type="button"
              className="hover:bg-accent flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left transition-colors"
              onClick={() => {
                setEmail(c.email);
                setPassword(c.password);
              }}
            >
              <span className="font-mono">{c.email}</span>
              <span className="capitalize opacity-70">{c.role}</span>
            </button>
          ))}
          <p className="px-2 pt-1 opacity-70">
            Click a row to fill the form. Password for both:{" "}
            <span className="font-mono">yarify-demo-2026</span>
          </p>
        </div>
      ) : null}
    </div>
  );
}
