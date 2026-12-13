import { describe, it, expect } from 'vitest';
import { rows } from '../src/engine/layers';


describe('pilas', () => {
  it('TCP/IP tiene 5 filas en el dibujo y OSI 7', () => {
    expect(rows('tcpip').map((r) => r.n)).toEqual([7, 4, 3, 2, 1]);
    expect(rows('osi')).toHaveLength(7);
  });
});
