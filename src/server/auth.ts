// Sesiones propias (sin librerías): un token aleatorio en una cookie httpOnly y su hash en la
// tabla sessions. Del token de GitHub solo se usa una vez para leer el perfil; no se guarda.
import type { APIContext, AstroCookies } from 'astro';
import { db } from './db';

export const SESSION_COOKIE = 'c8_sesion';
/** estado del viaje de ida y vuelta a GitHub (state, PKCE y a dónde volver) */
export const OAUTH_COOKIE = 'c8_oauth';
const DAY = 24 * 60 * 60 * 1000;
const TTL = 30 * DAY;

export interface Account {
  id: number;
  login: string;
  name: string | null;
  avatar: string | null;
}

const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const randomToken = (bytes = 32) => b64url(crypto.getRandomValues(new Uint8Array(bytes)));
export async function sha256(s: string, enc: 'hex' | 'b64url' = 'hex') {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return enc === 'hex' ? [...h].map((x) => x.toString(16).padStart(2, '0')).join('') : b64url(h);
}

export function cookieOpts(url: URL, maxAgeMs: number, path = '/') {
  return { httpOnly: true, secure: url.protocol === 'https:', sameSite: 'lax' as const, path, maxAge: Math.floor(maxAgeMs / 1000) };
}

/** guarda o actualiza el usuario de GitHub y abre una sesión nueva */
export async function openSession(ctx: Pick<APIContext, 'cookies' | 'url'>, u: Account) {
  const c = await db();
  const now = new Date().toISOString();
  const token = randomToken();
  await c.batch(
    [
      {
        sql: `INSERT INTO users (id, login, name, avatar, created_at, seen_at) VALUES (?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET login = excluded.login, name = excluded.name, avatar = excluded.avatar, seen_at = excluded.seen_at`,
        args: [u.id, u.login, u.name, u.avatar, now, now],
      },
      { sql: 'DELETE FROM sessions WHERE expires_at < ?', args: [Date.now()] },
      { sql: 'INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)', args: [await sha256(token), u.id, Date.now() + TTL] },
    ],
    'write',
  );
  ctx.cookies.set(SESSION_COOKIE, token, cookieOpts(ctx.url, TTL));
}

const USER_SQL = `SELECT s.expires_at, u.id, u.login, u.name, u.avatar FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?`;
const USER_PROGRESS_SQL = `SELECT s.expires_at, u.id, u.login, u.name, u.avatar, p.data, p.updated_at
  FROM sessions s JOIN users u ON u.id = s.user_id LEFT JOIN progress p ON p.user_id = u.id WHERE s.id = ?`;

/** fila de la sesión de la cookie (o null); renueva la sesión si le quedan menos de 15 días */
async function sessionRow(ctx: Pick<APIContext, 'cookies' | 'url'>, sql: string) {
  const token = ctx.cookies.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const c = await db();
  const id = await sha256(token);
  const row = (await c.execute({ sql, args: [id] })).rows[0];
  if (!row || Number(row.expires_at) < Date.now()) {
    ctx.cookies.delete(SESSION_COOKIE, { path: '/' });
    return null;
  }
  if (Number(row.expires_at) - Date.now() < 15 * DAY) {
    await c.execute({ sql: 'UPDATE sessions SET expires_at = ? WHERE id = ?', args: [Date.now() + TTL, id] });
    ctx.cookies.set(SESSION_COOKIE, token, cookieOpts(ctx.url, TTL));
  }
  return row;
}
const toAccount = (row: Record<string, unknown>): Account => ({
  id: Number(row.id),
  login: String(row.login),
  name: (row.name as string | null) ?? null,
  avatar: (row.avatar as string | null) ?? null,
});

/** usuario de la cookie de sesión, o null */
export async function currentUser(ctx: Pick<APIContext, 'cookies' | 'url'>): Promise<Account | null> {
  const row = await sessionRow(ctx, USER_SQL);
  return row ? toAccount(row) : null;
}

/** usuario y su progreso guardado en una sola consulta (lo que pide cada página al cargar) */
export async function currentUserWithProgress(ctx: Pick<APIContext, 'cookies' | 'url'>) {
  const row = await sessionRow(ctx, USER_PROGRESS_SQL);
  return row ? { user: toAccount(row), data: row.data as string | null, updatedAt: row.updated_at == null ? null : String(row.updated_at) } : null;
}

export async function closeSession(cookies: AstroCookies) {
  const token = cookies.get(SESSION_COOKIE)?.value;
  if (token && token.length <= 100) await (await db()).execute({ sql: 'DELETE FROM sessions WHERE id = ?', args: [await sha256(token)] });
  cookies.delete(SESSION_COOKIE, { path: '/' });
}

/** rechaza peticiones que cambian datos desde otra web (además de SameSite=Lax) */
export function sameOrigin(request: Request, url: URL) {
  const o = request.headers.get('origin');
  return !o || o === url.origin;
}

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

/** solo rutas internas del sitio (evita redirecciones abiertas a otras webs) */
export const safeNext = (n: string | null | undefined) => (n && /^\/(?![/\\])/.test(n) && n.length < 300 ? n : '/perfil/');
