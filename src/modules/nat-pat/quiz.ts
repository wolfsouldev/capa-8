import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { q: 'Un PC con 10.34.10.11 abre una web sin NAT. ¿Qué pasa?', opts: ['Funciona', 'La petición llega, pero la respuesta a la IP privada se pierde', 'No sale del PC'], a: 1, why: 'Los routers miran el destino (público) y lo llevan. La respuesta va a una privada que Internet no enruta.' },
  { kind: 'many', q: '¿Cuáles son privadas? (varias)', opts: ['10.200.1.1', '172.20.0.5', '172.40.0.5', '192.168.50.1'], a: [0, 1, 3], why: '172.16.0.0/12 va de 172.16 a 172.31. La 172.40 es pública.' },
  { q: 'Falta <code>ip nat outside</code> en la interfaz del ISP. ¿Qué hace el router?', opts: ['Traduce igual', 'No traduce nada, y no avisa', 'Traduce solo la ida'], a: 1, why: 'Solo traduce entre una inside y una outside. Lo ves en show ip nat statistics.' },
  { q: 'En la tabla, ¿qué es el <b>inside global</b> de PC-1?', opts: ['10.34.10.11', '198.51.100.2 (y el puerto)', '203.0.113.80'], a: 1, why: 'Inside: es de dentro. Global: como se ve desde fuera.' },
  { q: 'Un pool de 3 IP sin overload y 10 PC. ¿Cuántos navegan a la vez?', opts: ['10', '3', '1'], a: 1, why: 'Sin overload, una IP pública por equipo.' },
  { q: '¿Qué añade <code>overload</code>?', opts: ['Más velocidad', 'Traducir también el puerto, para que muchos compartan una IP', 'Más IP en el pool'], a: 1, why: 'Es PAT: el puerto distingue a cada conexión.' },
  { q: 'Dos PC salen a la vez desde el puerto 50000 con PAT. ¿Qué ve la web?', opts: ['Dos conexiones desde 198.51.100.2:50000', 'Dos conexiones desde 198.51.100.2, con puertos distintos', 'Una sola conexión'], a: 1, why: 'El router le cambia el puerto al segundo.' },
  { q: '¿Qué wildcard hay que poner para todo 10.34.0.0/16?', opts: ['255.255.0.0', '0.0.255.255', '0.0.0.255'], a: 1, why: 'La máscara al revés: 0 lo que tiene que coincidir, 255 lo que da igual.' },
  { q: 'Moodle no está en la ACL del NAT. ¿Qué le pasa al salir?', opts: ['Se bloquea', 'Sale sin traducir y no recibe respuesta', 'Usa el estático de otro'], a: 1, why: 'La ACL del NAT solo elige a quién traducir. No filtra.' },
  { q: '¿Por qué una consulta DNS deja una fila en la tabla durante 5 minutos?', opts: ['Porque DNS es lento', 'Porque UDP no avisa de que ha terminado', 'Por seguridad'], a: 1, why: 'Sin conexión no hay FIN: el router solo puede esperar.' },
  { q: 'Desde casa, alguien manda algo a 198.51.100.2:50000, el puerto que usa PC-1 para hablar con una web. ¿Llega a PC-1?', opts: ['Sí', 'No: la fila solo vale para las respuestas de esa web', 'Llega a todos'], a: 1, why: 'Un Cisco guarda el otro extremo de cada conexión.' },
  { q: 'Para que desde casa se llegue a la web de Moodle (443) y a nada más, ¿qué es lo correcto?', opts: ['Estático 1:1 de Moodle', 'static tcp 10.34.1.10 443 198.51.100.2 443', 'Quitar el NAT'], a: 1, why: 'Una redirección de puerto publica solo ese puerto. El 1:1 lo publica todo.' },
  { q: 'Con <code>static tcp 10.34.1.10 22 198.51.100.2 2222</code>, ¿qué orden usas desde casa?', opts: ['ssh root@10.34.1.10', 'ssh -p 2222 root@198.51.100.2', 'ssh -p 22 root@198.51.100.2'], a: 1, why: 'Desde fuera: IP global y puerto global.' },
  { q: 'Desde un PC del aula, <code>https://198.51.100.2</code> (redirigido a Moodle) no carga; desde casa sí. ¿Qué pasa?', opts: ['Moodle filtra el aula', 'El router no hace hairpin: desde dentro, IP privada o DNS partido', 'Falta overload'], a: 1, why: 'NAT loopback. Muchos routers no lo hacen.' },
  { q: 'Tu ISP te da una IP 100.64.20.7 en el router. ¿Puedes publicar un servidor en casa?', opts: ['Sí, con una redirección', 'No directamente: es CGNAT, hay otro NAT del operador delante', 'Sí, con overload'], a: 1, why: '100.64.0.0/10 es para CGNAT. El segundo NAT no es tuyo.' },
];
