// Lo que hace cómoda una zsh: completar con explicaciones, sugerir según lo ya escrito y colorear al vuelo.
// No sabe nada de cada laboratorio: aprende sus órdenes leyendo lo que contesta su propio «help» (o «?»).
import { COMMANDS, type Line } from './shell';

export type Mode = 'zsh' | 'ios' | 'win';
export interface Spec {
  /** orden de ejemplo, con huecos como IP o <destino> */
  c: string;
  d: string;
}
export interface Cand {
  v: string;
  d: string;
}
export interface Ctx {
  mode: Mode;
  specs: Spec[];
  /** ¿lo que el laboratorio no conoce lo resuelve el intérprete común? */
  base: boolean;
  /** direcciones y nombres que ya se han visto en pantalla */
  hosts: Cand[];
}
export type Tone = 'cmd' | 'bad' | 'opt' | 'str' | 'val' | 'path' | 'op' | '';

export const CMD_DESC: Record<string, string> = {
  ip: 'direcciones, enlaces, rutas y vecinos', ipcalc: 'calcula red, máscara y rango', ping: '¿responde ese equipo?', nslookup: 'pregunta un nombre al DNS', dig: 'pregunta al DNS, con detalle', host: 'nombre a IP, en una línea',
  traceroute: 'por qué routers pasa', tracepath: 'como traceroute, sin permisos', ethtool: 'velocidad y estado del cable', curl: 'pide una página web', nc: '¿está abierto ese puerto?', ss: 'puertos y conexiones', hostname: 'el nombre de este equipo',
  whoami: 'quién soy', cat: 'muestra un archivo', clear: 'limpia la pantalla', help: 'todas las órdenes', history: 'lo que ya has escrito', man: 'el manual', sudo: 'hazlo como administrador', pwd: 'en qué carpeta estoy', date: 'fecha y hora', ls: 'lista archivos',
  echo: 'escribe un texto', uname: 'qué sistema es', exit: 'salir', ssh: 'entra en otro equipo, cifrado', telnet: 'entra en otro equipo, sin cifrar', tcpdump: 'captura lo que pasa por la red', nft: 'reglas del cortafuegos', iptables: 'reglas del cortafuegos', docker: 'contenedores', arp: 'caché ARP',
  show: 'mirar', conf: 'entrar a configurar', configure: 'entrar a configurar', interface: 'elegir una interfaz', no: 'quitar una línea', end: 'salir de la configuración',
};
/** órdenes de cualquier Linux que el armazón resuelve aunque el laboratorio no las conozca */
export const SHELL_OWN = ['clear', 'history', 'pwd', 'date', 'ls'];

const BASE: Spec[] = (
  [
    ['ip addr show <interfaz>', 'direcciones IP'], ['ip link show <interfaz>', 'solo el enlace'], ['ip route', 'tabla de rutas'], ['ip neigh', 'caché ARP'], ['ip -br addr', 'una línea por interfaz'],
    ['ip addr add <ip/prefijo> dev eth0', 'pone una IP (con sudo)'], ['ip addr del <ip/prefijo> dev eth0', 'quita una IP (con sudo)'], ['ip route add default via <ip>', 'pone el gateway (con sudo)'], ['ip route del default', 'quita el gateway (con sudo)'],
    ['ip link set eth0 up', 'enciende la interfaz (con sudo)'], ['ip link set eth0 down', 'apaga la interfaz (con sudo)'],
    ['cat /etc/resolv.conf', 'qué DNS usa'], ['cat /etc/hosts', 'nombres apuntados a mano'], ['cat /etc/hostname', 'el nombre del equipo'], ['ethtool eth0', 'velocidad y enlace'], ['nc -zv <host> <puerto>', '¿está abierto?'],
    ['curl -I <url>', 'solo las cabeceras'], ['ping -c 4 <destino>', 'cuatro intentos y para'], ['ss -tln', 'puertos TCP que escuchan'], ['ls /etc', 'los archivos de configuración'],
  ] as [string, string][]
).map(([c, d]) => ({ c, d }));
const OPTS: Record<string, [string, string][]> = {
  ip: [['-br', 'resumido'], ['-4', 'solo IPv4']], ping: [['-c', 'cuántas veces'], ['-b', 'permite broadcast']], curl: [['-I', 'solo cabeceras'], ['-v', 'cuenta todo lo que hace']], nc: [['-zv', 'solo prueba el puerto']],
  ss: [['-tln', 'TCP que escuchan'], ['-uln', 'UDP que escuchan'], ['-tlnp', 'y qué programa es']], ethtool: [['-S', 'contadores de errores'], ['-s', 'cambia ajustes (con sudo)']], hostname: [['-I', 'mis IP']], uname: [['-a', 'todo']],
};
const TO_HOST = new Set(['ping', 'traceroute', 'tracepath', 'tracert', 'mtr', 'dig', 'nslookup', 'host', 'curl', 'nc', 'ssh', 'telnet', 'arping', 'nmap']);
const PORTS: Cand[] = [{ v: '22', d: 'SSH' }, { v: '53', d: 'DNS' }, { v: '80', d: 'HTTP' }, { v: '443', d: 'HTTPS' }];

