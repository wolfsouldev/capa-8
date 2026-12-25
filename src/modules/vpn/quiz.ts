import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { q: '¿Para qué sirve una VPN de acceso remoto?', opts: ['Para navegar más rápido', 'Para llegar a la red de la oficina desde fuera, sin que lean lo que pasa', 'Para tener una IP fija'], a: 1, why: 'Llegar a lo privado y que vaya cifrado.' },
  { q: 'Un túnel GRE une dos sedes. ¿Va cifrado?', opts: ['Sí, todos los túneles cifran', 'No: solo envuelve los paquetes'], a: 1, why: 'Para cifrarlo se le pone IPsec encima.' },
  { q: 'En WireGuard, ¿qué clave de un portátil se escribe en el servidor?', opts: ['Su clave pública', 'Su clave privada', 'La misma que la del servidor'], a: 0, why: 'La privada no sale del portátil.' },
  { kind: 'many', q: '¿Qué hace la línea AllowedIPs? (varias)', opts: ['Elige qué tráfico va a ese vecino', 'Limita qué direcciones se aceptan de ese vecino', 'Dice en qué puerto escuchar', 'Pone la contraseña'], a: [0, 1], why: 'Ruta al enviar y filtro al recibir.' },
  { q: 'wg show no enseña ningún «latest handshake». ¿Qué revisas primero?', opts: ['Las rutas del campus', 'Las claves, el Endpoint y que udp 51820 esté abierto', 'La MTU'], a: 1, why: 'Sin saludo no hay túnel, y lo demás no importa todavía.' },
  { q: 'Hay saludo y llegas al servidor VPN, pero a nada más. ¿Qué falta casi seguro?', opts: ['Otra clave', 'net.ipv4.ip_forward=1', 'Un DNS'], a: 1, why: 'El servidor no reenvía lo que no es para él.' },
  { q: 'Moodle recibe tu ping, pero su respuesta no te llega. ¿Por qué?', opts: ['R1 no tiene ruta hacia la red del túnel', 'Moodle no tiene WireGuard', 'El saludo ha caducado'], a: 0, why: 'La manda por la ruta por defecto, hacia Internet. Ruta en R1, o MASQUERADE en el servidor.' },
  { q: 'Quieres que TODO el tráfico del portátil vaya por el túnel. ¿Qué pones en sus AllowedIPs?', opts: ['10.34.0.0/16', '0.0.0.0/0', '10.34.99.2/32'], a: 1, why: 'Cero bits fijos: cualquier destino.' },
  { q: 'Tu casa y la oficina usan 192.168.1.0/24. ¿Qué pasa con la VPN?', opts: ['Nada', 'Tu equipo busca los servidores en su propia casa', 'Se suman las dos redes'], a: 1, why: 'Gana la red conectada. Una ruta /32 al servidor lo salva.' },
  { q: '¿Para qué sirve PersistentKeepalive?', opts: ['Para cifrar mejor', 'Para que el NAT no olvide al cliente mientras calla', 'Para reconectar tras un corte de luz'], a: 1, why: 'Un paquete vacío cada 25 segundos mantiene el hueco abierto.' },
  { q: 'En IPsec, ¿qué se decide en la fase 1?', opts: ['Cómo se cifran los datos', 'Quién es el otro y cómo negociar en secreto', 'Qué redes hay detrás'], a: 1, why: 'Es IKE. Los datos son cosa de la fase 2.' },
  { kind: 'many', q: '¿Qué hay que dejar pasar en un cortafuegos para IPsec? (varias)', opts: ['udp 500', 'udp 4500', 'ESP', 'tcp 443'], a: [0, 1, 2], why: 'IKE, IKE y datos con NAT, y los datos cifrados.' },
  { q: 'show crypto ipsec sa: encaps 500, decaps 0. ¿Qué lees?', opts: ['Que la clave está mal', 'Que cifro y mando, pero no me llega nada del otro lado', 'Que todo va bien'], a: 1, why: 'Alguien tira el ESP que viene, o el otro no tiene ruta de vuelta.' },
  { q: 'Con la VPN completa abres una web por http. ¿Dónde se puede leer?', opts: ['En la Wi-Fi de la cafetería', 'Entre la oficina y la web', 'En ningún sitio'], a: 1, why: 'El túnel acaba en la oficina. Para el resto, https.' },
  { q: 'Un compañero deja la empresa. ¿Qué haces con su acceso de WireGuard?', opts: ['Cambiar la clave del servidor', 'Quitar sus [Peer] del servidor', 'Esperar a que caduque'], a: 1, why: 'Las claves de WireGuard no caducan solas. Al quitar el [Peer], la suya deja de valer.' },
];
