// Estado de interfaz del laboratorio de VLAN (selección, resaltado, animación).
import { V, ev, simulate, entryOf, uOf, tOf, fmt, pn, isU, type SimResult } from '../../modules/vlan/engine.svelte';
import { vcolor as color } from '../../kit/diagram';
import { UI, toast, move, wait, RM } from '../shell/ui.svelte';

export const VS = $state({
  sel: 1 as number,
  src: null as number | null,
  hl: null as number | null,
  busy: false,
  tab: 'vc' as 'vc' | 'pc',
  res: null as SimResult | null,
  at: '',
  cap: { n: 'i', t: '' },
  wait: false,
  mark: {} as Record<number, 'ok' | 'bad' | 'warn'>,
  modal: null as null | { k: 'vlan'; vid: number | null } | { k: 'details'; port: number } | { k: 'ask'; title: string; text: string; ok: () => void },
});

export const GREY = '#9aa1ab';
export { color };

export const firstDev = () => {
  const k = Object.keys(V.S.dev).map(Number).sort((a, b) => a - b);
  return k.length ? k[0] : null;
};
export function resetUi() {
  cancel();
  VS.sel = firstDev() || 1;
  VS.src = firstDev();
  VS.hl = null;
  VS.res = null;
  VS.mark = {};
  VS.modal = null;
  VS.cap = { n: 'i', t: '' };
}
export function changed(cfg = true) {
  if (cfg) V.S.dirty = true;
}

// ---------- geometría del escenario (viewBox 1000 x 450) ----------
export const N = 28;
export const PX = (p: number) => (p <= 24 ? 150 + Math.floor((p - 1) / 2) * 50 : 790 + Math.floor((p - 25) / 2) * 50);
export const up = (p: number) => p % 2 === 1;
export const PY = (p: number) => (up(p) ? 282 : 326);
export const BP = 304,
  CT = 28,
  CB = 420,
  CH_ = 72;
export const edgeY = (p: number) => (up(p) ? PY(p) - 12 : PY(p) + 12);
export const pcen = (p: number) => ({ x: PX(p), y: PY(p) });
export function layoutRow(des: number[]) {
  const n = des.length;
  if (!n) return { w: 0, xs: [] as number[] };
  const G = 10,
    L = 24,
    R = 976,
    w = Math.min(196, (R - L - (n - 1) * G) / n),
    xs = des.slice();
  for (let i = 0; i < n; i++) {
    const mn = i ? xs[i - 1] + w + G : L + w / 2;
    if (xs[i] < mn) xs[i] = mn;
  }
  for (let i = n - 1; i >= 0; i--) {
    const mx = i < n - 1 ? xs[i + 1] - w - G : R - w / 2;
    if (xs[i] > mx) xs[i] = mx;
  }
  return { w, xs };
}
/** Recorrido del cable de cada puerto con equipo (lo calcula el escenario al dibujar). */
export const CAB: Record<number, { x: number; y: number }[]> = {};

// ---------- animación ----------
let runTok = 0;
let capRes: (() => void) | null = null;
const NS = 'http://www.w3.org/2000/svg';
const pk = () => document.getElementById('pk-vlan') as SVGGElement | null;

