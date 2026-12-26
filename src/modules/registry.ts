// Contenido de los módulos que ya existen (lo usan las páginas estáticas).
import type { ConceptSet, QuizQ } from './types';
import { CONCEPTS as redC } from './red/concepts';
import { QUIZ as redQ } from './red/quiz';
import { LESSONS as redL, CHALLENGES as redCh } from './red/lab';
import { CONCEPTS as ethC } from './ethernet/concepts';
import { QUIZ as ethQ } from './ethernet/quiz';
import { LESSONS as ethL, CHALLENGES as ethCh } from './ethernet/lab';
import { CONCEPTS as vlC } from './vlan/concepts';
import { QUIZ as vlQ } from './vlan/quiz';
import { LS as vlL, CH as vlCh } from './vlan/legacy-lab';
import { CONCEPTS as meC } from './medios/concepts';
import { QUIZ as meQ } from './medios/quiz';
import { LESSONS as meL, CHALLENGES as meCh } from './medios/lab';
import { CONCEPTS as kaC } from './capas/concepts';
import { QUIZ as kaQ } from './capas/quiz';
import { LESSONS as kaL, CHALLENGES as kaCh } from './capas/lab';
import { CONCEPTS as ipC } from './ipv4/concepts';
import { QUIZ as ipQ } from './ipv4/quiz';
import { LESSONS as ipL, CHALLENGES as ipCh } from './ipv4/lab';
import { CONCEPTS as arC } from './arp/concepts';
import { QUIZ as arQ } from './arp/quiz';
import { LESSONS as arL, CHALLENGES as arCh } from './arp/lab';
import { CONCEPTS as gwC } from './gateway/concepts';
import { QUIZ as gwQ } from './gateway/quiz';
import { LESSONS as gwL, CHALLENGES as gwCh } from './gateway/lab';
import { CONCEPTS as dhC } from './dhcp/concepts';
import { QUIZ as dhQ } from './dhcp/quiz';
import { LESSONS as dhL, CHALLENGES as dhCh } from './dhcp/lab';
import { CONCEPTS as dnC } from './dns/concepts';
import { QUIZ as dnQ } from './dns/quiz';
import { LESSONS as dnL, CHALLENGES as dnCh } from './dns/lab';
import { CONCEPTS as tcC } from './tcp-udp/concepts';
import { QUIZ as tcQ } from './tcp-udp/quiz';
import { LESSONS as tcL, CHALLENGES as tcCh } from './tcp-udp/lab';
import { CONCEPTS as snC } from './subredes/concepts';
import { QUIZ as snQ } from './subredes/quiz';
import { LESSONS as snL, CHALLENGES as snCh } from './subredes/lab';
import { CONCEPTS as ivC } from './inter-vlan/concepts';
import { QUIZ as ivQ } from './inter-vlan/quiz';
import { LESSONS as ivL, CHALLENGES as ivCh } from './inter-vlan/lab';
import { CONCEPTS as stC } from './stp/concepts';
import { QUIZ as stQ } from './stp/quiz';
import { LESSONS as stL, CHALLENGES as stCh } from './stp/lab';
import { CONCEPTS as laC } from './lacp/concepts';
import { QUIZ as laQ } from './lacp/quiz';
import { LESSONS as laL, CHALLENGES as laCh } from './lacp/lab';
import { CONCEPTS as rtC } from './rutas-estaticas/concepts';
import { QUIZ as rtQ } from './rutas-estaticas/quiz';
import { LESSONS as rtL, CHALLENGES as rtCh } from './rutas-estaticas/lab';
import { CONCEPTS as ntC } from './nat-pat/concepts';
import { QUIZ as ntQ } from './nat-pat/quiz';
import { LESSONS as ntL, CHALLENGES as ntCh } from './nat-pat/lab';
import { CONCEPTS as htC } from './http-tls/concepts';
import { QUIZ as htQ } from './http-tls/quiz';
import { LESSONS as htL, CHALLENGES as htCh } from './http-tls/lab';
import { CONCEPTS as nsC } from './ntp-snmp-syslog/concepts';
import { QUIZ as nsQ } from './ntp-snmp-syslog/quiz';
import { LESSONS as nsL, CHALLENGES as nsCh } from './ntp-snmp-syslog/lab';
import { CONCEPTS as fwC } from './firewall-reglas/concepts';
import { QUIZ as fwQ } from './firewall-reglas/quiz';
import { LESSONS as fwL, CHALLENGES as fwCh } from './firewall-reglas/lab';
import { CONCEPTS as aclC } from './acl/concepts';
import { QUIZ as aclQ } from './acl/quiz';
import { LESSONS as aclL, CHALLENGES as aclCh } from './acl/lab';
import { CONCEPTS as osC } from './ospf/concepts';
import { QUIZ as osQ } from './ospf/quiz';
import { LESSONS as osL, CHALLENGES as osCh } from './ospf/lab';
import { CONCEPTS as v6C } from './ipv6/concepts';
import { QUIZ as v6Q } from './ipv6/quiz';
import { LESSONS as v6L, CHALLENGES as v6Ch } from './ipv6/lab';
import { CONCEPTS as vpC } from './vpn/concepts';
import { QUIZ as vpQ } from './vpn/quiz';
import { LESSONS as vpL, CHALLENGES as vpCh } from './vpn/lab';
import { CONCEPTS as wfC } from './wifi-empresarial/concepts';
import { QUIZ as wfQ } from './wifi-empresarial/quiz';
import { LESSONS as wfL, CHALLENGES as wfCh } from './wifi-empresarial/lab';
import { CONCEPTS as pvC } from './redes-proxmox/concepts';
import { QUIZ as pvQ } from './redes-proxmox/quiz';
import { LESSONS as pvL, CHALLENGES as pvCh } from './redes-proxmox/lab';
import { CONCEPTS as dkC } from './redes-docker/concepts';
import { QUIZ as dkQ } from './redes-docker/quiz';
import { LESSONS as dkL, CHALLENGES as dkCh } from './redes-docker/lab';
import { CONCEPTS as seC } from './seguridad-l2/concepts';
import { QUIZ as seQ } from './seguridad-l2/quiz';
import { LESSONS as seL, CHALLENGES as seCh } from './seguridad-l2/lab';
import { CONCEPTS as dgC } from './diagnostico-avanzado/concepts';
import { QUIZ as dgQ } from './diagnostico-avanzado/quiz';
import { LESSONS as dgL, CHALLENGES as dgCh } from './diagnostico-avanzado/lab';
import { CONCEPTS as cpC } from './proyecto-campus/concepts';
import { QUIZ as cpQ } from './proyecto-campus/quiz';
import { LESSONS as cpL, CHALLENGES as cpCh } from './proyecto-campus/lab';

