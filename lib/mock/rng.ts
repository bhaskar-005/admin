/**
 * Deterministic helpers for the mock dataset.
 *
 * Everything is seeded so the demo looks identical on every reload and on the client's
 * machine. No Math.random anywhere, or a screenshot the client approved would not match
 * what they see next time.
 */

/** mulberry32. Small, fast, good enough, and stable across runtimes. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function pick<T>(r: () => number, arr: readonly T[]): T {
  return arr[Math.floor(r() * arr.length)]!;
}

export function pickMany<T>(r: () => number, arr: readonly T[], n: number): T[] {
  const pool = [...arr];
  const out: T[] = [];
  for (let i = 0; i < n && pool.length > 0; i++) {
    out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]!);
  }
  return out;
}

export function int(r: () => number, min: number, max: number): number {
  return Math.floor(r() * (max - min + 1)) + min;
}

export function chance(r: () => number, pct: number): boolean {
  return r() * 100 < pct;
}

/** uuid-shaped id, time-ordered like the real uuidv7 so cursor sorting behaves. */
export function mockId(r: () => number, index: number): string {
  const hex = (n: number) =>
    Math.floor(r() * 16 ** n)
      .toString(16)
      .padStart(n, "0");
  const ts = (0x18f00000000 + index * 0x1000).toString(16).padStart(12, "0");
  return `${ts.slice(0, 8)}-${ts.slice(8, 12)}-7${hex(3)}-a${hex(3)}-${hex(8)}${hex(4)}`;
}

/* --------------------------------- date helpers -------------------------------- */

/** Fixed "now" so relative times in the demo never drift into nonsense. */
export const NOW = new Date("2026-08-06T10:00:00.000Z");

export function daysAgo(n: number, hourOffset = 0): string {
  const d = new Date(NOW);
  d.setUTCDate(d.getUTCDate() - n);
  d.setUTCHours(d.getUTCHours() - hourOffset);
  return d.toISOString();
}

export function minutesAgo(n: number): string {
  return new Date(NOW.getTime() - n * 60_000).toISOString();
}

export function hoursAgo(n: number): string {
  return new Date(NOW.getTime() - n * 3_600_000).toISOString();
}

export function inMinutes(n: number): string {
  return new Date(NOW.getTime() + n * 60_000).toISOString();
}

export function dayKey(offsetFromNow: number): string {
  const d = new Date(NOW);
  d.setUTCDate(d.getUTCDate() + offsetFromNow);
  return d.toISOString().slice(0, 10);
}
