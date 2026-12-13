import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { q: '¿Cuántos bits tiene una dirección MAC?', opts: ['32', '48', '64', '128'], a: 1, why: '48 bits: seis bytes escritos en hexadecimal, como AA:BB:CC:00:00:12.' },
  { q: '¿Qué dos direcciones van al principio de toda trama Ethernet?', opts: ['IP de origen e IP de destino', 'MAC de destino y MAC de origen', 'Puerto de origen y puerto de destino'], a: 1, why: 'Primero la MAC de destino, después la de origen. Las IP van más adentro, en los datos.' },
  { q: 'PC-A envía una trama a PC-C a través de un hub con cuatro equipos. ¿Quién la recibe físicamente?', opts: ['Solo PC-C', 'PC-C y el hub', 'Todos los equipos conectados al hub'], a: 2, why: 'El hub repite la señal por todos los puertos. Los que no son PC-C la ignoran.' },
  { q: 'Para llenar su tabla, el switch se fija en…', opts: ['La MAC de origen de cada trama que entra', 'La MAC de destino', 'La IP del equipo'], a: 0, why: 'La MAC de origen le dice qué equipo está detrás de ese puerto.' },
  { q: 'Llega una trama unicast cuyo destino no está en la tabla. El switch…', opts: ['La descarta', 'La inunda por todos los puertos menos el de entrada', 'La guarda hasta que el destino aparezca'], a: 1, why: 'Inunda (flooding). Cuando el destino responda, aprenderá en qué puerto está.' },
  { kind: 'order', q: 'Ordena lo que hace un switch con cada trama que recibe.', opts: ['Apunta la MAC de origen y el puerto de entrada', 'Busca la MAC de destino en su tabla', 'Si la encuentra, la envía solo por ese puerto; si no, la inunda'], why: 'Aprender, buscar y reenviar (o inundar).' },
  { q: '¿Qué dirección de destino tiene un broadcast?', opts: ['00:00:00:00:00:00', 'FF:FF:FF:FF:FF:FF', 'La del switch'], a: 1, why: 'Todo unos: FF:FF:FF:FF:FF:FF significa «para todos».' },
  { kind: 'many', q: 'Marca lo que es cierto sobre un switch sin VLAN.', opts: ['Cada puerto es un dominio de colisión distinto', 'Todos sus puertos están en el mismo dominio de broadcast', 'Los broadcast no salen de su puerto de entrada', 'Aprende las MAC él solo'], a: [0, 1, 3], why: 'El switch separa colisiones, pero no el broadcast (eso lo hacen las VLAN o un router). Y aprende solo.' },
  { q: 'Por defecto, ¿cuánto tarda en caducar una entrada de la tabla MAC sin tráfico?', opts: ['5 segundos', 'Unos 300 segundos', 'Nunca caduca'], a: 1, why: 'El aging time típico es de 300 s.' },
  { q: 'En la tabla de un switch, el puerto que va a otro switch tiene…', opts: ['Ninguna MAC', 'Una sola MAC: la del otro switch', 'Muchas MAC: las de todos los equipos que hay detrás'], a: 2, why: 'Todos los equipos del otro switch llegan por ese puerto, así que ahí se aprenden muchas MAC.' },
];
