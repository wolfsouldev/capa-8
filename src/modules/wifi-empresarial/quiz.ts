import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { q: '¿Qué señal hace falta, más o menos, para una videollamada sin cortes?', opts: ['−90 dBm', '−67 dBm o mejor', '0 dBm'], a: 1, why: 'Por debajo empiezan los errores. A −80 apenas se conecta.' },
  { q: 'Hay tres AP en 2,4 GHz que se oyen entre sí. ¿Qué canales les pones?', opts: ['1, 6 y 11', '1, 3 y 5', 'Los tres en el 6'], a: 0, why: 'Son los tres que no se tocan.' },
  { q: 'Tu vecino está en el canal 6 y no se va. ¿Cuál es la peor elección?', opts: ['Ponerte también en el 6', 'Ponerte en el 8', 'Ponerte en el 1'], a: 1, why: 'En el 6 hacéis cola. En el 8 os estropeáis sin poder poneros de acuerdo.' },
  { q: 'Subes la potencia de un AP al máximo para llegar a una sala lejana. ¿Qué pasa?', opts: ['Todo va mejor', 'El móvil lo oye bien, y el AP sigue sin oír al móvil'], a: 1, why: 'La conversación es de dos, y el móvil no puede gritar.' },
  { kind: 'many', q: '¿Qué ventajas tiene 5 GHz sobre 2,4 GHz? (varias)', opts: ['Más canales libres', 'Más velocidad', 'Atraviesa mejor las paredes', 'Menos vecinos'], a: [0, 1, 3], why: 'Las paredes las lleva peor: por eso los AP van más juntos.' },
  { q: 'En una oficina con 30 AP, ¿qué ancho de canal pones en 5 GHz?', opts: ['80 o 160 MHz', '20 o 40 MHz'], a: 1, why: 'Con canales anchos no hay suficientes, y los AP acaban haciendo cola.' },
  { q: 'Creas una red de visitas en la VLAN 40. ¿Qué hay que tocar en el switch?', opts: ['Nada', 'Dejar pasar la 40 en el trunk de cada AP', 'Poner el puerto del AP en modo acceso, VLAN 40'], a: 1, why: 'Por ese cable van varias VLAN. Si falta una, sus clientes no tienen DHCP.' },
  { q: 'Un portátil se conecta a la Wi-Fi y tiene la dirección 169.254.12.7. ¿Qué descartas ya?', opts: ['La señal y la contraseña', 'El trunk del AP', 'El servidor DHCP'], a: 0, why: 'Ya está dentro. Lo que falta es que alguien le dé una dirección.' },
  { q: 'En una red WPA2 con la clave en la pared, ¿quién puede leer lo tuyo que no va por https?', opts: ['Nadie', 'Quien sepa la clave y te haya visto conectar', 'Solo el administrador'], a: 1, why: 'Con la clave y el saludo se calcula tu clave. WPA3 lo evita.' },
  { q: 'En 802.1X, ¿quién decide si un usuario vale?', opts: ['El AP', 'El servidor RADIUS', 'El switch'], a: 1, why: 'El AP solo es el portero: pregunta y obedece.' },
  { q: 'RADIUS no contesta nada a un AP nuevo. ¿Qué miras?', opts: ['La contraseña del usuario', 'Que el AP esté en la lista de clientes, y que el secreto sea el mismo'], a: 1, why: 'Si la contraseña estuviera mal, contestaría que no.' },
  { kind: 'many', q: '¿Qué te da «Enterprise» que no te da una clave para todos? (varias)', opts: ['Saber quién se conecta', 'Quitar a una persona sin cambiar nada a las demás', 'Más alcance', 'Mandar a cada uno a su VLAN'], a: [0, 1, 3], why: 'El alcance es cosa de la radio.' },
  { q: 'Alguien pone un AP con el nombre de tu red Enterprise. ¿Qué protege a tus usuarios?', opts: ['Que el nombre sea raro', 'Que sus aparatos comprueben el certificado del servidor', 'Esconder el SSID'], a: 1, why: 'El nombre se copia en un segundo. El certificado, no.' },
  { q: 'Las llamadas se cortan medio segundo al cambiar de AP en una red Enterprise. ¿Qué activas?', opts: ['802.11r', 'Más potencia', '80 MHz'], a: 0, why: 'Evita preguntar otra vez a RADIUS en cada salto.' },
  { q: '¿Dónde pones los AP de un pasillo con aulas a los lados?', opts: ['En fila, en el pasillo', 'Dentro de las aulas, en zigzag'], a: 1, why: 'Donde está la gente, y con paredes entre AP para que no se oigan.' },
];
