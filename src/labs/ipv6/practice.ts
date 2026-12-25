// Los ejercicios de la vista Dirección: siempre los mismos, en el mismo orden, de menos a más.
import { fmt6, full6, kind6, lean6, p6, read6, type Kind6 } from '../../engine/ip6';
import type { ExK } from './store.svelte';

export const BANK: Record<ExK, string[]> = {
  corta: ['2001:db8::1', 'fe80::1', '2001:db8:34:10::20', '2001:db8:a:0:0:b::1', '::1', '2001:db8:0:1:0:0:0:53', 'ff02::1:ff00:20', '2001:db8:0:a0:b00:c:d:e0', 'fd34:0:0:7::8'],
  larga: ['2001:db8::1', 'fe80::a', '2001:db8:34:10::20', 'ff02::1', '::1', '2001:db8:0:1::53', 'fd34:db8::7:0:1'],
  tipo: ['fe80::5054:ff:fe12:3410', '2001:db8:34:10::1', 'ff02::1', 'fd34:db8:34:10::1', '::1', '2a00:1450:4003::200e', 'ff02::1:ff00:53', 'fdaa::9', 'fe80::1', '2606:4700::1111'],
};
export const question = (k: ExK, i: number) => {
  const a = p6(BANK[k][i % BANK[k].length])!;
  return k === 'corta' ? (i % 2 ? lean6(a) : full6(a)) : fmt6(a);
};
export const CHOICES: Kind6[] = ['gua', 'll', 'ula', 'mc', 'loop'];
/** comprueba la respuesta y explica el fallo */
export function grade(k: ExK, i: number, ans: string): { ok: boolean; msg: string } {
  const want = p6(BANK[k][i % BANK[k].length])!;
  if (k === 'tipo') return kind6(fmt6(want)) === ans ? { ok: true, msg: 'Eso es.' } : { ok: false, msg: 'Mira cómo empieza: 2 o 3, global; fe80, de enlace; fc o fd, local única; ff, multicast.' };
  const r = read6(ans);
  if (r.b === null) return { ok: false, msg: r.err };
  if (r.b !== want) return { ok: false, msg: 'Es una dirección válida, pero otra distinta. Cuenta los grupos.' };
  const t = ans.trim().toLowerCase();
  if (k === 'larga') return t === full6(want) ? { ok: true, msg: 'Los ocho grupos, con sus cuatro cifras.' } : { ok: false, msg: 'Es la misma, pero no está entera: ocho grupos de cuatro cifras, ceros incluidos.' };
  if (t === fmt6(want)) return { ok: true, msg: 'Más corta no se puede.' };
  if (/(^|:)0[0-9a-f]/.test(t)) return { ok: false, msg: 'Es la misma, pero le quedan ceros a la izquierda en algún grupo.' };
  if (!t.includes('::')) return { ok: false, msg: 'Es la misma, pero hay grupos a cero seguidos: caben en un «::».' };
  return { ok: false, msg: 'Es la misma, pero el «::» va en la racha de ceros más larga (y si empatan, en la primera).' };
}
