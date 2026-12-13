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

/** filas de la pila según el modelo, entre y0 y y0 + alto */
export function rows(model: Model, y0 = 130, total = 300): Row[] {
  const ns: Layer[] = model === 'osi' ? [7, 6, 5, 4, 3, 2, 1] : [7, 4, 3, 2, 1];
  const h = total / ns.length;
  return ns.map((n, i) => ({ n, name: model === 'tcpip' && n === 3 ? 'Internet' : LAYER_NAME[n], y: y0 + i * h, h }));
}
export const rowY = (model: Model, n: Layer, y0 = 130, total = 300) => {
  const r = rows(model, y0, total).find((x) => x.n === n);
  return r ? r.y + r.h / 2 : y0 + total;
};

// direcciones del escenario de encapsulación
export const ADDR = {
  pc: { ip: '192.168.10.23', mac: '52:54:00:3a:1c:07' },
  rtIn: { ip: '192.168.10.1', mac: 'c4:ad:34:10:00:01' },
  rtOut: { ip: '10.0.20.1', mac: 'c4:ad:34:20:00:01' },
  srv: { ip: '10.0.20.80', mac: '52:54:00:aa:20:80' },
};

const H = {
  http: (): Hdr => ({ id: 'http', layer: 7, name: 'Datos HTTP', short: 'HTTP', fields: [['Petición', 'GET / HTTP/1.1'], ['Host', 'intranet.campus.lab']] }),
  dns: (): Hdr => ({ id: 'dns', layer: 7, name: 'Consulta DNS', short: 'DNS', fields: [['Pregunta', 'intranet.campus.lab'], ['Tipo', 'A (dirección IPv4)']] }),
  tcp: (): Hdr => ({ id: 'tcp', layer: 4, name: 'Cabecera TCP', short: 'TCP', fields: [['Puerto origen', '51514'], ['Puerto destino', '80 (http)'], ['Nº de secuencia', '1']] }),
  udp: (): Hdr => ({ id: 'udp', layer: 4, name: 'Cabecera UDP', short: 'UDP', fields: [['Puerto origen', '40112'], ['Puerto destino', '53 (dns)']] }),
  icmp: (): Hdr => ({ id: 'icmp', layer: 3, name: 'Mensaje ICMP', short: 'ICMP', fields: [['Tipo', '8 (echo request)'], ['Secuencia', '1']] }),
  ip: (proto: string, ttl: number): Hdr => ({ id: 'ip', layer: 3, name: 'Cabecera IP', short: 'IP', fields: [['IP origen', ADDR.pc.ip], ['IP destino', ADDR.srv.ip], ['TTL', String(ttl)], ['Protocolo', proto]] }),
  eth: (src: string, dst: string): Hdr => ({ id: 'eth', layer: 2, name: 'Cabecera Ethernet', short: 'ETH', fields: [['MAC destino', dst], ['MAC origen', src], ['Tipo', '0x0800 (IPv4)']] }),
  fcs: (): Hdr => ({ id: 'fcs', layer: 2, name: 'Cola FCS', short: 'FCS', fields: [['CRC-32', '0x3fa1c29e']] }),
};

export const PROTO: Record<Msg, string> = { web: '6 (TCP)', dns: '17 (UDP)', ping: '1 (ICMP)' };
export const SRV_NAME: Record<Msg, string> = { web: 'Servidor web', dns: 'Servidor DNS', ping: 'Servidor' };
export const MSG_NAME: Record<Msg, string> = { web: 'Página web (HTTP)', dns: 'Consulta DNS', ping: 'Ping (ICMP)' };
