import type { Meta } from "../meta";

/* Genres the engine may name in a roast. An ALLOW list on purpose: MyAnimeList's genre field also carries adult tags, so a new
   or odd tag must stay silent until someone adds it here, instead of leaking into a joke. */
export const SAFE_GENRES = new Set([
  "Action", "Adventure", "Comedy", "Drama", "Fantasy", "Horror", "Mystery", "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Suspense",
  "Gourmet", "Award Winning", "Avant Garde", "Isekai", "School", "Music", "Mecha", "Military", "Psychological", "Historical", "Samurai", "Space",
  "Martial Arts", "Super Power", "Vampire", "Time Travel", "Iyashikei", "Survival", "Gag Humor", "Detective", "Racing", "Team Sports",
]);

export const safeGenres = (m: Meta | undefined): string[] => (m?.genres ?? []).filter(g => SAFE_GENRES.has(g));

/** A genre as one lowercase word group, safe for the house voice and for hyphenated title labels. */
export const genreWords = (g: string): string => g.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
