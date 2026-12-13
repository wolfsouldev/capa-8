// Salida del terminal simulado convertida a HTML estático (para las guías), con marcas numeradas.
import { exec, type Line } from '../engine/term/shell';
import { SimNet } from '../engine/term/net';
import { faultSpec, type Fault } from '../engine/layers';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const lineHtml = (l: Line) => l.map(([t, c]) => (c ? `<span class="c-${c}">${esc(t)}</span>` : esc(t))).join('');

export function annotated(cmd: string, fault: Fault = 'none', notes: [string, string][] = []) {
  const net = new SimNet(faultSpec(fault));
  const r = exec(cmd, net);
  const lines = r.chunks.flatMap((c) => c.lines);
  const used = new Set<number>();
  const rows = lines.map((l) => {
    const txt = l.map((s) => s[0]).join('');
    const marks: number[] = [];
    notes.forEach(([m], i) => {
      if (!used.has(i) && txt.includes(m)) {
        used.add(i);
        marks.push(i + 1);
      }
    });
    return `<span class="ln">${lineHtml(l)}${marks.map((n) => `<span class="mk" aria-label="nota ${n}">${n}</span>`).join('')}</span>`;
  });
  const head = `<span class="ln"><span class="c-prompt">${esc(net.s.user)}@${esc(net.s.hostname)}</span><span class="c-mute">:~$ </span>${esc(cmd)}</span>`;
  return { html: [head, ...rows].join(''), found: notes.map((_, i) => used.has(i)) };
}
