// Temario completo de Capa 8. Los módulos con `ready: false` aparecen como «Próximamente».

export type LevelId = 'basico' | 'intermedio' | 'avanzado';
export type BlockId = 'fundamentos' | 'ip' | 'servicios' | 'seguridad';
/** Capa del modelo OSI que domina el módulo (decide su color de rotulador). 8 = la persona. */
export type Layer = 1 | 2 | 3 | 4 | 7 | 8;

export interface Level {
  id: LevelId;
  n: number;
  name: string;
  range: string;
  blurb: string;
}
export interface Block {
  id: BlockId;
  name: string;
  short: string;
}
export interface ModuleMeta {
  id: string;
  n: number;
  title: string;
  level: LevelId;
  block: BlockId;
  layer: Layer;
  /** minutos aproximados */
  min: number;
  summary: string;
  goals: string[];
  prereqs: string[];
  ready: boolean;
  /** palabras extra para el buscador */
  tags?: string[];
}

export const LEVELS: Level[] = [
  { id: 'basico', n: 1, name: 'Básico', range: '0 a 35', blurb: 'Qué es una red, cómo viajan los datos por el cable y cómo se encuentran los equipos.' },
  { id: 'intermedio', n: 2, name: 'Intermedio', range: '36 a 70', blurb: 'Separar redes, unirlas con routers, protegerlas y entender los servicios que usas cada día.' },
  { id: 'avanzado', n: 3, name: 'Avanzado', range: '71 a 100', blurb: 'Routing dinámico, IPv6, VPN, virtualización y el diseño de una red de campus completa.' },
];

export const BLOCKS: Block[] = [
  { id: 'fundamentos', name: 'Fundamentos y switching', short: 'Fundamentos' },
  { id: 'ip', name: 'IP y routing', short: 'IP' },
  { id: 'servicios', name: 'Servicios y transporte', short: 'Servicios' },
  { id: 'seguridad', name: 'Seguridad e infraestructura', short: 'Seguridad' },
];

export const LAYER_NAMES: Record<Layer, string> = {
  1: 'Capa 1 · Física',
  2: 'Capa 2 · Enlace',
  3: 'Capa 3 · Red',
  4: 'Capa 4 · Transporte',
  7: 'Capa 7 · Aplicación',
  8: 'Capa 8 · Personas y seguridad',
};

const M = (m: Omit<ModuleMeta, 'ready'> & { ready?: boolean }): ModuleMeta => ({ ready: false, ...m });

