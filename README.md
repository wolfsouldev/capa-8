# Capa 8 · curso de redes de 0 a 100

Sitio estático (Astro 7 + islas Svelte 5) con conceptos, lecciones guiadas, retos, modo libre y test para cada módulo. El progreso vive en `localStorage` (`capa8:v1`, y `capa8:lab:<módulo>` para el estado de cada laboratorio) y, si el estudiante entra con GitHub, también en su cuenta (ver [Cuenta con GitHub](#cuenta-con-github)).

```sh
pnpm install
pnpm dev          # desarrollo
pnpm test         # motores (Vitest)
pnpm check        # tipos (astro check)
pnpm build        # genera .vercel/output (páginas estáticas + una función para /api/*)
```

## Dónde está cada cosa

- `src/data/curriculum.ts`: los 29 módulos (nivel, bloque, capa, prerrequisitos). `ready: true` = tiene laboratorio.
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
