import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { q: '¿Cuántos bits tiene una dirección MAC?', opts: ['32', '48', '64', '128'], a: 1, why: '48 bits: seis bytes escritos en hexadecimal, como AA:BB:CC:00:00:12.' },
  { q: '¿Qué dos direcciones van al principio de toda trama Ethernet?', opts: ['IP de origen e IP de destino', 'MAC de destino y MAC de origen', 'Puerto de origen y puerto de destino'], a: 1, why: 'Primero la MAC de destino, después la de origen. Las IP van más adentro, en los datos.' },
  { q: 'PC-A envía una trama a PC-C a través de un hub con cuatro equipos. ¿Quién la recibe físicamente?', opts: ['Solo PC-C', 'PC-C y el hub', 'Todos los equipos conectados al hub'], a: 2, why: 'El hub repite la señal por todos los puertos. Los que no son PC-C la ignoran.' },
  { q: 'Para llenar su tabla, el switch se fija en…', opts: ['La MAC de origen de cada trama que entra', 'La MAC de destino', 'La IP del equipo'], a: 0, why: 'La MAC de origen le dice qué equipo está detrás de ese puerto.' },
  { q: 'Llega una trama unicast cuyo destino no está en la tabla. El switch…', opts: ['La descarta', 'La inunda por todos los puertos menos el de entrada', 'La guarda hasta que el destino aparezca'], a: 1, why: 'Inunda (flooding). Cuando el destino responda, aprenderá en qué puerto está.' },
];
