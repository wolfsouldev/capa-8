import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { q: '¿Cuál es la forma corta correcta de 2001:0db8:0000:0000:0010:0000:0000:0001?', opts: ['2001:db8::10::1', '2001:db8::10:0:0:1', '2001:db8:0:0:1::1'], a: 1, why: 'Un solo «::», y con dos rachas iguales va en la primera. Y 0010 es 10, no 1.' },
  { q: 'Un PC solo tiene una dirección que empieza por fe80. ¿Qué ha pasado?', opts: ['Nada, está listo para navegar', 'No le ha llegado ningún RA con el que hacerse una global', 'Tiene la tarjeta rota'], a: 1, why: 'La fe80 sale sola. La global necesita el prefijo que dice el router.' },
  { kind: 'many', q: '¿Qué direcciones pueden viajar por Internet? (varias)', opts: ['2a00:1450::200e', 'fd34:db8::1', '2606:4700::1111', 'fe80::1'], a: [0, 2], why: 'Las globales empiezan por 2 o 3. fd es para dentro y fe80, para un solo cable.' },
  { q: 'Tienes 2001:db8:34::/48. ¿Cuántas redes /64 puedes hacer?', opts: ['16', '256', '65.536'], a: 2, why: 'El cuarto grupo entero: 16 bits.' },
  { q: '¿Qué prefijo le pones a una red de usuarios?', opts: ['El que quepa justo', '/64', '/120'], a: 1, why: 'SLAAC solo funciona con /64.' },
  { q: 'R1 tiene IPv6 en todas las interfaces, pero ni reenvía ni se anuncia. ¿Qué orden falta?', opts: ['ipv6 enable', 'ipv6 unicast-routing', 'ip routing'], a: 1, why: 'Sin ella, el router se porta como un equipo cualquiera.' },
  { q: '¿A qué dirección se pregunta para encontrar la MAC de 2001:db8::ab:1234?', opts: ['ff02::1', 'ff02::1:ffab:1234', '255.255.255.255'], a: 1, why: 'Nodo solicitado: ff02::1:ff y las seis últimas cifras.' },
  { kind: 'many', q: '¿Qué hace NDP? (varias)', opts: ['Buscar la MAC de un vecino', 'Descubrir al router', 'Traducir nombres', 'Comprobar que una dirección no esté repetida'], a: [0, 1, 3], why: 'Los nombres son cosa del DNS.' },
  { q: 'La red da las direcciones solo por DHCPv6. ¿Quién se queda fuera?', opts: ['Los Windows', 'Los Android', 'Los servidores'], a: 1, why: 'Android no pide dirección por DHCPv6: necesita SLAAC.' },
  { q: '¿Quién le dice a un equipo cuál es su puerta de enlace en IPv6?', opts: ['El servidor DHCPv6', 'El RA del router', 'El DNS'], a: 1, why: 'DHCPv6 no lleva ese dato. La puerta es quien manda el RA.' },
  { q: 'Una web por IPv6 conecta, pero se queda cargando para siempre. El ping funciona. ¿Causa probable?', opts: ['Un filtro tira los Packet Too Big', 'Falta el registro AAAA', 'La dirección está repetida'], a: 0, why: 'Los paquetes grandes no caben en algún tramo, y el aviso no llega.' },
  { q: 'Al final de una ACL de IPv6 de Cisco escribes deny ipv6 any any «para que se vea». ¿Qué pasa?', opts: ['Nada, ya estaba', 'Se tiran también nd-ns y nd-na, y el router pierde a sus vecinos', 'Se bloquea solo IPv4'], a: 1, why: 'Los permit invisibles de NDP van después de tu línea. Ponlos tú antes, o no escribas el deny.' },
  { q: 'Quitas la ruta ::/0 y las webs siguen abriendo. ¿Por qué?', opts: ['IPv6 no usa rutas', 'El navegador falla por IPv6 y entra por IPv4', 'La ruta sigue guardada'], a: 1, why: 'Happy Eyeballs. Para probar IPv6, oblígalo: curl -6.' },
  { q: 'En IPv6 no hay NAT. ¿Qué protege a los PC de dentro?', opts: ['Nada, y no hace falta', 'Un cortafuegos que solo deje entrar lo permitido', 'Que las direcciones son largas'], a: 1, why: 'Que sean difíciles de adivinar no es una protección: salen en los registros de cualquier web que visites.' },
  { q: '¿Dónde se pone RA Guard?', opts: ['En todos los puertos', 'En los puertos de usuario, y no en el del router', 'En el router'], a: 1, why: 'Es el switch quien tira los RA que entran por un puerto donde no debería haber un router.' },
];
