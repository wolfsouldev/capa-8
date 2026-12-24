import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { q: '¿Qué mira una ACL estándar?', opts: ['Origen y destino', 'Solo la IP de origen', 'El puerto'], a: 1, why: 'Para destino, protocolo o puerto hace falta una extendida.' },
  { q: '¿Qué wildcard abarca la red 10.34.20.0/24?', opts: ['255.255.255.0', '0.0.0.255', '0.0.0.0'], a: 1, why: 'La wildcard es la máscara al revés: 255 − 255 = 0, 255 − 0 = 255.' },
  { q: '¿Qué abarca 10.34.10.0 0.0.0.127?', opts: ['De 10.34.10.0 a 10.34.10.127', 'De 10.34.10.128 a 10.34.10.255', 'Solo 10.34.10.0'], a: 0, why: 'Los 7 últimos bits dan igual (127 = 0111 1111): 128 direcciones desde la .0.' },
  { q: 'host 10.34.99.10 equivale a…', opts: ['10.34.99.10 255.255.255.255', '10.34.99.10 0.0.0.0', '10.34.99.0 0.0.0.255'], a: 1, why: 'Wildcard 0.0.0.0: todos los bits importan, un solo equipo.' },
  { q: 'Una ACL tiene: 10 deny host 10.34.10.140. Está puesta. ¿Qué pasa con 10.34.20.15?', opts: ['Pasa', 'Se tira por el deny implícito', 'Depende del puerto'], a: 1, why: 'Detrás de la última línea siempre hay un deny any.' },
  { q: '10 permit ip any any, 20 deny tcp any host 10.34.30.10 eq 22. ¿Se bloquea el SSH a notas?', opts: ['Sí', 'No: la 10 coincide antes', 'Solo si se aplica en out'], a: 1, why: 'Gana la primera línea que coincide. El deny tiene que ir arriba: 5 deny …' },
  { q: 'Un paquete va de las aulas (Gi0/0) a los servidores (Gi0/2). ¿Qué ACL pueden tirarlo?', opts: ['Gi0/0 in y Gi0/2 out', 'Gi0/0 out y Gi0/2 in', 'Cualquiera de las cuatro'], a: 0, why: 'Entra en el router por Gi0/0 y sale por Gi0/2. Su respuesta, al revés.' },
  { q: 'Una extendida que corta a las aulas el servidor de notas. ¿Dónde se pone, en general?', opts: ['Cerca del origen: Gi0/0 in', 'Cerca del destino: Gi0/2 out', 'En la consola'], a: 0, why: 'Sabe qué cortar exactamente: cuanto antes, menos viaja lo prohibido.' },
  { q: 'Pones en Gi0/0 «ip access-group 151 in», pero la ACL 151 no existe. ¿Qué pasa?', opts: ['Se tira todo', 'Pasa todo', 'El router no lo acepta'], a: 1, why: 'Una ACL que no existe (o vacía) no filtra nada. Un error de número deja la puerta abierta.' },
  { q: '¿Qué hace no access-list 110?', opts: ['Borra la última línea', 'Borra la ACL 110 entera', 'La quita de la interfaz'], a: 1, why: 'Para borrar una línea: ip access-list extended 110 y luego no 20.' },
  { kind: 'many', q: 'Desde las aulas, Moodle no carga: la ida pasa pero no vuelve nada. ¿Qué ACL pueden estar tirando la respuesta? (varias)', opts: ['Gi0/2 in', 'Gi0/0 out', 'Gi0/0 in', 'Gi0/2 out'], a: [0, 1], why: 'La respuesta va de Moodle a las aulas: entra por Gi0/2 y sale por Gi0/0.' },
  { q: '¿Con qué coincide established?', opts: ['Con las conexiones que el router recuerda', 'Con los paquetes TCP que llevan ACK o RST', 'Con todo el TCP'], a: 1, why: 'No hay memoria: es un bit de la cabecera. El primer paquete (SYN) no lo lleva.' },
  { q: 'Para que solo informática abra la consola de R1, ¿qué se usa?', opts: ['ip access-group en todas las interfaces', 'access-class en line vty, con una estándar', 'transport input none'], a: 1, why: 'Y transport input ssh para quitar telnet.' },
  { kind: 'many', q: '¿Qué es cierto de las ACL de un router? (varias)', opts: ['No tienen estado', 'Una interfaz tiene una por sentido', 'Lo que no coincide con nada pasa', 'show access-lists enseña los aciertos'], a: [0, 1, 3], why: 'Lo que no coincide con nada se tira: el deny implícito.' },
  { q: 'Una línea lleva meses con 0 aciertos. ¿Qué es lo más probable?', opts: ['Que el router está roto', 'Que sobra o que otra de arriba coincide antes', 'Que la ACL no existe'], a: 1, why: 'Los contadores dicen qué líneas trabajan.' },
];
