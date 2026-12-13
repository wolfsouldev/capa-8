// @ts-nocheck
// Diagramas y fichas de concepto portados de Aprende VLAN (generado por scratchpad/gen/port_vlan.py).
import { G, mk, vcolor as color, INK as NV, MUTE as MU, FONT, OK as GRN, BAD as RED, WARN as AMB, ACC, GREY } from '../../kit/diagram';
const CF = FONT.d, MF = FONT.m, SF = FONT.b;
const C1 = color(1), C8 = color(8), C10 = color(10), C30 = color(30), C172 = color(172);
void mk; void SF; void C1;
export const ANAT=`<svg class="anat" viewBox="0 0 400 132" role="img" aria-label="Trama Ethernet con etiqueta 802.1Q">
<g font-family="'Bricolage Grotesque',sans-serif" font-size="11" font-weight="600" text-anchor="middle">
<rect x="2" y="8" width="66" height="34" rx="5" fill="#fffdf8" stroke="#cfc5ae"/><text x="35" y="29" fill="#262c38">MAC destino</text>
<rect x="72" y="8" width="66" height="34" rx="5" fill="#fffdf8" stroke="#cfc5ae"/><text x="105" y="29" fill="#262c38">MAC origen</text>
<rect x="142" y="8" width="62" height="34" rx="5" fill="#2b59c3"/><text x="173" y="29" fill="#fff">802.1Q</text>
<rect x="208" y="8" width="40" height="34" rx="5" fill="#fffdf8" stroke="#cfc5ae"/><text x="228" y="29" fill="#262c38">Tipo</text>
<rect x="252" y="8" width="104" height="34" rx="5" fill="#fffdf8" stroke="#cfc5ae"/><text x="304" y="29" fill="#262c38">Datos</text>
<rect x="360" y="8" width="38" height="34" rx="5" fill="#fffdf8" stroke="#cfc5ae"/><text x="379" y="29" fill="#262c38">FCS</text></g>
<g font-family="JetBrains Mono,monospace" font-size="9" fill="#9aa1a8" text-anchor="middle"><text x="35" y="54">6 B</text><text x="105" y="54">6 B</text><text x="173" y="54" fill="#1c3d8c">4 B</text><text x="228" y="54">2 B</text><text x="304" y="54">46–1500 B</text><text x="379" y="54">4 B</text></g>
<path d="M142 44 L60 78 M204 44 L340 78" stroke="#2b59c3" stroke-dasharray="3 3" fill="none"/>
<g font-family="JetBrains Mono,monospace" font-size="10" text-anchor="middle">
<rect x="60" y="80" width="100" height="30" rx="5" fill="#e7edfa" stroke="#aebfe8"/><text x="110" y="99" fill="#1c3d8c">TPID 0x8100</text>
<rect x="164" y="80" width="40" height="30" rx="5" fill="#e7edfa" stroke="#aebfe8"/><text x="184" y="99" fill="#1c3d8c">PCP</text>
<rect x="208" y="80" width="30" height="30" rx="5" fill="#e7edfa" stroke="#aebfe8"/><text x="223" y="99" fill="#1c3d8c">DEI</text>
<rect x="242" y="80" width="98" height="30" rx="5" fill="#2b59c3"/><text x="291" y="99" fill="#fff" font-weight="600">VID (VLAN)</text></g>
<g font-family="'Atkinson Hyperlegible',sans-serif" font-size="9.5" fill="#6e7277" text-anchor="middle"><text x="110" y="124">"lleva etiqueta"</text><text x="184" y="124">prioridad</text><text x="291" y="124">12 bits: 1–4094</text></g></svg>`;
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
vlan:()=>G.svg(240,'Un switch con dos VLAN equivale a dos switches',
  G.t(150,34,'1 SWITCH FÍSICO',{f:CF,s:14,w:700,c:NV,ls:'.06em'})+G.sw(20,90,260,'',60)+
  [10,10,10,10,30,30,30,30].map((v,i)=>G.port(45+i*30,120,i+1,color(v))).join('')+G.chip(70,184,C10,'VLAN 10')+G.chip(170,184,C30,'VLAN 30')+
  G.t(318,136,'=',{s:44,w:700,c:NV})+
  G.t(490,34,'2 SWITCHES LÓGICOS',{f:CF,s:14,w:700,c:NV,ls:'.06em'})+
  G.sw(360,50,260,'VLAN 10',56,'tl')+[0,1,2,3].map(i=>G.port(410+i*45,84,i+1,C10)).join('')+
  G.sw(360,130,260,'VLAN 30',56,'tl')+[0,1,2,3].map(i=>G.port(410+i*45,164,i+5,C30)).join('')+
  G.t(490,216,'no se ven entre sí',{s:12.5,c:MU})),
vid:()=>G.svg(170,'Rango de números de VLAN',
  `<rect x="30" y="56" width="24" height="32" fill="#c4cbd2" rx="4"/><rect x="56" y="56" width="32" height="32" fill="${C1}"/><rect x="90" y="56" width="488" height="32" fill="${ACC}"/><rect x="580" y="56" width="30" height="32" fill="#c4cbd2" rx="4"/>`+
  G.t(42,46,'0',{f:MF,s:11,c:NV})+G.t(72,46,'1',{f:MF,s:11,c:NV})+G.t(94,46,'2',{f:MF,s:11,c:NV,a:'start'})+G.t(574,46,'4094',{f:MF,s:11,c:NV,a:'end'})+G.t(595,46,'4095',{f:MF,s:11,c:NV})+
  G.t(334,77,'tus VLAN',{f:CF,s:15,w:700,c:'#fff',ls:'.06em'})+
  `<rect x="30" y="110" width="12" height="12" rx="3" fill="#c4cbd2"/>`+G.t(48,121,'0 y 4095: reservados',{a:'start',s:12.5,c:NV})+
  `<rect x="230" y="110" width="12" height="12" rx="3" fill="${C1}"/>`+G.t(248,121,'1: VLAN por defecto',{a:'start',s:12.5,c:NV})+
  `<rect x="420" y="110" width="12" height="12" rx="3" fill="${ACC}"/>`+G.t(438,121,'2–4094: las eliges tú',{a:'start',s:12.5,c:NV})+
  G.t(320,156,'12 bits → 4096 valores (0–4095)',{f:MF,s:11,c:MU})),
tag8021q:()=>ANAT,
access:()=>G.svg(250,'Puerto de acceso: el PC no ve etiquetas',
  G.sw(150,110,340,'SWITCH',60,'tl')+
  [[220,1,'PC-Ventas1'],[420,2,'PC-Ventas2']].map(([x,n,nm])=>G.w([[x,66],[x,130]],C10)+G.dev(x,40,'pc',nm,'1/0/'+n)+G.env(x,100,GREY)+G.port(x,140,n,C10)+G.t(x,192,'Untagged 10 · PVID 10',{f:MF,s:10.5,c:NV})).join('')+
  G.t(150,104,'sin etiqueta',{s:11.5,c:MU,a:'end'})+G.t(490,104,'sin etiqueta',{s:11.5,c:MU,a:'start'})+
  G.w([[236,150],[294,150]],'#c9d0d6',{sw:2,m:true})+G.env(320,152,C10,'VLAN 10',{pf:'#fff',pc:NV})+G.w([[346,150],[404,150]],'#c9d0d6',{sw:2,m:true})+
  G.t(320,232,'El PC no sabe nada de VLAN: el switch las pone y las quita',{s:12.5,c:MU})),
