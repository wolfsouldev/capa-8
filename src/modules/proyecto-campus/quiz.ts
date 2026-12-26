import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { q: 'Un grupo tiene 200 equipos. Con un 20 % de margen y el router, ¿qué máscara le das?', opts: ['/25, con 126 sitios', '/24, con 254', '/23, con 510'], a: 1, why: 'Hacen falta 241. La /24 da para eso, y la /23 sería más del doble.' },
  { q: '¿Cuál de estos bloques existe?', opts: ['10.34.4.0/21', '10.34.16.0/21', '10.34.12.0/21'], a: 1, why: 'Una /21 ocupa ocho /24, así que empieza en 0, 8, 16, 24...' },
  { q: '¿Para qué dar a cada edificio un bloque seguido?', opts: ['Para que vaya más rápido', 'Para resumirlo en una ruta y saber de quién es cada dirección', 'Porque lo exige OSPF'], a: 1, why: 'Una ruta, un permiso y un vistazo por edificio.' },
  { q: 'Un edificio está a 420 metros y necesita 10 Gb/s. ¿Qué pones?', opts: ['Cobre Cat 6A', 'Fibra multimodo OM3', 'Fibra monomodo'], a: 2, why: 'La multimodo se queda en unos 300 metros a esa velocidad.' },
  { q: 'Hay 95 PC, 80 teléfonos y un punto de acceso. ¿Cuántas tomas, antes del margen?', opts: ['96', '176', '95'], a: 0, why: 'Los teléfonos comparten la toma del PC. El punto de acceso necesita la suya.' },
  { kind: 'many', q: '¿Qué necesita PoE? (varias)', opts: ['Los teléfonos IP', 'Los PC', 'Los puntos de acceso', 'Los servidores'], a: [0, 2], why: 'Se alimentan por el mismo cable que lleva los datos.' },
  { q: 'Dos cables desde un edificio, los dos al mismo núcleo. ¿Qué pasa si se rompe ese núcleo?', opts: ['Nada, hay dos cables', 'El edificio se queda aislado'], a: 1, why: 'El punto único de fallo no era el cable. Cada uno tiene que ir a un núcleo distinto.' },
  { q: '¿Por qué no llevar la VLAN de alumnos por todo el campus?', opts: ['Porque un bucle o una avalancha de gritos en un edificio afectaría a todos', 'Porque no caben', 'Porque el Wi-Fi no lo permite'], a: 0, why: 'Con rutas entre edificios, el problema se queda donde nace.' },
  { q: 'Los PC de un edificio tienen direcciones 169.254. Los de los demás van bien. ¿Qué miras?', opts: ['El NAT', 'El relay de DHCP de ese edificio', 'El servidor web'], a: 1, why: 'El servidor funciona, porque los demás tienen dirección. Lo que falta es quien le lleve la petición.' },
  { q: 'Un equipo del aula habla OSPF y anuncia rutas falsas. ¿Qué lo habría evitado?', opts: ['Un segundo núcleo', '<code>passive-interface default</code>', 'El NAT'], a: 1, why: 'Hacia los usuarios no se hacen vecinos.' },
  { q: 'La web de notas necesita la base de datos. ¿Quién tiene que poder llegar a la base?', opts: ['Alumnos y personal', 'La web, y quien la administra', 'Todo el campus'], a: 1, why: 'La gente habla con la web. La web decide qué enseña a cada uno.' },
  { q: 'Los equipos salen con su 10.34 y de Internet no vuelve nada. ¿Qué falta?', opts: ['NAT en el cortafuegos', 'Un segundo operador', 'Un DNS'], a: 0, why: 'Una dirección privada no tiene camino de vuelta en Internet.' },
  { kind: 'many', q: 'Vas a cambiar algo en producción. ¿Qué haces antes? (varias)', opts: ['Copia de la configuración', 'Avisar', 'Escribir cómo volver atrás', 'Hacerlo un viernes a las seis'], a: [0, 1, 2], why: 'La mayoría de las caídas vienen de un cambio.' },
  { kind: 'order', q: 'Ordena las fases del proyecto.', opts: ['Preguntar cuántos son y dónde', 'Repartir direcciones', 'Elegir switches y cables', 'Poner rutas y DHCP', 'Cerrar permisos', 'Simulacro y documento'], why: 'Cada una se apoya en la anterior.' },
  { q: 'Tienes dos operadores, y nunca has desconectado el primero para probar. ¿Qué tienes?', opts: ['Un respaldo', 'Una esperanza'], a: 1, why: 'Hasta que no se prueba, no se sabe. Y es mejor saberlo un martes con aviso.' },
];
