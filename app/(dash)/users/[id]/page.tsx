"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  BadgeCheckIcon,
  CopyIcon,
  CrownIcon,
  EyeOffIcon,
  MoreHorizontalIcon,
  ScrollTextIcon,
  ShieldBanIcon,
  ShieldCheckIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { ErrorState } from "@/components/states";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { errorMessage } from "@/lib/api/errors";
import { getUser, reinstateUser, suspendUser } from "@/lib/api/endpoints/users";
import { keys } from "@/lib/api/keys";
import type { SuspensionReason, UserDetail } from "@/lib/api/types";
import { absolute, dateOnly, humanize, initials, num, relative } from "@/lib/format";

const SUSPENSION_REASONS = [
  "fake_profile",
  "suspected_bot",
  "harassment",
  "inappropriate_messages",
  "inappropriate_photos",
  "underage",
  "other",
] as const;

export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const params = useSearchParams();
  const queryClient = useQueryClient();

  const [lightbox, setLightbox] = useState<string | null>(null);

  const { data: user, isLoading, error, refetch } = useQuery({
    queryKey: keys.users.detail(id),
    queryFn: () => getUser(id),
  });

  /**
   * Deep link from the users-list row menu (`?action=suspend`). Opened by adjusting state
   * during render once the user has loaded, rather than in an effect, so which dialog opens
   * always matches the account's current status.
   */
  const deepLinked = params.get("action") === "suspend";
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [reinstateOpen, setReinstateOpen] = useState(false);
  const [handledDeepLink, setHandledDeepLink] = useState(false);

  if (deepLinked && user && !handledDeepLink) {
    setHandledDeepLink(true);
    if (user.status === "suspended") setReinstateOpen(true);
    else setSuspendOpen(true);
  }

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: keys.users.all });
    void queryClient.invalidateQueries({ queryKey: keys.audit.all });
  };

  const suspend = useMutation({
    mutationFn: (vars: { reason: SuspensionReason; note?: string; notifyUser: boolean }) =>
      suspendUser(id, vars),
    onSuccess: (res) => {
      setSuspendOpen(false);
      toast.success(`${user?.name ?? "Account"} suspended`, {
        description: `${res.sessionsRevoked} session${res.sessionsRevoked === 1 ? "" : "s"} revoked, ${res.socketsClosed} live connection${res.socketsClosed === 1 ? "" : "s"} closed.`,
      });
      invalidate();
    },
    onError: (err) => {
      // A conflict means another admin got there first. Information, not an error.
      toast.info(errorMessage(err));
      setSuspendOpen(false);
      void refetch();
    },
  });

  const reinstate = useMutation({
    mutationFn: (note?: string) => reinstateUser(id, note),
    onSuccess: () => {
      setReinstateOpen(false);
      toast.success(`${user?.name ?? "Account"} reinstated`, {
        description: "They can sign in again on the app and the web app.",
      });
      invalidate();
    },
    onError: (err) => {
      toast.info(errorMessage(err));
      setReinstateOpen(false);
      void refetch();
    },
  });

  if (error) {
    return (
      <>
        <PageHeader title="User" />
        <ErrorState error={error} onRetry={() => void refetch()} />
      </>
    );
  }

  if (isLoading || !user) return <UserDetailSkeleton />;

  return (
    <>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => router.back()} className="-ml-2">
          <ArrowLeftIcon className="size-4" />
          Back
        </Button>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Avatar className="size-14">
            <AvatarImage src={user.avatarUrl ?? undefined} alt="" />
            <AvatarFallback>{initials(user.name)}</AvatarFallback>
          </Avatar>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight">
                {user.name}
                <span className="text-muted-foreground font-normal">, {user.age}</span>
              </h1>
              {user.verified ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <BadgeCheckIcon className="text-success size-5" />
                  </TooltipTrigger>
                  <TooltipContent>
                    Photo verified {user.verifiedAt ? dateOnly(user.verifiedAt) : ""}
                  </TooltipContent>
                </Tooltip>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusBadge status={user.status} />
              <StatusBadge status={user.membership} />
              <StatusBadge status={user.onboardingState} />
              <span className="text-muted-foreground text-xs">
                {user.locationLabel ?? "No location"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {user.status === "suspended" ? (
            <Button onClick={() => setReinstateOpen(true)}>
              <ShieldCheckIcon className="size-4" />
              Reinstate
            </Button>
          ) : (
            <Button variant="destructive" onClick={() => setSuspendOpen(true)}>
              <ShieldBanIcon className="size-4" />
              Suspend
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon">
                <MoreHorizontalIcon className="size-4" />
                <span className="sr-only">More actions</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => {
                  void navigator.clipboard.writeText(user.id);
                  toast.success("User ID copied");
                }}
              >
                <CopyIcon className="size-4" />
                Copy ID
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/audit?targetId=${user.id}&targetType=user`}>
                  <ScrollTextIcon className="size-4" />
                  View audit trail
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Why the account is locked, right under the header so nobody has to hunt. */}
      {user.suspension ? (
        <Alert variant="destructive">
          <AlertTriangleIcon />
          <AlertTitle>
            Suspended {relative(user.suspension.at)} by {user.suspension.by.name}
          </AlertTitle>
          <AlertDescription className="flex flex-col gap-1">
            <span>Reason: {humanize(user.suspension.reason)}</span>
            {user.suspension.note ? <span>“{user.suspension.note}”</span> : null}
            <span className="text-xs opacity-80">
              They are signed out of the app and the web app and cannot sign in again until
              reinstated.
            </span>
          </AlertDescription>
        </Alert>
      ) : null}

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="photos">Photos ({user.photos.length})</TabsTrigger>
          <TabsTrigger value="devices">Devices ({user.devices.length})</TabsTrigger>
          <TabsTrigger value="reports">
            Reports ({user.reportsAgainst.length + user.reportsBy.length})
          </TabsTrigger>
          <TabsTrigger value="verification">
            Verification ({user.verifications.length})
          </TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <IdentityCard user={user} />
            <CountersCard user={user} />
          </div>
          <ProfileCard user={user} />
        </TabsContent>

        <TabsContent value="photos" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Profile photos</CardTitle>
            </CardHeader>
            <CardContent>
              {user.photos.length === 0 ? (
                <p className="text-muted-foreground text-sm">No photos uploaded.</p>
              ) : (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                  {user.photos.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setLightbox(p.url)}
                      className="group space-y-1.5 text-left"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.url}
                        alt={`Photo ${p.position + 1}`}
                        className="group-hover:ring-primary aspect-[3/4] w-full rounded-md object-cover ring-offset-2 transition-all group-hover:ring-2"
                      />
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-muted-foreground text-xs">
                          #{p.position + 1}
                        </span>
                        <StatusBadge
                          status={p.moderationStatus}
                          className="px-1 text-[10px]"
                        />
                      </div>
                    </button>
                  ))}
                </div>
              )}
              <p className="text-muted-foreground mt-4 text-xs">
                Read-only. Photo moderation is a separate queue, not in this build.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="devices" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Devices</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {user.devices.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center gap-3 rounded-md border p-3 text-sm"
                >
                  <span className="font-medium capitalize">{d.platform}</span>
                  <span className="text-muted-foreground text-xs">
                    Last seen {relative(d.lastSeenAt)}
                  </span>
                  <div className="ml-auto flex items-center gap-1.5">
                    <StatusBadge
                      status={d.pushEnabled ? "active" : "inactive"}
                      label={d.pushEnabled ? "Push on" : "Push off"}
                    />
                    <StatusBadge
                      status={d.hasToken ? "active" : "inactive"}
                      label={d.hasToken ? "Token present" : "No token"}
                    />
                  </div>
                </div>
              ))}
              {/* Never the token itself, not even here. */}
              <p className="text-muted-foreground text-xs">
                Push tokens are never displayed. Only whether one exists.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports" className="mt-4 grid gap-4 lg:grid-cols-2">
          <ReportsCard title="Reports against this user" reports={user.reportsAgainst} />
          <ReportsCard title="Reports filed by this user" reports={user.reportsBy} />
        </TabsContent>

        <TabsContent value="verification" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Verification history</CardTitle>
            </CardHeader>
            <CardContent>
              {user.verifications.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  This user has not submitted a verification selfie.
                </p>
              ) : (
                <div className="space-y-3">
                  {user.verifications.map((v) => (
                    <div key={v.id} className="flex items-center gap-3 rounded-md border p-3">
                      {v.selfieUrl ? (
                        <button type="button" onClick={() => setLightbox(v.selfieUrl!)}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={v.selfieUrl}
                            alt="Verification selfie"
                            className="size-14 rounded object-cover"
                          />
                        </button>
                      ) : null}
                      <div className="min-w-0 space-y-1 text-sm">
                        <div className="flex items-center gap-2">
                          <StatusBadge status={v.status} />
                          {v.rejectReason ? (
                            <span className="text-muted-foreground text-xs">
                              {humanize(v.rejectReason)}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-muted-foreground text-xs">
                          Submitted {relative(v.createdAt)}
                          {v.reviewer ? ` · reviewed by ${v.reviewer.name}` : ""}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activity" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-0">
                {user.activity.map((a, i) => (
                  <li key={a.id} className="flex gap-3 py-2">
                    <div className="flex flex-col items-center">
                      <span className="bg-primary mt-1.5 size-2 shrink-0 rounded-full" />
                      {i < user.activity.length - 1 ? (
                        <span className="bg-border mt-1 w-px flex-1" />
                      ) : null}
                    </div>
                    <div className="pb-1">
                      <p className="text-sm">{a.label}</p>
                      <p className="text-muted-foreground text-xs">{absolute(a.at)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Suspend: consequence stated in plain language before it happens. */}
      <ConfirmDialog
        open={suspendOpen}
        onOpenChange={setSuspendOpen}
        title={`Suspend ${user.name}?`}
        destructive
        pending={suspend.isPending}
        confirmLabel="Suspend account"
        reasonOptions={SUSPENSION_REASONS}
        showNote
        noteLabel="Note (internal)"
        notePlaceholder="What did you see? This is recorded in the audit log."
        checkboxLabel="Send them a notification explaining this"
        checkboxDefault
        description={
          <>
            <p>
              They will be signed out of the app and the web app immediately and will not be
              able to log in again until reinstated.
            </p>
            <p>Their profile will stop appearing in discovery.</p>
          </>
        }
        onConfirm={(r) =>
          suspend.mutate({
            reason: (r.reason ?? "other") as SuspensionReason,
            note: r.note,
            notifyUser: r.checkbox ?? false,
          })
        }
      />

      <ConfirmDialog
        open={reinstateOpen}
        onOpenChange={setReinstateOpen}
        title={`Reinstate ${user.name}?`}
        pending={reinstate.isPending}
        confirmLabel="Reinstate account"
        showNote
        noteLabel="Note (internal)"
        notePlaceholder="Why is this being reversed?"
        description={
          <p>
            They will be able to sign in again on the app and the web app, and their profile
            will reappear in discovery. They will need to sign in fresh, since their old
            sessions stay revoked.
          </p>
        }
        onConfirm={(r) => reinstate.mutate(r.note)}
      />

      <Dialog open={lightbox !== null} onOpenChange={() => setLightbox(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Photo</DialogTitle>
          </DialogHeader>
          {lightbox ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={lightbox} alt="" className="w-full rounded-md object-contain" />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function IdentityCard({ user }: { user: UserDetail }) {
  const rows: [string, string][] = [
    ["Phone", user.phone ?? "—"],
    ["Email", user.email ?? "—"],
    ["User ID", user.id],
    ["Joined", absolute(user.createdAt)],
    ["Last active", absolute(user.lastActiveAt)],
    ["Onboarding", humanize(user.onboardingState)],
    ["App language", user.language.toUpperCase()],
    ["Appearance", humanize(user.appearance)],
  ];

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle className="text-base">Identity</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-2 text-sm">
              <dt className="text-muted-foreground shrink-0">{label}</dt>
              <dd className="tabular truncate text-right font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        {/* PII reads are audited on the real API. Saying so keeps everyone honest. */}
        <p className="text-muted-foreground border-t pt-3 text-xs">
          Viewing full contact details is recorded in the audit log.
        </p>
      </CardContent>
    </Card>
  );
}

function CountersCard({ user }: { user: UserDetail }) {
  const stats: [string, number][] = [
    ["Swipes given", user.counters.swipesGiven],
    ["Swipes received", user.counters.swipesReceived],
    ["Matches", user.counters.matches],
    ["Messages", user.counters.messages],
    ["Profile views", user.counters.profileViews],
    ["Likes received", user.counters.likesReceived],
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Activity totals</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-3">
          {stats.map(([label, value]) => (
            <div key={label} className="bg-muted/50 rounded-md p-2.5">
              <p className="tabular text-lg leading-none font-semibold">{num(value)}</p>
              <p className="text-muted-foreground mt-1 text-xs">{label}</p>
            </div>
          ))}
        </div>
        {user.subscription ? (
          <div className="bg-accent text-accent-foreground mt-3 flex items-center gap-2 rounded-md p-2.5 text-xs">
            <CrownIcon className="size-3.5" />
            Gold via {user.subscription.platform}, expires{" "}
            {dateOnly(user.subscription.expiresAt)}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function ProfileCard({ user }: { user: UserDetail }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Profile</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {user.bio ? (
          <div>
            <p className="text-muted-foreground mb-1 text-xs">Bio</p>
            <p className="text-sm">{user.bio}</p>
          </div>
        ) : null}

        <Separator />

        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
          {user.profileFields.map((f) => (
            <div key={f.label} className="flex items-baseline justify-between gap-2 text-sm">
              <dt className="text-muted-foreground flex shrink-0 items-center gap-1">
                {f.label}
                {/* Hidden fields are marked, so the admin knows what others actually see. */}
                {f.hidden ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <EyeOffIcon className="size-3" />
                    </TooltipTrigger>
                    <TooltipContent>Hidden from other users</TooltipContent>
                  </Tooltip>
                ) : null}
              </dt>
              <dd className="truncate text-right font-medium">{f.value}</dd>
            </div>
          ))}
        </dl>

        {user.interests.length > 0 ? (
          <>
            <Separator />
            <div>
              <p className="text-muted-foreground mb-1.5 text-xs">Interests</p>
              <div className="flex flex-wrap gap-1.5">
                {user.interests.map((i) => (
                  <Badge key={i} variant="secondary" className="font-normal">
                    {i}
                  </Badge>
                ))}
              </div>
            </div>
          </>
        ) : null}

        {user.prompts.length > 0 ? (
          <>
            <Separator />
            <div className="space-y-3">
              <p className="text-muted-foreground text-xs">Prompts</p>
              {user.prompts.map((p) => (
                <div key={p.id}>
                  <p className="text-muted-foreground text-xs">{p.question}</p>
                  <p className="text-sm">{p.answer}</p>
                </div>
              ))}
            </div>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}

function ReportsCard({
  title,
  reports,
}: {
  title: string;
  reports: UserDetail["reportsAgainst"];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {reports.length === 0 ? (
          <p className="text-muted-foreground text-sm">None.</p>
        ) : (
          <ul className="divide-y">
            {reports.map((r) => (
              <li key={r.id} className="space-y-1 py-2.5 text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{humanize(r.reason)}</span>
                  <StatusBadge status={r.status} className="ml-auto" />
                </div>
                <p className="text-muted-foreground text-xs">
                  <Link href={`/users/${r.counterpart.id}`} className="hover:underline">
                    {r.counterpart.name}
                  </Link>
                  {" · "}
                  {relative(r.createdAt)}
                </p>
                {r.details ? <p className="text-xs">{r.details}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function UserDetailSkeleton() {
  return (
    <>
      <Skeleton className="h-8 w-20" />
      <div className="flex items-start gap-3">
        <Skeleton className="size-14 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-5 w-56" />
        </div>
      </div>
      <Skeleton className="h-9 w-full max-w-2xl" />
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-64 lg:col-span-2" />
        <Skeleton className="h-64" />
      </div>
      <Skeleton className="h-72" />
    </>
  );
}
