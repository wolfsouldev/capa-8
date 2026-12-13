// Paso 1 del login: manda al usuario a GitHub. Solo se pide su perfil público (sin scopes).
import type { APIRoute } from 'astro';
import { GITHUB_CLIENT_ID } from 'astro:env/server';
import { enabled } from '../../../server/db';
import { OAUTH_COOKIE, cookieOpts, randomToken, safeNext, sha256 } from '../../../server/auth';

export const prerender = false;

export const GET: APIRoute = async ({ url, cookies, redirect }) => {
  if (!enabled()) return redirect('/perfil/?cuenta=off', 302);
  const state = randomToken(16);
  const verifier = randomToken(32);
  cookies.set(OAUTH_COOKIE, { state, verifier, next: safeNext(url.searchParams.get('next')) }, cookieOpts(url, 10 * 60 * 1000, '/api/auth/'));
  const q = new URLSearchParams({
    client_id: GITHUB_CLIENT_ID!,
    redirect_uri: `${url.origin}/api/auth/callback/`,
    state,
    code_challenge: await sha256(verifier, 'b64url'),
    code_challenge_method: 'S256',
  });
  return redirect(`https://github.com/login/oauth/authorize?${q}`, 302);
};