export function cancel() {
  runTok++;
  VS.busy = false;
  VS.wait = false;
  if (capRes) {
    capRes();
    capRes = null;
  }
  const l = pk();
  if (l) l.innerHTML = '';
}
export function nextBeat() {
  if (capRes) {
    const r = capRes;
    capRes = null;
    r();
  }
}
async function beat(n: string | number, html: string, ms: number) {
  VS.cap = { n: String(n), t: html };
  if (UI.step && !RM) {
    VS.wait = true;
    await new Promise<void>((r) => (capRes = r));
    VS.wait = false;
  } else await wait(ms);
}
function pkt() {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pkt');
  g.innerHTML = `<g class="tagp off"><path class="tg" d="M-13 -7 h-19 a3 3 0 0 0 -3 3 v8 a3 3 0 0 0 3 3 h19 z"/><text class="tgt" x="-23" y="3" text-anchor="middle"></text></g><rect class="body" x="-13" y="-9" width="26" height="18" rx="4"/><path class="flap" d="M-11 -7 L0 1 L11 -7"/><g class="lb"><rect class="lbg" x="-38" y="13" width="76" height="16" rx="8"/><text class="lt" y="24.5" text-anchor="middle"></text></g>`;
  pk()?.appendChild(g);
  return g;
}
function setPkt(g: SVGGElement, o: { col?: string; label?: string; tag?: number | null }) {
  if (o.col) g.querySelector('.body')!.setAttribute('fill', o.col);
  if (o.label != null) g.querySelector('.lt')!.textContent = o.label;
  if (o.tag !== undefined) {
    const t = g.querySelector('.tagp')!;
    if (o.tag == null) t.classList.add('off');
    else {
      t.querySelector('.tg')!.setAttribute('fill', color(o.tag));
      t.querySelector('.tgt')!.textContent = String(o.tag);
      t.classList.remove('off');
    }
  }
}
function dropTag(g: SVGGElement) {
  const t = g.querySelector('.tagp') as SVGGElement,
    c = document.createElementNS(NS, 'g');
  c.setAttribute('transform', g.getAttribute('transform') || '');
  const k = t.cloneNode(true) as SVGGElement;
  k.classList.remove('off');
  k.style.transition = 'none';
  k.classList.add('fall');
  c.appendChild(k);
  pk()?.appendChild(c);
  setTimeout(() => c.remove(), 1100);
  t.style.transition = 'none';
  t.classList.add('off');
  requestAnimationFrame(() => (t.style.transition = ''));
}
function burst(x: number, y: number, k: string) {
  const c = document.createElementNS(NS, 'circle');
  c.setAttribute('cx', String(x));
  c.setAttribute('cy', String(y));
  c.setAttribute('r', '8');
  c.setAttribute('class', 'burst ' + k);
  pk()?.appendChild(c);
  setTimeout(() => c.remove(), 900);
}
function xmark(x: number, y: number) {
  const g = document.createElementNS(NS, 'path');
  g.setAttribute('d', `M${x - 8} ${y - 8}L${x + 8} ${y + 8}M${x + 8} ${y - 8}L${x - 8} ${y + 8}`);
  g.setAttribute('class', 'xm');
  pk()?.appendChild(g);
}
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export async function send(src: number, tag: number | null) {
  if (VS.busy || !V.S.dev[src]) return;
  if (UI.view !== 'lab') {
    UI.view = 'lab';
    ev.add('stage-lab');
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }
  cancel();
  VS.busy = true;
  const tok = runTok,
    live = () => tok === runTok;
  VS.mark = {};
  const S = V.S,
    d0 = S.dev[src];
  const r = simulate(src, tag),
    entry = entryOf(r);
  VS.res = r;
  VS.at = new Date().toLocaleTimeString('es-ES');
  try {
    const g = pkt();
    setPkt(g, { col: tag == null ? GREY : color(tag), tag, label: tag == null ? 'sin etiqueta' : 'VID ' + tag });
    VS.cap = { n: '1', t: `<b>${esc(d0.name)}</b> envía un broadcast ${tag == null ? '<b>sin etiqueta</b>' : `con etiqueta <b>VID ${tag}</b>`} hacia ${pn(src)}.` };
    await move(g, (CAB[src] || [pcen(src)]).concat([pcen(src)]), 800, live);
    if (!live()) return;
    if (r.drop) {
      burst(PX(src), PY(src), 'bad');
      xmark(PX(src), PY(src));
      g.classList.add('dead');
      setPkt(g, { label: 'descartada' });
      VS.mark = { [src]: 'bad' };
      await beat('✕', `<b>Descartada en la entrada.</b> ${esc(r.why)}`, 0);
      return;
    }
    burst(PX(src), PY(src), 'in');
    if (tag == null) {
      await wait(200);
      setPkt(g, { col: color(r.vid), tag: r.vid, label: 'VLAN ' + r.vid });
      await beat(2, `Entra <b>sin etiqueta</b>, así que el switch usa el <b>PVID ${r.vid}</b> de ${pn(src)}: dentro del switch es tráfico de la <b>VLAN ${r.vid}</b>.`, 1100);
    } else {
      setPkt(g, { col: color(r.vid), label: 'VLAN ' + r.vid });
      await beat(2, `Trae la etiqueta <b>VID ${tag}</b>: es de la VLAN ${tag}. ${S.ports[src]!.ing ? 'El puerto es miembro, así que pasa el filtro de entrada.' : ''}`, 1000);
    }
    if (!live()) return;
    const X = S.vlans[r.vid!];
    const outs = X.u.concat(X.t).filter((p) => p !== src);
    VS.hl = r.vid;
    await beat(3, `Miembros de la <b>VLAN ${r.vid}</b> (${esc(X.name)}): ${outs.length ? fmt(outs) : 'ningún otro puerto'}. Solo puede salir por ahí.`, 1100);
    if (!live()) return;
    await move(g, [pcen(src), { x: PX(src), y: BP }], 260, live);
    g.remove();
    if (!live()) return;
    if (!r.del.length) {
      VS.cap = { n: '!', t: 'No hay más puertos en esa VLAN: la trama muere dentro del switch.' };
      return;
    }
    r.del.filter((d) => !d.dev).forEach((d) => burst(PX(d.port), PY(d.port), 'in'));
    const qs = r.del.filter((d) => d.dev).map((d) => {
      const q = pkt();
      setPkt(q, { col: color(r.vid), tag: r.vid, label: 'VLAN ' + r.vid });
      (q.querySelector('.tagp') as SVGGElement).style.transition = 'none';
      return { d, q };
    });
    await Promise.all(qs.map(({ d, q }) => move(q, [{ x: PX(src), y: BP }, { x: PX(d.port), y: BP }, pcen(d.port), { x: PX(d.port), y: edgeY(d.port) }], 900, live)));
    if (!live()) return;
    qs.forEach(({ d, q }) => {
      (q.querySelector('.tagp') as SVGGElement).style.transition = '';
      burst(PX(d.port), PY(d.port), 'in');
      if (d.mode === 'untagged') {
        dropTag(q);
        setPkt(q, { label: 'sin etiqueta' });
      } else setPkt(q, { label: 'VID ' + r.vid });
    });
    const uP = r.del.filter((d) => d.dev && d.mode === 'untagged').map((d) => d.port),
      tP = r.del.filter((d) => d.dev && d.mode === 'tagged').map((d) => d.port);
    await beat(
      4,
      `${uP.length ? `Por ${fmt(uP)} sale <b>sin etiqueta</b>: es Untagged, el switch se la quita. ` : ''}${tP.length ? `Por ${fmt(tP)} sale <b>con VID ${r.vid}</b>: es Tagged, la etiqueta se queda.` : ''}${!uP.length && !tP.length ? 'Sale por puertos de la VLAN, pero en ninguno hay un equipo conectado.' : ''}`,
      1100,
    );
    if (!live()) return;
    await Promise.all(
      qs.map(async ({ d, q }) => {
        await move(q, CAB[d.port] ? CAB[d.port].slice().reverse() : [pcen(d.port)], 650, live);
        if (!live()) return;
        VS.mark = { ...VS.mark, [d.port]: d.ok ? (d.mix ? 'warn' : 'ok') : 'bad' };
        if (!up(d.port)) q.querySelector('.lb')!.setAttribute('transform', 'translate(0,-44)');
        if (d.ok && !d.mix) {
          q.style.transition = 'opacity .6s';
          q.style.opacity = '0';
        } else if (d.ok) setPkt(q, { label: '¡mezclada!' });
        else {
          q.classList.add('dead');
          setPkt(q, { label: 'descartada' });
        }
      }),
    );
    if (!live()) return;
    const nm = (a: typeof r.del) => a.map((d) => esc(d.dev ? d.dev.name : pn(d.port))).join(', ');
    const okL = r.del.filter((d) => d.dev && d.ok && !d.mix),
      mxL = r.del.filter((d) => d.dev && d.mix),
      bdL = r.del.filter((d) => d.dev && !d.ok);
    VS.cap = {
      n: '✓',
      t: `<b>Resultado:</b> ${okL.length ? `le llega a ${nm(okL)}. ` : 'no le llega a nadie. '}${mxL.length ? `<span style="color:#8a6a1c">Mezclada en ${nm(mxL)}.</span> ` : ''}${bdL.length ? `<span style="color:#9b2f28">Descartada por ${nm(bdL)}.</span>` : ''}`,
    };
  } finally {
    if (live()) {
      VS.busy = false;
      V.hist.push(entry);
      ev.add('sent');
    }
  }
}
export { toast, uOf, tOf, isU };
