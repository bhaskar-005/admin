"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClockIcon, ShieldCheckIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useQueryState } from "nuqs";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState } from "@/components/states";
import { StatusBadge } from "@/components/status-badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { errorCode, errorMessage } from "@/lib/api/errors";
import {
  approveReview,
  claimReview,
  listReviews,
  rejectReview,
  releaseReview,
  reviewStats,
  type QueueFilter,
} from "@/lib/api/endpoints/reviews";
import { keys } from "@/lib/api/keys";
import type { ReviewQueueItem, VerificationRejectReason } from "@/lib/api/types";
import { durationMinutes, initials, num } from "@/lib/format";
import { useNotifications } from "@/lib/notifications/store";
import { cn } from "@/lib/utils";
import { ReviewPane } from "./review-pane";

const REJECT_REASONS = [
  "face_mismatch",
  "pose_mismatch",
  "low_quality",
  "not_a_person",
  "suspected_bot",
  "inappropriate",
  "other",
] as const;

export default function ReviewsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const clearUnseen = useNotifications((s) => s.clearUnseen);

  const [filter, setFilter] = useQueryState<QueueFilter>("tab", {
    defaultValue: "pending",
    parse: (v) =>
      (["pending", "in_review", "resolved_today"] as const).includes(v as QueueFilter)
        ? (v as QueueFilter)
        : "pending",
  });
  const [selectedId, setSelectedId] = useQueryState("id");

  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectAndSuspend, setRejectAndSuspend] = useState(false);

  useEffect(() => clearUnseen(), [clearUnseen]);

  const stats = useQuery({ queryKey: keys.reviews.stats, queryFn: reviewStats });
  const queue = useQuery({
    queryKey: keys.reviews.queue(filter === "resolved_today" ? "resolved_today" : filter),
    queryFn: () => listReviews(filter),
    // Two people work this queue; a short stale time keeps collisions rare.
    refetchInterval: 30_000,
  });

  const selected =
    queue.data?.find((r) => r.id === selectedId) ?? queue.data?.[0] ?? null;

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: keys.reviews.all });
    void queryClient.invalidateQueries({ queryKey: keys.metrics.live });
    void queryClient.invalidateQueries({ queryKey: keys.users.all });
    void queryClient.invalidateQueries({ queryKey: keys.audit.all });
  };

  /** Selecting a card claims it, so two admins cannot both resolve one submission. */
  const claim = useMutation({
    mutationFn: (id: string) => claimReview(id),
    onSuccess: () => invalidate(),
    onError: (err, id) => {
      if (errorCode(err) === "REVIEW_ALREADY_CLAIMED") {
        toast.info(errorMessage(err), { description: "Moving to the next one." });
        // The loop must never stall on a collision: jump to the next unclaimed card.
        const next = queue.data?.find((r) => r.id !== id && !r.claimedBy);
        void setSelectedId(next?.id ?? null);
      } else {
        toast.error(errorMessage(err));
      }
      invalidate();
    },
  });

  const approve = useMutation({
    mutationFn: (vars: { id: string; note?: string }) => approveReview(vars.id, vars.note),
    onSuccess: (r) => {
      setApproveOpen(false);
      toast.success(`${r.user.name} verified`, {
        description: "They now have the verified badge and were notified.",
      });
      advance(r.id);
      invalidate();
    },
    onError: (err) => {
      setApproveOpen(false);
      toast.info(errorMessage(err));
      invalidate();
    },
  });

  const reject = useMutation({
    mutationFn: (vars: {
      id: string;
      reason: VerificationRejectReason;
      note?: string;
    }) => rejectReview(vars.id, vars.reason, vars.note),
    onSuccess: (r) => {
      setRejectOpen(false);
      toast.success(`${r.user.name}'s verification rejected`, {
        description: rejectAndSuspend
          ? "Now confirm the suspension, which is a separate action."
          : "They were told why and can submit again.",
      });
      if (rejectAndSuspend) {
        // Suspension is a separate, separately audited action, so hand off to the user
        // screen's suspend dialog rather than bundling it into this mutation.
        router.push(`/users/${r.user.id}?action=suspend`);
        return;
      }
      advance(r.id);
      invalidate();
    },
    onError: (err) => {
      setRejectOpen(false);
      toast.info(errorMessage(err));
      invalidate();
    },
  });

  const skip = useMutation({
    mutationFn: (id: string) => releaseReview(id),
    onSuccess: (_d, id) => {
      advance(id);
      invalidate();
    },
  });

  function advance(resolvedId: string) {
    const rest = queue.data?.filter((r) => r.id !== resolvedId && !r.claimedBy) ?? [];
    void setSelectedId(rest[0]?.id ?? null);
  }

  // Keyboard shortcuts. A reviewer working 200 submissions should not touch the mouse.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!selected || filter !== "pending") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || approveOpen || rejectOpen) return;

      if (e.key === "a" || e.key === "A") setApproveOpen(true);
      if (e.key === "r" || e.key === "R") {
        setRejectAndSuspend(false);
        setRejectOpen(true);
      }
      if (e.key === "s" || e.key === "S") skip.mutate(selected.id);
      if (e.key === "j" || e.key === "k") {
        const list = queue.data ?? [];
        const i = list.findIndex((r) => r.id === selected.id);
        const nextIndex = e.key === "j" ? i + 1 : i - 1;
        const target = list[nextIndex];
        if (target) void setSelectedId(target.id);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selected, filter, queue.data, approveOpen, rejectOpen, skip, setSelectedId]);

  return (
    <>
      <PageHeader
        title="Profile reviews"
        description="Check a verification selfie against the profile photos. Real person, or a bot?"
      />

      {/* Stats strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ["Pending", stats.data?.pending, "warn"],
          ["In review", stats.data?.inReview, "default"],
          ["Approved today", stats.data?.approvedToday, "success"],
          ["Rejected today", stats.data?.rejectedToday, "danger"],
          [
            "Median wait",
            stats.data ? durationMinutes(stats.data.medianWaitMinutes) : undefined,
            "default",
          ],
        ].map(([label, value, tone]) => (
          <Card key={String(label)} className="gap-1 p-3">
            <p className="text-muted-foreground text-xs">{label}</p>
            {stats.isLoading ? (
              <Skeleton className="h-6 w-12" />
            ) : (
              <p
                className={cn(
                  "tabular text-xl leading-none font-semibold",
                  tone === "warn" && Number(value) > 25 && "text-warn-fg",
                  tone === "success" && "text-success-fg",
                  tone === "danger" && Number(value) > 0 && "text-danger-fg",
                )}
              >
                {typeof value === "number" ? num(value) : (value ?? "—")}
              </p>
            )}
          </Card>
        ))}
      </div>

      <Tabs value={filter} onValueChange={(v) => void setFilter(v as QueueFilter)}>
        <TabsList>
          <TabsTrigger value="pending">
            Pending
            {stats.data?.pending ? (
              <Badge className="bg-primary text-primary-foreground ml-1.5 h-4 min-w-4 px-1 text-[10px]">
                {stats.data.pending}
              </Badge>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="in_review">In review</TabsTrigger>
          <TabsTrigger value="resolved_today">Resolved today</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Split view: the reviewer's job is a fast loop, so no navigate-and-back. */}
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[340px_1fr]">
        <Card className="min-h-0 gap-0 overflow-hidden p-0">
          <ScrollArea className="h-[calc(100vh-24rem)]">
            {queue.isLoading ? (
              <div className="space-y-2 p-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-20 w-full" />
                ))}
              </div>
            ) : queue.error ? (
              <div className="p-3">
                <ErrorState error={queue.error} onRetry={() => void queue.refetch()} />
              </div>
            ) : (queue.data?.length ?? 0) === 0 ? (
              <EmptyState
                icon={ShieldCheckIcon}
                title="Queue is clear"
                description="New submissions appear here automatically."
              />
            ) : (
              <ul className="divide-y">
                {queue.data?.map((r) => (
                  <li key={r.id}>
                    <QueueCard
                      review={r}
                      active={selected?.id === r.id}
                      onSelect={() => {
                        void setSelectedId(r.id);
                        if (r.status === "pending") claim.mutate(r.id);
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
          </ScrollArea>
        </Card>

        {selected ? (
          <ReviewPane
            review={selected}
            readOnly={filter === "resolved_today"}
            pending={approve.isPending || reject.isPending || skip.isPending}
            onApprove={() => setApproveOpen(true)}
            onReject={() => {
              setRejectAndSuspend(false);
              setRejectOpen(true);
            }}
            onRejectAndSuspend={() => {
              setRejectAndSuspend(true);
              setRejectOpen(true);
            }}
            onSkip={() => skip.mutate(selected.id)}
          />
        ) : (
          <Card className="flex items-center justify-center">
            <EmptyState
              icon={ShieldCheckIcon}
              title="Nothing selected"
              description="Pick a submission from the queue to review it."
            />
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={approveOpen}
        onOpenChange={setApproveOpen}
        title={`Verify ${selected?.user.name ?? "this profile"}?`}
        confirmLabel="Approve and verify"
        pending={approve.isPending}
        showNote
        noteLabel="Note (optional, internal)"
        description={
          <p>
            They will get the verified badge on their profile and match cards, and a
            notification telling them they are verified.
          </p>
        }
        onConfirm={(r) => selected && approve.mutate({ id: selected.id, note: r.note })}
      />

      <ConfirmDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        title={
          rejectAndSuspend
            ? `Reject and suspend ${selected?.user.name ?? ""}?`
            : `Reject ${selected?.user.name ?? "this verification"}?`
        }
        confirmLabel={rejectAndSuspend ? "Reject, then suspend" : "Reject verification"}
        destructive
        pending={reject.isPending}
        reasonOptions={REJECT_REASONS}
        reasonLabel="Rejection reason"
        showNote
        noteLabel="Note (optional, internal)"
        description={
          rejectAndSuspend ? (
            <>
              <p>This does two separate, separately audited things.</p>
              <p>
                First the verification is rejected. Then you will be asked to confirm the
                suspension, which signs them out everywhere and blocks sign-in.
              </p>
            </>
          ) : (
            <>
              <p>They will be told why and can submit a new selfie.</p>
              <p>
                This does <strong>not</strong> suspend the account. Use Reject and suspend if
                the account should be blocked too.
              </p>
            </>
          )
        }
        onConfirm={(r) =>
          selected &&
          reject.mutate({
            id: selected.id,
            reason: (r.reason ?? "other") as VerificationRejectReason,
            note: r.note,
          })
        }
      />
    </>
  );
}

function QueueCard({
  review,
  active,
  onSelect,
}: {
  review: ReviewQueueItem;
  active: boolean;
  onSelect: () => void;
}) {
  const s = review.signals;
  const flags = [
    s.accountAgeHours < 2 && "New account",
    s.reportCount > 0 && `${s.reportCount} report${s.reportCount === 1 ? "" : "s"}`,
    s.devices > 3 && `${s.devices} devices`,
    s.swipesInFirstHour > 150 && "High swipe rate",
  ].filter(Boolean) as string[];

  const claimedByOther = Boolean(review.claimedBy) && review.status === "in_review";

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "hover:bg-accent/60 flex w-full gap-3 p-3 text-left transition-colors",
        active && "bg-accent",
        claimedByOther && !active && "opacity-60",
      )}
    >
      <Avatar className="size-10 shrink-0">
        <AvatarImage src={review.user.avatarUrl ?? undefined} alt="" />
        <AvatarFallback className="text-xs">{initials(review.user.name)}</AvatarFallback>
      </Avatar>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium">
            {review.user.name}, {review.user.age}
          </p>
          <span className="text-muted-foreground ml-auto flex shrink-0 items-center gap-1 text-xs">
            <ClockIcon className="size-3" />
            {durationMinutes(review.waitingMinutes)}
          </span>
        </div>

        {review.status !== "pending" && review.status !== "in_review" ? (
          <StatusBadge status={review.status} className="text-[10px]" />
        ) : claimedByOther ? (
          <p className="text-warn-fg text-xs">
            Claimed by {review.claimedBy?.name}
          </p>
        ) : flags.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {flags.map((f) => (
              <span
                key={f}
                className="bg-warn-bg text-warn-fg rounded px-1.5 py-0.5 text-[10px] font-medium"
              >
                {f}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground text-xs">No signals flagged</p>
        )}
      </div>
    </button>
  );
}

