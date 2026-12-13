import { describe, it, expect } from 'vitest';
import { CMDS } from '../src/data/commands';
import { annotated } from '../src/kit/termhtml';
import { exec } from '../src/engine/term/shell';
import { SimNet } from '../src/engine/term/net';
import { faultSpec } from '../src/engine/layers';

describe('guías de comandos', () => {
  for (const c of CMDS) {
    it(`${c.id}: cada nota aparece en la salida de «${c.demo}»`, () => {
      const out = annotated(c.demo, c.demoFault, c.notes);
      const missing = c.notes.filter((_, i) => !out.found[i]).map(([m]) => m);
      expect(missing).toEqual([]);
    });
    it(`${c.id}: las órdenes sugeridas se entienden`, () => {
      for (const t of c.tryCmds) {
        const r = exec(t, new SimNet(faultSpec('none')));
        const txt = r.chunks.flatMap((k) => k.lines).map((l) => l.map((s) => s[0]).join('')).join('\n');
        expect(txt, t).not.toMatch(/command not found|orden no encontrada|no la conoce/i);
      }
    });
  }
  it('los ids son únicos', () => expect(new Set(CMDS.map((c) => c.id)).size).toBe(CMDS.length));
});