trunk:()=>G.svg(250,'Troncal entre dos switches',
  G.sw(20,120,230,'SWITCH A',60)+G.sw(390,120,230,'SWITCH B',60)+
  [[60,C10,'Ventas',1],[110,C30,'Compras',2],[530,C10,'Ventas',1],[580,C30,'Compras',2]].map(([x,c,l,n])=>G.w([[x,78],[x,142]],c)+G.mini(x,62,c,l)+G.port(x,152,n,c)).join('')+
  G.w([[227,147],[413,147]],C10,{d:true})+G.w([[227,157],[413,157]],C30,{d:true})+
  G.port(215,152,24,null,{t:true})+G.port(425,152,24,null,{t:true})+
  G.env(290,147,C10,'VID 10')+G.env(350,157,C30,'VID 30')+
  G.t(320,206,'TRONCAL',{f:CF,s:15,w:700,c:NV,ls:'.1em'})+G.t(320,226,'puerto 24 Tagged en 10 y 30 en los dos switches',{s:12.5,c:MU})),
pvid:()=>G.svg(230,'El PVID solo afecta a lo que llega sin etiqueta',
  `<rect x="250" y="40" width="120" height="170" rx="10" fill="#262c38"/>`+G.t(310,64,'PUERTO 1/0/5',{f:MF,s:9.5,c:'#9aa1a8',ls:'.1em'})+G.t(310,86,'PVID 10',{f:CF,s:19,w:700,c:'#fff'})+
  G.t(90,24,'LLEGA',{f:CF,s:13,w:700,c:MU,ls:'.1em'})+G.t(500,24,'DENTRO DEL SWITCH',{f:CF,s:13,w:700,c:MU,ls:'.1em'})+
  G.env(90,110,GREY,'sin etiqueta')+G.w([[120,110],[244,110]],'#4a5163',{sw:2,m:true})+G.w([[376,110],[466,110]],'#4a5163',{sw:2,m:true})+G.env(500,110,C10,'VLAN 10')+G.t(500,140,'usa el PVID',{s:12.5,c:MU})+
  G.env(90,184,C30,'VID 30')+G.w([[120,184],[244,184]],'#4a5163',{sw:2,m:true})+G.w([[376,184],[466,184]],'#4a5163',{sw:2,m:true})+G.env(500,184,C30,'VLAN 30')+G.t(500,214,'manda la etiqueta',{s:12.5,c:MU})),
native:()=>{const row=(y,ok,rb)=>G.box(20,y,170,62,['Switch · puerto 20','U: 8 · T: 172 · PVID 8'],{s:12.5,mono2:true})+
    G.w([[190,y+31],[450,y+31]],'#646b73')+G.env(260,y+31,GREY,'VLAN 8 sin etiqueta')+(ok?G.env(385,y+31,C172,'VID 172'):'')+
    G.box(450,y,170,62,rb,{s:12.5,mono2:true,st:ok?'#cfc5ae':RED,sw:ok?1.3:2});
  return G.svg(270,'VLAN nativa: los dos extremos deben coincidir',
  G.ok(30,22,9)+G.t(46,27,'Los dos extremos de acuerdo',{a:'start',f:CF,s:14,w:700,c:NV})+row(42,true,['pve50 · vmbr0','sin etiqueta = VLAN 8'])+
  G.bad(30,152,9)+G.t(46,157,'Nativa distinta en cada lado',{a:'start',f:CF,s:14,w:700,c:NV})+row(172,false,['Otro equipo','sin etiqueta = VLAN 1'])+
  G.t(535,258,'¡lo mete en la VLAN 1!',{s:12.5,w:600,c:RED}));},
hybrid:()=>G.svg(250,'Puerto híbrido hacia el servidor Proxmox',
  G.sw(20,95,170,'TL-SG3428',60,'tl')+G.port(165,125,20,C8,{t:true})+
  G.w([[177,120],[345,120]],C8)+G.w([[177,130],[345,130]],C172,{d:true})+G.env(222,120,GREY,'VLAN 8')+G.env(292,130,C172,'VID 172')+
  G.t(105,186,'Puerto 20',{f:CF,s:14,w:700,c:NV})+G.t(105,204,'U: 8 · PVID 8 · T: 172',{f:MF,s:10.5,c:MU})+
  `<rect x="330" y="20" width="290" height="214" rx="12" fill="#fffdf8" stroke="#cfc5ae"/>`+G.t(346,44,'pve50',{a:'start',f:CF,s:16,w:700,c:NV})+G.t(346,61,'servidor Proxmox',{a:'start',s:11.5,c:MU})+
  `<rect x="345" y="108" width="260" height="34" rx="7" fill="#e7edfa" stroke="#aebfe8"/>`+G.t(475,129,'vmbr0 · VLAN aware',{f:MF,s:11,w:600,c:'#1c3d8c'})+
  G.w([[385,142],[385,170]],C8)+G.w([[475,142],[475,170]],C172,{d:true})+G.w([[565,142],[565,170]],C172,{d:true})+
  G.box(345,170,80,50,['Host','VLAN 8'],{s:12.5,st:C8,sw:2})+G.box(435,170,80,50,['VM 1','tag 172'],{s:12.5,st:C172,sw:2})+G.box(525,170,80,50,['VM 2','tag 172'],{s:12.5,st:C172,sw:2})),
ingress:()=>G.svg(245,'Cómo clasifica el switch una trama que entra',
  G.box(210,10,220,42,'Llega una trama al puerto',{fill:'#e7edfa',st:'#aebfe8'})+G.w([[320,52],[320,66]],'#4a5163',{sw:2,m:true})+
  `<polygon points="320,70 440,104 320,138 200,104" fill="#fff" stroke="${NV}" stroke-width="1.5"/>`+G.t(320,109,'¿Trae etiqueta?',{f:CF,s:15,w:700,c:NV})+
  G.w([[200,104],[140,104],[140,170]],'#4a5163',{sw:2,m:true})+G.t(170,96,'No',{f:CF,s:14,w:700,c:NV})+
  G.w([[440,104],[500,104],[500,170]],'#4a5163',{sw:2,m:true})+G.t(470,96,'Sí',{f:CF,s:14,w:700,c:NV})+
  G.box(30,174,220,58,['VLAN = PVID','del puerto'],{s:14})+G.box(390,174,220,58,['VLAN = VID','de su etiqueta'],{s:14})),
ingchk:()=>{const row=(y,on)=>G.t(20,y-44,on?'Ingress Checking ACTIVADO':'Ingress Checking DESACTIVADO',{a:'start',f:CF,s:14,w:700,c:NV})+
    G.env(60,y,C30,'VID 30')+G.w([[90,y],[214,y]],'#4a5163',{sw:2,m:true})+`<rect x="220" y="${y-25}" width="150" height="50" rx="8" fill="#262c38"/>`+
    G.t(295,y-5,'puerto 1/0/24',{f:MF,s:11,c:'#fff'})+G.t(295,y+13,'miembro solo de la 10',{s:11.5,c:'#c9d0d6'})+
    (on?G.w([[376,y],[444,y]],RED,{sw:2,m:true})+G.bad(462,y)+G.t(482,y+5,'Descartada',{a:'start',f:CF,s:15,w:700,c:RED})
       :G.w([[376,y],[444,y]],AMB,{sw:2,m:true})+G.env(470,y,C30)+G.t(494,y+5,'Entra en la VLAN 30',{a:'start',f:CF,s:15,w:700,c:AMB}));
  return G.svg(220,'Ingress Checking activado y desactivado',row(76,true)+row(184,false));},
aft:()=>{const cols=['Admit All','Tagged Only','Untagged Only'],R=[[1,0,1],[1,1,0]];
  return G.svg(212,'Qué acepta cada valor de Acceptable Frame Types',
  `<rect x="20" y="16" width="600" height="164" rx="10" fill="#fffdf8" stroke="#cfc5ae"/><path d="M21 17h598v42H21z" fill="#e7edfa"/><path d="M20 59h600M20 120h600M200 16v164M340 16v164M480 16v164" stroke="#e0d6c1"/>`+
  cols.map((c,i)=>G.t(270+i*140,43,c,{f:CF,s:14.5,w:700,c:NV})).join('')+
  G.env(52,90,GREY)+G.t(78,95,'Sin etiqueta',{a:'start',s:14,w:600,c:NV})+G.env(52,150,C30)+G.t(78,155,'Con etiqueta',{a:'start',s:14,w:600,c:NV})+
  R.map((r,j)=>r.map((v,i)=>v?G.ok(270+i*140,90+j*60,11):G.bad(270+i*140,90+j*60,11)).join('')).join('')+
  G.t(320,202,'Lo que no se admite se descarta nada más llegar',{s:12.5,c:MU}));},