const IPV4 = /^(\d{1,3}\.){3}\d{1,3}$/;
const LETTERS = 'A-ZÁÉÍÓÚÑ';
const isHole = (t: string) => /^<.+>$/.test(t) || new RegExp(`^[${LETTERS}]{2,}\\d?$`).test(t) || /^[NXV]$/.test(t) || /[@/=]?(IP|PUERTO|NOMBRE)\b/.test(t) || t.includes('…');

/** Convierte lo que imprime «help» en órdenes con su explicación. */
export function parseHelp(lines: Line[]): Spec[] {
  const out: Spec[] = [];
  for (const l of lines) {
    const pairs: [string, string][] = [];
    l.forEach(([t, c], i) => {
      if (c === 'key') pairs.push([t, l[i + 1] && l[i + 1][1] !== 'key' ? l[i + 1][0] : '']);
    });
    if (!pairs.length) {
      const m = /^\s*(\S.*?)\s{2,}(\S.*)$/.exec(l.map((s) => s[0]).join(''));
      if (m) pairs.push([m[1], m[2]]);
    }
    for (const [c, d] of pairs) for (const x of unfold(c)) out.push({ c: x, d: d.trim() });
  }
  return out.filter((s) => /^[\w.?/-]/.test(s.c));
}
/** «ip a / ip r», «docker stop | start» y «up|down» son varias órdenes escritas en una */
export function unfold(raw: string): string[] {
  const c = raw.trim().replace(/\s+/g, ' ').replace(/[[\]]/g, '');
  if (!c) return [];
  if (/\| (include|inc|section|begin|grep|findstr|aggregate|nc|tee)\b/.test(c)) return [c];
  const out: string[] = [];
  for (const part of c.split(/ \/ |, (?=[a-z])/)) {
    const alts = part.split(' | ');
    const head = alts[0].split(' ').slice(0, -1).join(' ');
    alts.forEach((a, i) => {
      const full = i && head ? `${head} ${a}` : a;
      const w = full.split(' ');
      const k = w.findIndex((x) => /^[\w-]+(\|[\w-]+)+$/.test(x));
      if (k < 0) out.push(full);
      else for (const o of w[k].split('|')) out.push([...w.slice(0, k), o, ...w.slice(k + 1)].join(' '));
    });
  }
  return out;
}

const all = (x: Ctx) => (x.base ? [...x.specs, ...BASE] : x.specs);
/** primeras palabras que este equipo entiende */
export function known(x: Ctx): Cand[] {
  const m = new Map<string, string>();
  const add = (v: string, d: string) => {
    if (v && !isHole(v) && !m.get(v)) m.set(v, d);
  };
  for (const s of x.specs) {
    const w = s.c.replace(x.mode === 'zsh' ? /^sudo / : /^$/, '').split(' ');
    add(w[0], w.length === 1 ? s.d : (CMD_DESC[w[0]] ?? ''));
  }
  if (x.mode === 'zsh') {
    if (x.base) for (const c of COMMANDS) add(c, CMD_DESC[c] ?? '');
    for (const c of [...SHELL_OWN, 'help', 'sudo']) add(c, CMD_DESC[c]);
  }
  for (const [v, d] of m) if (!d) m.set(v, next(x, [v]).slice(0, 3).map((c) => c.v).join(', '));
  return [...m].map(([v, d]) => ({ v, d }));
}
const low = (s: string) => s.toLowerCase();
const same = (want: string, got: string, mode: Mode) => low(want) === low(got) || isHole(want) || (IPV4.test(want) && IPV4.test(got)) || (mode === 'ios' && got.length > 1 && low(want).startsWith(low(got)));

