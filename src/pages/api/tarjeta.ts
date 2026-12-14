// Credencial guardada en la cuenta.
//   GET → { public, settings, url, since }   (settings null si aún no hay)
//   PUT → { public?, settings? } guarda lo que venga y devuelve lo mismo que GET
import type { APIRoute } from 'astro';
import { db, enabled } from '../../server/db';
import { currentUser, json, sameOrigin, type Account } from '../../server/auth';
import { cleanSettings, type CardSettings } from '../../card/data';

export const prerender = false;
const MAX_BODY = 8_000;

const urlOf = (origin: string, u: Account) => `${origin}/tarjeta/${encodeURIComponent(u.login)}/`;

async function read(u: Account) {
  const r = await (await db()).execute({
    sql: 'SELECT u.created_at, c.public, c.settings FROM users u LEFT JOIN cards c ON c.user_id = u.id WHERE u.id = ?',
    args: [u.id],
  });
  const row = r.rows[0];
  let settings: CardSettings | null = null;
  try {
    settings = row?.settings ? cleanSettings(JSON.parse(String(row.settings))) : null;
  } catch {}
  return { public: Number(row?.public ?? 0) === 1, settings, since: row?.created_at ? String(row.created_at) : null };
}

export const GET: APIRoute = async (ctx) => {
  if (!enabled()) return json({ error: 'off' }, 404);
  try {
    const u = await currentUser(ctx);
    if (!u) return json({ error: 'sesion' }, 401);
    return json({ ...(await read(u)), url: urlOf(ctx.url.origin, u) });
  } catch (e) {
    console.error('GET tarjeta', e);
    return json({ error: 'db' }, 503);
  }
};

export const PUT: APIRoute = async (ctx) => {
  const { request, url } = ctx;
  if (!enabled()) return json({ error: 'off' }, 404);
  if (!sameOrigin(request, url)) return json({ error: 'origen' }, 403);
  const text = await request.text();
  if (text.length > MAX_BODY) return json({ error: 'demasiado grande' }, 413);
  let body: { public?: unknown; settings?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: 'json' }, 400);
  }
  try {
    const u = await currentUser(ctx);
    if (!u) return json({ error: 'sesion' }, 401);
    const cur = await read(u);
    const settings = body.settings !== undefined ? cleanSettings(body.settings) : (cur.settings ?? cleanSettings(null));
    const pub = typeof body.public === 'boolean' ? body.public : cur.public;
    await (await db()).execute({
      sql: `INSERT INTO cards (user_id, public, settings, updated_at) VALUES (?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET public = excluded.public, settings = excluded.settings, updated_at = excluded.updated_at`,
      args: [u.id, pub ? 1 : 0, JSON.stringify(settings), new Date().toISOString()],
    });
    return json({ public: pub, settings, since: cur.since, url: urlOf(url.origin, u) });
  } catch (e) {
    console.error('PUT tarjeta', e);
    return json({ error: 'db' }, 503);
  }
};