egress:()=>G.svg(262,'Salida: Untagged quita la etiqueta, Tagged la deja',
  G.sw(100,30,440,'DENTRO DEL SWITCH',80,'tl')+G.env(330,68,C10,'VLAN 10',{pf:'#fff',pc:NV})+
  G.w([[312,74],[196,86]],'#c9d0d6',{sw:2,m:true})+
  G.port(180,94,'U',C10)+G.port(330,94,'T',C10,{t:true})+G.port(480,94,'U',C30)+
  G.w([[180,104],[180,196]],C10)+G.env(180,152,GREY,'sin etiqueta')+G.dev(180,222,'pc','PC-Ventas','Untagged 10')+
  G.w([[330,104],[330,196]],C10,{d:true})+G.env(330,152,C10,'VID 10')+G.dev(330,222,'sw','Otro switch','Tagged 10')+
  G.w([[480,104],[480,196]],'#e0d6c1')+G.bad(480,150,9)+G.t(495,154,'no es miembro',{a:'start',s:11.5,c:MU})+G.dev(480,222,'pc','PC-Compras','Untagged 30')),
flow:()=>{const Q=[[['¿La','admito?'],['¿Trae etiqueta?','¿El puerto acepta','ese tipo de trama?'],'Frame Types'],
    [['¿De qué','VLAN es?'],['Con etiqueta: su VID.','Sin etiqueta:','el PVID.'],'PVID'],
    [['¿El puerto','es miembro?'],['Si no está en','esa VLAN,','se descarta.'],'Ingress Checking'],
    [['¿Por dónde sale','y cómo?'],['Por los demás miembros.','Untagged: sin etiqueta.','Tagged: con etiqueta.'],'Untagged / Tagged']];
  return G.svg(262,'Las cuatro preguntas del switch',Q.map(([q,a,tg],i)=>{const x=8+i*158,cx=x+71;
    return `<rect x="${x}" y="14" width="142" height="234" rx="12" fill="#fffdf8" stroke="#cfc5ae"/><circle cx="${cx}" cy="46" r="16" fill="${ACC}"/>`+G.t(cx,52,i+1,{f:CF,s:17,w:700,c:'#fff'})+
      G.t(cx,88,q,{f:CF,s:16,w:700,c:NV,lh:1.15})+G.t(cx,140,a,{s:12,c:'#4a5163',lh:1.4})+`<rect x="${x+10}" y="214" width="122" height="22" rx="6" fill="#e7edfa"/>`+G.t(cx,229,tg,{f:MF,s:9.5,w:600,c:'#1c3d8c'})+
      (i<3?G.w([[x+144,131],[x+154,131]],ACC,{sw:2,m:true}):'');}).join(''));},
routing:()=>G.svg(292,'Enrutamiento entre VLAN con un firewall',
  G.sw(30,140,340,'SWITCH',56)+
  [[80,C10,'PC · VLAN 10',1],[170,C30,'PC · VLAN 30',2]].map(([x,c,l,n])=>G.w([[x,86],[x,158]],c)+G.mini(x,70,c,l)+G.port(x,168,n,c)).join('')+
  G.w([[352,163],[454,163]],C10,{d:true})+G.w([[352,173],[454,173]],C30,{d:true})+G.port(340,168,19,null,{t:true})+
  G.dev(520,168,'fw','OPNsense','puerto 19')+
  G.box(440,20,180,82,['Gateways','VLAN 10 → 192.168.10.1','VLAN 30 → 192.168.30.1'],{s:13,mono2:true,fill:'#fbf7ee'})+G.w([[520,102],[520,140]],'#9aa3ad',{sw:1.5,d:'4 4'})+
  G.w([[80,206],[80,236],[505,236],[505,198]],C10,{sw:2.2,d:'2 5',m:true})+G.t(318,230,'① sube etiquetada con 10 hasta el gateway',{s:12,w:600,c:C10})+
  G.w([[535,198],[535,262],[170,262],[170,208]],C30,{sw:2.2,d:'2 5',m:true})+G.t(350,282,'② el firewall la enruta y baja etiquetada con 30',{s:12,w:600,c:C30})),
subnet:()=>{const zone=(x,c,v,net)=>`<rect x="${x}" y="16" width="270" height="150" rx="14" fill="#fff" stroke="${c}" stroke-width="2"/>`+G.t(x+18,42,`VLAN ${v} · ${net}`,{a:'start',f:CF,s:14.5,w:700,c:NV})+
    [20,21,22].map((h,i)=>G.mini(x+60+i*75,104,c,'.'+h)).join('')+G.t(x+135,152,'se hablan directo',{s:12,c:MU});
  return G.svg(252,'Cada VLAN con su subred y su gateway',zone(20,C10,10,'192.168.10.0/24')+zone(350,C30,30,'192.168.30.0/24')+
  G.w([[155,166],[155,216],[254,216]],C10)+G.w([[485,166],[485,216],[386,216]],C30)+G.dev(320,216,'fw','Gateway','.10.1 · .30.1'));},
proxmox:()=>G.svg(262,'Bridge VLAN aware dentro de Proxmox',
  G.t(75,98,'del puerto 20',{s:11.5,c:MU})+G.box(20,110,110,46,['enp1s0','tarjeta física'],{s:12.5,mono2:true})+
  G.w([[130,128],[190,128]],C8)+G.w([[130,138],[190,138]],C172,{d:true})+
  `<rect x="190" y="112" width="430" height="42" rx="8" fill="#e7edfa" stroke="#aebfe8"/>`+G.t(405,130,'vmbr0',{f:MF,s:13,w:700,c:'#1c3d8c'})+G.t(405,146,'bridge-vlan-aware yes · bridge-vids 2-4094',{f:MF,s:10,c:'#1c3d8c'})+
  G.box(230,20,180,58,['Host Proxmox','IP en la VLAN 8, sin tag'],{s:13,st:C8,sw:2})+G.w([[320,78],[320,112]],C8)+
  G.t(428,44,['El host usa lo que','llega sin etiqueta'],{a:'start',s:12,c:MU})+
  G.box(240,204,160,50,['VM web','net0 · tag=172'],{s:13,st:C172,sw:2,mono2:true})+G.box(430,204,160,50,['VM base de datos','net0 · tag=172'],{s:13,st:C172,sw:2,mono2:true})+
  G.w([[320,154],[320,204]],C172,{d:true})+G.w([[510,154],[510,204]],C172,{d:true})),
mgmt:()=>G.svg(256,'La IP de gestión del switch vive en una VLAN',
  G.sw(150,20,400,'SWITCH',120,'tl')+G.box(180,50,150,58,['Gestión','IP 192.168.0.1'],{s:13,fill:'#3a3f44',st:'#646b73',c:'#fff',mono2:true})+
  G.w([[330,79],[380,79],[380,112]],C1)+G.t(392,74,'VLAN 1',{a:'start',f:MF,s:10,c:'#c9d0d6'})+
  G.port(380,122,3,C1)+G.port(520,122,7,C10)+
  G.w([[380,132],[380,190]],C1)+G.w([[520,132],[520,190]],C10)+
  G.mini(380,202,C1,'Admin · VLAN 1',true)+G.mini(520,202,C10,'PC · VLAN 10',true)+G.ok(404,190,9)+G.bad(544,190,9)+
  G.t(20,182,['Solo llegas a la IP de','gestión desde su VLAN,','o a través de un router','que lo permita.'],{a:'start',s:13,c:'#4a5163',lh:1.35})),
