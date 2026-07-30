import { hashString } from "./rng";

/**
 * Placeholder imagery as inline SVG data URIs.
 *
 * Deliberately not stock photos of faces and not a remote image host:
 *   - offline, so the client demo cannot break on a flaky network
 *   - no next.config remotePatterns, no next/image host allow-listing
 *   - deterministic per user, so the same person always looks the same
 *   - honestly a placeholder, rather than a fake human that implies real data
 *
 * These are the ONE thing that becomes real when the API lands: `avatarUrl`,
 * `photos[].url` and `selfieUrl` will be CloudFront and signed S3 URLs. Nothing else in
 * the UI changes, since every consumer already treats them as opaque strings.
 */

const HUES = [340, 330, 320, 350, 310, 300, 355, 325];

function svg(body: string, size: number): string {
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${body}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(doc)}`;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

/** Initials on a brand-tinted disc. Used for avatars in tables and headers. */
export function avatarUrl(name: string, seed = name): string {
  const h = hashString(seed);
  const hue = HUES[h % HUES.length]!;
  const light = 78 - (h % 12);
  const dark = 34 - (h % 8);
  return svg(
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
       <stop offset="0" stop-color="hsl(${hue} 62% ${light}%)"/>
       <stop offset="1" stop-color="hsl(${hue - 12} 48% ${dark}%)"/>
     </linearGradient></defs>
     <rect width="100" height="100" fill="url(#g)"/>
     <text x="50" y="50" fill="rgba(255,255,255,.94)" font-family="system-ui,sans-serif"
       font-size="38" font-weight="600" text-anchor="middle" dominant-baseline="central"
       letter-spacing="1">${initials(name)}</text>`,
    128,
  );
}

/**
 * A portrait-shaped placeholder with an abstract silhouette. Used for profile photos
 * and verification selfies, where an initials disc would read as a broken image.
 */
export function photoUrl(seed: string, variant = 0): string {
  const h = hashString(`${seed}:${variant}`);
  const hue = HUES[h % HUES.length]!;
  const light = 74 - (h % 14);
  const dark = 28 - (h % 6);
  const shoulder = 78 + (h % 6);
  return svg(
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0.4" y2="1">
       <stop offset="0" stop-color="hsl(${hue} 54% ${light}%)"/>
       <stop offset="1" stop-color="hsl(${hue - 18} 42% ${dark}%)"/>
     </linearGradient></defs>
     <rect width="100" height="100" fill="url(#g)"/>
     <circle cx="50" cy="38" r="16" fill="rgba(255,255,255,.30)"/>
     <path d="M18 ${shoulder} a32 30 0 0 1 64 0 v22 H18 Z" fill="rgba(255,255,255,.24)"/>`,
    512,
  );
}

/** Marks a selfie visually distinct from profile photos, so the compare view reads. */
export function selfieUrl(seed: string): string {
  const h = hashString(`selfie:${seed}`);
  const hue = HUES[h % HUES.length]!;
  return svg(
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0.6" y2="1">
       <stop offset="0" stop-color="hsl(${hue} 46% ${70 - (h % 10)}%)"/>
       <stop offset="1" stop-color="hsl(${hue - 24} 38% ${24 + (h % 6)}%)"/>
     </linearGradient></defs>
     <rect width="100" height="100" fill="url(#g)"/>
     <circle cx="50" cy="42" r="19" fill="rgba(255,255,255,.32)"/>
     <path d="M14 84 a36 32 0 0 1 72 0 v16 H14 Z" fill="rgba(255,255,255,.22)"/>
     <path d="M70 30 l6 -6 M76 24 l-2 8 M76 24 l-8 2" stroke="rgba(255,255,255,.5)"
       stroke-width="2.5" fill="none" stroke-linecap="round"/>`,
    512,
  );
}
