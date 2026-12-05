export type Status = "R" | "C" | "H" | "D" | "P"; // reading/watching, completed, on hold, dropped, planned
export type Kind = "manga" | "anime";
export type Mode = Kind | "both";
/** One list entry: title, status, units consumed, units total, volumes, and which list it came from. */
export type Row = [title: string, status: Status, read: number, total: number, vol?: number, ty?: "m" | "a"];
export interface Known { c: string; cl: string; al: string }
export interface Cast { t: string; c: string; kill: string; marry: string }
export interface Vocab { noun: string; unit: string; unit1: string; ing: string; plan: string; doer: string; list: string; go: string; advice: string }
export interface Answers {
  finishing?: string; reading?: string; expo?: string;
  stopped?: { title: string; reply: string };
  really?: { title: string; reply: string };
  kmk?: { kiss: string; marry: string; kill: string };
}
export interface Grade { name: string; grade: string; reason: string }
export interface Pick { title: string; reason: string }
export interface Roast { source: "ai" | "written"; title: string; body: string[]; grades?: Grade[]; picks?: Pick[]; why?: string }
export interface AiFailure { code: string; detail?: string }
