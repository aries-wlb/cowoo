import type { Context } from 'hono'

export async function readJsonBody<T = Record<string, unknown>>(
  c: Context
): Promise<
  { readonly ok: true; readonly data: T } | { readonly ok: false; readonly response: Response }
> {
  try {
    const data = (await c.req.json()) as T
    return { ok: true, data }
  } catch {
    return { ok: false, response: c.json({ error: 'Invalid JSON request body' }, 400) }
  }
}
