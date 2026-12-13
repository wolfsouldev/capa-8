// @ts-nocheck
// Lecciones, retos y escenarios de VLAN portados de Aprende VLAN (generado por scratchpad/gen/port_vlan.py).
import { V, ev, N, range, base, addV, put, pv, dv, isU, isT, isM, uOf, ids, last, got, notTo, noEgress, reach, egress } from './engine.svelte';
import { ANAT } from './legacy-concepts';
import type { Lesson, Challenge, Preset } from '../types';
const UNI_L=[[10,'Admin'],[11,'VLAN001'],[16,'Economia'],[20,'Inverciones'],[24,'Rectoria-Motel'],[120,'E25Gavinetes'],[124,'E18Edificio-A'],[128,'E3RelacionesInt'],[132,'E20-Cefa'],[136,'E4-Fct'],[140,'E7-BecaE'],[144,'E8-BecaD'],[148,'E12-Inprenta'],[152,'E35-DG3'],[156,'E25-SSI'],[160,'E2-D5'],[164,'E19-Energia'],[168,'VLAN168PCT']];
function uni(){
  const s=base();
  UNI_L.forEach(([id,n],i)=>{addV(s,id,n,[i+1],[24]);s.ports[i+1].pvid=id;});
  addV(s,1000,'OPNSence',[],[23,24]);
  s.vlans[1].u=s.vlans[1].u.filter(p=>p!==23&&p!==24);
  dv(s,1,'pc','PC-Admin');dv(s,6,'pc','AP-E25');dv(s,14,'pc','PC-DG3');
  dv(s,24,'switch','SW-Campus',[...UNI_L.map(x=>x[0]),1000]);
  return s;
}
function hoy(){
  const s=uni(),all=[...UNI_L.map(x=>x[0]),1000];
  all.forEach(v=>put(s,v,[],[19,21]));
  addV(s,8,'Servidores',[20],[19]);addV(s,172,'DMZ',[],[19,20]);pv(s,{20:8});
  dv(s,19,'firewall','OPNsense',[8,...all,172]);dv(s,20,'server','pve50',[172],8);dv(s,21,'switch','SW-Núcleo',all);
  return s;
}
/* escenarios de las lecciones */
function l1(){const s=base();dv(s,1,'pc','PC-Ventas1');dv(s,2,'pc','PC-Ventas2');dv(s,3,'pc','PC-Compras');return s;}
function l3(){const s=l1();addV(s,10,'Ventas',[1,2]);return s;}
function l4(){const s=l3();pv(s,{1:10,2:10});addV(s,20,'Compras',[3]);pv(s,{3:20});dv(s,24,'switch','SW-Edif-B',[10,20]);return s;}
function l5(){const s=l4();put(s,10,[],[24]);put(s,20,[],[24]);put(s,10,[4]);put(s,20,[4]);pv(s,{4:10});dv(s,4,'pc','PC-Nuevo');return s;}
function l6(){const s=base();dv(s,19,'firewall','OPNsense',[8,172]);dv(s,20,'server','pve50',[172],8);return s;}
function l7(){const s=l6();addV(s,8,'Servidores',[20],[19]);addV(s,172,'DMZ',[],[19,20]);pv(s,{20:8});
  addV(s,10,'Admin',[1],[24]);addV(s,16,'Economia',[3],[24]);pv(s,{1:10,3:16});
  dv(s,1,'pc','PC-Admin');dv(s,3,'pc','PC-Eco');dv(s,24,'switch','SW-Campus',[10,16]);s.dev[19].tags=[8,10,16,172];return s;}
