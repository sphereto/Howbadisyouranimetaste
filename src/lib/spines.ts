import { esc } from "./text";

/** A real book spine on the shelf. `ar` is image width / height, so the space is reserved before it loads. `hr` scales the height (books differ). `lean` tilts it against the book on its left. */
export interface Spine { src: string; ar: number; hr: number; lean?: boolean }

export const SPINES: Spine[] = [
  { src: "/spines/bakemonogatari-v1.jpg", ar: 0.0764, hr: 1 },
  { src: "/spines/how-to-love-a-misfit-v2.jpg", ar: 0.0653, hr: 0.97, lean: true },
];

export function spinesHTML(list: Spine[] = SPINES): string {
  return list.map(s => `<li class="spine${s.lean ? " lean" : ""}" style="--hr:${s.hr};--ar:${s.ar}"><img src="${esc(s.src)}" alt="" width="${Math.round(s.ar * 720)}" height="720"></li>`).join("");
}
