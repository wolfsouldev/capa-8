// Animación de la encapsulación paso a paso.
import { UI, wait, RM } from '../shell/ui.svelte';
import { LY, lev, POS } from './store.svelte';
import { stages, rowY, type Dev, type Msg, type Layer } from '../../engine/layers';

export const DEV_X: Record<Dev, number> = { pc: 135, sw: 395, rt: 605, srv: 865 };
export const Y0 = 112,
  TOTAL = 330,
  CABLE_Y = 480;
/** el sobre se dibuja a la derecha de cada fila para no tapar el nombre de la capa */
export const xOn = (d: Dev) => DEV_X[d] + (d === 'pc' || d === 'srv' ? 52 : 40);
export const yOf = (n: Layer) => rowY(LY.S.model, n, Y0, TOTAL);

let token = 0;
let release: (() => void) | null = null;
export function cancel() {
  token++;
  LY.busy = false;
  LY.waiting = false;
  release?.();
  release = null;
}
export function next() {
  release?.();
  release = null;
}
const go = (x: number, y: number, ms: number) => POS.set({ x, y }, { duration: RM ? 0 : ms / UI.speed });

export async function send(msg: Msg) {
  if (LY.busy) return;
  cancel();
  const my = ++token;
  const alive = () => my === token;
  const st = stages(msg, LY.S.model);
  LY.busy = true;
  LY.log = [];
  LY.S.msg = msg;
  await go(xOn('pc'), yOf(7), 0);
  for (const s of st) {
    if (s.travel) {
      const prev = LY.log[LY.log.length - 1]?.dev ?? 'pc';
      LY.cap = 'Los bits viajan por el cable…';
      await go(DEV_X[prev], CABLE_Y, 350);
      if (!alive()) return;
      await go(DEV_X[s.dev], CABLE_Y, 900);
      if (!alive()) return;
    }
    await go(xOn(s.dev), yOf(s.n), 450);
    if (!alive()) return;
    LY.stage = s;
    LY.cap = s.cap;
    LY.log.push(s);
    if (UI.step) {
      LY.waiting = true;
      await new Promise<void>((r) => (release = r));
      LY.waiting = false;
    } else await wait(1300);
    if (!alive()) return;
  }
  lev.add('sent-' + msg);
  lev.add('sent-' + msg + '-' + LY.S.model);
  if (UI.step) lev.add('stepped');
  LY.busy = false;
}
