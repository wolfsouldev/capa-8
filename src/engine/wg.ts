// WireGuard: claves de mentira (pero con la forma de las de verdad) y lectura de un wg0.conf. TS puro.
import { isIp, netOf, sameNet } from './term/net';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LAST = 'AEIMQUYcgkosw048';
/** 32 bytes en base64: 43 letras y un igual. Siempre sale lo mismo de la misma semilla */
function b44(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const next = () => {
    h ^= h << 13;
    h >>>= 0;
    h ^= h >>> 17;
    h ^= h << 5;
    h >>>= 0;
    return h;
  };
  for (let i = 0; i < 8; i++) next();
  let s = '';
  for (let i = 0; i < 42; i++) s += B64[next() % 64];
  return s + LAST[next() % 16] + '=';
}
export const genKey = (who: string, n: number) => b44(`priv:${who}:${n}`);
export const pubOf = (priv: string) => b44('pub:' + priv);
export const isKey = (s: string) => /^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]=$/.test(s);
export const short = (k: string) => k.slice(0, 6) + '…';

export interface Cidr { ip: string; len: number }
export interface Peer { pub: string; allowed: Cidr[]; ep?: { ip: string; port: number }; ka: number }
export interface WgCfg { priv: string; addr: Cidr | null; port: number; dns: string; masq: boolean; peers: Peer[] }
export interface WgErr { line: number; t: string }

const cidr = (s: string): Cidr | null => {
  const m = s.match(/^(\d+\.\d+\.\d+\.\d+)(?:\/(\d+))?$/);
  if (!m || !isIp(m[1])) return null;
  const len = m[2] === undefined ? 32 : +m[2];
  return len > 32 ? null : { ip: m[1], len };
};
/** lee el fichero como lo haría wg-quick; con un solo error no se levanta */
export function parseWg(text: string): { cfg: WgCfg; errs: WgErr[] } {
  const cfg: WgCfg = { priv: '', addr: null, port: 0, dns: '', masq: false, peers: [] };
  const errs: WgErr[] = [];
  let sec: '' | 'i' | 'p' = '';
  let seenI = false;
  const at: number[] = [];
  text.split('\n').forEach((raw, k) => {
    const line = raw.replace(/#.*$/, '').trim();
    const n = k + 1;
    const bad = (t: string) => void errs.push({ line: n, t });
    if (!line) return;
    if (/^\[interface\]$/i.test(line)) return (sec = 'i'), void (seenI = true);
    if (/^\[peer\]$/i.test(line)) return (sec = 'p'), at.push(n), void cfg.peers.push({ pub: '', allowed: [], ka: 0 });
    if (line.startsWith('[')) return bad('Solo hay dos clases de bloque: [Interface] y [Peer].');
    const m = line.match(/^(\w+)\s*=\s*(.*)$/);
    if (!m) return bad('Cada línea es Nombre = valor.');
    const key = m[1].toLowerCase();
    const v = m[2].trim();
    if (!sec) return bad('Falta [Interface] antes de esta línea.');
    if (sec === 'i') {
      if (key === 'privatekey') return isKey(v) ? void (cfg.priv = v) : bad(v ? 'Eso no es una clave: son 44 caracteres y acaban en =.' : 'Falta la clave privada. Genera una.');
      if (key === 'address') {
        const c = cidr(v);
        return c ? void (cfg.addr = c) : bad('Aquí va la dirección dentro del túnel, como 10.34.99.2/24.');
      }
      if (key === 'listenport') return /^\d+$/.test(v) && +v > 0 && +v < 65536 ? void (cfg.port = +v) : bad('Un puerto, de 1 a 65535.');
      if (key === 'dns') return isIp(v) ? void (cfg.dns = v) : bad('Aquí va la IP de un DNS.');
      if (key === 'mtu') return /^\d+$/.test(v) && +v >= 1280 && +v <= 1500 ? undefined : bad('Un número entre 1280 y 1500.');
      if (key === 'postup' || key === 'postdown') return void (key === 'postup' && /-j\s+MASQUERADE/i.test(v) && (cfg.masq = true));
      if (['publickey', 'allowedips', 'endpoint', 'persistentkeepalive'].includes(key)) return bad(`${m[1]} va dentro de un bloque [Peer].`);
      return bad(`No conozco «${m[1]}» en [Interface].`);
    }
    const p = cfg.peers.at(-1)!;
    if (key === 'publickey') return isKey(v) ? void (p.pub = v) : bad(v ? 'Eso no es una clave: son 44 caracteres y acaban en =.' : 'Falta la clave pública del otro lado.');
    if (key === 'allowedips') {
      if (!v) return bad('Faltan las redes: qué hay detrás de este vecino.');
      for (const x of v.split(',').map((y) => y.trim())) {
        const c = cidr(x);
        // como el de verdad: 10.34.99.2/24 se guarda como 10.34.99.0/24, sin avisar
        if (c) p.allowed.push({ ip: netOf(c.ip, c.len), len: c.len });
        else bad(`«${x}» no es una red. Se escriben como 10.34.30.0/24, separadas por comas.`);
      }
      return;
    }
    if (key === 'endpoint') {
      const e = v.match(/^([\d.]+):(\d+)$/);
      return e && isIp(e[1]) ? void (p.ep = { ip: e[1], port: +e[2] }) : bad('IP pública y puerto: 203.0.113.2:51820.');
    }
    if (key === 'persistentkeepalive') return /^\d+$/.test(v) || v === 'off' ? void (p.ka = v === 'off' ? 0 : +v) : bad('Segundos: lo normal es 25.');
    if (key === 'presharedkey') return isKey(v) ? undefined : bad('Eso no es una clave.');
    if (['privatekey', 'address', 'listenport', 'dns', 'mtu', 'postup'].includes(key)) return bad(`${m[1]} va dentro del bloque [Interface].`);
    return bad(`No conozco «${m[1]}» en [Peer].`);
  });
  const said = (re: RegExp) => errs.some((e) => re.test(text.split('\n')[e.line - 1] ?? ''));
  if (!seenI) errs.push({ line: 1, t: 'Falta el bloque [Interface].' });
  else {
    if (!cfg.priv && !said(/privatekey/i)) errs.push({ line: 1, t: 'Falta PrivateKey en [Interface].' });
    if (!cfg.addr && !said(/address/i)) errs.push({ line: 1, t: 'Falta Address en [Interface].' });
  }
  cfg.peers.forEach((p, i) => !p.pub && !errs.some((e) => e.line >= at[i] && e.line < (at[i + 1] ?? Infinity) && /clave/.test(e.t)) && errs.push({ line: at[i], t: 'A este [Peer] le falta PublicKey.' }));
  return { cfg, errs: errs.sort((a, b) => a.line - b.line) };
}
/** de quién es una IP según AllowedIPs: gana el prefijo más largo y, si empatan, el último escrito */
export function owner(cfg: WgCfg, ip: string): { p: Peer; len: number } | null {
  let r: { p: Peer; len: number } | null = null;
  for (const p of cfg.peers) for (const a of p.allowed) if (sameNet(ip, a.ip, a.len) && (!r || a.len >= r.len)) r = { p, len: a.len };
  return r;
}
