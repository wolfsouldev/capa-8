// Progreso guardado en la cuenta.
//   GET    → { enabled, user, data, updatedAt }  (user null si no hay sesión)
//   PUT    → fusiona el progreso enviado con el guardado y devuelve el resultado
//   DELETE → borra el progreso de la cuenta («Borrar todo» en Mi progreso)
// El servidor siempre fusiona (nunca sobrescribe), así dos dispositivos a la vez no se pisan.
import type { APIRoute } from 'astro';
import { db, enabled } from '../../server/db';
import { currentUser, currentUserWithProgress, json, sameOrigin } from '../../server/auth';
import { empty, merge, same, sanitize } from '../../progress/merge';

export const prerender = false;
const MAX_BODY = 256_000;

const parse = (s: unknown) => {
  try {
    return sanitize(JSON.parse(String(s)));
  } catch {
    return empty();
  }
};

export const GET: APIRoute = async (ctx) => {
  if (!enabled()) return json({ enabled: false, user: null });
  try {
    const user = await currentUser(ctx);
    if (!user) return json({ enabled: true, user: null });
    const r = await (await db()).execute({ sql: 'SELECT data, updated_at FROM progress WHERE user_id = ?', args: [user.id] });
    const row = r.rows[0];
    return json({ enabled: true, user, data: row ? parse(row.data) : empty(), updatedAt: row ? String(row.updated_at) : null });
  } catch (e) {
    console.error('GET progreso', e);
    return json({ enabled: true, user: null, error: 'db' }, 503);
  }
};

export const PUT: APIRoute = async (ctx) => {
  const { request, url } = ctx;
  if (!enabled()) return json({ error: 'off' }, 404);
  if (!sameOrigin(request, url)) return json({ error: 'origen' }, 403);
  const text = await request.text();
  if (text.length > MAX_BODY) return json({ error: 'demasiado grande' }, 413);
  let body: { data?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: 'json' }, 400);
  }
  try {
    const user = await currentUser(ctx);
    if (!user) return json({ error: 'sesion' }, 401);
    const incoming = sanitize(body?.data);
    const tx = await (await db()).transaction('write');
    try {
      const r = await tx.execute({ sql: 'SELECT data, updated_at FROM progress WHERE user_id = ?', args: [user.id] });
      const row = r.rows[0];
      const stored = row ? parse(row.data) : empty();
      const merged = merge(incoming, stored);
      let updatedAt = row ? String(row.updated_at) : null;
      if (!row || !same(merged, stored)) {
        updatedAt = new Date().toISOString();
        await tx.execute({
          sql: `INSERT INTO progress (user_id, data, updated_at) VALUES (?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
          args: [user.id, JSON.stringify(merged), updatedAt],
        });
      }
      await tx.commit();
      return json({ data: merged, updatedAt });
    } finally {
      tx.close();
    }
  } catch (e) {
    console.error('PUT progreso', e);
    return json({ error: 'db' }, 503);
  }
};

export const DELETE: APIRoute = async (ctx) => {
  if (!enabled()) return json({ error: 'off' }, 404);
  if (!sameOrigin(ctx.request, ctx.url)) return json({ error: 'origen' }, 403);
  try {
    const user = await currentUser(ctx);
    if (!user) return json({ error: 'sesion' }, 401);
    await (await db()).execute({ sql: 'DELETE FROM progress WHERE user_id = ?', args: [user.id] });
    return json({ ok: true });
  } catch (e) {
    console.error('DELETE progreso', e);
    return json({ error: 'db' }, 503);
  }
};
