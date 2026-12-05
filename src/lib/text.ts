/** HTML-escape anything before it goes into innerHTML. */
export const esc = (s: unknown): string =>
  String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

/** Normalise a title for matching: lowercase letters and digits only. */
export const norm = (t: unknown): string => String(t).toLowerCase().replace(/[^a-z0-9]+/g, "");

/** House voice: lowercase, no punctuation (decimals survive). */
export const plain = (t: unknown): string =>
  String(t).toLowerCase().replace(/(?<!\d)[.:]|[.:](?!\d)/g, "").replace(/[,!?;'’‘"“”…()·]/g, "").replace(/[—–]/g, " ").replace(/ {2,}/g, " ");

/** Resolve {harsh|softer} second thoughts to the softer word, then apply the house voice. */
export const settle = (t: unknown): string => plain(String(t).replace(/\{([^{}|]*)\|([^{}|]*)\}/g, "$2"));
