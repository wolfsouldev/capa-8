import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { q: 'En <code>https://notas.umcc.cu/curso?id=7</code>, ¿qué parte resuelve el DNS?', opts: ['https', 'notas.umcc.cu', '/curso?id=7'], a: 1, why: 'El nombre. El resto lo interpreta el servidor (la ruta) o el navegador (el protocolo).' },
  { q: '¿Qué cabecera usa un servidor con varias webs para saber cuál quieres?', opts: ['User-Agent', 'Host', 'Cookie'], a: 1, why: 'Host lleva el nombre. En https, el SNI hace lo mismo antes del cifrado.' },
  { kind: 'many', q: '¿Cuáles son redirecciones? (varias)', opts: ['200', '301', '303', '404', '307'], a: [1, 2, 4], why: '3xx: ve a la dirección de Location.' },
  { q: 'Un 502 Bad Gateway, ¿quién lo genera?', opts: ['El navegador', 'El proxy, porque el servidor de detrás falla', 'El DNS'], a: 1, why: 'El proxy funciona; lo que no contesta bien es su upstream.' },
  { q: 'Ana entra en Moodle por http en el Wi-Fi del café. ¿Qué puede robar el espía?', opts: ['Nada', 'La contraseña y la cookie de sesión', 'Solo la IP'], a: 1, why: 'Sin TLS todo es texto. Con la cookie, ni siquiera necesita la contraseña.' },
  { q: 'Con https, ¿qué sigue viendo el espía?', opts: ['La página que lees', 'La IP, el nombre del SNI, el tamaño y la hora', 'La contraseña'], a: 1, why: 'Los metadatos. El contenido va cifrado.' },
  { q: '¿Qué hace la clave privada del servidor durante el handshake?', opts: ['Se manda al navegador', 'Firma, para probar que el certificado es suyo', 'Nada'], a: 1, why: 'Nunca sale del servidor. Quien la robe puede suplantarlo.' },
  { kind: 'many', q: '¿Qué comprueba el navegador de un certificado? (varias)', opts: ['Que lo firme una CA de confianza', 'Que la fecha de hoy esté dentro de su validez', 'Que el nombre esté en el SAN', 'Que la web sea honrada'], a: [0, 1, 2], why: 'Una web de estafa también puede tener un certificado válido para su propio nombre.' },
  { q: 'Certificado para <code>moodle.umcc.cu</code>. Entras en <code>https://notas.umcc.cu</code> y el proxy te da ese. ¿Qué aviso sale?', opts: ['ERR_CERT_DATE_INVALID', 'ERR_CERT_COMMON_NAME_INVALID', 'Ninguno'], a: 1, why: 'El nombre no está en la lista del certificado.' },
  { q: 'En el navegador funciona, pero <code>curl</code> dice «unable to get local issuer certificate». ¿Qué falta?', opts: ['La raíz en el servidor', 'El intermedio: hay que poner fullchain.pem', 'Un certificado nuevo'], a: 1, why: 'El navegador descarga el intermedio por su cuenta; curl no.' },
  { q: "¿Por qué Let's Encrypt necesita el puerto 80 abierto?", opts: ['Para servir la web', 'Para comprobar que el nombre es tuyo (reto http-01)', 'No lo necesita'], a: 1, why: 'Va a buscar un token en /.well-known/acme-challenge/. Si cierras el 80, tampoco renueva.' },
  { q: "Los certificados de Let's Encrypt duran 90 días. ¿Qué haces?", opts: ['Ponerte una alarma en el móvil', 'certbot.timer: renueva solo', 'Pedir uno de 10 años'], a: 1, why: 'La duración corta está pensada para obligar a automatizar.' },
  { q: 'La redirección 301 a https ya está. ¿Qué añade HSTS?', opts: ['Nada', 'Que el navegador no intente http nunca más ni deje saltarse un aviso', 'Más velocidad'], a: 1, why: 'Cierra la primera petición en claro y quita el botón de «Continuar».' },
  { q: 'Detrás del proxy, Moodle ve todas las visitas desde la IP del proxy. ¿Qué cabecera lo arregla?', opts: ['Host', 'X-Forwarded-For', 'Server'], a: 1, why: 'El proxy la añade con la IP real del cliente.' },
  { q: 'Pones <code>notas.umcc.cu</code> en el DNS apuntando al proxy, pero sin bloque <code>server</code> para ese nombre. ¿Qué web sale?', opts: ['Ninguna', 'La del sitio por defecto (el primero)', 'Un 404 siempre'], a: 1, why: 'nginx usa el servidor por defecto cuando ningún server_name coincide.' },
];