/** qué puede venir detrás de estas palabras, según los ejemplos */
function next(x: Ctx, words: string[]): (Cand & { hole?: boolean })[] {
  const m = new Map<string, { d: string; end: boolean; then: Set<string> }>();
  for (const s of all(x)) {
    const w = (x.mode === 'zsh' ? s.c.replace(/^sudo /, '') : s.c).split(' ');
    if (w.length <= words.length || !words.every((g, i) => same(w[i], g, x.mode))) continue;
    const v = w[words.length];
    const e = m.get(v) ?? { d: '', end: false, then: new Set<string>() };
    if (w.length === words.length + 1) (e.d ||= s.d), (e.end = true);
    else e.then.add(w[words.length + 1]);
    if (!e.d && w.length > words.length + 1 && w.slice(words.length + 1).every(isHole)) e.d = s.d;
    m.set(v, e);
  }
  return [...m].map(([v, e]) => ({ v, d: e.d || [...e.then].slice(0, 3).join(', '), hole: isHole(v) }));
}

export interface Comp {
  /** desde qué carácter se sustituye */
  from: number;
  items: Cand[];
  /** qué se espera aquí, si es algo que tienes que poner tú */
  hint: string;
}
/** Candidatos para la palabra donde está el cursor (al final de la línea). */
export function candidates(line: string, x: Ctx): Comp {
  const cut = x.mode === 'zsh' ? Math.max(...['|', ';', '&&'].map((s) => { const k = line.lastIndexOf(s); return k < 0 ? 0 : k + s.length; })) : 0;
  const seg = line.slice(cut);
  const cur = /\S*$/.exec(seg)![0];
  const from = line.length - cur.length;
  let words = seg.slice(0, seg.length - cur.length).split(/\s+/).filter(Boolean);
  if (x.mode === 'zsh' && words[0] === 'sudo') words = words.slice(1);
  if (x.mode === 'ios' && words[0] === 'do') words = words.slice(1);
  const fit = (l: Cand[]) => {
    const seen = new Set<string>();
    return l.filter((c) => c.v !== cur && low(c.v).startsWith(low(cur)) && !seen.has(c.v) && seen.add(c.v));
  };
  if (!words.length) {
    if (cut && line[cut - 1] === '|') return { from, items: fit([{ v: 'grep', d: 'deja solo las líneas con ese texto' }]), hint: '' };
    return { from, items: fit(known(x)), hint: '' };
  }
  const n = next(x, words);
  const holes = n.filter((c) => c.hole);
  const items: Cand[] = n.filter((c) => !c.hole && (cur || !c.v.startsWith('-') || n.length < 6));
  if (x.base && cur.startsWith('-')) items.push(...(OPTS[words[0]] ?? []).map(([v, d]) => ({ v, d })));
  if (holes.some((h) => /puerto/i.test(h.v))) items.push(...PORTS);
  const hostHole = holes.find((h) => /ip|host|destino|nombre|url|direcci/i.test(h.v));
  if ((hostHole && !/prefijo/.test(hostHole.v)) || (x.mode !== 'ios' && TO_HOST.has(low(words[0])) && !cur.startsWith('-') && !words.slice(1).some((w) => IPV4.test(w) || /\w\.\w/.test(w)))) items.push(...x.hosts);
  const hint = holes.map((h) => h.v.replace(/[<>]/g, '')).filter((v, i, a) => a.indexOf(v) === i).slice(0, 2).join(' o ');
  return { from, items: fit(items).slice(0, 24), hint: cur ? '' : low(hint) };
}
export const common = (a: string[]) => a.reduce((p, w) => { let k = 0; while (k < p.length && k < w.length && low(p[k]) === low(w[k])) k++; return p.slice(0, k); });

/** Lo que falta de la orden más probable: primero tu historial, luego los ejemplos del equipo. */
export function ghost(line: string, hist: string[], suggest: string[], x: Ctx): string {
  if (!line.trim()) return '';
  const hit = (l: string[]) => l.find((h) => h.length > line.length && h.startsWith(line));
  const whole = x.specs.map((s) => s.c).filter((c) => !c.split(' ').some(isHole));
  return (hit([...hist].reverse()) ?? hit(suggest) ?? hit(whole) ?? '').slice(line.length);
}

