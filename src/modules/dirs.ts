// Carpeta de src/modules de cada módulo: el id del curso no siempre coincide con ella.
export const DIR: Record<string, string> = {
  'que-es-una-red': 'red',
  'medios-y-cables': 'medios',
  'modelo-por-capas': 'capas',
  'ethernet-mac-switch': 'ethernet',
  'ipv4-mascaras': 'ipv4',
  'arp-ping': 'arp',
  'subredes-vlsm': 'subredes',
  'vlan-8021q': 'vlan',
};
export const dirOf = (id: string) => DIR[id] ?? id;
