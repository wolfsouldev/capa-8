// Qué significa cada campo de la captura (se muestra al pulsarlo).
import { BCAST, ZERO, type Frame } from '../../engine/arp';

export const LAYER_NAME = { eth: 'Ethernet II', arp: 'Address Resolution Protocol', ip: 'Internet Protocol Version 4', icmp: 'Internet Control Message Protocol' } as const;
export const LAYER_TIP = {
  eth: 'Capa 2: la trama. Lleva las MAC de quien la manda y de a quién va dentro de esta red.',
  arp: 'ARP va directo dentro de la trama Ethernet: no lleva cabecera IP. Por eso nunca sale de la red local.',
  ip: 'Capa 3: el paquete. Las IP de origen y destino de verdad, aunque pase por routers.',
  icmp: 'ICMP es el protocolo de los mensajes de control: el ping y los avisos de error.',
} as const;

export function fieldHelp(k: string, f: Frame): string {
  switch (k) {
    case 'eth-dst':
      return f.dst === BCAST
        ? '<b>ff:ff:ff:ff:ff:ff</b> es la MAC de <b>broadcast</b>: el switch la reenvía por todos los puertos y la reciben todos los equipos de la red. Así pregunta ARP cuando no sabe a quién.'
        : 'La MAC del equipo al que va la trama. Es <b>unicast</b>: el switch la manda solo por el puerto de ese equipo.';
    case 'eth-src':
      return 'La MAC de quien manda la trama. El switch la usa para aprender en qué puerto está cada equipo.';
    case 'eth-type':
      return 'Dice qué viaja dentro: <code>0x0806</code> es ARP y <code>0x0800</code> es IPv4. Así el equipo sabe a quién entregarle el contenido.';
    case 'arp-htype':
      return 'Tipo de red: 1 = Ethernet. ARP sirve para otras redes, pero en la práctica siempre verás 1.';
    case 'arp-ptype':
      return 'Qué tipo de dirección se busca: <code>0x0800</code> = IPv4. ARP traduce IPv4 → MAC.';
    case 'arp-hlen':
      return 'Una MAC mide 6 bytes (48 bits).';
    case 'arp-plen':
      return 'Una IPv4 mide 4 bytes (32 bits).';
    case 'arp-op':
      return 'El campo clave: <b>1 = request</b> (petición, «¿quién tiene esta IP?») y <b>2 = reply</b> (respuesta, «la tengo yo, esta es mi MAC»).';
    case 'arp-sha':
      return f.arp?.op === 1
        ? 'La MAC de quien pregunta. Viaja en la petición, así que el que contesta ya sabe a quién responder sin tener que preguntar él.'
        : '<b>La respuesta de verdad</b>: la MAC que corresponde a la IP buscada. Ojo: ARP no comprueba que sea cierto.';
    case 'arp-spa':
      return f.arp?.op === 1 ? (f.arp.spa === '0.0.0.0' ? 'Va a 0.0.0.0: es una sonda (arping -D). Pregunta si alguien usa la IP sin decir quién es.' : 'La IP de quien pregunta.') : 'La IP por la que se preguntaba.';
    case 'arp-tha':
      return f.arp?.tha === ZERO ? 'Va a ceros: es justo lo que no sabe y está preguntando.' : 'La MAC de quien hizo la pregunta: la respuesta va solo a él.';
    case 'arp-tpa':
      return f.arp?.op === 1 ? 'La IP de la que se busca la MAC. Solo contesta el equipo que la tenga.' : 'La IP de quien preguntó.';
    case 'ip-ver':
      return '<code>0x45</code>: versión 4 y cabecera de 5 palabras de 4 bytes = 20 bytes.';
    case 'ip-tos':
      return 'Prioridad del paquete (QoS). El ping normal va a 0.';
    case 'ip-len':
      return '84 bytes = 20 de cabecera IP + 8 de cabecera ICMP + 56 de datos. Por eso ping dice <code>56(84) bytes of data</code>.';
    case 'ip-id':
      return 'Número del paquete, para juntar los trozos si hubiera que fragmentarlo.';
    case 'ip-flags':
      return "DF (Don't Fragment): si el paquete no cabe en un enlace, que no lo partan; mejor que avisen.";
    case 'ip-ttl':
      return '<b>Time To Live</b>: cada router le resta 1 y, si llega a 0, tira el paquete y avisa con un ICMP tipo 11. Evita que un paquete dé vueltas para siempre. Cada sistema empieza con uno: <b>64</b> Linux, <b>128</b> Windows, <b>255</b> equipos de red.';
    case 'ip-proto':
      return 'Qué lleva dentro: 1 = ICMP, 6 = TCP, 17 = UDP.';
    case 'ip-sum':
      return 'Suma de comprobación de la cabecera. Como el TTL cambia en cada router, cada router la recalcula.';
    case 'ip-src':
      return 'La IP de quien manda el paquete.';
    case 'ip-dst':
      return 'La IP de destino final. A diferencia de la MAC, no cambia aunque pase por routers.';
    case 'icmp-type':
      return '<b>8 = echo request</b> (el ping), <b>0 = echo reply</b> (la respuesta) y <b>11 = time exceeded</b> (el TTL llegó a 0). También existe el 3, destino inalcanzable.';
    case 'icmp-code':
      return 'Precisa el tipo. En un echo siempre es 0. En un tipo 11, 0 = el TTL se agotó en el camino.';
    case 'icmp-sum':
      return 'Suma de comprobación del mensaje ICMP completo.';
    case 'icmp-id':
      return 'El mismo en todos los ping de una orden (como el número de proceso). Así ping sabe qué respuestas son suyas si hay dos ping a la vez.';
    case 'icmp-seq':
      return 'El <code>icmp_seq</code> que ves en el terminal: 1, 2, 3… Si falta un número en las respuestas, ese paquete se perdió.';
    case 'icmp-data':
      return 'Relleno. Los primeros bytes llevan la hora de envío: así ping calcula el <code>time=</code> sin tener que recordarla.';
    case 'icmp-orig':
      return 'El router copia aquí el principio del paquete que tiró. Así el equipo sabe qué ping fue el que murió.';
  }
  return '';
}