/** Colorea la línea según se escribe. */
export function paint(line: string, x: Ctx, cmds: Set<string> = new Set(known(x).map((c) => low(c.v)))): [string, Tone][] {
  const tk = (line.match(/\s+|"[^"]*"?|'[^']*'?|&&|\|\||[|;]|[^\s|;]+/g) ?? []) as string[];
  let first = true;
  return tk.map((t, i): [string, Tone] => {
    if (/^\s/.test(t)) return [t, ''];
    if (x.mode === 'zsh' && /^(&&|\|\||[|;])$/.test(t)) return ((first = true), [t, 'op']);
    if (first) {
      if ((x.mode === 'zsh' && t === 'sudo') || (x.mode === 'ios' && (t === 'do' || t === 'no'))) return [t, 'op'];
      first = false;
      const k = low(t);
      if (cmds.has(k) || (tk[i - 2] === '|' && k === 'grep')) return [t, 'cmd'];
      const near = [...cmds].some((c) => c.startsWith(k));
      if (x.mode === 'ios') return [t, near ? 'cmd' : ''];
      return [t, near && i === tk.length - 1 ? '' : 'bad'];
    }
    if (/^["']/.test(t)) return [t, 'str'];
    if (/^[-+]\S/.test(t)) return [t, 'opt'];
    if (/^(https?:\/\/|\/|~)/.test(t)) return [t, 'path'];
    if (/^\d[\d.:/a-f]*$/i.test(t)) return [t, 'val'];
    return [t, ''];
  });
}

/** direcciones y nombres que aparecen en un texto, para ofrecerlos después */
export function hostsIn(text: string): string[] {
  const ips = (text.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) ?? []).filter((i) => !/^(0|127|255)\.|\.255$|\.0$/.test(i) && i.split('.').every((o) => +o < 256));
  const names = text.match(/\b[a-z][\w-]*(?:\.[\w-]+)*\.(?:lab|cu|com|org|net|es)\b/g) ?? [];
  return [...new Set([...ips, ...names])];
}

/** separa «a && b; c» respetando las comillas; `and` dice si depende de que la anterior vaya bien */
export function chain(line: string): { c: string; and: boolean }[] {
  const out: { c: string; and: boolean }[] = [];
  let q = '', cur = '', and = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) q = ch === q ? '' : q;
    else if (ch === '"' || ch === "'") q = ch;
    else if (ch === ';' || (ch === '&' && line[i + 1] === '&')) {
      out.push({ c: cur.trim(), and });
      cur = '';
      and = ch === '&';
      if (and) i++;
      continue;
    }
    cur += ch;
  }
  out.push({ c: cur.trim(), and });
  return out.filter((x) => x.c);
}

/** La orden conocida más parecida, por si ha sido un dedazo. */
export function nearest(word: string, x: Ctx): string | null {
  const dist = (a: string, b: string) => {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    let prev: number[] = [];
    for (let i = 1; i <= a.length; i++) {
      const now = [i];
      for (let j = 1; j <= b.length; j++) {
        now[j] = Math.min(row[j] + 1, now[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) now[j] = Math.min(now[j], prev[j - 2] + 1);
      }
      prev = row;
      row = now;
    }
    return row[b.length];
  };
  let best: string | null = null;
  let d = word.length > 4 ? 3 : 2;
  for (const { v } of known(x)) {
    const k = dist(low(word), low(v));
    if (k && k < d) (d = k), (best = v);
  }
  return best;
}

/** «| grep texto»: deja las líneas que lo contienen y marca dónde */
export function grep(lines: Line[], want: string, flags = ''): Line[] {
  const i = flags.includes('i');
  const f = (s: string) => (i ? low(s) : s);
  const w = f(want);
  const out: Line[] = [];
  for (const l of lines) {
    const txt = l.map((s) => s[0]).join('');
    if (f(txt).includes(w) === flags.includes('v')) continue;
    if (flags.includes('v')) {
      out.push(l);
      continue;
    }
    // marca las coincidencias sin perder el color del resto, aunque caigan entre dos trozos
    const hit = new Set<number>();
    for (let k = f(txt).indexOf(w); k >= 0; k = f(txt).indexOf(w, k + w.length)) for (let j = 0; j < w.length; j++) hit.add(k + j);
    const nl: Line = [];
    let p = 0;
    for (const [t, c] of l) {
      for (const ch of t) {
        const cls = hit.has(p++) ? 'hit' : c;
        const last = nl[nl.length - 1];
        if (last && last[1] === cls) last[0] += ch;
        else nl.push(cls ? [ch, cls] : [ch]);
      }
    }
    out.push(nl);
  }
  return out;
}
