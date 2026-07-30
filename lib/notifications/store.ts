"use client";

import { create } from "zustand";

/**
 * Live queue counts, read by the sidebar badge, the topbar bell and the dashboard tiles.
 *
 * On the real API these are driven by the `/admin` socket namespace: `queue:counts` on
 * connect and after any change is authoritative, so a dropped event self-heals. While
 * mocking, the provider polls `metrics/live`, which is exactly the degraded path the real
 * app falls back to when the socket is down (UI doc §7).
 */

type NotificationState = {
  pendingReviews: number;
  inReview: number;
  openReports: number;
  /** False shows the "live updates offline" indicator, so stale counts are never silent. */
  connected: boolean;
  /** Unseen arrivals, cleared when the reviews screen is opened. */
  unseenReviews: number;

  setCounts: (counts: {
    pendingReviews: number;
    inReview: number;
    openReports: number;
  }) => void;
  setConnected: (connected: boolean) => void;
  reviewArrived: (n?: number) => void;
  clearUnseen: () => void;
};

export const useNotifications = create<NotificationState>((set) => ({
  pendingReviews: 0,
  inReview: 0,
  openReports: 0,
  connected: false,
  unseenReviews: 0,

  setCounts: (counts) => set(counts),
  setConnected: (connected) => set({ connected }),
  reviewArrived: (n = 1) =>
    set((s) => ({
      pendingReviews: s.pendingReviews + n,
      unseenReviews: s.unseenReviews + n,
    })),
  clearUnseen: () => set({ unseenReviews: 0 }),
}));
