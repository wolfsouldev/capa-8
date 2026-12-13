import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { q: '¿Cuántos bits tiene una dirección IPv4?', opts: ['8', '32', '48'], a: 1, why: 'Cuatro octetos de 8 bits. Las MAC tienen 48 e IPv6, 128.' },
  { q: 'El octeto <code>10101100</code> en decimal es…', opts: ['172', '168', '196'], a: 0, why: '128 + 32 + 8 + 4 = 172.' },
  { q: '¿Qué máscara corresponde a <code>/26</code>?', opts: ['255.255.255.0', '255.255.255.192', '255.255.255.224'], a: 1, why: '26 unos: tres octetos a 255 y dos bits más en el cuarto, 128 + 64 = 192.' },
  { q: '¿Cuál de estas <b>no</b> es una máscara válida?', opts: ['255.255.240.0', '255.255.255.252', '255.255.0.255'], a: 2, why: 'Los unos de una máscara van seguidos. En 255.255.0.255 hay ceros en medio.' },
  { q: 'Dirección de red de <code>10.20.30.40/16</code>:', opts: ['10.20.0.0', '10.20.30.0', '10.0.0.0'], a: 0, why: 'Con /16 los dos primeros octetos son la red y los otros dos se ponen a 0.' },
  { q: 'Broadcast de <code>192.168.5.130/25</code>:', opts: ['192.168.5.127', '192.168.5.255', '192.168.5.128'], a: 1, why: '/25: bloques de 128. El .130 está en el de 128 a 255: la red es .128 y el broadcast .255.' },
  { q: '¿Cuántos equipos caben en un <code>/28</code>?', opts: ['16', '14', '28'], a: 1, why: 'Quedan 4 bits de host: 2⁴ = 16 direcciones, menos red y broadcast: 14.' },
  { kind: 'many', q: 'Marca las IP <b>privadas</b>.', opts: ['10.45.2.1', '172.33.0.5', '192.168.200.9', '172.18.1.1', '8.8.8.8'], a: [0, 2, 3], why: 'Privadas: 10/8, 172.16 a 172.31 y 192.168/16. La 172.33 y la 8.8.8.8 son públicas.' },
  { q: 'Un PC muestra <code>169.254.21.8</code>. Lo más probable es que…', opts: ['Tenga una IP pública', 'El DHCP no le haya contestado', 'Sea el router'], a: 1, why: 'Es una dirección de enlace local: el equipo se la pone solo cuando el DHCP no responde.' },
  { q: 'PC-A es <code>192.168.1.10/24</code> y quiere hablar con <code>192.168.1.200</code>. ¿Qué hace?', opts: ['Se lo entrega directamente: misma red', 'Lo manda al gateway', 'No puede: son redes distintas'], a: 0, why: 'Con /24 las dos redes son 192.168.1.0: misma red, entrega directa.' },
  { q: 'PC-A es <code>192.168.1.10/25</code>. ¿Está <code>192.168.1.200</code> en su red?', opts: ['Sí', 'No: con /25, su red va de .0 a .127', 'Depende del switch'], a: 1, why: '/25 parte el último octeto en 0 a 127 y 128 a 255. Están en mitades distintas.' },
  { kind: 'order', q: 'Ordena los prefijos de la red más grande a la más pequeña.', opts: ['/8', '/16', '/24', '/26', '/30'], why: 'Cuantos más bits de red, menos quedan para los equipos: /8 tiene 16 millones y /30 solo 2.' },
];
