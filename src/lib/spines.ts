import { esc } from "./text";

/** One book on the landing-page shelf. Add `src` (an image in /public/spines) to show a real cover; without it a plain placeholder spine is drawn. */
export interface Spine { label: string; h: number; w: number; tone: "light" | "dark" | "hatch"; src?: string; lean?: boolean }

export const SPINES: Spine[] = [
  { label: "VOL. 01", h: 168, w: 40, tone: "dark" },
  { label: "VOL. 02", h: 150, w: 34, tone: "light" },
  { label: "VOL. 03", h: 182, w: 46, tone: "hatch" },
  { label: "VOL. 04", h: 158, w: 36, tone: "light" },
  { label: "VOL. 05", h: 176, w: 42, tone: "dark" },
  { label: "VOL. 06", h: 146, w: 32, tone: "hatch" },
  { label: "VOL. 07", h: 170, w: 44, tone: "light" },
  { label: "VOL. 08", h: 156, w: 38, tone: "dark", lean: true },
];

export function spinesHTML(list: Spine[] = SPINES): string {
  return list.map(s => `<li class="spine ${s.tone}${s.lean ? " lean" : ""}" style="--h:${s.h}px;--w:${s.w}px">${
    s.src ? `<img src="${esc(s.src)}" alt="" loading="lazy">` : `<span>${esc(s.label)}</span>`}</li>`).join("");
}