function l8(){const s=l7();put(s,10,[],[19]);put(s,16,[],[19]);dv(s,21,'switch','SW-Núcleo',[10,16]);return s;}
function l9(){const s=l8();put(s,10,[],[21]);put(s,16,[],[21]);s.dirty=true;return s;}
export const LS: Lesson[]=[
{id:'l1',title:'Conoce el switch',th:'switch',setup:l1,
 intro:`<p>Un switch une equipos de una misma red. El de este laboratorio tiene <b>24 puertos de cobre</b> (1/0/1 a 1/0/24) y <b>4 de fibra SFP</b> (25 a 28), como tu TL-SG3428.</p><p>De fábrica todos los puertos están en la <b>VLAN 1</b>: es como una sola sala en la que todos se oyen. Un <b>broadcast</b> (un mensaje "para todos") llega a cada puerto de esa VLAN.</p>`,
 points:[['port','<b>1/0/19</b> significa unidad 1, módulo 0, puerto 19.'],['bcast','Un broadcast llega a todos los puertos de su VLAN, y a ninguno más.'],['panel','Se configura en el panel web: <b>L2 FEATURES → VLAN → 802.1Q VLAN</b>.']],
 steps:[
  {t:'Abre el <b>PANEL DEL SWITCH</b> con su pestaña, encima del escenario.',ok:()=>ev.has('stage-panel'),focus:'[data-stage="panel"]'},
  {t:'En <b>VLAN Config</b> verás la VLAN 1 (System-VLAN) con 1/0/1-28. Ahora abre la pestaña <b>Port Config</b>: todos los puertos tienen PVID 1.',ok:()=>ev.has('tab-pc'),where:'panel',focus:'[data-tab="pc"]'},
  {t:'Vuelve al <b>LABORATORIO</b> y pulsa la tarjeta de <b>PC-Ventas1</b> para ver su ficha.',ok:()=>ev.has('insp-1'),where:'lab'},
  {t:'En <b>PRUÉBALO TÚ</b>, con PC-Ventas1 elegido, pulsa el botón azul <b>▶ Enviar</b>.',ok:()=>!!last(1),focus:'#ssend'},
  {t:'Mira el resultado: la trama llega a <b>PC-Ventas2</b> y también a <b>PC-Compras</b>. Todos comparten la VLAN 1.',ok:()=>got(1,2)&&got(1,3)}],
 quiz:[{q:'¿Qué significa 1/0/19?',opts:['El puerto 19 de la unidad 1','La VLAN 19','La IP del switch'],a:0,why:'Es unidad/módulo/puerto: el puerto 19 del primer switch.'},
  {q:'Con la configuración de fábrica, un broadcast de un PC llega a…',opts:['Solo al PC de al lado','Todos los equipos del switch','Solo al router'],a:1,why:'Todos están en la VLAN 1, que es un único dominio de broadcast.'}],
 outro:'Todos se ven con todos. En la siguiente lección los separamos con una VLAN.'},

{id:'l2',title:'Crea tu primera VLAN',th:'vlan',setup:l1,
 intro:`<p>Una <b>VLAN</b> divide un switch físico en varios switches lógicos. Los equipos de VLAN distintas no se ven aunque estén enchufados al mismo aparato. Para hablar entre VLAN hace falta un router o un firewall.</p><p>Vamos a separar a Ventas (puertos 1 y 2) de Compras (puerto 3).</p>`,
 points:[['vlan','El VLAN ID va de 2 a 4094. La 1 ya existe y no se borra.'],['port','<b>Untagged</b> = puerto de acceso, para equipos que no saben de VLAN (PC, impresora).'],['check','Al marcar un puerto Untagged en una VLAN nueva, sale de la VLAN 1.']],
 steps:[
  {t:'En el panel, pestaña <b>VLAN Config</b>, pulsa <b>Add</b>.',ok:()=>ev.has('open-add')||!!V.S.vlans[10],where:'panel',tab:'vc',focus:'#vadd'},
  {t:'Escribe VLAN ID <b>10</b> y nombre <b>Ventas</b>.',ok:()=>!!V.S.vlans[10]&&/ventas/i.test(V.S.vlans[10].name),where:'panel',mfocus:'#mid'},
  {t:'En <b>Untagged Ports</b> (el recuadro de arriba) marca los puertos <b>1 y 2</b> y pulsa <b>Create</b>.',ok:()=>isU(10,1)&&isU(10,2),where:'panel',mfocus:'#gu'},
  {t:'Ve al laboratorio y envía una trama desde <b>PC-Ventas1</b>. Lee el registro: ¿qué ha pasado?',ok:()=>{const h=last(1);return!!h&&h.memb.includes(10);},focus:'#ssend'}],
 quiz:[{q:'Marcaste el puerto 1 Untagged en la VLAN 10, pero su PVID sigue en 1. Lo que envía PC-Ventas1…',opts:['Entra en la VLAN 10 y llega a PC-Ventas2','Entra en la VLAN 1 y, como el puerto ya no es miembro, se descarta','Entra en las dos VLAN a la vez'],a:1,why:'Lo que llega sin etiqueta se mete en la VLAN del PVID (la 1). El puerto ya no es miembro de la 1, así que Ingress Checking la descarta.'}],
 outro:'La VLAN existe, pero falta decirle al switch en qué VLAN meter lo que entra por esos puertos. Eso es el PVID.'},

{id:'l3',title:'El PVID',th:'pvid',setup:l3,
 intro:`<p>El <b>PVID</b> (Port VLAN ID) responde a una pregunta: <i>lo que entra SIN etiqueta por este puerto, ¿a qué VLAN lo meto?</i></p><p>En un puerto de acceso, el PVID tiene que ser la misma VLAN en la que el puerto es Untagged. Si no coinciden, el equipo habla en una VLAN y escucha en otra.</p>`,
 points:[['port','<b>Untagged</b> decide por dónde <b>sale</b> el tráfico de una VLAN.'],['pvid','<b>PVID</b> decide en qué VLAN <b>entra</b> lo que llega sin etiqueta.'],['check','Para un PC: Untagged en la VLAN X y PVID X, siempre juntos.']],
 steps:[
  {t:'Abre <b>Port Config</b> en el panel del switch.',ok:()=>ev.has('tab-pc'),where:'panel',focus:'[data-tab="pc"]'},
  {t:'Marca las casillas de <b>1/0/1</b> y <b>1/0/2</b>, escribe <b>10</b> en el recuadro blanco bajo <b>PVID</b> y pulsa <b>Apply</b>.',ok:()=>V.S.ports[1].pvid===10&&V.S.ports[2].pvid===10,where:'panel',tab:'pc',focus:'#epvid'},
  {t:'Envía desde <b>PC-Ventas1</b>: ahora tiene que llegar a PC-Ventas2…',ok:()=>got(1,2),focus:'#ssend'},
  {t:'…y ya no a PC-Compras. Ventas y Compras están separados.',ok:()=>got(1,2)&&notTo(1,3)}],
 quiz:[{q:'¿Qué decide el PVID?',opts:['Por qué puertos sale una VLAN','En qué VLAN entra lo que llega sin etiqueta','La velocidad del puerto'],a:1,why:'El PVID solo se usa en la entrada, para tramas sin etiqueta.'},
  {q:'Un puerto es Untagged en la VLAN 30 y tiene PVID 30. El PC conectado envía una trama. ¿En qué VLAN entra?',opts:['En la 1','En la 30','En todas'],a:1,why:'Llega sin etiqueta y el PVID es 30, así que entra en la 30.'}],
 outro:'Ya tienes dos redes aisladas en el mismo switch. Ahora toca llevarlas por un solo cable a otro switch.'},

{id:'l4',title:'El troncal (Tagged)',th:'trunk',setup:l4,
 intro:`<p>Hasta ahora cada puerto llevaba una sola VLAN. Pero el cable hacia otro switch o hacia un firewall tiene que llevar <b>varias VLAN a la vez</b>. ¿Cómo sabe el otro lado de qué VLAN es cada trama? Por la <b>etiqueta 802.1Q</b>: 4 bytes que el switch mete en la trama con el número de VLAN (VID).</p>${ANAT}<p>Eso es <b>Tagged</b>. El equipo del otro lado tiene que entender etiquetas.</p>`,
 points:[['tag','<b>Tagged</b>: la trama sale con su VID pegado.'],['trunk','Un puerto Tagged puede estar en muchas VLAN. Es un <b>troncal</b>.'],['port','<b>Untagged</b>: la etiqueta se quita al salir. Solo para una VLAN.']],
 steps:[
  {t:'Edita la <b>VLAN 10</b> (icono del lápiz) y añade el puerto <b>24</b> en <b>Tagged Ports</b>, el recuadro de abajo. Pulsa Save.',ok:()=>isT(10,24),where:'panel',tab:'vc',focus:'[data-ed="10"]',mfocus:'#gt'},
  {t:'Haz lo mismo con la <b>VLAN 20</b>.',ok:()=>isT(20,24),where:'panel',tab:'vc',focus:'[data-ed="20"]',mfocus:'#gt'},
  {t:'Envía desde <b>PC-Ventas1</b> y fíjate en el puerto 24: sale <b>con la etiqueta VID 10</b> pegada.',ok:()=>got(1,24,{mode:'tagged',vid:10}),focus:'#ssend'},
  {t:'Ahora envía desde <b>SW-Edif-B</b> con <b>VID 20</b>: el switch quita la etiqueta y se la entrega solo a PC-Compras.',ok:()=>got(24,3,{tag:20})&&notTo(24,1,20),focus:'#ssrc'},
  {t:'Con los chips de <b>VLAN</b> de abajo del laboratorio, resalta la <b>20</b> para ver qué puertos son miembros.',ok:()=>ev.has('hl-20'),where:'lab',focus:'[data-hl="20"]'}],
 quiz:[{q:'¿Por qué el 24 tiene que ser Tagged y no Untagged?',opts:['Porque es más rápido','Porque lleva varias VLAN y cada trama necesita su número','Porque es el último puerto de cobre'],a:1,why:'Sin etiqueta, el otro switch no podría saber si una trama es de la 10 o de la 20.'},
  {q:'Una trama con VID 20 entra por el troncal y sale por un puerto Untagged de la VLAN 20. ¿Cómo le llega al PC?',opts:['Con la etiqueta 20','Sin etiqueta','No le llega'],a:1,why:'Al salir por un puerto Untagged el switch quita la etiqueta. El PC nunca ve VLAN.'}],
 outro:'Has montado un troncal. Ahora veamos el error más típico con Untagged.'},

{id:'l5',title:'Error típico: VLAN mezcladas',th:'mix',setup:l5,
 intro:`<p>Un error muy común es marcar un mismo puerto como <b>Untagged en varias VLAN</b>. El switch lo permite, pero el equipo recibe tráfico de todas esas redes sin etiqueta y no las puede distinguir: las VLAN dejan de estar aisladas.</p><p>Es lo que pasó con la VLAN 172 en el puerto de pve50. Aquí, <b>PC-Nuevo</b> (puerto 4) quedó Untagged en la 10 y en la 20.</p>`,
 points:[['warn','Un puerto, <b>una sola VLAN Untagged</b>: la de su PVID.'],['tag','¿Necesitas varias VLAN en un cable? Entonces <b>Tagged</b>.'],['check','El recuadro de diagnóstico del panel avisa de estos errores.']],
 steps:[
  {t:'Envía desde <b>PC-Compras</b> (VLAN 20) y mira cómo le llega a <b>PC-Nuevo</b>: en amarillo, mezclada.',ok:()=>V.hist.some(h=>h.src===3&&h.del.some(d=>d.port===4&&d.mix)),focus:'#ssrc'},
  {t:'En el panel, <b>Port Config → Details</b> del 1/0/4, quita el puerto de la <b>VLAN 20</b> con la papelera.',ok:()=>!isM(20,4),where:'panel',tab:'pc',focus:'[data-pd="4"]'},
  {t:'Comprueba: desde PC-Compras ya no le llega nada a PC-Nuevo…',ok:()=>!isM(20,4)&&noEgress(3,4),focus:'#ssend'},
  {t:'…y desde <b>PC-Ventas1</b> sí, como VLAN 10 normal.',ok:()=>got(1,4)}],
 quiz:[{q:'¿En cuántas VLAN puede ser Untagged un puerto bien configurado?',opts:['En una','En dos','En todas las que quieras'],a:0,why:'Solo una, y su PVID debe ser esa VLAN. Para más, Tagged.'}],
 outro:'Ya sabes detectar y arreglar la mezcla. Ahora vamos con tu caso real: el servidor pve50.'},

{id:'l6',title:'Servidor Proxmox (pve50)',th:'server',setup:l6,
 intro:`<p><b>pve50</b> tiene una sola tarjeta (enp2s0) dentro del bridge <b>vmbr0</b>, con <b>VLAN aware</b> activado. Su IP de gestión (10.34.9.50) va <b>sin etiqueta</b>, y sus VM de la DMZ salen con <b>VLAN Tag 172</b>.</p><p>Por eso el puerto 20 combina los dos modos: <b>Untagged en la VLAN 8</b> (con PVID 8) y <b>Tagged en la 172</b>. A la VLAN sin etiqueta de un troncal se le llama <b>VLAN nativa</b>.</p>`,
 points:[['server','vmbr0 VLAN aware: las etiquetas llegan hasta las VM.'],['pvid','IP sin etiqueta → VLAN 8 <b>Untagged</b> + <b>PVID 8</b>.'],['tag','VM con VLAN Tag 172 → VLAN 172 <b>Tagged</b>.']],
 steps:[
  {t:'Crea la VLAN <b>8</b> "Servidores": el <b>19</b> en <b>Tagged</b> y el <b>20</b> en <b>Untagged</b>.',ok:()=>isT(8,19)&&isU(8,20),where:'panel',tab:'vc',focus:'#vadd'},
  {t:'En <b>Port Config</b>, pon el <b>PVID del 20 en 8</b>.',ok:()=>V.S.ports[20].pvid===8,where:'panel',tab:'pc',focus:'#epvid'},
  {t:'Crea la VLAN <b>172</b> "DMZ" con el <b>19 y el 20 en Tagged</b>, ninguno en Untagged.',ok:()=>isT(172,19)&&isT(172,20)&&!V.S.vlans[172].u.length,where:'panel',tab:'vc',focus:'#vadd'},
  {t:'Envía desde <b>pve50</b> sin etiqueta: tiene que llegar a OPNsense <b>con VID 8</b>.',ok:()=>got(20,19,{tag:null,mode:'tagged',vid:8}),focus:'#ssrc'},
  {t:'Envía desde <b>OPNsense</b> con <b>VID 172</b>: pve50 la recibe con etiqueta y se la pasa a sus VM.',ok:()=>got(19,20,{tag:172,mode:'tagged'}),focus:'#ssrc'}],
 quiz:[{q:'pve50 tiene su IP sin etiqueta en la VLAN 8. Si dejas la VLAN 8 como Tagged en el puerto 20…',opts:['Funciona igual','pve50 pierde la red: lo que envía entra por el PVID, no por la 8','Se mezcla con la 172'],a:1,why:'pve50 envía sin etiqueta, así que el switch usa el PVID. Si el PVID no es 8, cae en otra VLAN.'},
  {q:'¿Y si la 172 queda Untagged en el puerto 20 junto con la 8?',opts:['pve50 no distingue la 8 de la 172: se mezclan','Las VM de la DMZ van más rápido','No pasa nada'],a:0,why:'Dos VLAN sin etiqueta en el mismo puerto llegan iguales. Es el error que corregimos en el switch real.'}],
 outro:'pve50 queda bien conectado. Falta que el firewall también enrute las VLAN de los edificios.'},

{id:'l7',title:'Firewall y DMZ aislada',th:'fw',setup:l7,
 intro:`<p>El firewall (OPNsense) es el <b>router entre VLAN</b>: tiene una subinterfaz por cada VLAN, que hace de gateway de esa red. Para que un PC de la VLAN 10 llegue a su gateway, el puerto del firewall tiene que ser <b>Tagged en la 10</b>.</p><p>La DMZ (172) solo debe existir entre el firewall y pve50. Así, para llegar a ella hay que pasar por las reglas del firewall.</p>`,
 points:[['fw','Puerto del firewall: <b>Tagged</b> en todas las VLAN que enruta.'],['vlan','Entre VLAN distintas solo se habla a través del firewall.'],['warn','Si falta una VLAN en ese puerto, esa red se queda sin gateway.']],
 steps:[
  {t:'Añade el <b>19</b> como <b>Tagged</b> en las VLAN <b>10</b> y <b>16</b>.',ok:()=>isT(10,19)&&isT(16,19),where:'panel',tab:'vc',focus:'[data-ed="10"]',mfocus:'#gt'},
  {t:'Envía desde <b>PC-Admin</b>: debe llegar a OPNsense con <b>VID 10</b>, y también a SW-Campus.',ok:()=>got(1,19,{mode:'tagged',vid:10}),focus:'#ssrc'},
  {t:'Envía desde <b>PC-Eco</b>: llega a OPNsense con <b>VID 16</b>.',ok:()=>got(3,19,{mode:'tagged',vid:16}),focus:'#ssrc'},
  {t:'Envía desde <b>OPNsense</b> con <b>VID 172</b> y comprueba que <b>no</b> sale hacia SW-Campus.',ok:()=>got(19,20,{tag:172})&&noEgress(19,24,172),focus:'#ssrc'},
  {t:'Resalta la VLAN <b>172</b>: solo se iluminan el 19 y el 20.',ok:()=>ev.has('hl-172'),where:'lab',focus:'[data-hl="172"]'}],
 quiz:[{q:'Un PC de la VLAN 10 quiere hablar con una VM de la DMZ (172). ¿Por dónde pasa?',opts:['Directo por el switch','Por el firewall, que aplica sus reglas','No puede de ninguna forma'],a:1,why:'En capa 2 las VLAN no se ven. El firewall enruta entre ellas y decide con sus reglas.'}],
 outro:'El firewall ya ve las redes de los edificios y la DMZ sigue aislada. Falta la salida hacia el otro switch.'},

{id:'l8',title:'Salida a otro switch y bucles',th:'loop',setup:l8,
 intro:`<p>El puerto <b>21</b> devuelve las VLAN de los edificios hacia <b>SW-Núcleo</b>, el switch donde antes estaba el cable del firewall. Es otro troncal: <b>Tagged</b> en las mismas VLAN, pero <b>sin</b> la 8 ni la 172.</p><p>Cuidado: si el 21 y el 24 acabaran en el mismo switch (o en dos switches ya unidos), cada broadcast daría vueltas sin fin. Eso es un <b>bucle</b>, y <b>Spanning Tree (STP)</b> lo evita bloqueando uno de los caminos.</p>`,
 points:[['trunk','Troncal de salida: Tagged en las VLAN que necesita el otro switch.'],['loop','Dos caminos entre los mismos switches = bucle si no hay STP.'],['check','La DMZ no debe salir del 19 y el 20.']],
 steps:[
  {t:'Añade el puerto <b>21</b> como <b>Tagged</b> en las VLAN <b>10</b> y <b>16</b>.',ok:()=>isT(10,21)&&isT(16,21),where:'panel',tab:'vc',focus:'[data-ed="10"]',mfocus:'#gt'},
  {t:'Asegúrate de que el 21 <b>no</b> está en la 8 ni en la 172.',ok:()=>isT(10,21)&&isT(16,21)&&!isM(8,21)&&!isM(172,21)},
  {t:'Envía desde <b>PC-Eco</b>: debe llegar a SW-Núcleo con <b>VID 16</b>.',ok:()=>got(3,21,{mode:'tagged',vid:16}),focus:'#ssrc'},
  {t:'Envía desde <b>OPNsense</b> con <b>VID 172</b>: no debe salir por el 21.',ok:()=>got(19,20,{tag:172})&&noEgress(19,21,172),focus:'#ssrc'}],
 quiz:[{q:'El 21 y el 24 llevan las mismas VLAN y los conectas al MISMO switch. ¿Qué pasa?',opts:['El doble de velocidad','Un bucle: los broadcast se multiplican y la red cae (si no hay STP)','Nada, el switch elige uno'],a:1,why:'Sin Spanning Tree un broadcast circula sin fin y satura la red. Con STP uno de los dos enlaces se bloquea.'}],
 outro:'Ya tienes el montaje completo. Queda la última parte: probarlo y guardarlo.'},

{id:'l9',title:'Prueba final y Save',th:'save',setup:l9,
 intro:`<p>Esta es la configuración que dejaste en el switch real: el firewall en el 19, pve50 en el 20 y la salida en el 21. Antes de dar el trabajo por terminado, toca <b>probar</b> y <b>guardar</b>.</p><p>En la vida real, además:</p><ul><li>Haz copia de la configuración antes de tocar nada.</li><li>Cambia los cables en un horario tranquilo y avisa.</li><li>Etiqueta los cables y muévelos de uno en uno.</li><li>Ten claro cómo volver atrás si algo falla.</li></ul>`,
 points:[['check','Prueba cada VLAN importante antes de seguir.'],['save','Sin <b>Save</b>, un reinicio borra todo lo que no guardaste.'],['warn','El punto azul junto a Save avisa de cambios sin guardar.']],
 steps:[
  {t:'Prueba 1: envía desde <b>PC-Admin</b>. Debe llegar a OPNsense con VID 10.',ok:()=>got(1,19,{mode:'tagged',vid:10}),focus:'#ssrc'},
  {t:'Prueba 2: envía desde <b>pve50</b> sin etiqueta. Debe llegar a OPNsense con VID 8.',ok:()=>got(20,19,{tag:null,vid:8,mode:'tagged'}),focus:'#ssrc'},
  {t:'Prueba 3: envía desde <b>OPNsense</b> con VID 172. Solo debe llegar a pve50.',ok:()=>got(19,20,{tag:172})&&noEgress(19,21,172)&&noEgress(19,24,172),focus:'#ssrc'},
  {t:'Pulsa <b>Save</b> arriba a la derecha del panel del switch.',ok:()=>!V.S.dirty,where:'panel',focus:'#hsave'}],
 quiz:[{q:'¿Qué pasa si no pulsas Save y el switch se reinicia?',opts:['Se pierde todo lo que no guardaste','Nada, se guarda solo','Se borra la VLAN 1'],a:0,why:'La configuración en uso vive en memoria. Save la escribe para que sobreviva a un reinicio.'}],
 outro:'Has completado los fundamentos. Prueba los retos para comprobar lo que sabes sin ayuda.'}
];
const allOf=(arr,f)=>arr.every(f);
export const CH: Challenge[]=[
 {id:'c1',lvl:'BÁSICO',title:'Tu primera VLAN de acceso',th:'vlan',
  brief:'<p>En los puertos 3 y 4 hay dos PC de Economía y en el 5 un PC de Recepción. Hoy los tres están en la VLAN 1 y se ven entre ellos.</p><ul><li>Crea la <b>VLAN 16</b> con el nombre <b>Economia</b>.</li><li>Pon los puertos <b>3 y 4</b> como <b>Untagged</b> en ella.</li><li>Cambia su <b>PVID a 16</b>.</li></ul><p>Al final, un broadcast del PC del puerto 3 debe llegar al del 4 y no al del 5.</p>',
  hints:['VLAN Config → Add. Escribe el ID y el nombre.','Untagged es el recuadro de arriba: los PC no entienden etiquetas.','El PVID se cambia en Port Config: marca las casillas, escribe 16 bajo PVID y pulsa Apply.'],
  setup(){const s=base();dv(s,3,'pc','PC-Eco1');dv(s,4,'pc','PC-Eco2');dv(s,5,'pc','PC-Recep');return s;},
  checks:[['Existe la VLAN 16',()=>!!V.S.vlans[16]],['Los puertos 3 y 4 son Untagged en la VLAN 16',()=>isU(16,3)&&isU(16,4)],['El PVID de los puertos 3 y 4 es 16',()=>V.S.ports[3].pvid===16&&V.S.ports[4].pvid===16],['PC-Eco1 llega a PC-Eco2',()=>reach(3,null,4)],['PC-Eco2 llega a PC-Eco1',()=>reach(4,null,3)],['PC-Eco1 ya no llega a PC-Recep',()=>!egress(3,null,5)]]},
 {id:'c2',lvl:'BÁSICO',title:'El PVID olvidado',th:'pvid',
  brief:'<p>Los puertos 6 y 7 son Untagged en la VLAN 20 (Inversiones). El PC del 7 funciona, pero el del 6 no llega a nadie.</p><p>Ve al laboratorio, envía una trama desde PC-Inv1 y lee el registro. Después arréglalo.</p>',
  hints:['Compara el PVID de los puertos 6 y 7 en Port Config.','Lo que entra sin etiqueta va a la VLAN del PVID. Si el puerto no es miembro de esa VLAN, Ingress Checking la tira.'],
  setup(){const s=base();addV(s,20,'Inversiones',[6,7]);pv(s,{7:20});dv(s,6,'pc','PC-Inv1');dv(s,7,'pc','PC-Inv2');return s;},
  checks:[['El PVID del puerto 6 es 20',()=>V.S.ports[6].pvid===20],['PC-Inv1 llega a PC-Inv2',()=>reach(6,null,7)],['PC-Inv2 llega a PC-Inv1',()=>reach(7,null,6)],['El puerto 6 sigue siendo Untagged en la VLAN 20',()=>isU(20,6)]]},
 {id:'c3',lvl:'INTERMEDIO',title:'Troncal hacia otro switch',th:'trunk',
  brief:'<p>Tienes tres PC: puerto 1 en la VLAN 10 (Admin), puerto 2 en la 20 (Inversiones) y puerto 3 en la 30 (Biblioteca). En el puerto 24 está <b>SW-Edif-B</b>, que necesita las tres VLAN por el mismo cable.</p><ul><li>Añade el puerto <b>24</b> a las VLAN 10, 20 y 30.</li><li>Elige bien: ¿Tagged o Untagged?</li></ul><p>Las tramas de cada VLAN deben seguir separadas al volver de SW-Edif-B.</p>',
  hints:['Si por un cable pasan varias VLAN, cada trama necesita su etiqueta.','Edita cada VLAN y marca el 24 en el recuadro de abajo (Tagged Ports).'],
  setup(){const s=base();addV(s,10,'Admin',[1]);addV(s,20,'Inversiones',[2]);addV(s,30,'Biblioteca',[3]);pv(s,{1:10,2:20,3:30});dv(s,1,'pc','PC-Admin');dv(s,2,'pc','PC-Inv');dv(s,3,'pc','PC-Biblio');dv(s,24,'switch','SW-Edif-B',[10,20,30]);return s;},
  checks:[['El 24 es Tagged en las VLAN 10, 20 y 30',()=>allOf([10,20,30],v=>isT(v,24))],['El 24 no es Untagged en ninguna de las tres',()=>allOf([10,20,30],v=>!isU(v,24))],['PC-Admin llega a SW-Edif-B con etiqueta 10',()=>reach(1,null,24,{mode:'tagged',vid:10})],['PC-Biblio llega a SW-Edif-B con etiqueta 30',()=>reach(3,null,24,{mode:'tagged',vid:30})],['SW-Edif-B envía VID 20 y llega a PC-Inv',()=>reach(24,20,2)],['SW-Edif-B envía VID 20 y no llega a PC-Admin',()=>!egress(24,20,1)]]},
 {id:'c4',lvl:'INTERMEDIO',title:'La DMZ mezclada',th:'mix',
  brief:'<p>OPNsense (puerto 19) envía las VLAN 8 y 172 etiquetadas. pve50 (puerto 20) tiene su IP de gestión sin etiqueta en la VLAN 8 y sus VM de la DMZ usan VLAN Tag 172.</p><p>Alguien dejó la VLAN 172 como <b>Untagged</b> en los puertos 19 y 20. Envía VID 172 desde OPNsense y mira cómo le llega a pve50. Después arréglalo.</p>',
  hints:['Un puerto solo debería ser Untagged en una VLAN.','En el 20: la 8 sin etiqueta y la 172 con etiqueta. En el 19, las dos con etiqueta.'],
  setup(){const s=base();addV(s,8,'Servidores',[20],[19]);addV(s,172,'DMZ',[19,20]);pv(s,{20:8});dv(s,19,'firewall','OPNsense',[8,172]);dv(s,20,'server','pve50',[172],8);return s;},
  checks:[['Ningún puerto es Untagged en más de una VLAN',()=>range(1,N).every(p=>uOf(p).length<=1)],['VLAN 172: los puertos 19 y 20 son Tagged',()=>isT(172,19)&&isT(172,20)],['VLAN 8: el 19 es Tagged y el 20 Untagged',()=>isT(8,19)&&isU(8,20)],['El PVID del puerto 20 es 8',()=>V.S.ports[20].pvid===8],['OPNsense VID 172 llega a pve50 con etiqueta',()=>reach(19,172,20,{mode:'tagged'})],['OPNsense VID 8 llega a pve50 sin etiqueta',()=>reach(19,8,20,{mode:'untagged'})],['pve50 sin etiqueta llega a OPNsense como VLAN 8',()=>reach(20,null,19,{mode:'tagged',vid:8})]]},
 {id:'c5',lvl:'AVANZADO',title:'Réplica del cambio real',th:'fw',
  brief:'<p>El montaje del switch de la universidad, reducido a tres VLAN de edificios (10, 16 y 120) más la 1000.</p><ul><li><b>19</b>, OPNsense: todas las VLAN, más la 8 y la 172, con etiqueta.</li><li><b>20</b>, pve50: VLAN 8 sin etiqueta (PVID 8) y 172 con etiqueta.</li><li><b>21</b>, SW-Núcleo: las VLAN de edificios y la 1000 con etiqueta, pero <b>no</b> la 8 ni la 172.</li><li><b>24</b>, SW-Campus: ya está bien, no lo toques.</li></ul><p>Las VLAN 8 y 172 todavía no existen.</p>',
  hints:['Empieza creando la 8 y la 172 solo con los puertos 19 y 20.','Después edita la 10, 16, 120 y 1000 y añade el 19 y el 21 en Tagged.','No olvides el PVID 8 del puerto 20.'],
  setup(){const s=base();addV(s,10,'Admin',[1],[24]);addV(s,16,'Economia',[3],[24]);addV(s,120,'E25Gavinetes',[6],[24]);addV(s,1000,'OPNSence',[],[24]);pv(s,{1:10,3:16,6:120});
    dv(s,1,'pc','PC-Admin');dv(s,3,'pc','PC-Eco');dv(s,6,'pc','AP-E25');dv(s,19,'firewall','OPNsense',[8,10,16,120,172,1000]);dv(s,20,'server','pve50',[172],8);dv(s,21,'switch','SW-Núcleo',[10,16,120,1000]);dv(s,24,'switch','SW-Campus',[10,16,120,1000]);return s;},
  checks:[['Existen las VLAN 8 y 172',()=>!!V.S.vlans[8]&&!!V.S.vlans[172]],['El 19 es Tagged en 8, 10, 16, 120, 172 y 1000',()=>allOf([8,10,16,120,172,1000],v=>isT(v,19))],['El 20 es Untagged en la 8, Tagged en la 172 y tiene PVID 8',()=>isU(8,20)&&isT(172,20)&&V.S.ports[20].pvid===8],['El 20 no está en ninguna otra VLAN',()=>ids().filter(v=>isM(v,20)).every(v=>v===8||v===172)],['El 21 es Tagged en 10, 16, 120 y 1000',()=>allOf([10,16,120,1000],v=>isT(v,21))],['El 21 no está en la 8 ni en la 172',()=>!isM(8,21)&&!isM(172,21)],['PC-Admin llega a OPNsense',()=>reach(1,null,19,{mode:'tagged',vid:10})],['PC-Eco llega a SW-Núcleo',()=>reach(3,null,21,{mode:'tagged',vid:16})],['OPNsense VID 172 llega a pve50',()=>reach(19,172,20,{mode:'tagged'})],['La VLAN 172 no sale hacia SW-Núcleo ni SW-Campus',()=>!egress(19,172,21)&&!egress(19,172,24)],['pve50 sin etiqueta llega a OPNsense como VLAN 8',()=>reach(20,null,19,{mode:'tagged',vid:8})]]},
 {id:'c6',lvl:'INTERMEDIO',title:'Tres VLAN sin etiqueta',th:'warn',
  brief:'<p>El puerto 5 es Untagged en las VLAN 10, 16 y 20 a la vez. El PC de ese puerto debería estar solo en Economía (VLAN 16).</p><p>Primero pruébalo: envía desde PC-Admin y mira cómo le llega a PC-Mezcla. Después arréglalo.</p>',
  hints:['Quita el 5 de las VLAN 10 y 20 (Details en Port Config, o editando cada VLAN).','Un puerto de PC: una sola VLAN Untagged, y el PVID igual a esa VLAN.'],
  setup(){const s=base();addV(s,10,'Admin',[1,5]);addV(s,16,'Economia',[3,5]);addV(s,20,'Inversiones',[4,5]);pv(s,{1:10,3:16,4:20,5:16});dv(s,1,'pc','PC-Admin');dv(s,3,'pc','PC-Eco');dv(s,4,'pc','PC-Inv');dv(s,5,'pc','PC-Mezcla');return s;},
  checks:[['El 5 solo es Untagged en la VLAN 16',()=>uOf(5).join()==='16'],['El 5 no es miembro de la 10 ni de la 20',()=>!isM(10,5)&&!isM(20,5)],['El PVID del 5 es 16',()=>V.S.ports[5].pvid===16],['PC-Admin ya no llega a PC-Mezcla',()=>!egress(1,null,5)],['PC-Inv ya no llega a PC-Mezcla',()=>!egress(4,null,5)],['PC-Eco y PC-Mezcla se ven',()=>reach(3,null,5)&&reach(5,null,3)]]}
];
export const PRESETS: Preset[]=[
 {id:'uni',title:'Red de la universidad',th:'switch',desc:'Las VLAN y puertos que vimos en tu switch antes de los cambios: accesos 1-18, troncal en el 24 y la VLAN 1000. Los equipos son de ejemplo.',make:uni},
 {id:'hoy',title:'Después del cambio',th:'fw',desc:'Cómo quedó: OPNsense en el 19 con todas las VLAN, pve50 en el 20 (8 sin etiqueta, 172 con etiqueta) y la salida al otro switch en el 21.',make:hoy},
 {id:'base',title:'Switch de fábrica',th:'port',desc:'Solo la VLAN 1 con los 28 puertos sin etiqueta. Conecta tus equipos desde la ficha de cada puerto y monta la red desde cero.',make:base}
];