export interface ModuleContent {
  concepts: ConceptSet;
  quiz: QuizQ[];
  lessons: { id: string; title: string }[];
  challenges: { id: string; title: string; lvl: string }[];
}
const pick = (a: { id: string; title: string; lvl?: string }[]) => a.map(({ id, title, lvl }) => ({ id, title, lvl: lvl || '' }));

export const CONTENT: Record<string, ModuleContent> = {
  'que-es-una-red': { concepts: redC, quiz: redQ, lessons: pick(redL), challenges: pick(redCh) },
  'medios-y-cables': { concepts: meC, quiz: meQ, lessons: pick(meL), challenges: pick(meCh) },
  'modelo-por-capas': { concepts: kaC, quiz: kaQ, lessons: pick(kaL), challenges: pick(kaCh) },
  'ipv4-mascaras': { concepts: ipC, quiz: ipQ, lessons: pick(ipL), challenges: pick(ipCh) },
  'arp-ping': { concepts: arC, quiz: arQ, lessons: pick(arL), challenges: pick(arCh) },
  gateway: { concepts: gwC, quiz: gwQ, lessons: pick(gwL), challenges: pick(gwCh) },
  dhcp: { concepts: dhC, quiz: dhQ, lessons: pick(dhL), challenges: pick(dhCh) },
  dns: { concepts: dnC, quiz: dnQ, lessons: pick(dnL), challenges: pick(dnCh) },
  'tcp-udp': { concepts: tcC, quiz: tcQ, lessons: pick(tcL), challenges: pick(tcCh) },
  'subredes-vlsm': { concepts: snC, quiz: snQ, lessons: pick(snL), challenges: pick(snCh) },
  'ethernet-mac-switch': { concepts: ethC, quiz: ethQ, lessons: pick(ethL), challenges: pick(ethCh) },
  'inter-vlan': { concepts: ivC, quiz: ivQ, lessons: pick(ivL), challenges: pick(ivCh) },
  stp: { concepts: stC, quiz: stQ, lessons: pick(stL), challenges: pick(stCh) },
  lacp: { concepts: laC, quiz: laQ, lessons: pick(laL), challenges: pick(laCh) },
  'rutas-estaticas': { concepts: rtC, quiz: rtQ, lessons: pick(rtL), challenges: pick(rtCh) },
  'nat-pat': { concepts: ntC, quiz: ntQ, lessons: pick(ntL), challenges: pick(ntCh) },
  'http-tls': { concepts: htC, quiz: htQ, lessons: pick(htL), challenges: pick(htCh) },
  'ntp-snmp-syslog': { concepts: nsC, quiz: nsQ, lessons: pick(nsL), challenges: pick(nsCh) },
  'firewall-reglas': { concepts: fwC, quiz: fwQ, lessons: pick(fwL), challenges: pick(fwCh) },
  acl: { concepts: aclC, quiz: aclQ, lessons: pick(aclL), challenges: pick(aclCh) },
  ospf: { concepts: osC, quiz: osQ, lessons: pick(osL), challenges: pick(osCh) },
  ipv6: { concepts: v6C, quiz: v6Q, lessons: pick(v6L), challenges: pick(v6Ch) },
  vpn: { concepts: vpC, quiz: vpQ, lessons: pick(vpL), challenges: pick(vpCh) },
  'wifi-empresarial': { concepts: wfC, quiz: wfQ, lessons: pick(wfL), challenges: pick(wfCh) },
  'redes-proxmox': { concepts: pvC, quiz: pvQ, lessons: pick(pvL), challenges: pick(pvCh) },
  'redes-docker': { concepts: dkC, quiz: dkQ, lessons: pick(dkL), challenges: pick(dkCh) },
  'seguridad-l2': { concepts: seC, quiz: seQ, lessons: pick(seL), challenges: pick(seCh) },
  'diagnostico-avanzado': { concepts: dgC, quiz: dgQ, lessons: pick(dgL), challenges: pick(dgCh) },
  'proyecto-campus': { concepts: cpC, quiz: cpQ, lessons: pick(cpL), challenges: pick(cpCh) },
  'vlan-8021q': { concepts: vlC, quiz: vlQ, lessons: pick(vlL), challenges: pick(vlCh) },
};

export const totalsOf = (id: string) => {
  const c = CONTENT[id];
  return c ? { concepts: c.concepts.items.length, lessons: c.lessons.length, challenges: c.challenges.length } : { concepts: 0, lessons: 0, challenges: 0 };
};
export const TOTALS = Object.fromEntries(Object.keys(CONTENT).map((k) => [k, totalsOf(k)]));
