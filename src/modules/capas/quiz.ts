import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { kind: 'order', q: 'Ordena las capas de OSI de abajo (1) arriba (7).', opts: ['Física', 'Enlace', 'Red', 'Transporte', 'Sesión', 'Presentación', 'Aplicación'], why: 'Física, enlace, red, transporte, sesión, presentación y aplicación. «Fíjate En Raúl, Toma Sopa Para Adelgazar».' },
  { q: '¿Cuántas capas tiene el modelo TCP/IP?', opts: ['4', '5', '7'], a: 0, why: 'Aplicación, transporte, Internet y acceso a la red. El modelo de 5 capas es un híbrido que se usa para enseñar.' },
  { q: '¿Cómo se llama la PDU de la capa de red?', opts: ['Trama', 'Paquete', 'Segmento'], a: 1, why: 'Datos, segmento, paquete, trama, bits. La de red es el paquete.' },
  { q: 'Un switch normal decide por dónde reenviar mirando…', opts: ['La dirección IP destino', 'La dirección MAC destino', 'El nombre del equipo'], a: 1, why: 'Es un aparato de capa 2: solo lee la cabecera Ethernet.' },
  { q: 'Tu PC envía un paquete a un servidor de otra red. ¿Qué MAC destino pone en la trama?', opts: ['La del servidor', 'La del gateway (router)', 'La de broadcast'], a: 1, why: 'El PC no conoce la MAC de un equipo de otra red. Entrega la trama al router, que pone una nueva en el siguiente tramo.' },
  { kind: 'many', q: 'Marca lo que cambia cuando un paquete atraviesa un router.', opts: ['MAC de origen', 'MAC de destino', 'IP de destino', 'TTL'], a: [0, 1, 3], why: 'El router crea una trama nueva (MAC nuevas) y resta 1 al TTL. Las IP no cambian (salvo NAT).' },
];
