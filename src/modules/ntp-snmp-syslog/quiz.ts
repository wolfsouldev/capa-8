import type { QuizQ } from '../types';

export const QUIZ: QuizQ[] = [
  { q: 'Un AP arranca y cree que es el 1 de enero de 2000. ¿Qué le falta?', opts: ['Memoria', 'Pila en el reloj (y NTP)', 'Una IP'], a: 1, why: 'Sin pila, el reloj vuelve a la fecha de fábrica en cada arranque. NTP lo corrige al momento.' },
  { q: '¿Qué puerto usa NTP?', opts: ['TCP 123', 'UDP 123', 'UDP 514'], a: 1, why: 'UDP 123. El 514 es syslog.' },
  { q: 'El NOC pregunta a pool.ntp.org (stratum 2) y el switch al NOC. ¿Stratum del switch?', opts: ['2', '3', '4'], a: 2, why: 'Cada salto suma uno: 2 → 3 → 4.' },
  { q: 'chrony del NOC está en hora, pero los demás no consiguen hora de él. ¿Qué falta en chrony.conf?', opts: ['makestep', 'allow 10.34.0.0/16', 'iburst'], a: 1, why: 'Sin allow, chrony no contesta a otros equipos (chronyc clients lo enseña en la columna Drop).' },
  { q: 'Una línea de syslog empieza por <code>&lt;187&gt;</code>. ¿Qué gravedad tiene?', opts: ['7 debug', '3 err', '187 no es gravedad'], a: 1, why: '187 = 23 × 8 + 3: facility local7, gravedad 3 (err).' },
  { kind: 'many', q: '¿Cuáles son más graves que warning (4)? (varias)', opts: ['err', 'notice', 'crit', 'debug', 'emerg'], a: [0, 2, 4], why: 'Más grave = número más bajo: emerg 0, crit 2, err 3.' },
  { q: 'Un equipo manda «hasta notice (5)». ¿Llega un inicio de sesión fallido de gravedad 6?', opts: ['Sí', 'No'], a: 1, why: 'Solo manda de 0 a 5. Para ver los info, hasta 6.' },
  { q: 'El colector solo escucha por TCP y los equipos mandan por UDP. ¿Qué ven los equipos?', opts: ['Un error', 'Nada: creen que lo han mandado', 'Se cambian a TCP solos'], a: 1, why: 'UDP no confirma. Por eso un colector mal configurado puede pasar meses sin que nadie se entere.' },
  { q: 'Con los relojes desfasados, los registros del incidente salen en este orden: el puerto cae, luego alguien entra. ¿Qué haces primero?', opts: ['Creerlo', 'Poner NTP en todos y volver a mirar', 'Borrar los registros'], a: 1, why: 'Sin relojes de acuerdo, el orden no vale. NTP antes que cualquier análisis.' },
  { q: 'snmpget con una community equivocada en SNMPv2c. ¿Qué contesta?', opts: ['«Wrong community»', 'Timeout: No Response', 'Los datos'], a: 1, why: 'v2c descarta en silencio. El Timeout también puede ser una ACL, un firewall o el equipo apagado.' },
  { q: '¿Qué es <code>1.3.6.1.2.1.1.3.0</code>?', opts: ['La IP del gestor', 'El OID de sysUpTime', 'Una community'], a: 1, why: 'Rama mib-2 (1.3.6.1.2.1), system (.1), sysUpTime (.3), valor único (.0).' },
  { q: 'Dos lecturas de ifHCInOctets con 300 s de diferencia: suben 3 750 000 000. ¿Velocidad media?', opts: ['12,5 Mbps', '100 Mbps', '3,75 Gbps'], a: 1, why: '3,75e9 × 8 / 300 = 100e6 bits/s.' },
  { q: '¿Por qué en enlaces de 1 Gbps se usan contadores de 64 bits?', opts: ['Son más precisos', 'El de 32 bits da la vuelta en unos 34 segundos', 'Solo existen en v3'], a: 1, why: '2³² bytes = 4,29 GB. A 125 MB/s, 34 s: entre dos sondeos da varias vueltas.' },
  { q: '¿Para qué sirven los traps si ya sondeas cada 5 minutos?', opts: ['Para nada', 'Para enterarte en el momento, sin esperar al siguiente sondeo', 'Para las gráficas'], a: 1, why: 'El agente avisa en cuanto pasa. El sondeo sigue haciendo falta para lo que no avisa.' },
  { kind: 'many', q: '¿Qué hace más seguro el SNMP de un switch? (varias)', opts: ['Quitar la community private', 'ACL: solo contestar al NOC', 'SNMPv3 con authPriv', 'Usar el puerto 162 para todo'], a: [0, 1, 2], why: 'Sin escritura, solo el gestor, y con usuario, contraseña y cifrado.' },
];
