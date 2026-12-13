import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { kind: 'order', q: 'Ordena las capas de OSI de abajo (1) arriba (7).', opts: ['Física', 'Enlace', 'Red', 'Transporte', 'Sesión', 'Presentación', 'Aplicación'], why: 'Física, enlace, red, transporte, sesión, presentación y aplicación. «Fíjate En Raúl, Toma Sopa Para Adelgazar».' },
  { q: '¿Cuántas capas tiene el modelo TCP/IP?', opts: ['4', '5', '7'], a: 0, why: 'Aplicación, transporte, Internet y acceso a la red. El modelo de 5 capas es un híbrido que se usa para enseñar.' },
  { q: '¿Cómo se llama la PDU de la capa de red?', opts: ['Trama', 'Paquete', 'Segmento'], a: 1, why: 'Datos, segmento, paquete, trama, bits. La de red es el paquete.' },
  { q: 'Un switch normal decide por dónde reenviar mirando…', opts: ['La dirección IP destino', 'La dirección MAC destino', 'El nombre del equipo'], a: 1, why: 'Es un aparato de capa 2: solo lee la cabecera Ethernet.' },
  { q: 'Tu PC envía un paquete a un servidor de otra red. ¿Qué MAC destino pone en la trama?', opts: ['La del servidor', 'La del gateway (router)', 'La de broadcast'], a: 1, why: 'El PC no conoce la MAC de un equipo de otra red. Entrega la trama al router, que pone una nueva en el siguiente tramo.' },
  { kind: 'many', q: 'Marca lo que cambia cuando un paquete atraviesa un router.', opts: ['MAC de origen', 'MAC de destino', 'IP de destino', 'TTL'], a: [0, 1, 3], why: 'El router crea una trama nueva (MAC nuevas) y resta 1 al TTL. Las IP no cambian (salvo NAT).' },
  { q: '¿En qué capa trabajan TCP y UDP?', opts: ['Red', 'Transporte', 'Aplicación'], a: 1, why: 'Transporte: llevan los datos de programa a programa usando puertos.' },
  { q: 'ping a 192.168.10.10 funciona, pero ping intranet dice «Temporary failure in name resolution». ¿Qué falla?', opts: ['El cable', 'La IP del PC', 'El DNS'], a: 2, why: 'Por IP llega: capas 1 a 3 bien. Falla la traducción del nombre, que es DNS (aplicación).' },
  { q: '<code>ip link</code> enseña <code>NO-CARRIER</code>. ¿Qué capa falla?', opts: ['Física', 'Red', 'Aplicación'], a: 0, why: 'No hay señal en el cable: capa 1.' },
  { q: 'ping a la intranet funciona y <code>nc -zv intranet 80</code> da «timed out». ¿Dónde miras?', opts: ['El cable', 'Un firewall o el servicio en el puerto 80', 'La tabla MAC del switch'], a: 1, why: 'Capas 1 a 3 bien (hay ping). Falla el puerto: capa 4, normalmente un firewall o el servicio parado.' },
  { kind: 'order', q: 'Ordena cómo sale una trama web por el cable, de la primera pieza a la última.', opts: ['Cabecera Ethernet', 'Cabecera IP', 'Cabecera TCP', 'Datos HTTP', 'Cola FCS'], why: 'Cada capa pone su cabecera delante; la FCS va al final.' },
  { q: 'En la jerga, un «error de capa 8» es…', opts: ['Un fallo del cable', 'Un fallo de la persona usuaria o de quien configura', 'Un error del DNS'], a: 1, why: 'Capa 8 es la persona. Una broma con mucho de verdad: la mayoría de las caídas son de configuración.' },
];
