import type { Vocab } from "../../types";

/* Small shared helpers: the seeded random stream and the house-voice text utilities. */

export type Rnd = () => number;
/** mulberry32. Same seed, same stream, which is what makes "same seed, same roast" true. */
export const rng = (seed: number): Rnd => {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
const hash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
/** An independent stream per feature. New features draw from their own fork so they never shift what an older feature would have drawn. */
export const fork = (seed: number, id: string): Rnd => rng((seed ^ hash(id)) >>> 0);

export const one = <T>(r: Rnd, a: readonly T[]): T => a[Math.floor(r() * a.length)];

/** `{typed then taken back|what stays}`: the house "second thought". The second word is the one that stays. */
export const SWAP = /\{([^{}|]*)\|([^{}|]*)\}/g;
export const nWords = (s: string) => s.replace(SWAP, "$2").split(/\s+/).filter(Boolean).length;
/** Keeps exactly two second thoughts in a paragraph; any extras become the plain second word. */
export function twoSwaps(p: string): string { let n = 0; return p.replace(SWAP, (m, _h, s) => (++n <= 2 ? m : s)); }

export const fx = (n: number) => n.toFixed(1);
/** "a 6.1" but "an 8.4". */
export const art = (n: string | number) => (/^(8|11|18)/.test(String(n)) ? "an" : "a");
/** Shortens long titles at a word boundary. */
export const cut = (s: string, n = 40) => (s.length <= n ? s.trim() : s.slice(0, n).replace(/\s+\S*$/, "").trim());
export const median = (a: number[]) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
/** "1 chapter", "3 chapters". */
export const units = (v: Vocab, n: number) => `${n} ${n === 1 ? v.unit1 : v.unit}`;
/** Free text reduced to what the house voice allows: lowercase letters, digits, single spaces. */
export const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
