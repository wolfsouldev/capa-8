// @ts-nocheck
// Diagramas y fichas de concepto portados de Aprende VLAN (generado por scratchpad/gen/port_vlan.py).
import { G, mk, vcolor as color, INK as NV, MUTE as MU, FONT, OK as GRN, BAD as RED, WARN as AMB, ACC, GREY } from '../../kit/diagram';
const CF = FONT.d, MF = FONT.m, SF = FONT.b;
const C1 = color(1), C8 = color(8), C10 = color(10), C30 = color(30), C172 = color(172);
void mk; void SF; void C1;
export const DG={
lan:()=>G.svg(300,'Cinco equipos conectados a un switch',
  G.sw(40,130,560,'',56)+G.t(52,155,['SWITCH','VLAN 1 EN','TODOS'],{f:MF,s:9,c:'#9aa1a8',a:'start',ls:'.12em',lh:1.3})+
  [[160,1,-1,'pc','PC-A'],[240,2,1,'pc','PC-C'],[320,3,-1,'pc','PC-B'],[400,4,1,'pc','Impresora'],[480,5,-1,'server','Servidor']].map(([x,n,s,k,nm])=>
    (s<0?G.w([[x,76],[x,148]],C1)+G.dev(x,50,k,nm,'1/0/'+n):G.w([[x,168],[x,224]],C1)+G.dev(x,250,k,nm,'1/0/'+n))+G.port(x,158,n,C1)).join('')),
mac:()=>{let x=26;const F=[['MAC destino',110,'6 B'],['MAC origen',110,'6 B'],['Tipo',62,'2 B'],['Datos',220,'46–1500 B'],['FCS',62,'4 B']];
  return G.svg(200,'Partes de una trama Ethernet y de una dirección MAC',
  F.map(([n,w,b])=>{const s=G.box(x,16,w,40,n,{s:13})+G.t(x+w/2,74,b,{f:MF,s:10,c:'#9aa1a8'});x+=w+6;return s;}).join('')+
  G.t(26,135,'Una MAC:',{a:'start',f:CF,s:14,w:700,c:NV})+
  G.box(110,112,160,36,'3C:52:82',{fill:'#e7edfa',st:'#aebfe8',f:MF,s:15})+G.box(272,112,160,36,'1A:9F:04',{f:MF,s:15})+
  G.t(190,170,'fabricante (OUI)',{s:12,c:MU})+G.t(352,170,'número de la tarjeta',{s:12,c:MU})+
  G.box(460,112,154,36,'FF:FF:FF:FF:FF:FF',{fill:NV,st:NV,c:'#fff',f:MF,s:11.5})+G.t(537,170,'broadcast: para todos',{s:12,c:MU}));},
bcast:()=>{const pan=(ox,title,cs,res,cap)=>G.panel(ox,10,300,230)+G.t(ox+150,34,title,{f:CF,s:14,w:700,c:NV,ls:'.06em'})+G.sw(ox+20,120,260,'',40)+
  [0,1,2,3].map(i=>{const x=ox+60+i*60;return G.w([[x,94],[x,130]],cs[i])+G.port(x,140,i+1,cs[i])+G.mini(x,78,cs[i],i?'PC'+(i+1):'envía')+(i?(res[i]?G.ok(x+19,64,8):G.bad(x+19,64,8)):G.env(x,112,GREY));}).join('')+
  G.t(ox+150,190,cap[0],{f:CF,s:14,w:700,c:NV})+G.t(ox+150,210,cap[1],{s:12.5,c:MU});
  return G.svg(250,'Broadcast sin VLAN y con dos VLAN',pan(10,'SIN VLAN',[C1,C1,C1,C1],[1,1,1,1],['Un solo dominio','lo reciben todos'])+pan(330,'CON 2 VLAN',[C10,C10,C30,C30],[1,1,0,0],['Dos dominios','solo llega a su VLAN']));},
mactab:()=>G.svg(250,'El switch aprende las MAC en su tabla',
  G.sw(20,130,280,'SWITCH',50)+[[70,'A · …:0A'],[160,'B · …:0B'],[250,'C · …:0C']].map(([x,l],i)=>G.w([[x,86],[x,142]],C10)+G.port(x,152,i+1,C10)+G.mini(x,70,C10,l)).join('')+
  G.env(70,114,GREY)+
  G.t(24,196,['① Aprende: la MAC de A está en el puerto 1','② Busca B: si la conoce, sale solo por su puerto','③ Si no la conoce: inunda toda la VLAN'],{a:'start',s:12.5,c:NV,lh:1.45})+
  G.t(475,26,'TABLA MAC',{f:CF,s:13,w:700,c:NV,ls:'.1em'})+`<rect x="330" y="38" width="290" height="136" rx="10" fill="#fffdf8" stroke="#cfc5ae"/><path d="M331 39h288v30H331z" fill="#e7edfa"/>`+
  G.t(345,58,'MAC',{a:'start',f:CF,s:12.5,w:700,c:NV})+G.t(490,58,'Puerto',{a:'start',f:CF,s:12.5,w:700,c:NV})+G.t(568,58,'VLAN',{a:'start',f:CF,s:12.5,w:700,c:NV})+
  [['AA:BB:CC:00:00:0A','1/0/1','10'],['AA:BB:CC:00:00:0B','1/0/2','10']].map((r,i)=>`<path d="M331 ${69+i*34}h288" stroke="#ebe3d2"/>`+G.t(345,90+i*34,r[0],{a:'start',f:MF,s:11,c:NV})+G.t(490,90+i*34,r[1],{a:'start',f:MF,s:11,c:NV})+G.t(568,90+i*34,r[2],{a:'start',f:MF,s:11,c:NV})).join('')+
  `<path d="M331 137h288" stroke="#ebe3d2"/>`+G.t(345,159,'C aún no ha enviado nada',{a:'start',s:12,c:'#9aa1a8'})),
};
export const CX=[
{id:'lan',sec:0,t:'Red local (LAN) y switch',s:'Un switch une los equipos de una misma red local y entrega cada trama por el cable correcto.',
 cap:'Cada equipo va a un puerto del switch. De fábrica todos los puertos están en la VLAN 1, así que todos se ven entre sí.',
 b:`<p>Una <b>LAN</b> (red de área local) es el conjunto de equipos que están en el mismo sitio y se hablan directamente: los PC de un laboratorio, los servidores de un rack, los puntos de acceso Wi-Fi de un edificio.</p>
 <p>El <b>switch</b> es el aparato que los une. Tiene muchos puertos (tu TL-SG3428 tiene 24 de cobre y 4 SFP para fibra) y su trabajo es recibir cada trama por un puerto y sacarla por el puerto donde está el destinatario.</p>
 <p>Trabaja en la <b>capa 2</b> (enlace): se guía por las <b>direcciones MAC</b>, no por las IP. Por eso un switch sin configurar funciona nada más enchufarlo: todos los puertos están en la misma red y todos se ven.</p>`,
 k:['Switch = une equipos de la misma red.','Decide con direcciones MAC (capa 2).','De fábrica: todos los puertos en la VLAN 1.'],
 net:'Tu switch es un <b>TP-Link TL-SG3428</b> gestionable: además de unir equipos permite crear VLAN, troncales y reglas por puerto. Es lo que configuraste para OPNsense (puerto 19), pve50 (puerto 20) y la salida al otro switch (puerto 21).',
 rel:['mac','bcast','vlan'],les:0},
{id:'mac',sec:0,t:'Trama Ethernet y dirección MAC',s:'Todo lo que viaja por el cable va dentro de una trama, con la MAC de destino y la de origen al principio.',
 cap:'Partes de una trama Ethernet normal (sin etiqueta) y cómo se lee una dirección MAC.',
 b:`<p>Los datos no viajan sueltos: van empaquetados en <b>tramas</b>. Cada trama empieza con la <b>MAC de destino</b> (a quién va) y la <b>MAC de origen</b> (quién la manda). Después vienen el <b>tipo</b> (por ejemplo, IPv4), los <b>datos</b> y, al final, el <b>FCS</b>, una suma de control para detectar si la trama se dañó por el camino.</p>
 <p>Una <b>dirección MAC</b> son 6 bytes que identifican una tarjeta de red. Se escriben en hexadecimal: los tres primeros indican el fabricante y los tres últimos, el número de esa tarjeta.</p>
 <p>Hay una MAC especial, <code>FF:FF:FF:FF:FF:FF</code>: la de <b>broadcast</b>. Una trama con ese destino es "para todos".</p>`,
 k:['Trama = MAC destino + MAC origen + tipo + datos + FCS.','Una trama normal mide como máximo 1518 bytes.','FF:FF:FF:FF:FF:FF = broadcast.'],
 rel:['lan','bcast','tag8021q']},
{id:'bcast',sec:0,t:'Broadcast y dominio de broadcast',s:'Un broadcast llega a todos los equipos de su dominio, y las VLAN sirven precisamente para partir ese dominio.',
 cap:'Izquierda: sin VLAN, el broadcast llega a todos. Derecha: con dos VLAN, solo llega a los de su color.',
 b:`<p>Muchas cosas en una red empiezan con un broadcast: <b>ARP</b> ("¿quién tiene la IP 192.168.10.1?"), <b>DHCP</b> ("necesito una IP") y varios protocolos de descubrimiento. El switch copia cada broadcast por <b>todos</b> los puertos del dominio.</p>
 <p>El <b>dominio de broadcast</b> es el conjunto de equipos al que llega ese broadcast. En una red grande y plana, todos reciben los broadcast de todos: hay más ruido, más riesgo (cualquiera ve a cualquiera) y un equipo que falla puede afectar a todos.</p>
 <p>Cada <b>VLAN es un dominio de broadcast distinto</b>: el broadcast de la VLAN 10 nunca sale por un puerto de la VLAN 30. Por eso en el laboratorio de esta app todo se prueba con broadcasts, que muestran exactamente hasta dónde llega cada VLAN.</p>`,
 k:['Broadcast = para todos los de su dominio.','1 VLAN = 1 dominio de broadcast.','Para pasar de un dominio a otro hace falta un router.'],
 rel:['vlan','mactab','routing'],les:1},
{id:'mactab',sec:0,t:'Tabla MAC: aprender, reenviar, inundar',s:'El switch apunta en qué puerto vio cada MAC, y así sabe por dónde mandar cada trama.',
 cap:'El switch aprende las MAC de origen. Si aún no conoce el destino, inunda la trama por todos los puertos de esa VLAN.',
 b:`<p>Cada vez que entra una trama, el switch mira la <b>MAC de origen</b> y anota en su <b>tabla MAC</b>: "esta MAC está en tal puerto, en tal VLAN". Eso es <b>aprender</b>.</p>
 <p>Luego mira la <b>MAC de destino</b>:</p>
 <ul><li>Si la tiene en la tabla, la <b>reenvía</b> solo por ese puerto.</li><li>Si no la conoce, o es un broadcast, la <b>inunda</b> (flooding) por todos los puertos de la misma VLAN, menos por el que entró.</li></ul>
 <p>Las entradas caducan cuando una MAC deja de verse (en muchos switches, a los 300 segundos). La tabla guarda también la <b>VLAN</b>: la misma MAC en dos VLAN son dos entradas distintas, porque son dos "switches" separados.</p>`,
 k:['Aprende con la MAC de origen.','Reenvía según la MAC de destino.','Inunda solo dentro de la VLAN.'],
 net:'La web del TL-SG3428 tiene una página con la <b>tabla de direcciones MAC</b> (en las funciones de capa 2). Si buscas la MAC de un equipo, te dice en qué puerto y en qué VLAN la vio el switch. Es la forma más rápida de saber dónde está conectado algo.',
 rel:['bcast','lan','troubleshoot']},
];
