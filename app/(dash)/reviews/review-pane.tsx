"use client";

import {
  CheckIcon,
  ExternalLinkIcon,
  ImageIcon,
  Loader2,
  ShieldBanIcon,
  SkipForwardIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ReviewQueueItem, ReviewSignals } from "@/lib/api/types";
import { durationMinutes, humanize, num, relative } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * The judgement surface. Selfie on the left, profile photos on the right, because the
 * whole task is a comparison. Signals underneath, because account age, report count,
 * device count and an abnormal first-hour swipe rate are the bot tells, and surfacing them
 * beats eyeballing a photo.
 */

type SignalSpec = {
  key: keyof ReviewSignals;
  label: string;
  format?: (v: number) => string;
  /** Amber past warn, red past danger. */
  warn?: number;
  danger?: number;
  /** Inverted: a low value is the concerning one. */
  lowIsBad?: boolean;
};

const SIGNALS: SignalSpec[] = [
  { key: "accountAgeHours", label: "Account age", format: (v) => `${v}h`, lowIsBad: true, warn: 6, danger: 2 },
  { key: "reportCount", label: "Reports", warn: 1, danger: 3 },
  { key: "devices", label: "Devices", warn: 3, danger: 5 },
  { key: "swipesInFirstHour", label: "Swipes in first hour", warn: 120, danger: 200 },
  { key: "duplicatePhoneAttempts", label: "Duplicate phone attempts", warn: 1, danger: 2 },
  { key: "photoModerationFlags", label: "Photo flags", warn: 1, danger: 2 },
];

function signalTone(spec: SignalSpec, value: number): "ok" | "warn" | "danger" {
  if (spec.lowIsBad) {
    if (spec.danger !== undefined && value <= spec.danger) return "danger";
    if (spec.warn !== undefined && value <= spec.warn) return "warn";
    return "ok";
  }
  if (spec.danger !== undefined && value >= spec.danger) return "danger";
  if (spec.warn !== undefined && value >= spec.warn) return "warn";
  return "ok";
}

