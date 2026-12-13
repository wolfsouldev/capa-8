// Paso 2 del login: GitHub vuelve aquí con un código. Se cambia por un token, se lee el perfil
// público, se abre la sesión y se descarta el token de GitHub.
import type { APIRoute } from 'astro';
import { GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET } from 'astro:env/server';
import { enabled } from '../../../server/db';
import { OAUTH_COOKIE, openSession, safeNext } from '../../../server/auth';

export const prerender = false;

export const GET: APIRoute = async ({ url, cookies, redirect }) => {
  let saved: { state?: string; verifier?: string; next?: string } | undefined;
  try {
    saved = cookies.get(OAUTH_COOKIE)?.json();
  } catch {}
  cookies.delete(OAUTH_COOKIE, { path: '/api/auth/' });
  const back = (why: string) => redirect(`/perfil/?cuenta=${why}`, 302);

  if (!enabled()) return back('off');
  if (url.searchParams.get('error')) return back('cancelado');
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!saved?.state || !saved.verifier || !code || state !== saved.state) return back('error');

  try {
    const t = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: GITHUB_CLIENT_ID!,
        client_secret: GITHUB_CLIENT_SECRET!,
        code,
        redirect_uri: `${url.origin}/api/auth/callback/`,
        code_verifier: saved.verifier,
      }),
    });
    const tok = (await t.json()) as { access_token?: string };
    if (!tok.access_token) return back('error');

    const r = await fetch('https://api.github.com/user', {
      headers: { authorization: `Bearer ${tok.access_token}`, accept: 'application/vnd.github+json', 'user-agent': 'capa8' },
    });
    if (!r.ok) return back('error');
    const g = (await r.json()) as { id?: unknown; login?: unknown; name?: unknown; avatar_url?: unknown };
    if (typeof g.id !== 'number' || typeof g.login !== 'string') return back('error');

    await openSession(
      { cookies, url },
      {
        id: g.id,
        login: g.login.slice(0, 39),
        name: typeof g.name === 'string' && g.name.trim() ? g.name.trim().slice(0, 100) : null,
        avatar: typeof g.avatar_url === 'string' && g.avatar_url.startsWith('https://avatars.githubusercontent.com/') ? g.avatar_url : null,
      },
    );
    return redirect(safeNext(saved.next), 302);
  } catch (e) {
    console.error('login con GitHub', e);
    return back('error');
  }
};
