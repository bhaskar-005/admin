"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Wordmark } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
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
import { Progress } from "@/components/ui/progress";
import { changePassword } from "@/lib/api/endpoints/auth";
import { errorMessage } from "@/lib/api/errors";

/**
 * Unskippable gate. Every other admin endpoint returns
 * ADMIN_PASSWORD_CHANGE_REQUIRED until this is done, and the client middleware routes that
 * error straight back here.
 */

function strength(pw: string): { score: number; label: string } {
  let score = 0;
  if (pw.length >= 12) score += 40;
  else score += Math.round((pw.length / 12) * 30);
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 20;
  if (/\d/.test(pw)) score += 20;
  if (/[^A-Za-z0-9]/.test(pw)) score += 20;
  score = Math.min(100, score);
  return {
    score,
    label: score < 40 ? "Weak" : score < 70 ? "Fair" : score < 90 ? "Good" : "Strong",
  };
}

export default function ForcePasswordPage() {
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const s = strength(next);
  const mismatch = confirm.length > 0 && confirm !== next;
  const tooShort = next.length > 0 && next.length < 12;
  const blocked = pending || tooShort || mismatch || !current || !next || !confirm;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      await changePassword(current, next);
      router.replace("/");
    } catch (err) {
      setError(err);
      setPending(false);
    }
  }

  return (
    <div
      className="relative flex min-h-svh w-full items-center justify-center p-6"
      style={{ background: "var(--bg-gradient)" }}
    >
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-sm space-y-6">
        <div className="flex justify-center">
          <Wordmark showText={false} className="scale-125" />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Choose a new password</CardTitle>
            <CardDescription>
              Your account was created with a temporary password. Set your own before
              continuing.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} noValidate>
              <FieldGroup>
                {error ? (
                  <Alert variant="destructive">
                    <AlertCircle />
                    <AlertDescription>{errorMessage(error)}</AlertDescription>
                  </Alert>
                ) : null}

                <Field>
                  <FieldLabel htmlFor="current">Temporary password</FieldLabel>
                  <Input
                    id="current"
                    type="password"
                    autoComplete="current-password"
                    value={current}
                    onChange={(e) => setCurrent(e.target.value)}
                    disabled={pending}
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="next">New password</FieldLabel>
                  <Input
                    id="next"
                    type="password"
                    autoComplete="new-password"
                    value={next}
                    onChange={(e) => setNext(e.target.value)}
                    disabled={pending}
                    aria-invalid={tooShort}
                  />
                  {next ? (
                    <div className="space-y-1">
                      <Progress value={s.score} className="h-1.5" />
                      <FieldDescription>
                        {s.label}
                        {tooShort ? " · at least 12 characters" : ""}
                      </FieldDescription>
                    </div>
                  ) : (
                    <FieldDescription>At least 12 characters.</FieldDescription>
                  )}
                </Field>

                <Field>
                  <FieldLabel htmlFor="confirm">Confirm new password</FieldLabel>
                  <Input
                    id="confirm"
                    type="password"
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    disabled={pending}
                    aria-invalid={mismatch}
                  />
                  {mismatch ? (
                    <FieldDescription className="text-danger-fg">
                      Passwords do not match.
                    </FieldDescription>
                  ) : null}
                </Field>

                <Field>
                  <Button type="submit" disabled={blocked}>
                    {pending ? <Loader2 className="size-4 animate-spin" /> : null}
                    Set password and continue
                  </Button>
                </Field>
              </FieldGroup>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
