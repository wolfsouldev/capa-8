// Modelo por capas (módulo 3): encapsulación, PDU, clasificación y averías por capa. TS puro.

export type Layer = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type Model = 'tcpip' | 'osi';
export type Msg = 'web' | 'dns' | 'ping';
export type HdrId = 'eth' | 'ip' | 'tcp' | 'udp' | 'icmp' | 'http' | 'dns' | 'fcs';

export interface Hdr {
  id: HdrId;
  layer: Layer;
  name: string;
  short: string;
  fields: [string, string][];
}
export interface Row {
  n: Layer;
  name: string;
  y: number;
  h: number;
}

export const LAYER_NAME: Record<Layer, string> = { 1: 'Física', 2: 'Enlace', 3: 'Red', 4: 'Transporte', 5: 'Sesión', 6: 'Presentación', 7: 'Aplicación' };
export const PDU_NAME: Record<number, string> = { 7: 'datos', 6: 'datos', 5: 'datos', 4: 'segmento', 3: 'paquete', 2: 'trama', 1: 'bits' };
