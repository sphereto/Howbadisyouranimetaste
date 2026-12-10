import type { Extra, Kind, Row, Status } from "../types";

export const CODE: Record<string, Status> = {
  reading: "R", watching: "R", completed: "C", "on-hold": "H", dropped: "D", "plan to read": "P", "plan to watch": "P",
};
export interface XmlParser { parseFromString(xml: string, type: string): Document }
export interface MalExport { kind: Kind; rows: Row[] }

/** Parse a MyAnimeList export (already unzipped). Pass a DOMParser class; the browser one is the default. */
export function parseMal(xml: string, Parser: new () => XmlParser = DOMParser as unknown as new () => XmlParser): MalExport {
  const doc = new Parser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length || doc.documentElement?.nodeName !== "myanimelist")
    throw "that does not look like a myanimelist export";
  const kids = Array.from(doc.documentElement.childNodes).filter(n => n.nodeType === 1) as Element[];
  const man = kids.filter(e => e.nodeName === "manga"), ani = kids.filter(e => e.nodeName === "anime");
  if (!man.length && !ani.length) throw "there is no manga or anime in that file";
  const kind: Kind = ani.length && !man.length ? "anime" : "manga", items = kind === "anime" ? ani : man;
  const get = (e: Element, k: string) => e.getElementsByTagName(k)[0]?.textContent?.trim() || "";
  const num = (v: string) => Math.max(0, Math.min(1e5, Math.floor(+v) || 0));
  const status = (e: Element): Status => CODE[get(e, "my_status").toLowerCase()] || "R";
  /** Dates, tag count, comment length, rewatches, priority, media type. Only what is present, so plain exports parse exactly as before. */
  const extra = (e: Element, anime: boolean): Extra | undefined => {
    const x: Extra = {};
    const date = (k: string) => { const v = get(e, k); return /^\d{4}-\d{2}-\d{2}$/.test(v) && v !== "0000-00-00" ? v : undefined; };
    const s = date("my_start_date"), f = date("my_finish_date"), tags = get(e, "my_tags").split(",").filter(t => t.trim()).length;
    const n = num(get(e, anime ? "my_times_watched" : "my_times_read")), cm = get(e, "my_comments").length, pr = get(e, "my_priority").toLowerCase();
    const mt = anime ? get(e, "series_type").toLowerCase().replace(/[^a-z]+/g, "_") : "";
    if (s) x.s = s; if (f) x.f = f; if (tags) x.tg = Math.min(tags, 50); if (n) x.n = Math.min(n, 99); if (cm) x.cm = Math.min(cm, 5000);
    if (pr === "low" || pr === "medium" || pr === "high") x.pr = pr; if (mt) x.mt = mt;
    return Object.keys(x).length ? x : undefined;
  };
  const withExtra = (r: Row, e: Element, anime: boolean): Row => { const x = extra(e, anime); return x ? [r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], x] : r; };
  const rows = items.slice(0, 10000).map((e): Row => kind === "anime"
    ? withExtra([get(e, "series_title").slice(0, 300), status(e), num(get(e, "my_watched_episodes")), num(get(e, "series_episodes")), 0, "a", num(get(e, "series_animedb_id")), num(get(e, "my_score"))], e, true)
    : withExtra([get(e, "manga_title").slice(0, 300), status(e), num(get(e, "my_read_chapters")), num(get(e, "manga_chapters")), num(get(e, "my_read_volumes")), "m", num(get(e, "manga_mangadb_id")), num(get(e, "my_score"))], e, false)
  ).filter(r => r[0]);
  return { kind, rows };
}

/** Read a chosen file (xml or xml.gz) entirely on this device. */
export async function readExport(file: File): Promise<MalExport> {
  if (file.size > 8e6) throw "that file is too big to be a list export";
  let bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (!("DecompressionStream" in globalThis)) throw "this browser cannot unzip it. unzip the file first then choose the xml";
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader(), parts: Uint8Array[] = [];
    let n = 0;
    for (;;) {
      const { done, value } = await reader.read().catch(() => { throw "that zip looks broken. download it again"; });
      if (done) break;
      n += value.length; if (n > 4e7) throw "that file is too big to be a list export";
      parts.push(value);
    }
    bytes = new Uint8Array(await new Blob(parts as unknown as BlobPart[]).arrayBuffer());
  }
  return parseMal(new TextDecoder().decode(bytes));
}
