// Minimal request/response shapes for Vercel functions (keeps us free of extra dependencies).
export interface Req { method?: string; headers: Record<string, string | string[] | undefined>; body?: any; socket?: { remoteAddress?: string } }
export interface Res { setHeader(k: string, v: string): void; status(c: number): Res; json(b: unknown): void }
export interface Attempt { model: string; status: number; ms: number; error?: string; ok?: boolean }
export interface RoastResult { ok: boolean; data?: { title?: string; body: string[] } & Record<string, unknown>; code?: string; attempts: Attempt[]; ms: number }
