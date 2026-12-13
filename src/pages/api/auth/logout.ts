import type { APIRoute } from 'astro';
import { closeSession, json, SESSION_COOKIE, sameOrigin } from '../../../server/auth';

export const prerender = false;

export const POST: APIRoute = async ({ request, url, cookies }) => {
  if (!sameOrigin(request, url)) return json({ error: 'origen' }, 403);
  try {
    await closeSession(cookies);
  } catch (e) {
    console.error('logout', e);
    cookies.delete(SESSION_COOKIE, { path: '/' });
  }
  return json({ ok: true });
};
