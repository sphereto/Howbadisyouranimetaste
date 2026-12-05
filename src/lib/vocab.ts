import type { Mode, Vocab } from "../types";

export const VOCAB: Record<Mode, Vocab> = {
 manga:{noun:"manga",unit:"chapters",unit1:"chapter",ing:"reading",plan:"plan to read",doer:"reader",list:"manga reading list",go:"Read",advice:"reading"},
 anime:{noun:"anime",unit:"episodes",unit1:"episode",ing:"watching",plan:"plan to watch",doer:"watcher",list:"anime watch list",go:"Watch",advice:"watching"},
 both:{noun:"manga and anime",unit:"chapters and episodes",unit1:"chapter or episode",ing:"reading or watching",plan:"plan to read or watch",doer:"fan",list:"manga and anime list",go:"Pick up",advice:"reading and watching"}};
