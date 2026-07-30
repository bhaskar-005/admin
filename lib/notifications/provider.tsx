"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, type ReactNode } from "react";
import { toast } from "sonner";

import { live } from "@/lib/api/endpoints/metrics";
import { mockInjectReview } from "@/lib/api/endpoints/reviews";
import { USE_MOCKS } from "@/lib/api/config";
import { keys } from "@/lib/api/keys";
import { useNotifications } from "./store";

/**
 * Live review notifications.
 *
 * Real implementation (once the API lands): connect to the `/admin` Socket.IO namespace,
 * handle `queue:counts`, `review:new`, `review:claimed`, `review:released`,
 * `review:resolved`, `report:new`, `campaign:progress`, `campaign:done`, and re-auth on
 * every token refresh. See docs/05-CHECKLIST-Admin-API.md §5 and UI doc §7.
 *
 * Mock implementation (now): polls `metrics/live` on the same 30s cadence the real app
 * uses when the socket is down, plus a scripted arrival so the client can actually see the
 * toast fire, the queue prepend and the badge increment.
 */

/** Toasts collapse past this, because a burst of individual toasts is noise. */
const TOAST_THROTTLE_MS = 10_000;
const POLL_MS = 30_000;

/** How long after mount the demo arrival fires. Long enough to reach a screen first. */
const DEMO_ARRIVAL_MS = 45_000;

export function NotificationProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { setCounts, setConnected, reviewArrived } = useNotifications();
  const lastToastAt = useRef(0);
  const suppressed = useRef(0);

  // Counts. Socket `queue:counts` on the real API; polling here.
  useEffect(() => {
    let cancelled = false;

    async function sync() {
      try {
        const l = await live();
        if (cancelled) return;
        setCounts({
          pendingReviews: l.pendingReviews,
          inReview: l.inReviewClaimed,
          openReports: l.openReports,
        });
        setConnected(true);
      } catch {
        if (!cancelled) setConnected(false);
      }
    }

    void sync();
    const id = setInterval(sync, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [setCounts, setConnected]);

  // A new submission arriving. `review:new` on the real API.
  useEffect(() => {
    if (!USE_MOCKS) return;

    const announce = (count: number) => {
      const now = Date.now();
      if (now - lastToastAt.current < TOAST_THROTTLE_MS) {
        suppressed.current += count;
        return;
      }
      const total = count + suppressed.current;
      suppressed.current = 0;
      lastToastAt.current = now;
      toast(
        total === 1 ? "New profile awaiting review" : `${total} new profiles awaiting review`,
        {
          description: "A user submitted a verification selfie.",
          action: { label: "Review", onClick: () => (window.location.href = "/reviews") },
        },
      );
    };

    const id = setTimeout(() => {
      mockInjectReview();
      reviewArrived(1);
      void queryClient.invalidateQueries({ queryKey: keys.reviews.all });
      void queryClient.invalidateQueries({ queryKey: keys.metrics.live });
      announce(1);
    }, DEMO_ARRIVAL_MS);

    return () => clearTimeout(id);
  }, [queryClient, reviewArrived]);

  return <>{children}</>;
}
