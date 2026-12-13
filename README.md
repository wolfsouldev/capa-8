# Capa 8 · curso de redes de 0 a 100

Sitio estático (Astro 7 + islas Svelte 5) con conceptos, lecciones guiadas, retos, modo libre y test para cada módulo. El progreso vive en `localStorage` (`capa8:v1`, y `capa8:lab:<módulo>` para el estado de cada laboratorio).

```sh
pnpm install
pnpm dev          # desarrollo
pnpm test         # motores (Vitest)
pnpm check        # tipos (astro check)
pnpm build        # genera dist/ (estático, sirve con cualquier nginx)
pnpm preview
```

## Dónde está cada cosa

- `src/data/curriculum.ts`: los 29 módulos (nivel, bloque, capa, prerrequisitos). `ready: true` = tiene laboratorio.
- `src/engine/net.ts`: motor L1/L2 (cables, hub, switch, tabla MAC, broadcast, bucles).
- `src/modules/vlan/engine.svelte.ts`: motor 802.1Q (PVID, Untagged/Tagged, ingress, egress).
- `src/labs/shell/`: `LabShell` genérico (guía, retos, escenarios, consola, carrusel).
- `src/labs/net/`, `src/labs/media/`, `src/labs/layers/`, `src/labs/ip/` y `src/labs/vlan/`: escenario, ficha y consola de cada laboratorio.
- `src/modules/<id>/`: `concepts.ts`, `lab.ts` (lecciones, retos y escenarios), `quiz.ts`, `Lab.svelte`.
- `src/engine/media.ts`: medios (UTP, fibra, Wi-Fi), distancias, ruido, cableado T568A/B, autonegociación y dúplex.
- `src/engine/layers.ts`: encapsulación por capas (OSI y TCP/IP), piezas de la trama, clasificación y averías por capa.
- `src/engine/ipv4.ts`: bits, máscaras, red y broadcast, tipos de dirección y `pingSim`, la decisión «¿está en mi red?» de cada equipo contada paso a paso. El terminal del laboratorio de IPv4 la usa a través de `NetSpec.reach`.
- `src/engine/term/`: terminal Linux simulado. `net.ts` es la red (`SimNet`, `demoSpec`) y `shell.ts` las órdenes (`ip`, `sudo ip addr|route`, `ipcalc`, `ping`, `nslookup`, `dig`, `traceroute`, `ethtool`, `curl`, `nc`, `ss`…).
- `src/components/Terminal.svelte`: el terminal interactivo (historial, Tab, Ctrl+C, sugerencias).
- `src/data/commands.ts` y `src/pages/comandos/`: guías de comandos con salida comentada y terminal para probar.
- `src/progress/store.svelte.ts`: XP, rangos, insignias, prerrequisitos, ubicación y exámenes.

## Añadir un módulo

1. Crea `src/modules/<id>/` con `concepts.ts`, `quiz.ts`, `lab.ts` y `Lab.svelte` (copia uno existente).
2. Regístralo en `src/modules/registry.ts`.
3. Añade su `Lab` en `src/pages/m/[id]/[mode].astro`.
4. Pon `ready: true` en `curriculum.ts`.

Una lección o un reto puede abrir otra vista del laboratorio con `view: '<id>'`. Las condiciones de los pasos deben apoyarse en eventos ya ocurridos (`nev`, `mev`, `lev`, `iev`, `lab.note`) y no en el estado de la interfaz en ese instante.

## Añadir una guía de comando

Añade una entrada a `CMDS` en `src/data/commands.ts`. Las notas (`notes`) tienen que aparecer literalmente en la salida de `demo`; `tests/commands.test.ts` lo comprueba. Si la orden no existe en el simulador, impleméntala en `src/engine/term/shell.ts`.

## Estilo

Se revisa con [Hallmark](https://www.usehallmark.com/) (`npx skills add nutlope/hallmark -g --agent claude-code`, luego `node <skill>/scripts/sloplint.mjs src --genre editorial`). Colores y medidas solo como tokens en `:root` de `src/styles/global.css`.
