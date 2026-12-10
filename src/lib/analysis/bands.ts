import type { Entry } from "../stats";
import type { MetaMap } from "../meta";
import type { Kind } from "../../types";
import { safeGenres } from "./genres";

/** The ways a list can be sliced. Each slice puts an entry in at most one band. */
export type Dim = "length" | "era" | "pop" | "rating" | "media";
export type BandFn = (x: Entry) => string | undefined;
export const DIMS: Dim[] = ["length", "era", "pop", "rating", "media"];

export interface Bands {
  fns: Record<Dim, BandFn>;
  genre: (x: Entry) => string[];
  /** Units (episodes or chapters) the entry is long, from MyAnimeList first, then the export. */
  units: (x: Entry) => number | undefined;
  /** Newest start year MyAnimeList reported, the deterministic stand-in for "this year". */
  maxYear: number | undefined;
}

/** Normalises the media type, from the export first and MyAnimeList second: "TV Special" becomes tv_special. */
export const mediaOf = (x: Entry, meta: MetaMap): string | undefined => {
  const raw = x.mt || (x.id ? meta[x.id]?.type : undefined);
  return raw ? raw.toLowerCase().replace(/[^a-z]+/g, "_") : undefined;
};

export function makeBands(kind: Kind, meta: MetaMap): Bands {
  const M = (x: Entry) => (x.id ? meta[x.id] : undefined);
  const years = Object.values(meta).map(m => m.year).filter((y): y is number => !!y);
  const maxYear = years.length ? Math.max(...years) : undefined;
  const units = (x: Entry) => M(x)?.len ?? (x.total > 0 ? x.total : undefined);
  const [short, mid] = kind === "anime" ? [13, 50] : [40, 150];
  return {
    maxYear, units,
    genre: x => safeGenres(M(x)),
    fns: {
      length: x => { const n = units(x); return n === undefined ? undefined : n <= short ? "short" : n <= mid ? "mid" : "long"; },
      era: x => { const y = M(x)?.year; return y === undefined || maxYear === undefined ? undefined : y <= 2009 ? "classic" : y >= maxYear - 2 ? "fresh" : "middle"; },
      pop: x => { const p = M(x)?.pop; return p === undefined ? undefined : p <= 500 ? "popular" : p <= 3000 ? "known" : "obscure"; },
      rating: x => { const m = M(x)?.mean; return m === undefined ? undefined : m >= 7.8 ? "great" : m >= 6.9 ? "decent" : "weak"; },
      media: x => mediaOf(x, meta),
    },
  };
}
