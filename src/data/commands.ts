// Guías de comandos de red en Linux. La salida de ejemplo se genera con el mismo simulador que los laboratorios.
import type { Fault } from '../engine/layers';

export interface Cmd {
  id: string;
  /** cómo se escribe */
  name: string;
  layer: 1 | 2 | 3 | 4 | 7;
  summary: string;
  /** explicación en HTML */
  what: string;
  syntax: [string, string][];
  /** orden cuya salida se comenta */
  demo: string;
  demoFault?: Fault;
  /** [texto que aparece en la salida, qué significa] */
  notes: [string, string][];
  flags: [string, string][];
  errors: [string, string][];
  win: string;
  tryCmds: string[];
  scenarios: [string, Fault][];
  mods: string[];
}

const SANA: [string, Fault] = ['Red sana', 'none'];

export const CMDS: Cmd[] = [
  {
    id: 'ip-a', name: 'ip a', layer: 3,
    summary: 'Muestra tus interfaces de red y las direcciones IP que tiene cada una.',
    what: `<p><code>ip a</code> es la forma corta de <code>ip address</code>. Es lo primero que se mira cuando un equipo «no tiene red»: ¿qué interfaces hay?, ¿están encendidas?, ¿tienen dirección IP?, ¿de qué red?</p><p>Sustituye al antiguo <code>ifconfig</code>, que ya no viene instalado en muchas distribuciones.</p>`,
    syntax: [['ip a', 'todas las interfaces con todas sus direcciones'], ['ip a show eth0', 'solo una interfaz'], ['ip -br a', 'resumen: una línea por interfaz'], ['ip -4 a', 'solo direcciones IPv4']],
    demo: 'ip a',
    notes: [
      ['2: eth0', 'Número y nombre de la interfaz. En equipos modernos se llaman enp3s0, eno1 o wlp2s0; en máquinas virtuales, eth0 o ens18.'],
      ['LOWER_UP', 'Hay señal en el cable (capa 1). Si en su lugar pone NO-CARRIER, el cable está suelto o roto.'],
      ['state UP', 'La interfaz está encendida y con enlace.'],
      ['link/ether', 'La dirección MAC de la tarjeta (capa 2).'],
      ['inet 192.168.10.23/24', 'La dirección IPv4 y su prefijo: /24 significa máscara 255.255.255.0.'],
      ['dynamic', 'La IP la dio un servidor DHCP. Si no aparece, está puesta a mano.'],
    ],
    flags: [['-br', 'formato breve, ideal para ver muchas interfaces'], ['-4 / -6', 'solo IPv4 o solo IPv6'], ['-c', 'en colores'], ['show <interfaz>', 'filtra una interfaz']],
    errors: [
      ['No hay línea inet', 'La interfaz no tiene IP. Si usas DHCP, el servidor no contestó: mira el cable y la VLAN.'],
      ['inet 169.254.x.x', 'IP «de emergencia» que el equipo se pone solo cuando el DHCP no responde.'],
      ['state DOWN y NO-CARRIER', 'No hay enlace: cable, roseta o puerto del switch.'],
      ['IP de otra red', 'Alguien la puso a mano mal. Compárala con la red de tu aula.'],
    ],
    win: '<code>ipconfig</code> (o <code>ipconfig /all</code> para ver también MAC, DHCP y DNS).',
    tryCmds: ['ip a', 'ip -br a', 'ip a show eth0', 'hostname -I'],
    scenarios: [SANA, ['Sin cable', 'cable'], ['IP mal puesta', 'ip']],
    mods: ['que-es-una-red', 'modelo-por-capas', 'ipv4-mascaras', 'dhcp'],
  },
  {
    id: 'ip-link', name: 'ip link', layer: 1,
    summary: 'Estado del enlace de cada interfaz: si está encendida y si hay señal en el cable.',
    what: `<p><code>ip link</code> enseña solo la parte física y de enlace: el nombre de la interfaz, si está activada, si detecta señal, la MTU y la MAC. Sin direcciones IP.</p><p>Es la prueba de la <b>capa 1</b> en un diagnóstico de abajo arriba.</p>`,
    syntax: [['ip link', 'todas las interfaces'], ['ip link show eth0', 'una sola'], ['sudo ip link set eth0 down', 'apagar la interfaz'], ['sudo ip link set eth0 up', 'encenderla']],
    demo: 'ip link show eth0',
    notes: [
      ['BROADCAST,MULTICAST,UP,LOWER_UP', 'Las banderas. UP: la interfaz está activada por el sistema. LOWER_UP: hay señal física.'],
      ['mtu 1500', 'Tamaño máximo de un paquete en bytes. 1500 es lo normal en Ethernet.'],
      ['state UP', 'Resumen del estado. DOWN si no hay enlace.'],
      ['52:54:00:3a:1c:07', 'La MAC de la tarjeta.'],
    ],
    flags: [['-br', 'una línea por interfaz con su MAC'], ['set <if> up|down', 'activar o desactivar (necesita sudo)'], ['set <if> mtu 9000', 'cambiar la MTU']],
    errors: [
      ['NO-CARRIER', 'La interfaz está activada pero no hay señal: cable suelto, roto, o el puerto del switch apagado.'],
      ['Sin la bandera UP', 'Alguien desactivó la interfaz. Actívala con sudo ip link set eth0 up.'],
      ['RTNETLINK answers: Operation not permitted', 'Cambiar una interfaz necesita permisos de administrador: usa sudo.'],
    ],
    win: '<code>Get-NetAdapter</code> en PowerShell.',
    tryCmds: ['ip link', 'ip -br link', 'sudo ip link set eth0 down', 'ip link show eth0', 'sudo ip link set eth0 up'],
    scenarios: [SANA, ['Sin cable', 'cable']],
    mods: ['medios-y-cables', 'modelo-por-capas'],
  },
  {
    id: 'ipcalc', name: 'ipcalc', layer: 3,
    summary: 'Calcula la red, el broadcast y el rango de equipos de una IP con su máscara, en decimal y en bits.',
    what: `<p><code>ipcalc</code> hace las cuentas de IPv4 por ti. A partir de una IP y su prefijo (o su máscara) te dice la dirección de red, la de broadcast, la primera y la última IP para equipos y cuántos caben.</p><p>Escribe cada dirección también en binario, con un espacio justo donde acaba la parte de red: así ves qué bits son de red y cuáles de host. No siempre viene instalado; en Debian y Ubuntu: <code>sudo apt install ipcalc</code>.</p>`,
    syntax: [['ipcalc 192.168.10.23/24', 'con prefijo'], ['ipcalc 192.168.10.23 255.255.255.0', 'con la máscara en decimal'], ['ipcalc 10.1.2.3', 'sin máscara: usa la de su clase antigua'], ['ipcalc -b 172.16.40.9/20', 'solo en decimal, sin los bits']],
    demo: 'ipcalc 192.168.10.23/26',
    notes: [
      ['Netmask:   255.255.255.192 = 26', 'La máscara en decimal y su prefijo: 26 bits a 1.'],
      ['Wildcard:', 'La máscara al revés, con unos en la parte de host. La usan las ACL y OSPF.'],
      ['Network:   192.168.10.0/26', 'La dirección de red: la IP con todos los bits de host a 0.'],
      ['HostMin:', 'La primera IP que puede llevar un equipo. HostMax es la última.'],
      ['Broadcast: 192.168.10.63', 'Todos los bits de host a 1: un paquete aquí llega a toda la red.'],
      ['Hosts/Net: 62', 'Equipos que caben: 2 elevado a los bits de host (6), menos 2.'],
    ],
    flags: [['-b', 'sin los bits: solo en decimal'], ['-n', 'sin colores']],
    errors: [
      ['INVALID ADDRESS', 'Algún número pasa de 255 o la IP está mal escrita.'],
      ['INVALID MASK1', 'La máscara tiene unos y ceros mezclados, o el prefijo pasa de 32.'],
      ['ipcalc: orden no encontrada', 'No está instalado: sudo apt install ipcalc.'],
    ],
    win: 'Windows no trae nada parecido. Dentro de WSL (Linux en Windows) puedes instalar <code>ipcalc</code>, o usar la calculadora del módulo 5.',
    tryCmds: ['ipcalc 192.168.10.23/24', 'ipcalc 172.16.40.9/20', 'ipcalc 10.0.0.77/30', 'ipcalc 192.168.1.5 255.255.255.128'],
    scenarios: [SANA],
    mods: ['ipv4-mascaras', 'subredes-vlsm'],
  },
  {
    id: 'ip-route', name: 'ip route', layer: 3,
    summary: 'La tabla de rutas: a qué redes llegas directamente y cuál es tu puerta de enlace.',
    what: `<p>Cada vez que tu equipo envía un paquete, mira esta tabla para decidir si el destino está en su propia red (lo entrega directamente) o si tiene que dárselo al <b>router</b> (la puerta de enlace o <i>gateway</i>).</p><p>La línea <code>default</code> es la ruta por defecto: «todo lo que no conozca, al gateway».</p>`,
    syntax: [['ip route', 'la tabla completa (se abrevia ip r)'], ['ip route get 8.8.8.8', 'por dónde saldría un paquete hacia esa IP'], ['sudo ip route add default via 192.168.10.1', 'poner la puerta de enlace'], ['sudo ip route add 10.99.0.0/24 via 192.168.10.254', 'una ruta estática: esa red, por ese otro router'], ['sudo ip route del default', 'quitar la ruta por defecto']],
    demo: 'ip route',
    notes: [
      ['default via 192.168.10.1', 'La puerta de enlace. Todo lo que no es de tu red va a este router.'],
      ['proto dhcp', 'La ruta la configuró el DHCP.'],
      ['192.168.10.0/24 dev eth0', 'Tu red local: esas IP se alcanzan directamente por eth0, sin router.'],
      ['src 192.168.10.23', 'La IP de origen que se usa por esa ruta.'],
    ],
    flags: [['get <ip>', 'qué ruta se usaría'], ['add / del', 'añadir o quitar rutas (con sudo)']],
    errors: [
      ['No hay línea default', 'Sin puerta de enlace: llegas a tu red, pero no a Internet. Un ping fuera da «Network is unreachable».'],
      ['El gateway no está en tu red', 'Si la IP del equipo es de otra red, el gateway no es alcanzable y la ruta por defecto no se instala.'],
      ['linkdown', 'La ruta existe pero la interfaz no tiene enlace.'],
    ],
    win: '<code>route print</code> o <code>Get-NetRoute</code>.',
    tryCmds: ['ip route', 'ip r', 'ping -c 2 192.168.10.1', 'ping -c 2 8.8.8.8'],
    scenarios: [SANA, ['IP mal puesta', 'ip']],
    mods: ['gateway', 'rutas-estaticas', 'modelo-por-capas', 'dhcp'],
  },
  {
    id: 'ip-neigh', name: 'ip neigh', layer: 2,
    summary: 'La caché ARP: qué MAC tiene cada IP vecina de tu red local.',
    what: `<p>Para mandar una trama a una IP de tu red, el equipo necesita su <b>MAC</b>. La pregunta con <b>ARP</b> («¿quién tiene esta IP?») y guarda la respuesta en una caché. <code>ip neigh</code> la enseña.</p><p>Es la prueba de la <b>capa 2</b>: si no consigues la MAC del gateway, nada de lo de encima va a funcionar.</p>`,
    syntax: [['ip neigh', 'la caché ARP (se abrevia ip n)'], ['sudo ip neigh flush all', 'vaciarla']],
    demo: 'ip neigh',
    notes: [
      ['192.168.10.1', 'La IP del vecino, en este caso el gateway.'],
      ['lladdr', 'La MAC que respondió a la pregunta ARP.'],
      ['REACHABLE', 'Confirmado hace poco: se puede hablar con él.'],
    ],
    flags: [['flush all', 'vaciar la caché'], ['show dev eth0', 'solo los vecinos de una interfaz']],
    errors: [
      ['FAILED', 'Se preguntó por ARP y nadie contestó. El equipo está apagado o en otra VLAN.'],
      ['INCOMPLETE', 'Pregunta enviada, esperando respuesta.'],
      ['Vacía', 'Todavía no se ha hablado con nadie. Haz un ping y vuelve a mirar.'],
    ],
    win: '<code>arp -a</code>.',
    tryCmds: ['ip neigh', 'ping -c 1 192.168.10.1', 'ip n'],
    scenarios: [SANA, ['Puerto en otra VLAN', 'vlan']],
    mods: ['arp-ping', 'vlan-8021q', 'modelo-por-capas'],
  },
  {
    id: 'ping', name: 'ping', layer: 3,
    summary: 'Comprueba si un equipo responde y cuánto tarda, con mensajes ICMP.',
    what: `<p><code>ping</code> manda mensajes <b>ICMP echo request</b> y espera el <b>echo reply</b>. Si llegan, hay camino de ida y vuelta por IP. También dice cuánto tarda (latencia) y si se pierden paquetes.</p><p>En Linux no se para solo: usa <code>-c</code> para indicar cuántos enviar, o <kbd>Ctrl</kbd>+<kbd>C</kbd> para cortarlo.</p>`,
    syntax: [['ping -c 4 192.168.10.1', 'cuatro pings al gateway'], ['ping -c 4 example.com', 'por nombre: primero lo resuelve por DNS'], ['ping -i 0.2 -c 20 host', 'más rápido, para ver pérdidas']],
    demo: 'ping -c 4 192.168.10.1',
    notes: [
      ['56(84) bytes', '56 bytes de datos; 84 con las cabeceras ICMP e IP.'],
      ['icmp_seq=1', 'Número de secuencia: si falta alguno, ese se perdió.'],
      ['ttl=64', 'TTL de la respuesta. Baja 1 en cada router del camino.'],
      ['time=', 'Ida y vuelta en milisegundos. En una LAN, menos de 1 ms.'],
      ['0% packet loss', 'Porcentaje de pings sin respuesta.'],
      ['rtt min/avg/max/mdev', 'Mínimo, media, máximo y variación. Una mdev alta indica una red irregular.'],
    ],
    flags: [['-c N', 'enviar N y parar'], ['-i S', 'segundos entre pings'], ['-s B', 'tamaño de los datos'], ['-W S', 'cuánto esperar cada respuesta'], ['-4 / -6', 'forzar IPv4 o IPv6']],
    errors: [
      ['Destination Host Unreachable', 'En tu propia red, nadie respondió al ARP: equipo apagado, IP equivocada o VLAN distinta.'],
      ['Network is unreachable', 'No hay ruta: falta la puerta de enlace o la IP del equipo es de otra red.'],
      ['Temporary failure in name resolution', 'No se pudo resolver el nombre: falla el DNS. Prueba con la IP.'],
      ['100% packet loss sin más mensajes', 'Los paquetes salen pero no vuelven: un firewall bloquea ICMP, o se pierden más allá del router.'],
    ],
    win: '<code>ping -n 4 host</code> (en Windows se detiene solo tras 4).',
    tryCmds: ['ping -c 4 192.168.10.1', 'ping -c 3 example.com', 'ping -c 2 192.168.10.30', 'ping -c 2 8.8.8.8'],
    scenarios: [SANA, ['DNS caído', 'dns'], ['Puerto en otra VLAN', 'vlan'], ['IP mal puesta', 'ip']],
    mods: ['arp-ping', 'modelo-por-capas', 'gateway'],
  },
  {
    id: 'traceroute', name: 'traceroute', layer: 3,
    summary: 'Enseña los routers por los que pasa el camino hasta un destino.',
    what: `<p><code>traceroute</code> manda paquetes con <b>TTL</b> 1, 2, 3… Cada router que los recibe con TTL 0 los descarta y avisa con un mensaje ICMP. Así se descubre, salto a salto, el camino.</p><p>Sirve para saber <b>dónde</b> se corta algo: en tu red, en el router del campus o más allá.</p>`,
    syntax: [['traceroute example.com', 'el camino hasta un destino'], ['traceroute -n 8.8.8.8', 'sin resolver nombres (más rápido)'], ['tracepath example.com', 'alternativa que no necesita permisos']],
    demo: 'traceroute example.com',
    notes: [
      ['_gateway (192.168.10.1)', 'Primer salto: tu puerta de enlace.'],
      ['ms', 'Tres medidas de tiempo por salto. Deberían crecer según te alejas.'],
      ['* * *', 'Ese router no contesta (lo tiene bloqueado). No es necesariamente un fallo si los siguientes responden.'],
      ['example.com (203.0.113.10)', 'Último salto: el destino.'],
    ],
    flags: [['-n', 'no resolver nombres'], ['-I', 'usar ICMP en vez de UDP'], ['-T -p 443', 'usar TCP a un puerto (atraviesa más firewalls)'], ['-m N', 'máximo de saltos']],
    errors: [
      ['Asteriscos a partir del salto 2', 'Tu router no tiene salida, o el siguiente bloquea todo.'],
      ['Solo asteriscos', 'Ni siquiera responde el gateway: problema en tu red local.'],
      ['El tiempo salta de golpe en un salto', 'Ahí hay un enlace lento o saturado (o muy lejano).'],
    ],
    win: '<code>tracert example.com</code>.',
    tryCmds: ['traceroute example.com', 'traceroute -n 8.8.8.8', 'tracepath example.com'],
    scenarios: [SANA],
    mods: ['gateway', 'diagnostico-avanzado', 'rutas-estaticas'],
  },
  {
    id: 'nslookup', name: 'nslookup', layer: 7,
    summary: 'Pregunta al DNS qué dirección IP tiene un nombre.',
    what: `<p><code>nslookup</code> manda una consulta DNS y enseña la respuesta. Es la forma rápida de saber si un problema es «de nombres»: si el nombre no se resuelve pero la IP responde a ping, el culpable es el DNS.</p><p>Puedes preguntar a un servidor concreto poniéndolo al final, para comparar.</p>`,
    syntax: [['nslookup example.com', 'pregunta al DNS configurado'], ['nslookup example.com 1.1.1.1', 'pregunta a otro servidor'], ['nslookup intranet', 'nombre corto: se completa con el dominio de búsqueda']],
    demo: 'nslookup example.com',
    notes: [
      ['Server:', 'El servidor DNS que ha contestado. Sale de /etc/resolv.conf.'],
      ['#53', 'El DNS usa el puerto 53.'],
      ['Non-authoritative answer', 'La respuesta viene de una caché, no del servidor dueño del dominio. Es lo normal.'],
      ['Address: 203.0.113.10', 'La IP que corresponde al nombre.'],
    ],
    flags: [['<nombre> <servidor>', 'preguntar a un servidor concreto'], ['-type=MX', 'otro tipo de registro'], ['-debug', 'enseñarlo todo']],
    errors: [
      ["server can't find …: NXDOMAIN", 'El nombre no existe. Revisa que esté bien escrito.'],
      ['SERVFAIL', 'El servidor DNS tiene un problema. Prueba con otro servidor: si funciona, el fallo es tu DNS.'],
      ['connection timed out; no servers could be reached', 'No llegas al servidor DNS: red caída o IP del DNS mal configurada.'],
    ],
    win: '<code>nslookup</code> también existe en Windows, con la misma sintaxis.',
    tryCmds: ['nslookup example.com', 'nslookup intranet', 'nslookup example.com 1.1.1.1', 'nslookup noexiste.example.com'],
    scenarios: [SANA, ['DNS caído', 'dns']],
    mods: ['dns', 'modelo-por-capas'],
  },
  {
    id: 'dig', name: 'dig', layer: 7,
    summary: 'Consulta DNS con todo detalle: tipo de registro, estado, TTL y servidor.',
    what: `<p><code>dig</code> hace lo mismo que nslookup pero enseña la respuesta completa, tal como viene del servidor. Es la herramienta de quien administra DNS.</p><p>Con <code>+short</code> da solo la respuesta, ideal para scripts.</p>`,
    syntax: [['dig example.com', 'registro A, salida completa'], ['dig example.com MX', 'otro tipo de registro'], ['dig +short example.com', 'solo la respuesta'], ['dig @1.1.1.1 example.com', 'preguntar a un servidor concreto']],
    demo: 'dig example.com',
    notes: [
      ['status: NOERROR', 'Todo bien. NXDOMAIN: no existe. SERVFAIL: el servidor falló.'],
      ['QUESTION SECTION', 'Lo que se preguntó: nombre, clase (IN) y tipo (A).'],
      ['ANSWER SECTION', 'La respuesta. El número es el TTL: segundos que se puede guardar en caché.'],
      ['Query time', 'Cuánto tardó el servidor.'],
      ['SERVER:', 'Quién contestó.'],
    ],
    flags: [['+short', 'solo la respuesta'], ['@servidor', 'a quién preguntar'], ['A, AAAA, MX, NS, CNAME, TXT', 'tipo de registro'], ['-x <ip>', 'resolución inversa (PTR)']],
    errors: [
      ['status: NXDOMAIN', 'El nombre no existe.'],
      ['status: SERVFAIL', 'El servidor no pudo resolver. Prueba con @1.1.1.1.'],
      ['communications error … timed out', 'No llegas al servidor DNS.'],
    ],
    win: '<code>Resolve-DnsName example.com -Type MX</code> en PowerShell.',
    tryCmds: ['dig example.com', 'dig +short example.com', 'dig example.com MX', 'dig www.example.com CNAME', 'dig @1.1.1.1 example.com', 'dig noexiste.example.com'],
    scenarios: [SANA, ['DNS caído', 'dns']],
    mods: ['dns'],
  },
  {
    id: 'ethtool', name: 'ethtool', layer: 1,
    summary: 'Velocidad, dúplex, autonegociación y si la tarjeta detecta enlace.',
    what: `<p><code>ethtool</code> habla directamente con el driver de la tarjeta de red. Dice a qué velocidad y en qué dúplex se ha negociado el enlace, y si hay señal.</p><p>Es la herramienta para «la red va lenta»: un enlace a 100 Mb/s en vez de 1000, o en half dúplex, se ve aquí.</p>`,
    syntax: [['ethtool eth0', 'estado del enlace'], ['ethtool -S eth0', 'contadores: errores CRC, colisiones…'], ['sudo ethtool -s eth0 autoneg on', 'volver a autonegociación']],
    demo: 'ethtool eth0',
    notes: [
      ['Supported link modes', 'Lo que la tarjeta sabe hacer.'],
      ['Speed: 1000Mb/s', 'Velocidad negociada.'],
      ['Duplex: Full', 'Full: los dos sentidos a la vez. Half en un switch moderno es mala señal.'],
      ['Auto-negotiation: on', 'La tarjeta negocia sola con el switch. Lo recomendable.'],
      ['Link detected: yes', 'Hay señal en el cable.'],
    ],
    flags: [['-S', 'estadísticas del driver'], ['-s … speed … duplex … autoneg …', 'cambiar ajustes (con sudo)'], ['-i', 'driver y firmware']],
    errors: [
      ['Link detected: no', 'Sin señal: cable, roseta o puerto del switch.'],
      ['Speed: 100Mb/s en una tarjeta Gigabit', 'Cable con pares dañados o sin los cuatro pares, o un switch de 100.'],
      ['Duplex: Half', 'Posible dúplex distinto: un lado fijado a mano y el otro en automático.'],
    ],
    win: '<code>Get-NetAdapter | Format-List Name, LinkSpeed, FullDuplex</code>.',
    tryCmds: ['ethtool eth0', 'ethtool -S eth0', 'ip link show eth0'],
    scenarios: [SANA, ['Sin cable', 'cable']],
    mods: ['medios-y-cables'],
  },
  {
    id: 'curl', name: 'curl', layer: 7,
    summary: 'Hace una petición web desde el terminal y enseña lo que contesta el servidor.',
    what: `<p><code>curl</code> es un cliente HTTP (y de muchos protocolos más). Con <code>-I</code> pide solo las cabeceras: el <b>código de estado</b> dice si la web funciona (200), redirige (301), no existe (404) o falla (500).</p><p>Es la prueba de la <b>capa 7</b>: si curl funciona, la red y el servicio están bien.</p>`,
    syntax: [['curl -I http://intranet', 'solo cabeceras'], ['curl -v http://intranet', 'todo el diálogo'], ['curl -L http://example.com', 'seguir redirecciones'], ['curl http://intranet:8080', 'a otro puerto']],
    demo: 'curl -I http://intranet',
    notes: [
      ['HTTP/1.1 200 OK', 'Código de estado. 2xx bien, 3xx redirección, 4xx error tuyo, 5xx error del servidor.'],
      ['Server:', 'Programa que sirve la web.'],
      ['Content-Type:', 'Qué es lo que devuelve: HTML, JSON, una imagen…'],
    ],
    flags: [['-I', 'solo cabeceras (HEAD)'], ['-v', 'detalle de la conexión'], ['-L', 'seguir redirecciones'], ['-k', 'ignorar el certificado (solo para pruebas)'], ['-o fichero', 'guardar la respuesta']],
    errors: [
      ['(6) Could not resolve host', 'Falla el DNS.'],
      ["(7) Failed to connect … Couldn't connect to server", 'El equipo responde pero nadie escucha en ese puerto: servicio parado o puerto equivocado.'],
      ['(28) … Timeout was reached', 'No hay respuesta: un firewall descarta los paquetes.'],
      ['HTTP 500', 'La red va bien; falla la aplicación del servidor.'],
    ],
    win: '<code>curl.exe -I http://intranet</code> (viene con Windows 10 y 11).',
    tryCmds: ['curl -I http://intranet', 'curl -v http://intranet', 'curl -I http://example.com', 'curl http://intranet:8080'],
    scenarios: [SANA, ['DNS caído', 'dns'], ['Puerto filtrado', 'port'], ['Error 500', 'http']],
    mods: ['http-tls', 'modelo-por-capas'],
  },
  {
    id: 'nc', name: 'nc', layer: 4,
    summary: 'Comprueba si un puerto TCP está abierto en un equipo.',
    what: `<p><code>nc</code> (netcat) abre conexiones TCP o UDP a mano. Con <code>-zv</code> solo intenta conectar y dice si el puerto responde.</p><p>Es la prueba de la <b>capa 4</b>: el equipo responde a ping, pero ¿está el servicio escuchando? ¿lo bloquea un firewall?</p>`,
    syntax: [['nc -zv intranet 80', '¿responde el puerto 80?'], ['nc -zv -w 3 host 443', 'esperar como mucho 3 segundos'], ['nc -zvu host 53', 'probar un puerto UDP']],
    demo: 'nc -zv intranet 80',
    notes: [['succeeded!', 'Se completó la conexión TCP: alguien escucha en ese puerto.'], ['[tcp/http]', 'El servicio que suele usar ese puerto.']],
    flags: [['-z', 'solo comprobar, sin enviar datos'], ['-v', 'explicar el resultado'], ['-w N', 'tiempo máximo'], ['-u', 'UDP']],
    errors: [
      ['Connection refused', 'El equipo contesta, pero no hay ningún programa en ese puerto.'],
      ['timed out', 'Nadie contesta: un firewall está descartando los paquetes.'],
      ['No route to host', 'No llegas al equipo: es un problema de capa 3 o de más abajo.'],
    ],
    win: '<code>Test-NetConnection intranet -Port 80</code> en PowerShell.',
    tryCmds: ['nc -zv intranet 80', 'nc -zv intranet 22', 'nc -zv intranet 443', 'nc -zv repo.example.org 22'],
    scenarios: [SANA, ['Puerto filtrado', 'port']],
    mods: ['tcp-udp', 'firewall', 'modelo-por-capas'],
  },
  {
    id: 'ss', name: 'ss', layer: 4,
    summary: 'Lista los puertos que tiene abiertos tu propio equipo y qué programa los usa.',
    what: `<p><code>ss</code> (socket statistics) enseña las conexiones y los puertos en escucha de tu equipo. Sustituye al antiguo <code>netstat</code>.</p><p>Si montas un servicio y no responde desde fuera, lo primero es comprobar aquí que de verdad está escuchando, y en qué dirección.</p>`,
    syntax: [['ss -tln', 'puertos TCP en escucha, en números'], ['ss -tlnp', 'además, qué proceso los usa'], ['ss -uln', 'puertos UDP'], ['ss -tn', 'conexiones TCP establecidas']],
    demo: 'ss -tlnp',
    notes: [
      ['LISTEN', 'El puerto está esperando conexiones.'],
      ['0.0.0.0:22', 'Escucha en todas las interfaces: accesible desde la red.'],
      ['127.0.0.1:631', 'Solo escucha en local: desde fuera no se puede llegar.'],
      ['users:(("sshd"))', 'El programa que tiene el puerto abierto.'],
    ],
    flags: [['-t / -u', 'TCP o UDP'], ['-l', 'solo en escucha'], ['-n', 'números en vez de nombres'], ['-p', 'proceso (necesita sudo para ver los de otros usuarios)']],
    errors: [
      ['El puerto no aparece', 'El servicio no está arrancado, o escucha en otro puerto.'],
      ['Aparece en 127.0.0.1', 'Solo es accesible desde el propio equipo: cambia la configuración del servicio.'],
    ],
    win: '<code>netstat -an</code> o <code>Get-NetTCPConnection -State Listen</code>.',
    tryCmds: ['ss -tln', 'ss -tlnp', 'ss -uln'],
    scenarios: [SANA],
    mods: ['tcp-udp'],
  },
  {
    id: 'resolv-conf', name: 'cat /etc/resolv.conf', layer: 7,
    summary: 'Qué servidor DNS usa tu equipo y con qué dominio completa los nombres cortos.',
    what: `<p>El fichero <code>/etc/resolv.conf</code> dice a qué servidor DNS pregunta el equipo. Normalmente lo escribe el DHCP o NetworkManager: no se edita a mano.</p><p>La línea <code>search</code> hace que al escribir <code>intranet</code> se pruebe también <code>intranet.campus.lab</code>.</p>`,
    syntax: [['cat /etc/resolv.conf', 'servidores DNS'], ['cat /etc/hosts', 'nombres fijados a mano, que se miran antes que el DNS'], ['resolvectl status', 'en sistemas con systemd-resolved']],
    demo: 'cat /etc/resolv.conf',
    notes: [['search campus.lab', 'Dominio con el que se completan los nombres cortos.'], ['nameserver', 'El servidor DNS. Puede haber varios: se prueban en orden.']],
    flags: [['/etc/hosts', 'tabla de nombres local'], ['/etc/nsswitch.conf', 'en qué orden se consultan hosts y DNS']],
    errors: [['nameserver 127.0.0.53', 'Normal en Ubuntu: un DNS local (systemd-resolved) reenvía al de verdad.'], ['Sin nameserver', 'El equipo no sabe a quién preguntar: nada se resuelve por nombre.']],
    win: '<code>ipconfig /all</code>, apartado «Servidores DNS».',
    tryCmds: ['cat /etc/resolv.conf', 'cat /etc/hosts', 'nslookup intranet'],
    scenarios: [SANA],
    mods: ['dns', 'dhcp'],
  },
];

export const CMD_GROUPS: { layer: 1 | 2 | 3 | 4 | 7; title: string; blurb: string }[] = [
  { layer: 1, title: 'Física y enlace', blurb: '¿Hay cable? ¿A qué velocidad? ¿Conozco las MAC de mis vecinos?' },
  { layer: 3, title: 'Red', blurb: '¿Tengo IP? ¿Por dónde salgo? ¿Llego al otro equipo?' },
  { layer: 4, title: 'Transporte', blurb: '¿Está abierto el puerto? ¿Qué escucha mi equipo?' },
  { layer: 7, title: 'Aplicación', blurb: '¿Se resuelve el nombre? ¿Contesta la web?' },
];
export const groupOf = (c: Cmd) => (c.layer <= 2 ? 1 : c.layer);
