import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { q: '¿Qué es <code>docker0</code>?', opts: ['El primer contenedor', 'Un switch hecho con software, dentro del servidor', 'La tarjeta de red del servidor'], a: 1, why: 'Un bridge de Linux. Los contenedores se enchufan a él con un veth.' },
  { q: 'Un contenedor con la 172.17.0.5 entra en una web de Internet. ¿Con qué dirección sale del servidor?', opts: ['Con la 172.17.0.5', 'Con la del servidor'], a: 1, why: 'Docker le hace NAT (MASQUERADE).' },
  { q: '<code>-p 9000:80</code>. ¿En qué puerto escucha el programa dentro del contenedor?', opts: ['9000', '80'], a: 1, why: 'Fuera : dentro.' },
  { q: 'Dos contenedores están en la red <code>bridge</code> de siempre y no se encuentran por el nombre. ¿Qué haces?', opts: ['Escribir la dirección en la configuración', 'Crear una red y meter a los dos', 'Publicar los puertos'], a: 1, why: 'El DNS entre contenedores solo está en las redes propias.' },
  { q: 'La aplicación, en un contenedor, busca la base de datos en <code>localhost:5432</code>. La base de datos está en otro. ¿Qué pasa?', opts: ['La encuentra: es el mismo servidor', 'Se busca a sí misma, y no hay nadie'], a: 1, why: 'Cada contenedor tiene su localhost.' },
  { q: 'bd se publica con <code>-p 15432:5432</code>. ¿Cómo la llama otro contenedor de su red?', opts: ['bd:15432', 'bd:5432', '127.0.0.1:15432'], a: 1, why: 'Entre contenedores se usa el puerto de dentro.' },
  { q: 'El contenedor está en marcha y el puerto bien publicado. En el registro pone «listening on 127.0.0.1:3000». ¿Se entra desde fuera?', opts: ['Sí', 'No: solo se escucha a sí mismo'], a: 1, why: 'Tiene que escuchar en 0.0.0.0.' },
  { q: 'ufw está encendido con solo el 22 abierto, y publicas una base de datos con <code>-p 5432:5432</code>. ¿Quién entra?', opts: ['Nadie', 'Cualquiera que llegue al servidor'], a: 1, why: 'Lo publicado no pasa por ufw.' },
  { kind: 'many', q: '¿Qué formas hay de que esa base de datos no se vea desde fuera? (varias)', opts: ['No publicarla', 'Publicarla en 127.0.0.1', 'Cerrar el puerto en ufw', 'Una regla en DOCKER-USER'], a: [0, 1, 3], why: 'ufw es justo lo que no funciona. La mejor es la primera.' },
  { q: 'La web, la aplicación y la base de datos. ¿Quién va en las dos redes?', opts: ['La web', 'La aplicación', 'La base de datos'], a: 1, why: 'Es la única que habla con las otras dos.' },
  { q: 'En un compose no pones nada de redes. ¿Se llaman los servicios por su nombre?', opts: ['Sí: Compose crea una red para el proyecto', 'No'], a: 0, why: 'Y no es la bridge de siempre, así que tiene DNS.' },
  { kind: 'many', q: '¿Qué es cierto de un contenedor en modo host? (varias)', opts: ['Usa los puertos del servidor', '-p no hace nada', 'ufw lo filtra', 'Los demás contenedores lo encuentran por su nombre'], a: [0, 1, 2], why: 'No está en ninguna red de Docker, así que no tiene nombre en su DNS.' },
  { q: 'Un contenedor macvlan se ve desde toda la oficina menos desde su propio servidor. ¿Es una avería?', opts: ['Sí, falta una ruta', 'No: macvlan funciona así'], a: 1, why: 'El servidor y sus macvlan no se hablan por la misma tarjeta.' },
  { q: 'Tras montar un proyecto nuevo, un solo edificio deja de llegar al servidor. ¿Qué miras primero?', opts: ['Si una red de Docker usa los números de ese edificio', 'El certificado', 'El DNS de Docker'], a: 0, why: 'Se ve con «ip route» en el servidor.' },
  { q: 'El registro dice <code>getaddrinfo ENOTFOUND bd</code>. ¿Por dónde empiezas?', opts: ['Por el cortafuegos', 'Por ver si bd está en marcha y comparten red', 'Por el puerto'], a: 1, why: 'Falla el nombre: aún no ha intentado conectar con nadie.' },
];