export const MODULES: ModuleMeta[] = [
  // ---------------- Básico ----------------
  M({ id: 'que-es-una-red', n: 1, title: '¿Qué es una red?', level: 'basico', block: 'fundamentos', layer: 1, min: 45, ready: true,
    summary: 'Equipos, cables y un switch: lo mínimo para que dos ordenadores se hablen.',
    goals: ['Distinguir nodo, enlace y medio', 'Conectar equipos con un switch', 'Reconocer topologías y tipos de red (LAN, WAN, Internet)', 'Detectar un cable roto'],
    prereqs: [], tags: ['topologia', 'lan', 'wan', 'internet', 'cable', 'nodo'] }),
  M({ id: 'medios-y-cables', n: 2, title: 'Medios y cables', level: 'basico', block: 'fundamentos', layer: 1, min: 60, ready: true,
    summary: 'Cobre, fibra y radio: cómo se convierten los bits en señales y cómo elegir el medio de cada enlace.',
    goals: ['Bits como voltaje, luz y radio', 'Cable UTP, categorías y el límite de 100 m', 'Crimpar un RJ45 con T568B y probarlo', 'Fibra monomodo y multimodo, SFP', 'Wi-Fi 2,4 y 5 GHz, PoE', 'Velocidad, dúplex y autonegociación con ethtool'],
    prereqs: ['que-es-una-red'], tags: ['utp', 'fibra', 'sfp', 'rj45', 't568b', 'wifi', 'poe', 'duplex', 'ethtool', 'emi'] }),
  M({ id: 'modelo-por-capas', n: 3, title: 'El modelo por capas', level: 'basico', block: 'fundamentos', layer: 7, min: 60, ready: true,
    summary: 'OSI y TCP/IP: por qué cada problema de red vive en una capa y cómo encontrarlo con el terminal.',
    goals: ['Las 7 capas de OSI y las 4 de TCP/IP', 'Encapsulación y PDU: datos, segmento, paquete, trama, bits', 'Qué mira cada aparato: switch, router, hub', 'Las MAC cambian en cada salto, las IP no', 'Diagnosticar de abajo arriba con ip, ping, nc, nslookup y curl'],
    prereqs: ['que-es-una-red'], tags: ['osi', 'tcp/ip', 'encapsulacion', 'pdu', 'diagnostico', 'capa 8', 'ip link', 'nslookup', 'curl'] }),
  M({ id: 'ethernet-mac-switch', n: 4, title: 'Ethernet, MAC y switch', level: 'basico', block: 'fundamentos', layer: 2, min: 60, ready: true,
    summary: 'Tramas, direcciones MAC y cómo aprende un switch dónde está cada equipo.',
    goals: ['Leer una trama Ethernet y una MAC', 'Hub contra switch', 'Tabla MAC: aprendizaje, inundación y envejecimiento', 'Unicast y broadcast'],
    prereqs: ['que-es-una-red', 'modelo-por-capas'], tags: ['mac', 'trama', 'hub', 'tabla mac', 'broadcast', 'unicast'] }),
  M({ id: 'ipv4-mascaras', n: 5, title: 'IPv4 y máscaras', level: 'basico', block: 'ip', layer: 3, min: 75, ready: true,
    summary: 'Direcciones IP, máscara y por qué dos equipos están o no en la misma red.',
    goals: ['Binario y notación decimal', 'Máscara, prefijo y la operación AND', 'Red, broadcast y cuántos equipos caben', '¿Misma red? La cuenta que hace cada equipo', 'IP privadas y especiales, y configurarla en Linux'],
    prereqs: ['ethernet-mac-switch'], tags: ['ip', 'mascara', 'cidr', 'privada'] }),
  M({ id: 'arp-ping', n: 6, title: 'ARP y ping', level: 'basico', block: 'ip', layer: 3, min: 60, ready: true,
    summary: 'Cómo se traduce una IP a una MAC, qué viaja en un ping y cómo leer lo que contesta (o lo que no).',
    goals: ['Petición y respuesta ARP, en el mapa y en la captura', 'La caché ARP: ip neigh, estados y flush', 'ICMP echo request y reply', 'El TTL: adivinar el sistema y descubrir el camino con ping -t', 'Por qué falla un ping: ARP fallido contra firewall', 'IP duplicada y envenenamiento ARP'],
    prereqs: ['ipv4-mascaras'], tags: ['arp', 'icmp', 'ping', 'ttl', 'ip neigh', 'arping', 'wireshark', 'traceroute', 'spoofing'] }),
  M({ id: 'gateway', n: 7, title: 'El gateway', level: 'basico', block: 'ip', layer: 3, min: 60, ready: true,
    summary: 'La puerta de salida de tu red: cuándo un equipo entrega el paquete al router y qué le pasa al cruzarlo.',
    goals: ['¿Local o remota? La cuenta con la máscara', 'Puerta de enlace: en tu red, que exista y que sea router', 'Las MAC cambian en cada salto; las IP no', 'La tabla de rutas: ip route, ip route get y route print', 'Prefijo más largo y rutas estáticas', 'Diagnosticar: sin gateway, gateway malo, máscara mal y la vuelta'],
    prereqs: ['arp-ping'], tags: ['router', 'puerta de enlace', 'default gateway', 'ip route', 'route print', 'tabla de rutas', 'ruta estatica', 'prefijo mas largo', 'nat', 'traceroute'] }),
  M({ id: 'dhcp', n: 8, title: 'DHCP', level: 'basico', block: 'servicios', layer: 7, min: 60, ready: true,
    summary: 'Cómo recibe un equipo su IP, máscara, gateway y DNS sin tocar nada, y qué pasa cuando el servidor no contesta.',
    goals: ['DORA mensaje a mensaje: broadcast, puertos 67 y 68, yiaddr', 'La concesión: T1, T2, renovar y caducar', 'Ámbitos, rangos, exclusiones y reservas', 'dhclient en Linux e ipconfig /release /renew en Windows', 'Relay (ip helper-address) y giaddr entre redes', 'Fallos: APIPA, DECLINE, NAK, servidores piratas y DHCP snooping'],
    prereqs: ['gateway'], tags: ['dhcp', 'dora', 'discover', 'offer', 'request', 'ack', 'concesion', 'lease', 'ambito', 'reserva', 'relay', 'ip helper-address', 'apipa', 'dhclient', 'ipconfig', 'dhcp snooping'] }),
  M({ id: 'dns', n: 9, title: 'DNS', level: 'basico', block: 'servicios', layer: 7, min: 60, ready: true,
    summary: 'De www.umcc.cu a una IP: la raíz, los TLD, las zonas, las cachés con su TTL y cómo se diagnostica cuando un nombre no resuelve.',
    goals: ['El orden del resolutor: hosts, caché y servidor DNS', 'La jerarquía: raíz, TLD, delegación y resolución recursiva', 'Zonas y registros: A, AAAA, CNAME, MX, NS, TXT, PTR y el SOA', 'La caché y el TTL, en el servidor y en Windows', 'dig, nslookup, host e ipconfig /displaydns /flushdns', 'Fallos: NXDOMAIN, SERVFAIL, REFUSED, tiempo agotado y hosts trucados'],
    prereqs: ['dhcp'], tags: ['dns', 'dominio', 'registro', 'resolucion', 'raiz', 'tld', 'zona', 'soa', 'cname', 'mx', 'ptr', 'ttl', 'cache', 'dig', 'nslookup', 'resolv.conf', 'hosts', 'flushdns', 'bind', 'nxdomain', 'servfail'] }),
  M({ id: 'tcp-udp', n: 10, title: 'TCP, UDP y puertos', level: 'basico', block: 'servicios', layer: 4, min: 60, ready: true,
    summary: 'Puertos, el saludo en tres pasos, seq y ACK, UDP y por qué un servicio «escucha»: segmento a segmento, con el panel del servidor, su cortafuegos y una terminal con ss, nc, curl y nmap.',
    goals: ['Puertos, sockets y puertos efímeros', 'El saludo, la secuencia, el ACK y el cierre de TCP', 'Cuándo se usa UDP y qué pasa si se pierde algo', 'Abierto, cerrado o filtrado: diagnosticar con ss, nc y ufw'],
    prereqs: ['dns'], tags: ['handshake', 'puerto', 'socket', 'udp', 'ss', 'netstat', 'nc', 'nmap', 'ufw', 'time-wait'] }),

  // ---------------- Intermedio ----------------
  M({ id: 'subredes-vlsm', n: 11, title: 'Subredes y VLSM', level: 'intermedio', block: 'ip', layer: 3, min: 75, ready: true,
    summary: 'Partir el bloque de la escuela en redes del tamaño justo, llevar el plano a los routers y resumir las rutas sin dejar agujeros: con el plano a mano, la calculadora de bits, el panel de los routers e ipcalc.',
    goals: ['Bits prestados: 2ⁿ subredes y 2ʰ − 2 equipos', 'El número mágico: red y broadcast de cabeza', 'FLSM contra VLSM: repartir de mayor a menor', 'Del plano a los routers: interfaces, gateways y redes que se solapan', 'Resumir rutas, prefijo más largo y el blackhole del hueco', 'ipcalc para listar y repartir, y aggregate para resumir'],
    prereqs: ['ipv4-mascaras', 'gateway'], tags: ['subnetting', 'subredes', 'cidr', 'vlsm', 'flsm', 'mascara', 'numero magico', 'bits prestados', 'resumen de rutas', 'superred', 'blackhole', 'ipcalc', 'aggregate', '/30', '/31'] }),
  M({ id: 'vlan-8021q', n: 12, title: 'VLAN 802.1Q', level: 'intermedio', block: 'fundamentos', layer: 2, min: 120, ready: true,
    summary: 'Varias redes en un mismo switch: acceso, troncales, PVID y la VLAN nativa, con el switch real de la universidad.',
    goals: ['Crear VLAN y puertos de acceso', 'Troncales y etiqueta 802.1Q', 'PVID, VLAN nativa y puertos híbridos', 'Configurar el caso real: OPNsense y Proxmox'],
    prereqs: ['ethernet-mac-switch', 'subredes-vlsm'], tags: ['vlan', 'trunk', 'troncal', 'pvid', 'tagged', 'untagged', 'tp-link', 'proxmox', 'opnsense'] }),
  M({ id: 'inter-vlan', n: 13, title: 'Enrutamiento entre VLAN', level: 'intermedio', block: 'ip', layer: 3, min: 80, ready: true,
    summary: 'Unir las VLAN del edificio: un cable por VLAN, el router en un palo con OPNsense, un switch de capa 3 con sus SVI y las reglas que deciden quién pasa, con el panel del switch, el del router, un Linux y la CLI.',
    goals: ['Por qué cada VLAN necesita su gateway', 'Router en un palo: troncal y subinterfaces 802.1Q', 'La etiqueta que sube y baja, y la trampa de la VLAN nativa', 'Subinterfaces en Linux e ip_forward', 'Switch de capa 3: SVI e ip routing', 'Reglas entre VLAN: interfaz de entrada, orden y stateful'],
    prereqs: ['vlan-8021q', 'gateway'], tags: ['router on a stick', 'router en un palo', 'subinterfaz', 'svi', 'interface vlan', 'ip routing', 'troncal', 'vlan nativa', '802.1q', 'opnsense', 'reglas', 'firewall', 'ip_forward', 'capa 3'] }),
  M({ id: 'stp', n: 14, title: 'Spanning Tree (STP)', level: 'intermedio', block: 'fundamentos', layer: 2, min: 80, ready: true,
    summary: 'Cables de sobra sin tormentas: el bucle en vivo, la elección de la raíz, costes y desempates, los 30 y 50 segundos de STP, RSTP en uno, PortFast y BPDU Guard contra el switch del alumno, con el mapa, el panel de cada switch y su CLI.',
    goals: ['Por qué un bucle tumba la red: tormenta y MAC flapping', 'La raíz: Bridge ID, prioridad y root primary', 'Coste, puerto raíz, designado y desempates', 'Estados y temporizadores: 30 y 50 segundos', 'RSTP: alternativo listo, propuesta y acuerdo', 'PortFast y BPDU Guard en los bordes'],
    prereqs: ['vlan-8021q'], tags: ['stp', 'spanning tree', '802.1d', 'rstp', '802.1w', 'bpdu', 'bucle', 'tormenta de broadcast', 'puente raíz', 'bridge id', 'portfast', 'bpdu guard', 'err-disabled', 'rapid-pvst', 'pvst'] }),
  M({ id: 'lacp', n: 15, title: 'Agregación de enlaces (LACP)', level: 'intermedio', block: 'fundamentos', layer: 2, min: 80, ready: true,
    summary: 'Varios cables entre dos switches que trabajan como uno: EtherChannel, el reparto por hash, LACP, averías silenciosas y los bonds de Linux en Proxmox.',
    goals: ['Por qué STP bloquea los cables de sobra', 'EtherChannel estático y con LACP (active, passive, on)', 'El reparto por hash y por qué un flujo no pasa de un cable', 'Miembros suspendidos, el guard y err-disabled', 'Averías silenciosas y lacp rate fast', 'Bonds de Linux: active-backup, balance-rr, 802.3ad y xmit_hash_policy'],
    prereqs: ['stp'], tags: ['lag', 'etherchannel', 'lacp', 'port-channel', 'bond', 'proxmox', 'iperf3'] }),
  M({ id: 'rutas-estaticas', n: 16, title: 'Rutas estáticas', level: 'intermedio', block: 'ip', layer: 3, min: 80, ready: true,
    summary: 'Cuatro routers de un campus que solo conocen sus redes: enséñales el resto a mano. La tabla de rutas, la vuelta, la ruta por defecto, el prefijo más largo, bucles con Null0 y rutas flotantes de reserva.',
    goals: ['Leer show ip route: C, L, S y S*', 'Escribir rutas estáticas y no olvidar la vuelta', 'Rutas por defecto y redes stub', 'Prefijo más largo y resúmenes', 'Bucles de rutas, TTL y Null0', 'Rutas flotantes y diagnóstico con traceroute'],
    prereqs: ['inter-vlan', 'subredes-vlsm'], tags: ['routing', 'tabla de rutas', 'ip route', 'ruta por defecto', 'null0', 'traceroute', 'distancia administrativa'] }),
  M({ id: 'nat-pat', n: 17, title: 'NAT y PAT', level: 'intermedio', block: 'ip', layer: 3, min: 80, ready: true,
    summary: 'El campus entero detrás de una IP pública: ves la cabecera cambiar al cruzar el router. NAT estático, pool, PAT con puertos, la tabla y sus tiempos, redirección de puertos y cómo diagnosticarlo.',
    goals: ['Por qué una IP privada no vuelve de Internet', 'inside, outside y los cuatro nombres de Cisco', 'NAT estático, dinámico con pool y PAT (overload)', 'La tabla de traducciones y sus temporizadores', 'Redirección de puertos (DNAT) y el hairpin', 'MASQUERADE y DNAT en Linux, CGNAT'],
    prereqs: ['rutas-estaticas', 'tcp-udp'], tags: ['nat', 'pat', 'overload', 'masquerade', 'port forward', 'dnat', 'cgnat', 'conntrack'] }),
  M({ id: 'http-tls', n: 18, title: 'HTTP y TLS', level: 'intermedio', block: 'servicios', layer: 7, min: 85, ready: true,
    summary: 'Qué pasa cuando abres una web y cómo se protege: con un espía en el Wi-Fi del café, un navegador con sus herramientas y el proxy nginx del campus. Petición y respuesta, cookies, TLS, certificados, Let\'s Encrypt, HSTS y el proxy inverso.',
    goals: ['Leer una petición y una respuesta HTTP (curl -v, F12)', 'Por qué http en claro regala contraseñas y cookies', 'El handshake TLS, el SNI y el certificado', 'Cadena de confianza, CA propias y avisos del navegador', "Let's Encrypt, renovación automática, redirección y HSTS", 'Proxy inverso: sitios virtuales, X-Forwarded-For y el 502'],
    prereqs: ['tcp-udp', 'dns'], tags: ['http', 'https', 'tls', 'certificado', 'lets encrypt', 'hsts', 'nginx', 'proxy inverso', 'curl', 'openssl'] }),
  M({ id: 'ntp-snmp-syslog', n: 19, title: 'NTP, SNMP y syslog', level: 'intermedio', block: 'servicios', layer: 7, min: 80, ready: true,
    summary: 'La sala de monitoreo del campus: poner en hora todos los equipos con NTP, juntar sus registros en un colector con syslog y preguntarles cómo están con SNMP. Con relojes que se desvían, un AP sin pila, un incidente que reconstruir y un switch que contesta a cualquiera.',
    goals: ['Por qué la hora importa y cómo se desvía un reloj', 'NTP: estratos, chrony, allow y el firewall', 'syslog: gravedad, facility, colector y UDP o TCP', 'Reconstruir un incidente con los registros de varios equipos', 'SNMP: OID, MIB, get y walk, contadores y traps', 'SNMP seguro: SNMPv3, ACL y sin escritura'],
    prereqs: ['tcp-udp'], tags: ['ntp', 'chrony', 'syslog', 'rsyslog', 'snmp', 'mib', 'traps', 'monitoreo', 'logs', 'noc'] }),
  M({ id: 'firewall-reglas', n: 20, title: 'Firewall y reglas', level: 'intermedio', block: 'seguridad', layer: 8, min: 85, ready: true,
    summary: 'El OPNsense del campus con cuatro patas: Internet, la LAN de las aulas, la DMZ con Moodle y el correo, y la Wi-Fi de invitados. Reglas por interfaz, la primera que coincide, alias, estados que sobreviven a las reglas, publicar un servidor y echar a un intruso.',
    goals: ['Reglas por interfaz: lo que entra por cada pata', 'La primera que coincide y el bloqueo por defecto', 'Bloquear o rechazar, y lo que ve un escaneo', 'Alias y «todo menos las redes privadas»', 'Firewall con estado y cómo cortar una sesión abierta', 'DMZ, redirección de puertos y la consola solo para informática'],
    prereqs: ['nat-pat', 'inter-vlan'], tags: ['opnsense', 'pfsense', 'pf', 'reglas', 'stateful', 'alias', 'dmz', 'nat', 'nmap', 'seguridad'] }),
  M({ id: 'acl', n: 21, title: 'Listas de control de acceso', level: 'intermedio', block: 'seguridad', layer: 8, min: 80, ready: true,
    summary: 'R1, el router del núcleo del campus, separa las aulas, los profesores, los servidores y la red de gestión. ACL estándar y extendidas como en un Cisco de verdad: wildcards, el deny invisible, números de línea, in y out, la vuelta que nadie recuerda y la consola solo para informática.',
    goals: ['Wildcards: qué bits importan', 'ACL estándar y extendida, numeradas y con nombre', 'El orden, el deny implícito y los números de línea', 'in y out: dónde poner cada una', 'Sin estado: la vuelta y established', 'access-class, contadores y log'],
    prereqs: ['firewall-reglas'], tags: ['acl', 'cisco', 'ios', 'wildcard', 'access-list', 'access-group', 'established', 'access-class', 'vty', 'filtro'] }),

  // ---------------- Avanzado ----------------
  M({ id: 'ospf', n: 22, title: 'OSPF', level: 'avanzado', block: 'ip', layer: 3, min: 90, ready: true,
    summary: 'Los seis routers del campus se cuentan el mapa entre ellos y buscan otro camino cuando se corta un cable. Vecinos que no se hablan, un portavoz en la troncal, Dijkstra paso a paso, el coste que viene mal de fábrica, la sede en su área y un portátil que se hace pasar por router.',
    goals: ['Hello, vecinos y por qué no llegan a FULL', 'LSA y LSDB: el mismo mapa en todos', 'Dijkstra y el coste, con la referencia bien puesta', 'DR, BDR y la elección sin apropiación', 'Convergencia: qué pasa al cortar un cable', 'Áreas, resumen y la salida a Internet', 'Interfaces pasivas y el intruso'],
    prereqs: ['rutas-estaticas'], tags: ['routing dinamico', 'ospf', 'lsa', 'lsdb', 'dijkstra', 'spf', 'dr', 'bdr', 'abr', 'asbr', 'area', 'hello', 'coste', 'router-id', 'cisco'] }),
  M({ id: 'ipv6', n: 23, title: 'IPv6', level: 'avanzado', block: 'ip', layer: 3, min: 90, ready: true,
    summary: 'El campus con IPv6: leer y acortar direcciones de 128 bits, equipos que se hacen la suya, vecinos sin ARP ni broadcast, un /48 para repartir y la salida a Internet sin NAT. Y lo que eso trae: un cortafuegos que no rompa las webs y un portátil que se anuncia como router.',
    goals: ['Leer, acortar y distinguir direcciones', 'RA, SLAAC y direcciones temporales', 'NDP: vecinos, routers y repetidas', 'Repartir un /48 en redes /64', 'Internet sin NAT, con cortafuegos y sin romper la MTU', 'DNS en el RA, DHCPv6 y los móviles', 'Doble pila, RA falsos y RA Guard'],
    prereqs: ['subredes-vlsm', 'arp-ping'], tags: ['ipv6', 'slaac', 'ndp', 'ra', 'dhcpv6', 'eui-64', 'link-local', 'fe80', 'ula', 'multicast', 'dual stack', 'doble pila', 'nat64', 'ra guard', 'packet too big', 'mtu', 'cisco'] }),
  M({ id: 'vpn', n: 24, title: 'VPN: WireGuard e IPsec', level: 'avanzado', block: 'seguridad', layer: 8, min: 95, ready: true,
    summary: 'Entrar al campus desde una cafetería y unir una sede, con todo cifrado. Montas WireGuard editando los wg0.conf, levantas un túnel IPsec entre dos Cisco y miras como un espía qué se puede leer en cada cable, con túnel y sin él.',
    goals: ['Túnel, cifrado y por qué no son lo mismo', 'WireGuard: claves, wg0.conf y AllowedIPs', 'Reenvío, ruta de vuelta y NAT', 'Túnel dividido o completo, y redes que chocan', 'IPsec sitio a sitio con IKEv2', 'Saber en qué fase falla'],
    prereqs: ['firewall-reglas'], tags: ['vpn', 'wireguard', 'ipsec', 'tunel', 'wg0', 'allowedips', 'ikev2', 'esp', 'gre', 'keepalive', 'split tunnel', 'teletrabajo', 'sitio a sitio', 'cifrado', 'cisco'] }),
  M({ id: 'wifi-empresarial', n: 25, title: 'Wi-Fi empresarial', level: 'avanzado', block: 'seguridad', layer: 1, min: 95, ready: true,
    summary: 'El plano de un edificio con paredes, tres AP que arrastras y un mapa de señal que se pinta solo. Repartes canales, creas redes por VLAN, montas RADIUS para que cada uno entre con su usuario y paseas un móvil por el pasillo a ver si se corta.',
    goals: ['Señal en dBm, paredes y potencia', 'Canales, ancho e interferencias', 'Una red Wi-Fi por VLAN, y el trunk del AP', 'WPA2, WPA3 y qué se puede leer', '802.1X y RADIUS, con la VLAN de cada persona', 'Gemelo malvado, itinerancia y averías'],
    prereqs: ['vlan-8021q'], tags: ['wifi', 'wi-fi', 'ap', 'radius', '802.1x', 'wpa2', 'wpa3', 'enterprise', 'ssid', 'canales', 'dbm', 'roaming', '802.11r', 'evil twin', 'cobertura', 'eduroam', 'visitas'] }),
  M({ id: 'redes-proxmox', n: 26, title: 'Redes en Proxmox', level: 'avanzado', block: 'seguridad', layer: 2, min: 105, ready: true,
    summary: 'Dos servidores Proxmox con sus máquinas virtuales y el switch que los une. Quitas cables, te quedas fuera de la web y vuelves a entrar, mueves máquinas encendidas de un nodo a otro y montas redes con SDN sin tocar el switch.',
    goals: ['vmbr0, VLAN aware y la etiqueta de cada máquina', 'La dirección del nodo, y aplicar sin quedarse fuera', 'Bond active-backup y LACP', 'Migrar una máquina sin apagarla', 'SDN: zonas VLAN, VXLAN y Simple', 'El cortafuegos de tres llaves y las averías'],
    prereqs: ['vlan-8021q', 'lacp'], tags: ['proxmox', 'pve', 'bridge', 'vmbr', 'vmbr0', 'vlan aware', 'bond', 'lacp', 'sdn', 'vnet', 'vxlan', 'migrar', 'migración en caliente', 'clúster', 'mtu', 'máquinas virtuales', 'cortafuegos'] }),
  M({ id: 'redes-docker', n: 27, title: 'Redes en Docker', level: 'avanzado', block: 'seguridad', layer: 3, min: 110, ready: true,
    summary: 'Un servidor con Docker, visto por dentro. Creas redes, publicas puertos y escribes un compose que se levanta de verdad en el mapa. Ves por qué el cortafuegos no se entera de lo que publicas, y por qué a veces un edificio entero deja de llegar.',
    goals: ['docker0, veth y la red de cada contenedor', 'Redes propias, y llamarse por el nombre', 'Publicar puertos, y los dos fallos de siempre', 'Separar la web de la base de datos', 'Compose, host, none y macvlan', 'Docker y ufw, y las redes que chocan'],
    prereqs: ['nat-pat', 'dns', 'firewall-reglas'], tags: ['docker', 'contenedores', 'docker0', 'veth', 'bridge', 'compose', 'macvlan', 'iptables', 'publicar puertos', 'ufw', 'docker-user', 'localhost', 'yaml', 'nat', 'contenedor'] }),
  M({ id: 'seguridad-l2', n: 28, title: 'Seguridad en capa 2', level: 'avanzado', block: 'seguridad', layer: 2, min: 110, ready: true,
    summary: 'El switch de un aula y un intruso enchufado en una toma. Le dejas probar 11 ataques, ves qué consigue, y los vas parando uno a uno. Sin dejar sin red a la impresora ni al teléfono, que es donde falla casi todo el mundo.',
    goals: ['Port security, y qué hacer con un puerto caído', 'DHCP snooping y su tabla', 'ARP inspection e IP source guard', 'Que nadie salte de VLAN', '802.1X, MAB y BPDU Guard', 'La plantilla completa, en orden'],
    prereqs: ['vlan-8021q', 'dhcp', 'arp-ping', 'stp'], tags: ['port security', 'snooping', 'dhcp snooping', 'spoofing', 'arp inspection', 'dai', 'ip source guard', '802.1x', 'mab', 'bpdu guard', 'vlan hopping', 'dtp', 'vlan nativa', 'err-disabled', 'sticky'] }),
  M({ id: 'diagnostico-avanzado', n: 29, title: 'Diagnóstico avanzado', level: 'avanzado', block: 'seguridad', layer: 8, min: 120, ready: true,
    summary: 'Una red con 14 averías posibles y un mapa que no te dice cuál. Capturas en cinco puntos, comparas, trazas el camino, mides qué tamaño cabe y dices qué es antes de tocar nada.',
    goals: ['Un método para descartar, y no para adivinar', 'Leer una captura y filtrarla', 'traceroute y mtr, sin caer en sus trampas', 'MTU, MSS y agujeros negros', 'Demostrar si es la red o el servidor', 'Resolver casos enteros por terminal'],
    prereqs: ['tcp-udp', 'rutas-estaticas'], tags: ['wireshark', 'tcpdump', 'captura', 'traceroute', 'mtr', 'mtu', 'mss', 'pmtud', 'retransmisión', 'rst', 'icmp', 'averías', 'troubleshooting'] }),
  M({ id: 'proyecto-campus', n: 30, title: 'Proyecto: la red de un campus', level: 'avanzado', block: 'seguridad', layer: 8, min: 180, ready: true,
    summary: 'El encargo final: cuatro edificios, más de mil equipos y un presupuesto. Repartes direcciones, eliges cables, duplicas lo que no puede fallar, cierras permisos y te llevas el documento de tu red.',
    goals: ['Pasar de «cuánta gente hay» a un plan de direcciones', 'Acceso, distribución y núcleo, con su presupuesto', 'Que ninguna avería suelta pare el campus', 'OSPF por áreas, DHCP y salida a Internet', 'Una tabla de permisos que se entiende', 'Auditar, hacer un simulacro y documentar'],
    prereqs: ['ospf', 'firewall-reglas', 'redes-proxmox'], tags: ['diseño', 'umcc', 'campus', 'vlsm', 'núcleo', 'distribución', 'redundancia', 'presupuesto', 'documentación', 'auditoría', 'proyecto'] }),
];

export const byId = (id: string) => MODULES.find((m) => m.id === id);
export const levelOf = (id: LevelId) => LEVELS.find((l) => l.id === id)!;
export const blockOf = (id: BlockId) => BLOCKS.find((b) => b.id === id)!;
export const modulesOfLevel = (id: LevelId) => MODULES.filter((m) => m.level === id);

/** Modos de cada módulo, en el orden en que se recomiendan. */
export const MODES = [
  { id: 'conceptos', name: 'Conceptos', blurb: 'La teoría, con diagramas y sin prisas.' },
  { id: 'aprender', name: 'Aprender', blurb: 'Lecciones guiadas paso a paso en el laboratorio.' },
  { id: 'retos', name: 'Retos', blurb: 'Problemas para resolver solo. Menos pistas, más estrellas.' },
  { id: 'libre', name: 'Libre', blurb: 'El laboratorio entero para probar lo que quieras.' },
  { id: 'test', name: 'Test', blurb: 'Apruébalo para completar el módulo y desbloquear los siguientes.' },
] as const;
export type ModeId = (typeof MODES)[number]['id'];
