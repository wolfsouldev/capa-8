import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { q: 'La red tiene un buen cortafuegos en la entrada. ¿Para qué hacen falta defensas en el switch?', opts: ['No hacen falta', 'Porque dos equipos de la misma VLAN se hablan sin pasar por el cortafuegos'], a: 1, why: 'Quien se enchufa dentro ya se ha saltado la entrada.' },
  { q: '¿Qué hace un switch con la tabla de MAC llena?', opts: ['Se reinicia', 'Manda por todos los puertos lo que no sabe dónde va', 'Deja de mandar'], a: 1, why: 'Y quien escuche recibe una copia.' },
  { kind: 'many', q: '¿Qué para port security? (varias)', opts: ['Llenar la tabla de MAC', 'El ARP falso', 'Copiar la MAC de otro', 'Un DHCP falso'], a: [0, 2], why: 'Los otros dos se hacen con la propia MAC del intruso: port security no nota nada.' },
  { q: 'Quieres que se tire lo que sobra y quede apuntado, sin apagar el puerto. ¿Qué modo?', opts: ['shutdown', 'restrict', 'protect'], a: 1, why: 'protect también lo tira, pero no deja rastro.' },
  { q: 'Un puerto con teléfono y PC se cae cada mañana por psecure-violation. ¿Qué cambias?', opts: ['El cable', 'El máximo de MAC: 2 o 3', 'El teléfono'], a: 1, why: 'Entran dos MAC, y las dos son buenas.' },
  { q: '¿Qué puerto se marca como «ip dhcp snooping trust»?', opts: ['Los de los usuarios de confianza', 'El que lleva hacia el servidor de DHCP'], a: 1, why: 'La confianza es del puerto, no de la persona.' },
  { q: 'Enciendes DHCP snooping y al día siguiente nadie coge dirección. ¿Qué falta?', opts: ['La confianza en el trunk', 'Port security', 'Más direcciones'], a: 0, why: 'Las ofertas del servidor llegan por el trunk, y se tiran. Aguantaron hasta que tocó renovar.' },
  { q: 'En el PC de Ana, <code>ip neigh</code> enseña la misma MAC para el router y para la 10.34.10.66. ¿Qué pasa?', opts: ['Es normal', 'La .66 se hace pasar por el router'], a: 1, why: 'Una MAC repetida es la pista del ARP falso.' },
  { kind: 'many', q: '¿Qué dos defensas usan la tabla de DHCP snooping? (varias)', opts: ['ARP inspection', 'BPDU Guard', 'IP source guard', '802.1X'], a: [0, 2], why: 'Sin la tabla llena, las dos cortan a todo el mundo.' },
  { q: 'La impresora tiene la dirección puesta a mano y DAI la deja fuera. ¿Qué haces?', opts: ['Poner su puerto de confianza', 'Apuntarla en una arp access-list', 'Apagar DAI'], a: 1, why: 'Así sigue vigilada: solo vale esa dirección con esa MAC.' },
  { q: 'Un puerto en «dynamic auto» con un PC. ¿Cuál es el riesgo?', opts: ['Ninguno, funciona como access', 'Que el PC pida un trunk y reciba todas las VLAN'], a: 1, why: 'Es access solo mientras nadie pida otra cosa.' },
  { q: '¿Qué VLAN nativa pones en los trunks?', opts: ['La 1', 'La de los usuarios', 'Una que no use ningún puerto'], a: 2, why: 'La doble etiqueta solo funciona desde la VLAN nativa.' },
  { q: '¿Por qué las impresoras que entran por MAB van a una VLAN aparte?', opts: ['Para que impriman antes', 'Porque su MAC se puede copiar, y así quien la copie llega a muy poco'], a: 1, why: 'MAB no demuestra quién es. Lo que protege es el poco permiso.' },
  { q: 'En un puerto de usuario con BPDU Guard llega una BPDU. ¿Qué ha pasado, casi seguro?', opts: ['Alguien ha enchufado un switch', 'El PC tiene un virus'], a: 0, why: 'Un PC no manda BPDU. El puerto se apaga y evita un posible bucle.' },
  { q: '¿En qué orden?', opts: ['ARP inspection, DHCP snooping, confianza', 'Confianza en el trunk, DHCP snooping, y con la tabla llena, ARP inspection'], a: 1, why: 'Cada una se apoya en la anterior.' },
];
