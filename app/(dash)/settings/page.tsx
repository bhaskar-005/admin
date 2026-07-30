"use client";

import { useMutation } from "@tanstack/react-query";
import { BellIcon, LogOutIcon, MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { changePassword } from "@/lib/api/endpoints/auth";
import { errorMessage } from "@/lib/api/errors";
import { useAdminAuth } from "@/lib/auth/admin-auth";
import { absolute } from "@/lib/format";
import { useLocalFlag } from "@/lib/hooks/use-local-flag";

const DESKTOP_NOTIF_KEY = "yarify-admin.desktop-notifications";

export default function SettingsPage() {
  const { admin, logout } = useAdminAuth();
  const { theme, setTheme } = useTheme();

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [desktopNotifs, setDesktopNotifs] = useLocalFlag(DESKTOP_NOTIF_KEY);

  const change = useMutation({
    mutationFn: () => changePassword(current, next),
    onSuccess: () => {
      setCurrent("");
      setNext("");
      setConfirm("");
      toast.success("Password changed", {
        description: "Your other sessions were signed out.",
      });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const mismatch = confirm.length > 0 && confirm !== next;
  const tooShort = next.length > 0 && next.length < 12;
  const blocked =
    change.isPending || !current || !next || !confirm || mismatch || tooShort;

  return (
    <>
      <PageHeader title="Settings" description="Your account and how this panel behaves." />

      <div className="grid max-w-3xl gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Account</CardTitle>
            <CardDescription>
              Name and email are managed by a superadmin.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <dt className="text-muted-foreground">Name</dt>
                <dd className="font-medium">{admin.name}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="font-mono text-xs">{admin.email}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <dt className="text-muted-foreground">Role</dt>
                <dd>
                  <StatusBadge status={admin.role} />
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <dt className="text-muted-foreground">Last login</dt>
                <dd className="text-xs">{absolute(admin.lastLoginAt)}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Change password</CardTitle>
            <CardDescription>
              At least 12 characters. Changing it signs out your other sessions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="cur">Current password</FieldLabel>
                <Input
                  id="cur"
                  type="password"
                  autoComplete="current-password"
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                  className="max-w-sm"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="new">New password</FieldLabel>
                <Input
                  id="new"
                  type="password"
                  autoComplete="new-password"
                  value={next}
                  onChange={(e) => setNext(e.target.value)}
                  aria-invalid={tooShort}
                  className="max-w-sm"
                />
                {tooShort ? (
                  <FieldDescription className="text-danger-fg">
                    At least 12 characters.
                  </FieldDescription>
                ) : null}
              </Field>
              <Field>
                <FieldLabel htmlFor="conf">Confirm new password</FieldLabel>
                <Input
                  id="conf"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  aria-invalid={mismatch}
                  className="max-w-sm"
                />
                {mismatch ? (
                  <FieldDescription className="text-danger-fg">
                    Passwords do not match.
                  </FieldDescription>
                ) : null}
              </Field>
              <Field>
                <Button
                  onClick={() => change.mutate()}
                  disabled={blocked}
                  className="w-fit"
                >
                  Change password
                </Button>
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Appearance</CardTitle>
            <CardDescription>Both themes are fully supported.</CardDescription>
          </CardHeader>
          <CardContent>
            <ToggleGroup
              type="single"
              value={theme ?? "system"}
              onValueChange={(v) => v && setTheme(v)}
              variant="outline"
            >
              <ToggleGroupItem value="light" className="gap-1.5 px-3">
                <SunIcon className="size-4" />
                Light
              </ToggleGroupItem>
              <ToggleGroupItem value="dark" className="gap-1.5 px-3">
                <MoonIcon className="size-4" />
                Dark
              </ToggleGroupItem>
              <ToggleGroupItem value="system" className="gap-1.5 px-3">
                <MonitorIcon className="size-4" />
                System
              </ToggleGroupItem>
            </ToggleGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Notifications</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-start gap-3">
              <Switch
                id="desktop-notifs"
                checked={desktopNotifs}
                onCheckedChange={(v) => {
                  setDesktopNotifs(v);
                  if (v && "Notification" in window) void Notification.requestPermission();
                }}
              />
              <div>
                <Label htmlFor="desktop-notifs" className="font-normal">
                  <BellIcon className="size-3.5" />
                  Desktop notifications for new reviews
                </Label>
                <p className="text-muted-foreground mt-1 text-xs">
                  Useful when the moderation queue is in a background tab.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sessions</CardTitle>
            <CardDescription>
              Signing out everywhere revokes every refresh token on your account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => void logout()}>
              <LogOutIcon className="size-4" />
              Log out everywhere
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