export function ReviewPane({
  review,
  readOnly,
  pending,
  onApprove,
  onReject,
  onRejectAndSuspend,
  onSkip,
}: {
  review: ReviewQueueItem;
  readOnly: boolean;
  pending: boolean;
  onApprove: () => void;
  onReject: () => void;
  onRejectAndSuspend: () => void;
  onSkip: () => void;
}) {
  const [largePhoto, setLargePhoto] = useState(0);
  const [lightbox, setLightbox] = useState<string | null>(null);

  const photos = review.photos;
  const hero = photos[largePhoto];

  return (
    <Card className="flex min-h-0 flex-col gap-0 overflow-hidden p-0">
      <ScrollArea className="h-[calc(100vh-24rem)]">
        <div className="space-y-4 p-4">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold">
                  {review.user.name}
                  <span className="text-muted-foreground font-normal">
                    , {review.user.age}
                  </span>
                </h2>
                <StatusBadge status={review.status} />
              </div>
              <p className="text-muted-foreground text-xs">
                {review.user.locationLabel ?? "No location"} · submitted{" "}
                {relative(review.submittedAt)} · waiting{" "}
                {durationMinutes(review.waitingMinutes)}
                {review.claimedBy ? ` · claimed by ${review.claimedBy.name}` : ""}
              </p>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/users/${review.user.id}`}>
                Full profile
                <ExternalLinkIcon className="size-3.5" />
              </Link>
            </Button>
          </div>

          {/* The comparison. Selfie versus profile photos, side by side. */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium">Verification selfie</p>
                <Badge variant="outline" className="text-[10px] font-normal">
                  Requested pose
                </Badge>
              </div>
              {review.posePrompt ? (
                <p className="text-muted-foreground bg-muted/60 rounded px-2 py-1 text-xs">
                  “{review.posePrompt}”
                </p>
              ) : null}
              <button
                type="button"
                onClick={() => setLightbox(review.selfieUrl)}
                className="hover:ring-primary block w-full overflow-hidden rounded-md ring-offset-2 transition-all hover:ring-2"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={review.selfieUrl}
                  alt="Verification selfie"
                  className="aspect-[3/4] w-full object-cover"
                />
              </button>
              {/* Selfies are biometric data: private prefix, signed URL, short TTL. */}
              <p className="text-muted-foreground text-[11px]">
                Private, short-lived URL. Do not share or download.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium">Profile photos ({photos.length})</p>
              {hero ? (
                <>
                  <button
                    type="button"
                    onClick={() => setLightbox(hero.url)}
                    className="hover:ring-primary block w-full overflow-hidden rounded-md ring-offset-2 transition-all hover:ring-2"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={hero.url}
                      alt={`Profile photo ${largePhoto + 1}`}
                      className="aspect-[3/4] w-full object-cover"
                    />
                  </button>
                  <div className="flex gap-1.5">
                    {photos.map((p, i) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setLargePhoto(i)}
                        aria-label={`Show photo ${i + 1}`}
                        className={cn(
                          "overflow-hidden rounded transition-all",
                          i === largePhoto
                            ? "ring-primary ring-2 ring-offset-1"
                            : "opacity-70 hover:opacity-100",
                        )}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.url} alt="" className="size-11 object-cover" />
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="text-muted-foreground bg-muted/50 flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 rounded-md text-xs">
                  <ImageIcon className="size-5" />
                  No profile photos
                </div>
              )}
            </div>
          </div>

          <Separator />

          {/* Signals. The reason this screen beats eyeballing a photo. */}
          <div className="space-y-2">
            <p className="text-xs font-medium">Signals</p>
            <div className="flex flex-wrap gap-1.5">
              {SIGNALS.map((spec) => {
                const value = review.signals[spec.key];
                const tone = signalTone(spec, value);
                return (
                  <span
                    key={spec.key}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs",
                      tone === "ok" && "bg-muted/50 text-muted-foreground",
                      tone === "warn" && "bg-warn-bg text-warn-fg border-warn/30 font-medium",
                      tone === "danger" &&
                        "bg-danger-bg text-danger-fg border-danger/30 font-medium",
                    )}
                  >
                    {spec.label}
                    <span className="tabular font-semibold">
                      {spec.format ? spec.format(value) : num(value)}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>

          <Separator />

          {/* Enough profile to judge whether this reads like a person. */}
          <div className="space-y-3">
            <p className="text-xs font-medium">Profile</p>
            {review.user.bio ? (
              <p className="text-sm">{review.user.bio}</p>
            ) : (
              <p className="text-muted-foreground text-sm">No bio written.</p>
            )}
            {review.prompts.map((p) => (
              <div key={p.id}>
                <p className="text-muted-foreground text-xs">{p.question}</p>
                <p className="text-sm">{p.answer}</p>
              </div>
            ))}
          </div>

          {review.status === "rejected" && review.rejectReason ? (
            <div className="bg-danger-bg text-danger-fg rounded-md p-3 text-sm">
              Rejected: {humanize(review.rejectReason)}
              {review.reviewNote ? ` — “${review.reviewNote}”` : ""}
              {review.reviewer ? ` (${review.reviewer.name})` : ""}
            </div>
          ) : null}
        </div>
      </ScrollArea>

      {/* Sticky action bar */}
      {!readOnly ? (
        <CardContent className="bg-card/95 flex flex-wrap items-center gap-2 border-t p-3 backdrop-blur">
          <Button onClick={onApprove} disabled={pending}>
            {pending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <CheckIcon className="size-4" />
            )}
            Approve
            <kbd className="bg-primary-foreground/20 ml-1 rounded px-1 text-[10px]">A</kbd>
          </Button>

          <Button variant="outline" onClick={onReject} disabled={pending}>
            <XIcon className="size-4" />
            Reject
            <kbd className="bg-muted ml-1 rounded px-1 text-[10px]">R</kbd>
          </Button>

          <Button variant="ghost" onClick={onSkip} disabled={pending}>
            <SkipForwardIcon className="size-4" />
            Skip
            <kbd className="bg-muted ml-1 rounded px-1 text-[10px]">S</kbd>
          </Button>

          {/* Separated with extra space on purpose, so a fast reviewer cannot hit it by
              muscle memory. It does two audited things. */}
          <div className="ml-auto flex items-center gap-2 pl-6">
            <Separator orientation="vertical" className="h-6" />
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="destructive"
                  onClick={onRejectAndSuspend}
                  disabled={pending}
                >
                  <ShieldBanIcon className="size-4" />
                  Reject and suspend
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Two confirmations. Rejects the selfie, then blocks the account.
              </TooltipContent>
            </Tooltip>
          </div>
        </CardContent>
      ) : (
        <CardContent className="text-muted-foreground border-t p-3 text-xs">
          Resolved submissions are read-only.
        </CardContent>
      )}

      <Dialog open={lightbox !== null} onOpenChange={() => setLightbox(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Full size</DialogTitle>
          </DialogHeader>
          {lightbox ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={lightbox} alt="" className="max-h-[75vh] w-full object-contain" />
          ) : null}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
