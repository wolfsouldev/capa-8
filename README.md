<div align="center">

# Capa 8 · curso de redes de 0 a 100

**Aprende redes practicando: laboratorios interactivos, terminal simulada y retos, sin instalar nada.**

[**capa8.vercel.app**](https://capa8.vercel.app) · [Reportar un error](https://github.com/wolfsouldev/capa-8/issues/new/choose) · [Contribuir](CONTRIBUTING.md)

![Astro](https://img.shields.io/badge/Astro-7-BC52EE?logo=astro&logoColor=white)
![Svelte](https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)
[![Código: MIT](https://img.shields.io/badge/c%C3%B3digo-MIT-green)](LICENSE)
[![Contenido: CC BY-NC-SA](https://img.shields.io/badge/contenido-CC%20BY--NC--SA%204.0-lightgrey)](LICENSE-CONTENIDO.md)
[![PRs bienvenidas](https://img.shields.io/badge/PRs-bienvenidas-brightgreen)](CONTRIBUTING.md)

</div>

Si te sirve, **dale una ⭐ al repositorio**: ayuda a que más estudiantes lo encuentren.

## Qué es

Capa 8 es un curso de redes de **30 módulos en tres niveles** (Básico, Intermedio y Avanzado). Cada módulo trae:

- **Conceptos**: la teoría con diagramas y sin prisas.
- **Aprender**: lecciones guiadas paso a paso dentro de un laboratorio.
- **Retos**: problemas para resolver solo, con estrellas según las pistas usadas.
- **Libre**: el laboratorio entero para probar lo que quieras.
- **Test**: para completar el módulo y desbloquear los siguientes.

Además hay guías de comandos con una **terminal Linux simulada** (`ip`, `ping`, `arping`, `traceroute`, `dig`…), XP y rangos, un test de ubicación, exámenes de nivel con certificado imprimible y una credencial 3D para compartir tu progreso.

## Así se ve

<p align="center">
  <img src="docs/img/inicio.png" alt="Portada de Capa 8" width="860" />
</p>

<p align="center">
  <img src="docs/img/laboratorio.png" alt="Laboratorio de ARP y ping: la red del aula con la caché ARP en vivo" width="860" />
  <br /><sub>La red del aula: un ping, la caché ARP llenándose y cada paso explicado.</sub>
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/img/captura.png" alt="Captura de tramas tipo Wireshark" /><br /><sub><b>Captura</b> tipo Wireshark: tramas, campos y bytes enlazados.</sub></td>
    <td width="50%"><img src="docs/img/terminal.png" alt="Terminal simulada con ping y ip neigh" /><br /><sub><b>Terminal</b> simulada: <code>ping</code>, <code>ip neigh</code>, <code>arping</code>…</sub></td>
  </tr>
</table>

### Módulos disponibles

| # | Módulo | Nivel |
|---|--------|-------|
| 1 | ¿Qué es una red? | Básico |
| 2 | Medios y cables | Básico |
| 3 | El modelo por capas | Básico |
| 4 | Ethernet, MAC y switch | Básico |
| 5 | IPv4 y máscaras | Básico |
| 6 | ARP y ping | Básico |
| 7 | El gateway | Básico |
| 8 | DHCP | Básico |
| 9 | DNS | Básico |
| 10 | TCP, UDP y puertos | Básico |
| 11 | Subredes y VLSM | Intermedio |
| 12 | VLAN 802.1Q | Intermedio |
| 13 | Enrutamiento entre VLAN | Intermedio |
| 14 | Spanning Tree (STP) | Intermedio |
| 15 | Agregación de enlaces (LACP) | Intermedio |
| 16 | Rutas estáticas | Intermedio |
| 17 | NAT y PAT | Intermedio |
| 18 | HTTP y TLS | Intermedio |
| 19 | NTP, SNMP y syslog | Intermedio |
| 20 | Firewall y reglas | Intermedio |
| 21 | Listas de control de acceso | Intermedio |
| 22 | OSPF | Avanzado |

El resto del temario (IPv6, VPN…) está en marcha. [Mira el catálogo](https://capa-8.vercel.app/catalogo/) o propón algo en un [issue](https://github.com/wolfsouldev/capa-8/issues/new/choose).

El progreso vive en `localStorage` (`capa8:v1`, `capa8:lab:<módulo>` para el estado de cada laboratorio y `capa8:lab-layout` para el diseño de los paneles que elige el estudiante) y, si el estudiante entra con GitHub, también en su cuenta (ver [Cuenta con GitHub](#cuenta-con-github)).

## Empezar

Necesitas Node 22 o superior y [pnpm](https://pnpm.io/).

```sh
git clone https://github.com/wolfsouldev/capa-8.git
cd capa-8
pnpm install
pnpm dev          # desarrollo
pnpm test         # motores (Vitest)
pnpm check        # tipos (astro check)
pnpm build        # genera .vercel/output (páginas estáticas + una función para /api/*)
```

Para trabajar en el curso no hace falta ninguna variable de entorno; solo el login con GitHub y la sincronización las usan (ver más abajo).

## Dónde está cada cosa

- `src/data/curriculum.ts`: los 30 módulos (nivel, bloque, capa, prerrequisitos). `ready: true` = tiene laboratorio.
- `src/engine/net.ts`: motor L1/L2 (cables, hub, switch, tabla MAC, broadcast, bucles).
- `src/modules/vlan/engine.svelte.ts`: motor 802.1Q (PVID, Untagged/Tagged, ingress, egress).
- `src/labs/shell/`: `LabShell` genérico (guía, retos, escenarios, consola, carrusel).
- `src/labs/net/`, `src/labs/media/`, `src/labs/layers/`, `src/labs/ip/`, `src/labs/arp/` y `src/labs/vlan/`: escenario, ficha y consola de cada laboratorio.
- `src/modules/<id>/`: `concepts.ts`, `lab.ts` (lecciones, retos y escenarios), `quiz.ts`, `Lab.svelte`.
- `src/engine/media.ts`: medios (UTP, fibra, Wi-Fi), distancias, ruido, cableado T568A/B, autonegociación y dúplex.
- `src/engine/layers.ts`: encapsulación por capas (OSI y TCP/IP), piezas de la trama, clasificación y averías por capa.
- `src/engine/ipv4.ts`: bits, máscaras, red y broadcast, tipos de dirección y `pingSim`, la decisión «¿está en mi red?» de cada equipo contada paso a paso. El terminal del laboratorio de IPv4 la usa a través de `NetSpec.reach`.
- `src/engine/arp.ts`: ARP y ping del módulo 6 (`pingFlow`): caché con estados, petición en broadcast, respuesta, echo con TTL según el sistema, `ping -t`, firewall, equipos apagados, IP duplicada y envenenamiento ARP; además `dissect`, que saca los bytes y campos de cada trama para la captura tipo Wireshark. El terminal del laboratorio añade `ip neigh`, `arp -n`, `arping` y `ping -t` con `Terminal.pre`.
- `src/engine/term/`: terminal Linux simulado. `net.ts` es la red (`SimNet`, `demoSpec`) y `shell.ts` las órdenes (`ip`, `sudo ip addr|route`, `ipcalc`, `ping`, `nslookup`, `dig`, `traceroute`, `ethtool`, `curl`, `nc`, `ss`…).
- `src/components/Terminal.svelte`: el terminal interactivo (historial, Tab, Ctrl+C, sugerencias).
- `src/data/commands.ts` y `src/pages/comandos/`: guías de comandos con salida comentada y terminal para probar.
- `src/progress/store.svelte.ts`: XP, rangos, insignias, prerrequisitos, ubicación y exámenes.
- `src/progress/merge.ts` y `sync.svelte.ts`: fusión de progresos y sincronización con la cuenta.
- `src/pages/api/` y `src/server/`: login con GitHub, sesiones y progreso en Turso.
- `src/card/`: la credencial 3D de Mi progreso (`IdCard.svelte`, opciones en `CardStudio.svelte`, datos en `data.ts`, PNG en `capture.ts`) y su página pública `src/pages/tarjeta/[login].astro`.

## Cuenta con GitHub

Es opcional: sin cuenta todo funciona igual, solo en el navegador. Con cuenta, el progreso se guarda en [Turso](https://turso.tech) (SQLite en la nube) y se sincroniza entre dispositivos.

- Solo se pide el perfil público de GitHub (sin permisos). El token de GitHub se usa una vez para leer el perfil y no se guarda.
- La sesión es una cookie `httpOnly` de 30 días; en la base de datos solo queda su hash SHA-256.
- El servidor nunca sobrescribe: fusiona lo que llega con lo guardado (`merge.ts`: unión de lo hecho, mejor nota, más estrellas), así dos dispositivos a la vez no se pisan.
- Al cerrar sesión se borra el progreso de ese navegador (pensado para ordenadores compartidos); sigue en la cuenta.
- Las tablas (`users`, `sessions`, `progress`, `cards`) se crean solas la primera vez.
- En la cabecera, la cuenta y un avatar pequeño quedan en `localStorage` (`capa8-cuenta-ui`) y un script inline los pinta antes de cargar nada; luego se comprueba la sesión con la API. Así el avatar no parpadea al cambiar de página.

### Credencial

En Mi progreso hay una tarjeta de identificación 3D: se inclina con el ratón, se gira para ver el reverso con un QR, tiene pestañas Nivel y Módulos (sin insignias) y se personaliza con color, acabado (mate, brillo u holográfico), fondo, nombre y frase. «Descargar PNG» guarda cada cara a 1020×1617 con `modern-screenshot`.

Con cuenta, las opciones se guardan en `cards` y se puede activar un enlace público, `/tarjeta/<usuario>/`, que se renderiza en el servidor con vista previa para redes (`og:image` = avatar). Es privada por defecto y la página lleva `noindex`. Lo único que enseña es el nombre, el avatar de GitHub, el rango, el XP y los módulos.

Variables (en Vercel, *Settings → Environment Variables*; en local, en `.env`, ver `.env.example`): `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN`. Sin las de GitHub no aparece el botón «Entrar». En `pnpm dev`, si falta `TURSO_DATABASE_URL`, se usa un archivo `local.db`.

La OAuth App de GitHub admite una sola URL de vuelta: `https://capa-8.vercel.app/api/auth/callback/` en producción. Para probar en local hace falta otra OAuth App con `http://localhost:4321/api/auth/callback/`. En los despliegues de vista previa de Vercel el login no funciona (su URL no coincide).

## Añadir un módulo

1. Crea `src/modules/<id>/` con `concepts.ts`, `quiz.ts`, `lab.ts` y `Lab.svelte` (copia uno existente).
2. Regístralo en `src/modules/registry.ts`.
3. Añade su `Lab` en `src/pages/m/[id]/[mode].astro`.
4. Pon `ready: true` en `curriculum.ts`.

Una lección o un reto puede abrir otra vista del laboratorio con `view: '<id>'`. Las condiciones de los pasos deben apoyarse en eventos ya ocurridos (`nev`, `mev`, `lev`, `iev`, `lab.note`) y no en el estado de la interfaz en ese instante.

## Añadir una guía de comando

Añade una entrada a `CMDS` en `src/data/commands.ts`. Las notas (`notes`) tienen que aparecer literalmente en la salida de `demo`; `tests/commands.test.ts` lo comprueba. Si la orden no existe en el simulador, impleméntala en `src/engine/term/shell.ts`.

## Estilo

Tailwind CSS 4 (con `@tailwindcss/vite`), configurado en `src/styles/global.css`:

- Los tokens siguen en `:root` y `@theme inline` los expone como utilidades: cada `--x` de color es `bg-x`, `text-x`, `border-x`… (`bg-paper`, `text-ink`, `border-line`, `bg-hw-body`), y además `font-display`, `font-body`, `font-mono`, `font-hand`, `shadow-sheet` y `shadow-sheet-lg`. No hay paleta ni escala de letra por defecto: los tamaños van como `text-[14.5px]`.
- Sin preflight: la base propia (en `@layer base`) hace de reset, y además pone los bordes a `0 solid` como el preflight (menos en los controles de formulario).
- `.btn`, `.chip`, `.sheet`, `.bar`, `.prose`… siguen siendo clases propias en `@layer components`; las utilidades pueden ajustarlas.
- Nada de modificadores de opacidad de color (una barra y un número tras el color): generan `color-mix()`, que no funciona en los Chrome antiguos.
- En cada componente, `<style>` queda solo para lo que no cabe bien en clases: `@keyframes`, el interior de los SVG animados, `:global()` sobre HTML inyectado y cálculos largos. Ojo: una regla de `<style>` (sin capa) le gana siempre a una utilidad.
- La credencial se mide en `--u`. Dentro de ella `--spacing` vale `--u`, así `p-20` son 20 px de tarjeta, y tiene utilidades propias: `text-u-*`, `rounded-u-*` y `border-u-*`.

Se revisa con [Hallmark](https://www.usehallmark.com/) (`npx skills add nutlope/hallmark -g --agent claude-code`, luego `node <skill>/scripts/sloplint.mjs src --genre editorial`). Colores y medidas solo como tokens en `:root` de `src/styles/global.css`.

## Contribuir

Las PR son bienvenidas, desde corregir una errata hasta construir un módulo entero. Lee la [guía para contribuir](CONTRIBUTING.md), respeta el [código de conducta](CODE_OF_CONDUCT.md) y usa las plantillas de [issues](https://github.com/wolfsouldev/capa-8/issues/new/choose) y de PR. Los fallos de seguridad se reportan en privado: mira [SECURITY.md](SECURITY.md).

## Licencia

- **Código** (motores, componentes, estilos, configuración y pruebas): [MIT](LICENSE).
- **Contenido del curso** (textos, lecciones, retos, preguntas y guías de comandos): [CC BY-NC-SA 4.0](LICENSE-CONTENIDO.md). Puedes compartirlo y adaptarlo citando la fuente, sin fines comerciales y con la misma licencia.

---

<div align="center">

Hecho con ♥ y mucho café por [@wolfsouldev](https://github.com/wolfsouldev).
Si Capa 8 te ayudó, [dale una ⭐ al proyecto](https://github.com/wolfsouldev/capa-8).

</div>
