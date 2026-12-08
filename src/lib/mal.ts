import type { Kind, Row, Status } from "../types";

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
  const rows = items.slice(0, 10000).map((e): Row => kind === "anime"
    ? [get(e, "series_title").slice(0, 300), status(e), num(get(e, "my_watched_episodes")), num(get(e, "series_episodes")), 0, "a", num(get(e, "series_animedb_id")), num(get(e, "my_score"))]
    : [get(e, "manga_title").slice(0, 300), status(e), num(get(e, "my_read_chapters")), num(get(e, "manga_chapters")), num(get(e, "my_read_volumes")), "m", num(get(e, "manga_mangadb_id")), num(get(e, "my_score"))]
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
