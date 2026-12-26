import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { q: '¿Qué es <code>vmbr0</code>?', opts: ['La primera tarjeta del servidor', 'Un switch hecho con software', 'La primera máquina virtual'], a: 1, why: 'Un bridge de Linux. La tarjeta es uno de sus puertos.' },
  { q: 'Dos máquinas del mismo nodo, en el mismo bridge y la misma VLAN. Se corta el cable del servidor. ¿Se siguen viendo?', opts: ['Sí', 'No'], a: 0, why: 'Ese tráfico nunca llega a la tarjeta.' },
  { q: 'Pones la etiqueta 40 en la tarjeta de una máquina. ¿Qué más hace falta para que salga del servidor?', opts: ['Configurar la VLAN 40 dentro de la máquina', 'Que el trunk del switch deje pasar la 40', 'Reiniciar el nodo'], a: 1, why: 'La etiqueta la pone el bridge. Al otro lado, el switch tiene que aceptarla.' },
  { q: 'La dirección del nodo está en <code>vmbr0.99</code> y el puerto del switch tiene la 99 como nativa. ¿Qué pasa?', opts: ['Funciona', 'No se ven: uno la espera con etiqueta y el otro la manda sin ella'], a: 1, why: 'O la nativa es otra, o la dirección va en vmbr0 sin etiqueta.' },
  { q: 'Cambias la red de un nodo desde la web, sin pulsar Aplicar. ¿Qué ha cambiado?', opts: ['Todo', 'Nada todavía'], a: 1, why: 'Está escrito en un archivo aparte, pendiente.' },
  { q: 'Metes <code>eno1</code> y <code>eno2</code> en <code>vmbr0</code>, sin bond, con los dos cables al mismo switch. ¿Qué es?', opts: ['Una forma de sumar velocidad', 'Un bucle', 'Un bond automático'], a: 1, why: 'Si tienes suerte, spanning tree bloquea uno.' },
  { q: 'Quieres llevar un cable a cada uno de dos switches que no saben nada el uno del otro. ¿Qué modo de bond?', opts: ['LACP (802.3ad)', 'active-backup'], a: 1, why: 'LACP necesita que al otro lado haya un solo switch, o dos que se hagan pasar por uno.' },
  { q: 'Vas a pasar un servidor en marcha a LACP. ¿Por dónde empiezas?', opts: ['Por el switch', 'Por el servidor'], a: 1, why: 'Mientras el switch no conteste, el servidor sigue con un cable. Al revés, se queda sin red.' },
  { kind: 'many', q: '¿Qué hace falta para que una máquina siga yendo después de migrarla? (varias)', opts: ['Un bridge con el mismo nombre en el otro nodo', 'Su VLAN permitida en el puerto del otro nodo', 'Cambiarle la dirección', 'Que los nodos se vean entre ellos'], a: [0, 1, 3], why: 'La dirección y la MAC viajan con ella.' },
  { q: 'Un clúster de dos nodos pierde uno. ¿Qué le pasa al que queda?', opts: ['Apaga sus máquinas', 'Se queda sin quórum: lo encendido sigue, pero no puedes cambiar nada', 'Nada'], a: 1, why: 'Un voto de dos no es mayoría.' },
  { q: 'Necesitas una red común entre nodos y no te dejan tocar el switch. ¿Qué zona de SDN?', opts: ['Simple', 'VLAN', 'VXLAN'], a: 2, why: 'Va dentro de UDP: el switch solo ve a los nodos.' },
  { q: 'En una VNet VXLAN el ping va y las webs no cargan. ¿Qué es?', opts: ['La MTU', 'El DNS', 'La etiqueta'], a: 0, why: 'El envoltorio ocupa 50 bytes. Las máquinas tienen que usar 1450.' },
  { q: 'Máquinas en una zona Simple, sin SNAT. ¿Qué pasa al salir a Internet?', opts: ['Funciona igual', 'El paquete sale y la respuesta no sabe volver'], a: 1, why: 'Fuera nadie conoce esa red. Con SNAT lleva la dirección del nodo.' },
  { kind: 'many', q: 'Las reglas del cortafuegos de una máquina no filtran. ¿Qué compruebas? (varias)', opts: ['Que esté encendido en el centro de datos', 'Que esté encendido en la máquina', 'Que esté marcada la casilla de su tarjeta', 'Que el switch tenga la VLAN'], a: [0, 1, 2], why: 'Son tres llaves y hacen falta las tres.' },
  { q: 'Con <code>tcpdump -eni eno1</code> ves salir la petición con la etiqueta 30 y no vuelve nada. ¿Dónde sigues?', opts: ['En la ficha de la máquina', 'En el trunk del switch'], a: 1, why: 'Proxmox ya ha hecho su parte.' },
];