stp:()=>{const pan=(ox,ok)=>G.panel(ox,8,300,240)+G.t(ox+150,32,ok?'CON STP':'SIN STP: BUCLE',{f:CF,s:14,w:700,c:ok?GRN:RED,ls:'.08em'})+
    G.sw(ox+50,48,200,'SWITCH 1',42,'bc')+G.sw(ox+50,168,200,'SWITCH 2',42,'bc')+
    G.w([[ox+100,80],[ox+100,186]],C1)+(ok?G.w([[ox+200,80],[ox+200,186]],AMB,{d:true})+`<rect x="${ox+160}" y="122" width="80" height="22" rx="11" fill="#fbf0d6" stroke="${AMB}"/>`+G.t(ox+200,137,'BLOQUEADO',{f:CF,s:11.5,w:700,c:'#7a5408',ls:'.06em'})
      :G.w([[ox+200,80],[ox+200,186]],C1)+`<path d="M${ox+150} 106a26 26 0 1 1 -26 26" fill="none" stroke="${RED}" stroke-width="2.5" marker-end="url(#${mk(RED)})"/>`+G.t(ox+150,140,'∞',{s:22,w:700,c:RED}))+
    G.port(ox+100,76,1,C1)+G.port(ox+200,76,2,C1)+G.port(ox+100,190,1,C1)+G.port(ox+200,190,2,ok?'#121416':C1)+
    G.t(ox+150,236,ok?'un camino activo, el otro de reserva':'los broadcast giran sin fin',{s:12.5,c:MU});
  return G.svg(256,'Bucle sin STP y el mismo enlace con STP',pan(10,false)+pan(330,true));},
security:()=>G.svg(250,'Ataque de doble etiqueta',
  G.sw(30,140,190,'SWITCH 1',50)+G.sw(420,140,190,'SWITCH 2',50)+
  G.w([[80,86],[80,155]],C1)+G.mini(80,70,C1,'Atacante · VLAN 1')+G.env(80,122,GREY,'VID 1 + VID 30')+G.port(80,165,1,C1)+
  G.w([[207,165],[433,165]],'#646b73',{d:true})+G.port(195,165,24,null,{t:true})+G.port(445,165,24,null,{t:true})+G.env(320,165,C30,'VID 30')+
  G.w([[560,155],[560,86]],C30)+G.mini(560,70,C30,'Víctima · VLAN 30')+G.env(560,122,GREY)+G.port(560,165,5,C30)+
  G.t(320,212,['El switch 1 quita la etiqueta exterior (VLAN 1 es la nativa del troncal)','y reenvía la trama con la interior: ahora es de la VLAN 30.'],{s:12,c:MU,lh:1.45})),
saveconf:()=>G.svg(186,'Configuración en uso y configuración guardada',
  G.box(20,36,220,92,['Configuración en uso','running-config · RAM'],{s:15,mono2:true})+
  G.w([[244,82],[394,82]],ACC,{sw:2.5,m:true})+G.t(319,70,'Save',{f:CF,s:16,w:700,c:ACC})+G.t(319,104,['copy running-config','startup-config'],{f:MF,s:9.5,c:MU})+
  G.box(400,36,220,92,['Configuración guardada','startup-config · flash'],{s:15,mono2:true,st:ACC,sw:2})+
  G.bad(64,160,8)+G.t(78,164,'se pierde al reiniciar',{a:'start',s:12.5,w:600,c:RED})+G.ok(446,160,8)+G.t(460,164,'se carga al arrancar',{a:'start',s:12.5,w:600,c:'#14624f'})),
