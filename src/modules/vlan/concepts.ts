// Módulo 12 · VLAN 802.1Q — fichas de Aprende VLAN (sin las de Ethernet, que pasan al módulo 4).
import type { ConceptSet, Concept } from '../types';
import { CX, CXS, DG } from './legacy-concepts';

const SKIP = new Set(['lan', 'mac', 'bcast', 'mactab']);
const items: Concept[] = (CX as any[])
  .filter((c) => !SKIP.has(c.id))
  .map((c) => ({ ...c, sec: c.sec - 1, rel: (c.rel || []).filter((r: string) => !SKIP.has(r)), dg: (DG as any)[c.id] }));

export const CONCEPTS: ConceptSet = { sections: (CXS as string[]).slice(1), items };
