import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { q: '¿Cuántos bits tiene una dirección IPv4?', opts: ['8', '32', '48'], a: 1, why: 'Cuatro octetos de 8 bits. Las MAC tienen 48 e IPv6, 128.' },
  { q: 'El octeto <code>10101100</code> en decimal es…', opts: ['172', '168', '196'], a: 0, why: '128 + 32 + 8 + 4 = 172.' },
  { q: '¿Qué máscara corresponde a <code>/26</code>?', opts: ['255.255.255.0', '255.255.255.192', '255.255.255.224'], a: 1, why: '26 unos: tres octetos a 255 y dos bits más en el cuarto, 128 + 64 = 192.' },
  { q: '¿Cuál de estas <b>no</b> es una máscara válida?', opts: ['255.255.240.0', '255.255.255.252', '255.255.0.255'], a: 2, why: 'Los unos de una máscara van seguidos. En 255.255.0.255 hay ceros en medio.' },
  { q: 'Dirección de red de <code>10.20.30.40/16</code>:', opts: ['10.20.0.0', '10.20.30.0', '10.0.0.0'], a: 0, why: 'Con /16 los dos primeros octetos son la red y los otros dos se ponen a 0.' },
  { q: 'Broadcast de <code>192.168.5.130/25</code>:', opts: ['192.168.5.127', '192.168.5.255', '192.168.5.128'], a: 1, why: '/25: bloques de 128. El .130 está en el de 128 a 255: la red es .128 y el broadcast .255.' },
];