troubleshoot:()=>{const I=[['Enlace físico','luces del puerto, cable, velocidad'],['Puertos de acceso','Untagged en su VLAN + mismo PVID, fuera de la VLAN 1'],['Troncales','VLAN Tagged en los dos extremos, misma nativa'],['IP y gateway','subred de esa VLAN, máscara, ping al gateway'],['Firewall y guardado','reglas entre VLAN, Save Config']];
  return G.svg(290,'Diagnóstico por capas',G.w([[48,272],[48,26]],ACC,{sw:2.5,m:true})+G.t(30,150,'empieza por abajo',{f:CF,s:13,w:700,c:ACC,rot:-90,ls:'.08em'})+
  I.map(([a,b],i)=>{const y=232-i*52;return `<rect x="80" y="${y}" width="540" height="44" rx="10" fill="#fffdf8" stroke="#cfc5ae"/><circle cx="106" cy="${y+22}" r="13" fill="${ACC}"/>`+G.t(106,y+27,i+1,{f:CF,s:14,w:700,c:'#fff'})+
    G.t(132,y+19,a,{a:'start',f:CF,s:15,w:700,c:NV})+G.t(132,y+36,b,{a:'start',s:12,c:MU});}).join(''));},
};
export const CXS=['Bases de red','Las piezas de una VLAN','El switch por dentro','Tu red real','Operación y seguridad'];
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
{id:'vlan',sec:1,t:'¿Qué es una VLAN?',s:'Una VLAN parte un switch físico en varios switches lógicos que no se ven entre sí.',
 cap:'Un switch con dos VLAN se comporta como dos switches separados que comparten la misma caja.',
 b:`<p>Una <b>VLAN</b> (Virtual LAN, red local virtual) agrupa puertos del switch en una red aparte. Los equipos de la VLAN 10 se ven entre ellos, pero no ven a los de la VLAN 30, aunque estén enchufados al mismo switch e incluso en puertos contiguos.</p>
 <p>¿Para qué sirve?</p>
 <ul><li><b>Seguridad</b>: separar servidores, usuarios, invitados y cámaras.</li><li><b>Orden</b>: cada grupo tiene su subred IP y sus reglas en el firewall.</li><li><b>Menos ruido</b>: los broadcast se quedan dentro de cada VLAN.</li><li><b>Flexibilidad</b>: cambiar un equipo de red es cambiar la configuración de un puerto, no recablear.</li></ul>
 <p>Cada VLAN se identifica con un número, el <b>VID</b>. Para que dos VLAN se comuniquen hace falta un router o un firewall que las una y aplique sus reglas.</p>`,
 k:['VLAN = red separada dentro del switch.','Se identifica con un número (VID).','Entre VLAN distintas solo se pasa por un router.'],
 net:'En tu red, la <b>VLAN 8</b> es donde está la IP del propio pve50 y la <b>172</b> la usan sus máquinas virtuales. OPNsense une las VLAN y decide qué puede pasar de una a otra.',
 rel:['vid','access','trunk'],les:1},
{id:'vid',sec:1,t:'Número de VLAN (VID) y rangos',s:'El VID es un número de 12 bits: tus VLAN van del 2 al 4094.',
 cap:'Con 12 bits hay 4096 valores. El 0 y el 4095 están reservados y el 1 es la VLAN por defecto.',
 b:`<p>El <b>VID</b> (VLAN Identifier) es el número que identifica cada VLAN. Va dentro de la etiqueta 802.1Q, en un campo de 12 bits, así que admite valores del 0 al 4095.</p>
 <ul><li><b>0</b>: reservado. Una trama con VID 0 solo lleva prioridad, no VLAN.</li><li><b>1</b>: la VLAN por defecto. De fábrica todos los puertos están en ella, y normalmente no se puede borrar.</li><li><b>2–4094</b>: libres para ti.</li><li><b>4095</b>: reservado.</li></ul>
 <p>El número no tiene ningún significado técnico: la VLAN 172 no es "mejor" que la 8. Muchas redes eligen números fáciles de recordar, como el tercer octeto de la subred (VLAN 10 → 192.168.10.0/24) o un número por edificio o servicio. Lo importante es que <b>el mismo número signifique lo mismo en todos los equipos</b>: switches, firewall y Proxmox.</p>`,
 err:'Usar el mismo VID con significados distintos en dos switches, o escribir mal el número en un extremo del troncal (172 en uno, 127 en el otro). La VLAN existe en los dos, pero no se conectan.',
 rel:['vlan','tag8021q','security']},
{id:'tag8021q',sec:1,t:'La etiqueta 802.1Q',s:'Son 4 bytes que el switch mete en la trama para decir de qué VLAN es.',
 cap:'La etiqueta va entre la MAC de origen y el tipo. Para ti, lo importante es el VID.',
 b:`<p>Cuando una trama tiene que viajar por un cable que lleva varias VLAN, el otro extremo necesita saber a qué VLAN pertenece. El estándar <b>IEEE 802.1Q</b> lo resuelve metiendo una <b>etiqueta</b> (tag) de 4 bytes dentro de la trama:</p>
 <ul><li><b>TPID</b> = <code>0x8100</code>: avisa de que la trama lleva etiqueta.</li><li><b>PCP</b> (3 bits): prioridad de 0 a 7, para calidad de servicio (802.1p).</li><li><b>DEI</b> (1 bit): marca las tramas que se pueden descartar si hay congestión.</li><li><b>VID</b> (12 bits): el número de VLAN.</li></ul>
 <p>Con la etiqueta, el tamaño máximo de la trama pasa de 1518 a <b>1522 bytes</b>. Los PC normales no entienden de etiquetas, así que el switch <b>pone</b> la etiqueta al sacar la trama por un troncal y la <b>quita</b> al sacarla hacia un PC.</p>`,
 k:['Tagged = con etiqueta; Untagged = sin ella.','La ponen y la quitan los switches y los equipos que la entienden (firewall, Proxmox).','VID = 12 bits dentro de la etiqueta.'],
 rel:['vid','trunk','egress'],les:3},
{id:'access',sec:1,t:'Puerto de acceso (Untagged)',s:'Es el puerto de un equipo final: pertenece a una sola VLAN y habla sin etiquetas.',
 cap:'El PC manda y recibe sin etiqueta. Dentro del switch esa trama es de la VLAN 10, porque el puerto es Untagged en la 10 y su PVID es 10.',
 b:`<p>Un <b>puerto de acceso</b> es el que va a un equipo que no sabe nada de VLAN: un PC, una impresora, una cámara o un punto de acceso sencillo. Para el equipo todo es normal; es el switch el que decide a qué VLAN pertenece.</p>
 <p>En un switch TP-Link como el tuyo, un puerto de acceso se configura con <b>dos ajustes que deben coincidir</b>:</p>
 <ol><li>En la VLAN que quieres, el puerto marcado como <b>Untagged</b>: lo que sale de esa VLAN por ese puerto sale sin etiqueta.</li><li>El <b>PVID</b> del puerto con ese mismo número: lo que entra sin etiqueta se mete en esa VLAN.</li></ol>
 <p>El primero controla la <b>salida</b> y el segundo, la <b>entrada</b>. Si solo cambias uno, el tráfico funciona en un sentido y no en el otro.</p>`,
 k:['Untagged en una sola VLAN.','PVID = esa misma VLAN.','Quítalo de la VLAN 1; si no, queda Untagged en dos VLAN.'],
 err:'Marcar el puerto como Untagged en la VLAN 10 y dejar el PVID en 1. El PC recibe lo de la VLAN 10, pero lo que manda entra en la VLAN 1: la comunicación "medio funciona" y cuesta mucho diagnosticarla.',
 rel:['pvid','egress','hybrid'],les:2},
{id:'trunk',sec:1,t:'Puerto troncal (Tagged)',s:'Un solo cable que lleva varias VLAN a la vez, cada trama con su etiqueta.',
 cap:'Las VLAN 10 y 30 cruzan de un switch al otro por un único cable. Al otro lado, la etiqueta dice a qué VLAN entregar cada trama.',
 b:`<p>Cuando conectas dos switches, o un switch con un firewall o un servidor de virtualización, no quieres poner un cable por VLAN. Un <b>troncal</b> (trunk) lleva todas las que hagan falta por el mismo cable, y cada trama viaja <b>con su etiqueta 802.1Q</b>.</p>
 <p>En TP-Link no hay un botón de "modo troncal": un puerto es troncal cuando lo marcas como <b>Tagged</b> en varias VLAN. Tienes que marcar a mano cada VLAN que deba pasar; si falta una, esa VLAN no cruza.</p>
 <p>Los dos extremos tienen que estar de acuerdo: <b>las mismas VLAN etiquetadas</b> en ambos lados y, si hay una VLAN que va sin etiqueta (la nativa), la misma en los dos.</p>`,
 k:['Tagged en cada VLAN que deba pasar.','Igual en los dos extremos.','Una VLAN nueva hay que añadirla también a los troncales.'],
 net:'El puerto <b>19</b> (OPNsense) es un troncal: Tagged en todas las VLAN que enruta el firewall, incluidas la 8 y la 172. El puerto <b>21</b>, hacia el otro switch, también es troncal y lleva las VLAN que necesitan los equipos del otro lado.',
 err:'Crear una VLAN nueva y olvidarse de añadirla como Tagged en el troncal. En el switch local todo funciona, pero los equipos del otro lado, o el firewall, nunca ven esa VLAN.',
 rel:['tag8021q','native','routing'],les:3},
{id:'pvid',sec:1,t:'PVID',s:'Es la VLAN a la que va todo lo que entra sin etiqueta por ese puerto.',
 cap:'Lo que llega sin etiqueta toma la VLAN del PVID. Lo que llega etiquetado se queda en la VLAN de su etiqueta: el PVID no lo cambia.',
 b:`<p>El <b>PVID</b> (Port VLAN ID) es un ajuste de cada puerto que responde a una pregunta: <i>"Me ha llegado una trama sin etiqueta. ¿De qué VLAN es?"</i> La respuesta es: de la VLAN del PVID.</p>
 <p>Solo afecta a lo que <b>entra sin etiqueta</b>. Si la trama ya trae etiqueta (por ejemplo, VID 30), manda la etiqueta, sea cual sea el PVID.</p>
 <p>Cada puerto tiene exactamente un PVID, y de fábrica es el 1. El puerto debe ser miembro de la VLAN de su PVID: en el simulador, como en muchos switches, no puedes quitarlo de esa VLAN sin cambiar antes el PVID.</p>
 <p>En un puerto de acceso, el PVID es la VLAN del equipo. En un troncal donde todo va etiquetado, se suele dejar en una VLAN que no se use. Si el troncal tiene VLAN nativa, el PVID es la nativa.</p>`,
 k:['Solo cuenta para lo que entra sin etiqueta.','Uno por puerto; de fábrica, el 1.','En un puerto de acceso: PVID = su VLAN Untagged.'],
 net:'pve50 (puerto 20) tiene <b>PVID 8</b>: lo que el servidor manda sin etiqueta, es decir, el tráfico de su propia IP, entra en la VLAN 8.',
 err:'Cambiar el PVID y no la membresía Untagged, o al revés (mira la ficha "Puerto de acceso").',
 rel:['access','native','ingress'],les:2},
{id:'native',sec:1,t:'VLAN nativa',s:'En un troncal, es la única VLAN que viaja sin etiqueta.',
 cap:'Arriba, los dos extremos están de acuerdo: lo que va sin etiqueta es de la VLAN 8. Abajo no: lo que para un lado es la VLAN 8, el otro lo mete en la VLAN 1.',
 b:`<p>En un troncal casi todo va etiquetado, pero puede haber <b>una</b> VLAN que viaje sin etiqueta: la <b>VLAN nativa</b>. En Cisco se configura con ese nombre; en TP-Link es la combinación de <b>Untagged + PVID</b> en el puerto troncal.</p>
 <p>Es útil cuando el equipo del otro lado necesita tráfico sin etiqueta: por ejemplo, la IP de gestión de un servidor o de un punto de acceso, mientras las demás VLAN le llegan etiquetadas.</p>
 <p>La regla de oro: <b>los dos extremos deben tener la misma nativa</b>. Si un lado manda la VLAN 8 sin etiqueta y el otro mete lo que le llega sin etiqueta en la VLAN 1, las dos VLAN se mezclan sin que nada avise.</p>`,
 k:['Como mucho una por troncal.','Debe coincidir en los dos extremos.','Si no la necesitas, deja todo el troncal Tagged.'],
 net:'El puerto 20 de pve50 tiene la <b>VLAN 8 como nativa</b> (Untagged + PVID 8) y la 172 Tagged. Por eso el bridge de Proxmox ve la VLAN 8 sin etiqueta y la 172 con etiqueta.',
 err:'Configurar una nativa distinta en cada extremo. Además de mezclar redes, facilita los ataques de "VLAN hopping" (mira "Seguridad con VLAN").',
 rel:['trunk','pvid','hybrid','security'],les:5},
{id:'hybrid',sec:1,t:'Puerto híbrido: Untagged + Tagged',s:'Un puerto con una VLAN sin etiqueta y otras con etiqueta, como el de un servidor Proxmox.',
 cap:'Puerto 20 hacia pve50: la VLAN 8 va sin etiqueta (la usa el propio host) y la 172 va etiquetada para las máquinas virtuales.',
 b:`<p>Entre el puerto de acceso (una VLAN sin etiqueta) y el troncal puro (todo etiquetado) está el <b>puerto híbrido</b>: <b>una</b> VLAN Untagged con su PVID, más una o varias Tagged.</p>
 <p>Es lo habitual en:</p>
 <ul><li><b>Servidores de virtualización</b>: el host usa una VLAN sin etiqueta y las VM usan otras etiquetadas.</li><li><b>Puntos de acceso Wi-Fi</b>: la gestión va sin etiqueta y hay una VLAN etiquetada por cada red Wi-Fi.</li><li><b>Teléfonos IP con un PC detrás</b>: la voz va etiquetada y los datos sin etiqueta.</li></ul>
 <p>Hay una regla que no cambia: <b>solo una VLAN Untagged por puerto</b>. Si hubiera dos, el equipo recibiría tramas sin etiqueta de dos redes y no podría distinguirlas.</p>`,
 k:['Una Untagged (con su PVID) + varias Tagged.','Nunca dos Untagged en el mismo puerto.'],
 net:'Así quedó el <b>puerto 20</b> (pve50): VLAN 8 Untagged con PVID 8 y VLAN 172 Tagged.',
 err:'Dejar el puerto también Untagged en la VLAN 1 (como viene de fábrica), además de en la 8. Es el error de la lección 5: VLAN mezcladas.',
 rel:['native','proxmox','access'],les:4},
{id:'ingress',sec:2,t:'Entrada: cómo clasifica el switch cada trama',s:'Lo primero que hace el switch con una trama es decidir de qué VLAN es.',
 cap:'Sin etiqueta → VLAN del PVID. Con etiqueta → VLAN de su VID.',
 b:`<p>Cuando una trama entra por un puerto, el switch la <b>clasifica</b>: le asigna una VLAN, y a partir de ese momento solo podrá moverse dentro de esa VLAN.</p>
 <ul><li>Si llega <b>sin etiqueta</b>, le asigna el <b>PVID</b> del puerto.</li><li>Si llega <b>con etiqueta</b>, su VLAN es el <b>VID</b> de la etiqueta.</li></ul>
 <p>Alrededor de esa decisión hay dos filtros que puedes configurar en cada puerto: <b>Acceptable Frame Types</b> (¿acepto este tipo de trama?) e <b>Ingress Checking</b> (¿es este puerto miembro de esa VLAN?). Los tienes en las fichas siguientes.</p>`,
 k:['Toda trama acaba en exactamente una VLAN.','La etiqueta manda sobre el PVID.'],
 rel:['pvid','ingchk','aft','flow'],les:2},
{id:'ingchk',sec:2,t:'Ingress Checking',s:'Es un filtro de entrada que descarta las tramas de VLAN a las que el puerto no pertenece.',
 cap:'Al puerto 24, que solo es miembro de la VLAN 10, le llega una trama etiquetada con VID 30.',
 b:`<p>Imagina que a un puerto que solo es miembro de la VLAN 10 le llega una trama etiquetada con <b>VID 30</b>. ¿La acepta?</p>
 <ul><li>Con <b>Ingress Checking activado</b>, no: el puerto no es miembro de la VLAN 30, así que <b>la descarta</b>.</li><li>Con <b>Ingress Checking desactivado</b>, la acepta y la reenvía a los miembros de la VLAN 30, aunque el puerto por el que entró no pertenezca a ella.</li></ul>
 <p>Activarlo es la opción segura: impide que alguien "se cuele" en una VLAN solo con poner la etiqueta adecuada en sus tramas.</p>`,
 k:['Comprueba que el puerto sea miembro de la VLAN de la trama.','Actívalo salvo que tengas un motivo para no hacerlo.'],
 err:'Con Ingress Checking activado, olvidar añadir una VLAN a un troncal hace que sus tramas se descarten al entrar. Si una VLAN "no pasa", revisa la membresía en los dos extremos.',
 rel:['aft','ingress','security']},
{id:'aft',sec:2,t:'Acceptable Frame Types',s:'Decide qué tramas acepta un puerto: todas, solo las etiquetadas o solo las que llegan sin etiqueta.',
 cap:'Qué pasa con cada tipo de trama según el ajuste del puerto.',
 b:`<p>Es el primer filtro de entrada de un puerto. Tiene tres valores:</p>
 <ul><li><b>Admit All</b>: acepta tramas con y sin etiqueta. Es el valor de fábrica y el que necesita un puerto híbrido.</li><li><b>Tagged Only</b>: solo acepta tramas etiquetadas. Es ideal para troncales sin VLAN nativa: si alguien conecta un PC ahí, no entra en ninguna VLAN.</li><li><b>Untagged Only</b>: solo acepta tramas sin etiqueta. Sirve para puertos de acceso estrictos, aunque algunos firmwares no lo ofrecen.</li></ul>
 <p>Lo que el puerto no acepta se descarta nada más llegar, antes incluso de clasificarlo en una VLAN.</p>`,
 k:['Admit All: híbridos y por defecto.','Tagged Only: troncales puros.','Untagged Only: accesos estrictos.'],
 net:'Si todas las VLAN del puerto 19 (OPNsense) van etiquetadas, es un buen candidato para <b>Tagged Only</b>. El 20 (pve50) necesita <b>Admit All</b>, porque la VLAN 8 le llega sin etiqueta.',
 err:'Poner Tagged Only en el puerto de un servidor que usa una VLAN sin etiqueta, como pve50 con la 8. El host pierde la conexión aunque las VM sigan funcionando.',
 rel:['ingchk','ingress','hybrid']},
{id:'egress',sec:2,t:'Salida: Untagged quita, Tagged deja',s:'Al salir, el switch decide por qué puertos sale la trama y si lleva etiqueta o no.',
 cap:'Una trama de la VLAN 10 sale sin etiqueta hacia el PC (Untagged), con etiqueta hacia el otro switch (Tagged) y no sale por el puerto de la VLAN 30.',
 b:`<p>Una vez clasificada en una VLAN, la trama solo puede salir por los <b>puertos miembros de esa VLAN</b>, menos por el que entró. Cuáles exactamente depende de la tabla MAC: si el switch conoce el destino, sale por uno; si es un broadcast o un destino desconocido, por todos los miembros.</p>
 <p>En cada puerto de salida, la membresía decide el formato:</p>
 <ul><li><b>Untagged</b>: el switch <b>quita</b> la etiqueta y el equipo recibe una trama normal.</li><li><b>Tagged</b>: la trama sale <b>con</b> la etiqueta y el VID de su VLAN.</li><li><b>No miembro</b>: no sale por ese puerto.</li></ul>
 <p>Fíjate en esto: dentro del switch, la trama siempre tiene VLAN. Que lleve etiqueta por el cable depende <b>solo</b> del puerto por el que sale, no de cómo entró.</p>`,
 k:['Sale solo por los miembros de su VLAN.','Untagged = sin etiqueta; Tagged = con etiqueta.'],
 rel:['access','trunk','flow'],les:3},
{id:'flow',sec:2,t:'Las 4 preguntas del switch',s:'Todo lo anterior, en orden: el recorrido completo de una trama dentro de un switch con VLAN.',
 cap:'El switch se hace estas cuatro preguntas con cada trama, en este orden.',
 b:`<p>Con estas cuatro preguntas puedes predecir qué pasará con cualquier trama en cualquier switch 802.1Q. Es el mismo razonamiento que sigue el registro de <b>Pruébalo tú</b> en el simulador.</p>
 <ol><li><b>¿La admito?</b> Lo decide <i>Acceptable Frame Types</i>. Si no la admite, la descarta.</li><li><b>¿De qué VLAN es?</b> La de su etiqueta o, si no tiene, la del PVID.</li><li><b>¿Este puerto es miembro?</b> Con <i>Ingress Checking</i> activado, si no lo es, la descarta.</li><li><b>¿Por dónde sale y cómo?</b> Por los demás miembros de la VLAN: sin etiqueta en los Untagged y con ella en los Tagged.</li></ol>
 <p>Cuando algo no funcione, hazte las cuatro preguntas en los dos extremos de cada cable. Casi siempre una de las respuestas no es la que esperabas.</p>`,
 rel:['ingress','ingchk','aft','egress'],les:8},
{id:'routing',sec:3,t:'Comunicar VLAN: enrutamiento',s:'Para pasar de una VLAN a otra hace falta un router o un firewall, que además decide qué se permite.',
 cap:'El PC de la VLAN 10 habla con el de la VLAN 30 a través de OPNsense: la trama sube por el troncal con la etiqueta 10 y vuelve con la 30.',
 b:`<p>Las VLAN aíslan, pero muchas veces quieres que <b>algunas</b> cosas pasen: que los usuarios lleguen a los servidores (pero no al revés), o que todos salgan a Internet. Eso lo hace un equipo de <b>capa 3</b>, que enruta entre subredes.</p>
 <p>Lo más común en redes pequeñas y medianas es el <b>router-on-a-stick</b>: un solo troncal entre el switch y el router o firewall, y en el firewall una <b>interfaz virtual por cada VLAN</b>, cada una con su IP. Esa IP es el <b>gateway</b> de la VLAN.</p>
 <p>El recorrido de un PC de la VLAN 10 a uno de la VLAN 30 es este: el PC envía al gateway (192.168.10.1) → el switch lo sube por el troncal con la etiqueta 10 → el firewall aplica sus reglas y lo enruta → lo baja por el mismo troncal con la etiqueta 30 → el switch lo entrega sin etiqueta al PC de la VLAN 30.</p>
 <p>La otra opción es un <b>switch de capa 3</b> con interfaces VLAN (SVI), que enruta él mismo muy rápido, aunque con reglas mucho más simples que un firewall.</p>`,
 k:['Cada VLAN tiene su gateway en el router o firewall.','El troncal hacia el firewall lleva todas las VLAN que enruta.','Las reglas del firewall deciden qué pasa entre VLAN.'],
 net:'Tu firewall es <b>OPNsense</b>, en el puerto 19. Cada VLAN se crea en <b>Interfaces → Other Types → VLAN</b> (interfaz padre + etiqueta), se asigna en <b>Interfaces → Assignments</b> con su IP de gateway y recibe sus reglas en <b>Firewall → Rules</b>. Por eso el puerto 19 tiene que ser Tagged en todas esas VLAN.',
 err:'Crear la VLAN en el switch y en OPNsense, pero no añadirla como Tagged en el puerto 19. Los equipos no llegan al gateway y "no hay Internet".',
 rel:['subnet','trunk','security'],les:6},
{id:'subnet',sec:3,t:'Una VLAN, una subred IP',s:'Cada VLAN lleva su propio rango de IP y su propio gateway.',
 cap:'Dentro de una VLAN, los equipos hablan directamente. Entre VLAN distintas, pasan por el gateway.',
 b:`<p>Las VLAN separan en la capa 2 y las <b>subredes IP</b> separan en la capa 3. Lo habitual es que vayan de la mano: <b>cada VLAN tiene su subred</b>.</p>
 <table class="tbl"><tr><th>VLAN</th><th>Subred</th><th>Gateway</th></tr><tr><td>10 · Ventas</td><td>192.168.10.0/24</td><td>192.168.10.1</td></tr><tr><td>30 · Servidores</td><td>192.168.30.0/24</td><td>192.168.30.1</td></tr></table>
 <p>Un equipo compara la IP de destino con su máscara. Si el destino está en su subred, lo busca directamente con ARP (un broadcast dentro de la VLAN); si no, se lo manda al <b>gateway</b>. Por eso no funciona un equipo con la IP de una VLAN conectado a otra: sus ARP no llegan a nadie de su subred.</p>
 <p>El <b>DHCP</b> también va por VLAN: el firewall suele tener un servidor DHCP en cada interfaz VLAN, y a cada equipo le da una IP del rango que corresponde a la VLAN por la que la pidió.</p>`,
 k:['1 VLAN = 1 subred = 1 gateway.','Misma subred: directo. Otra subred: por el gateway.'],
 err:'Conectar un equipo a la VLAN correcta, pero con una IP fija de otra subred (o al revés). Hay enlace y el switch está bien configurado, pero no hay ping.',
 rel:['routing','bcast','troubleshoot']},
{id:'proxmox',sec:3,t:'VLAN en Proxmox: bridge VLAN aware',s:'En pve50 el bridge entiende de etiquetas, así que el host y cada VM eligen su VLAN.',
 cap:'Dentro de pve50: la tarjeta física entra en vmbr0 (VLAN aware). El host usa lo que llega sin etiqueta (la VLAN 8) y cada VM tiene tag 172.',
 b:`<p>Proxmox conecta las máquinas virtuales a la red mediante un <b>bridge</b> de Linux (normalmente <code>vmbr0</code>), que funciona como un switch virtual dentro del servidor. Si marcas el bridge como <b>VLAN aware</b>, ese switch virtual entiende 802.1Q:</p>
 <ul><li>Lo que llega <b>sin etiqueta</b> por la tarjeta física es para el propio host. En tu caso, la VLAN 8, que es la nativa del puerto 20.</li><li>Cada tarjeta de red virtual de una VM tiene un campo <b>VLAN Tag</b>. Con <code>172</code>, la VM solo ve la VLAN 172 y no se entera de las etiquetas.</li></ul>
 <p>La configuración queda en <code>/etc/network/interfaces</code> y se parece a esto (el nombre de la tarjeta y las IP cambian en cada servidor):</p>
 <pre>auto vmbr0
iface vmbr0 inet static
    address &lt;IP de pve50 en la VLAN 8&gt;/24
    gateway &lt;gateway de la VLAN 8&gt;
    bridge-ports enp1s0
    bridge-stp off
    bridge-fd 0
    bridge-vlan-aware yes
    bridge-vids 2-4094</pre>
 <p>Si alguna vez quisieras que la IP del host fuera etiquetada en lugar de nativa, se usaría una interfaz como <code>vmbr0.8</code>, y en el switch la VLAN 8 tendría que pasar a Tagged.</p>`,
 k:['vmbr0 con VLAN aware = switch virtual 802.1Q.','Host: lo que llega sin etiqueta.','VM: campo VLAN Tag.'],
 net:'Es justo pve50: puerto 20 con la VLAN 8 nativa para el host y la 172 Tagged para las VM.',
 err:'Marcar el puerto del switch como Tagged en la 172 y no activar VLAN aware en vmbr0 (o al revés). Las VM con tag 172 no reciben nada.',
 rel:['hybrid','native','trunk'],les:5},
{id:'mgmt',sec:3,t:'VLAN de administración',s:'El switch también tiene una IP para que lo configures, y esa IP vive en una VLAN.',
 cap:'La interfaz de gestión del switch está en una VLAN. Solo llegas a ella desde esa VLAN o a través de un router.',
 b:`<p>Para abrir la web del switch tienes que llegar a su <b>IP de gestión</b>. Esa IP está en una interfaz interna del switch, y esa interfaz pertenece a <b>una VLAN</b>: la VLAN de administración. En los TP-Link, de fábrica es la VLAN 1 con la IP 192.168.0.1.</p>
 <p>Buenas prácticas:</p>
 <ul><li>Usa una VLAN de gestión propia, distinta de la de los usuarios.</li><li>Lleva esa VLAN por los troncales hasta donde estén tus equipos de administración, o permite el acceso a través del firewall.</li><li>Cambia la VLAN de gestión <b>desde un puerto que ya esté en la nueva VLAN</b>, o te quedarás fuera.</li></ul>`,
 k:['La IP del switch pertenece a una VLAN.','Mejor una VLAN de gestión dedicada.'],
 err:'Mover la IP de gestión a otra VLAN estando conectado por un puerto de la VLAN antigua. El switch sigue funcionando, pero ya no puedes entrar a configurarlo sin cambiar de puerto o usar la consola.',
 rel:['subnet','security','saveconf']},
{id:'stp',sec:4,t:'Bucles y Spanning Tree (STP)',s:'Dos caminos entre los mismos switches crean un bucle, y STP desactiva uno para evitarlo.',
 cap:'Izquierda: con dos enlaces y sin STP, los broadcast giran sin fin. Derecha: STP bloquea uno de los enlaces y lo reactiva si el otro cae.',
 b:`<p>Las tramas Ethernet no tienen "tiempo de vida". Si hay un <b>bucle</b> (dos caminos entre los mismos switches, o un cable que sale de un switch y vuelve a él), un broadcast da vueltas para siempre y se multiplica en cada vuelta. En segundos la red se satura: es una <b>tormenta de broadcast</b>.</p>
 <p>El protocolo <b>Spanning Tree</b> (STP, y sus versiones rápidas <b>RSTP</b> y <b>MSTP</b>) lo evita: los switches eligen un switch raíz, calculan un árbol sin bucles y <b>bloquean</b> los enlaces que sobran. Si un enlace activo falla, el bloqueado se activa.</p>
 <p>Con VLAN hay un detalle: un bucle puede existir solo en algunas VLAN. STP clásico y RSTP calculan un único árbol para todas, mientras que MSTP permite árboles distintos para cada grupo de VLAN.</p>`,
 k:['Bucle = broadcast infinito = red caída.','STP/RSTP bloquea los caminos que sobran.','Ten STP activo en todos los switches.'],
 net:'El puerto <b>21</b> sale a otro switch. Si alguien conecta un segundo cable entre los dos switches, o un switch de escritorio con un cable que vuelve, aparece un bucle. Mantén STP (o RSTP) activo en los dos switches y, si el tuyo la ofrece, la detección de bucles (Loopback Detection).',
 err:'Añadir un segundo cable "para tener redundancia" sin STP. La red entera se cae.',
 rel:['bcast','trunk','troubleshoot'],les:7},
{id:'security',sec:4,t:'Seguridad con VLAN',s:'Las VLAN separan, pero hay que configurarlas bien para que nadie salte de una a otra.',
 cap:'Doble etiqueta: un atacante en la VLAN nativa del troncal envía una trama con dos etiquetas. El primer switch quita la exterior y el segundo entrega la trama en la VLAN 30.',
 b:`<p>Una VLAN no es un muro mágico: es una regla del switch. Los ataques de <b>VLAN hopping</b> (saltar de una VLAN a otra) aprovechan las configuraciones descuidadas:</p>
 <ul><li><b>Doble etiqueta</b>: si el atacante está en la VLAN nativa de un troncal, envía una trama con dos etiquetas. El primer switch quita la exterior (la de la nativa) y reenvía la trama por el troncal con la interior, y el segundo switch la entrega en la VLAN víctima. Solo funciona en un sentido, pero basta para algunos ataques.</li><li><b>Switch spoofing</b>: en switches que negocian los troncales solos (como el DTP de Cisco), un equipo puede hacerse pasar por switch y recibir todas las VLAN.</li></ul>
 <p>Cómo protegerte:</p>
 <ul><li>No uses la <b>VLAN 1</b> para nada importante ni la dejes como nativa.</li><li>En los troncales, todo etiquetado (<b>Tagged Only</b>) o una nativa que no use nadie.</li><li>Activa <b>Ingress Checking</b>.</li><li>Apaga los puertos que no uses, o déjalos en una VLAN "aparcamiento" que no lleve a ningún sitio.</li><li>Controla en el firewall qué puede pasar entre VLAN: separarlas no sirve de nada si luego se permite todo.</li></ul>`,
 rel:['native','ingchk','aft','routing']},
{id:'saveconf',sec:4,t:'Guardar la configuración',s:'Los cambios se aplican al momento, pero si no los guardas desaparecen al reiniciar.',
 cap:'Lo que configuras va a la memoria de trabajo. Save copia esa configuración a la memoria permanente, que es la que se carga al arrancar.',
 b:`<p>Los switches gestionables tienen dos configuraciones: la que está <b>en uso</b> (running-config, en la RAM), que cambia en cuanto pulsas Apply, y la <b>guardada</b> (startup-config, en la memoria flash), que es la que se carga al encender.</p>
 <p>Si cambias las VLAN, compruebas que todo funciona y no guardas, el próximo apagón o reinicio devuelve el switch a la configuración anterior. En TP-Link se guarda con el botón <b>Save</b> de arriba a la derecha; en la línea de comandos, con <code>copy running-config startup-config</code>.</p>
 <p>Una buena costumbre: guarda cuando hayas comprobado que todo funciona y, antes de un cambio grande, <b>exporta una copia de seguridad</b> de la configuración desde las herramientas de mantenimiento del switch.</p>`,
 k:['Apply = ahora; Save = también después de reiniciar.','Haz una copia de seguridad antes de los cambios grandes.'],
 net:'Con los apagones, guardar es imprescindible. En el simulador, el punto azul junto a <b>Save</b> avisa de que hay cambios sin guardar.',
 err:'Dejar cambios sin guardar después de una sesión de pruebas. Semanas después hay un apagón y "la red se rompió sola".',
 rel:['mgmt','troubleshoot'],les:8},
{id:'troubleshoot',sec:4,t:'Cómo diagnosticar problemas de VLAN',s:'Revisa por capas, de abajo arriba, y en los dos extremos de cada cable.',
 cap:'Empieza por abajo: si falla una capa, las de encima no pueden funcionar.',
 b:`<ol><li><b>Enlace físico</b>: ¿está encendida la luz del puerto en los dos lados? ¿La velocidad es la correcta?</li><li><b>Puerto de acceso</b>: ¿es Untagged en la VLAN correcta, tiene el mismo PVID y está fuera de la VLAN 1?</li><li><b>Troncales</b>: ¿la VLAN está como Tagged en <b>todos</b> los troncales del camino, en los dos extremos? ¿Coincide la nativa?</li><li><b>Tabla MAC</b>: ¿el switch ve la MAC del equipo en el puerto y la VLAN que esperas?</li><li><b>IP</b>: ¿la IP, la máscara y el gateway son de la subred de esa VLAN? ¿Responde el ping al gateway?</li><li><b>Firewall</b>: ¿hay una regla que permita ese tráfico entre VLAN?</li><li><b>Guardado</b>: ¿se guardó la configuración, o volvió a la anterior tras un reinicio?</li></ol>
 <p>Una prueba que separa la capa 2 de la capa 3: pon a dos equipos de la misma VLAN una IP fija de la misma subred. Si se hacen ping, las VLAN y los troncales están bien, y el problema está en el gateway, el DHCP o el firewall.</p>`,
 rel:['flow','mactab','subnet','saveconf'],les:8},
];
