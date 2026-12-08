// Minimal request/response shapes for Vercel functions (keeps us free of extra dependencies).
export interface Req { method?: string; headers: Record<string, string | string[] | undefined>; query?: Record<string, string | string[] | undefined>; body?: any; socket?: { remoteAddress?: string } }
export interface Res { setHeader(k: string, v: string): void; status(c: number): Res; json(b: unknown): void }
