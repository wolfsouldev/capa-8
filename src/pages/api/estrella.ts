// ¿Le dio estrella a Capa 8 la persona que tiene sesión?
//   GET → { stars: número | null, starred: true | false | null }
// `starred` es null si no hay sesión (GitHub no deja saberlo de forma anónima) o si no se puede
// afirmar. Se usan solo endpoints públicos de GitHub (sin permisos): el contador sale del repo y
// la estrella, de la lista pública de repos con estrella de esa persona, empezando por los más
// recientes. Todo se guarda un minuto en memoria para no gastar el límite sin cuenta de GitHub.
import type { APIRoute } from 'astro';
import { enabled } from '../../server/db';
import { currentUser, json } from '../../server/auth';

export const prerender = false;

const REPO = 'wolfsouldev/capa-8';
const TTL = 60_000;
const PAGES = 3; // 300 repos con estrella; quien la dio hace un rato sale en la primera
let repo: { at: number; stars: number } | null = null;
const seen = new Map<string, { at: number; starred: boolean | null }>();

const gh = (path: string) => fetch(`https://api.github.com/${path}`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'capa8' }, signal: AbortSignal.timeout(4000) });

async function stars() {
  if (repo && Date.now() - repo.at < TTL) return repo.stars;
  const r = await gh(`repos/${REPO}`);
  if (!r.ok) throw new Error('repo ' + r.status);
  const n = ((await r.json()) as { stargazers_count?: number }).stargazers_count ?? 0;
  repo = { at: Date.now(), stars: n };
  return n;
}

/** true / false, o null si en las páginas que se miran no aparece pero quedan más */
async function starredBy(login: string) {
  const key = login.toLowerCase();
  const hit = seen.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.starred;
  let res: boolean | null = false;
  for (let p = 1; p <= PAGES; p++) {
    const r = await gh(`users/${encodeURIComponent(login)}/starred?per_page=100&page=${p}`);
    if (!r.ok) throw new Error('starred ' + r.status);
    const page = (await r.json()) as { full_name?: string }[];
    if (page.some((x) => x.full_name?.toLowerCase() === REPO)) {
      res = true;
      break;
    }
    if (page.length < 100) break; // ya no hay más páginas
    if (p === PAGES) res = null;
  }
  if (seen.size > 500) seen.clear();
  seen.set(key, { at: Date.now(), starred: res });
  return res;
}

export const GET: APIRoute = async (ctx) => {
  let login: string | null = null;
  if (enabled()) {
    try {
      login = (await currentUser(ctx))?.login ?? null;
    } catch {}
  }
  let n: number | null = null;
  let starred: boolean | null = null;
  try {
    n = await stars();
  } catch (e) {
    console.error('estrella (repo)', e);
  }
  if (login) {
    try {
      starred = await starredBy(login);
    } catch (e) {
      console.error('estrella (usuario)', e);
    }
  }
  return json({ stars: n, starred });
};
