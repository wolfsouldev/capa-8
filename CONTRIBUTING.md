# Cómo contribuir a Capa 8

¡Gracias por querer ayudar! Capa 8 es un curso de redes de 0 a 100 hecho por y para estudiantes. Toda ayuda cuenta: corregir una errata, mejorar una explicación, añadir una pregunta al test o construir un módulo nuevo.

Al participar aceptas el [Código de conducta](CODE_OF_CONDUCT.md).

## Antes de empezar

- Busca en los [issues](https://github.com/wolfsouldev/capa-8/issues) si ya existe lo que quieres proponer.
- Para cambios grandes (un módulo nuevo, tocar un motor o el estilo), abre antes un issue y cuéntalo, así nadie trabaja en balde.
- Los fallos de seguridad **no** van en un issue público: mira [SECURITY.md](SECURITY.md).

## Preparar el entorno

Necesitas Node 22 o superior y [pnpm](https://pnpm.io/).

```sh
git clone https://github.com/<tu-usuario>/capa-8.git
cd capa-8
pnpm install
pnpm dev
```

El login con GitHub y la sincronización necesitan variables de entorno (`.env.example`), pero para trabajar en el curso **no hacen falta**: el progreso se guarda en el navegador.

## Flujo de trabajo

1. Haz un fork y crea una rama desde `main`: `git switch -c feat/nombre-corto`.
2. Haz cambios pequeños y centrados en una sola cosa.
3. Comprueba que todo pasa antes de subir:

   ```sh
   pnpm check   # tipos
   pnpm test    # motores
   pnpm build   # compila el sitio
   ```

4. Abre la Pull Request contra `main` y rellena la plantilla.

## Commits

Seguimos [Conventional Commits](https://www.conventionalcommits.org/es/) en español, en infinitivo o presente y sin punto final:

```
feat(arp): añade el reto «Alguien en medio»
fix(vlan): corrige el PVID en puertos trunk
docs(readme): explica cómo añadir un módulo
```

Tipos habituales: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`.

## Qué tocar y dónde

La estructura está en [Dónde está cada cosa](#dónde-está-cada-cosa), más abajo. Las guías más usadas:

- **Un módulo nuevo**: [Añadir un módulo](#añadir-un-módulo).
- **Una guía de comando**: [Añadir una guía de comando](#añadir-una-guía-de-comando).
- **Estilos**: [Estilo](#estilo). Tailwind 4 sin preflight y **sin modificadores de opacidad de color** (`bg-x/50`), porque generan `color-mix()` y fallan en Chrome antiguos.

Reglas que conviene recordar:

- Las condiciones de los pasos de una lección se apoyan en eventos ya ocurridos, no en el estado de la interfaz en ese instante.
- Los motores (`src/engine/`) son TypeScript puro y llevan pruebas en `tests/`. Si cambias su comportamiento, actualiza o añade pruebas.
- Los textos del curso van en español, claros y para alguien que empieza. Explica el porqué, no solo el comando.
- Las capturas y diagramas deben verse bien en móvil (390 px) y en escritorio.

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
- `src/engine/reto.ts` y `src/components/reto/`: los retos a medida (sorteo, tiempo, puntos, corredor a pantalla completa y corrección). Los laboratorios son los mismos: `LabShell` recibe el modo reto por contexto (`exam.ts`).
- `src/progress/store.svelte.ts`: XP, rangos, insignias, prerrequisitos, ubicación y exámenes.
- `src/progress/merge.ts` y `sync.svelte.ts`: fusión de progresos y sincronización con la cuenta.
- `src/pages/api/` y `src/server/`: login con GitHub, sesiones y progreso en Turso.
- `src/card/`: la credencial 3D de Mi progreso (`IdCard.svelte`, opciones en `CardStudio.svelte`, datos en `data.ts`, PNG en `capture.ts`) y su página pública `src/pages/tarjeta/[login].astro`.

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

## Configuración de la cuenta
- Las tablas (`users`, `sessions`, `progress`, `cards`) se crean solas la primera vez.
- En la cabecera, la cuenta y un avatar pequeño quedan en `localStorage` (`capa8-cuenta-ui`) y un script inline los pinta antes de cargar nada; luego se comprueba la sesión con la API. Así el avatar no parpadea al cambiar de página.

Variables (en Vercel, *Settings → Environment Variables*; en local, en `.env`, ver `.env.example`): `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN`. Sin las de GitHub no aparece el botón «Entrar». En `pnpm dev`, si falta `TURSO_DATABASE_URL`, se usa un archivo `local.db`.

La OAuth App de GitHub admite una sola URL de vuelta: `https://capa-8.vercel.app/api/auth/callback/` en producción. Para probar en local hace falta otra OAuth App con `http://localhost:4321/api/auth/callback/`. En los despliegues de vista previa de Vercel el login no funciona (su URL no coincide).

### Datos en el navegador

El progreso vive en `localStorage` (`capa8:v1`, `capa8:lab:<módulo>` para el estado de cada laboratorio y `capa8:lab-layout` para el diseño de los paneles que elige el estudiante) y, si el estudiante entra con GitHub, también en su cuenta (ver [Cuenta con GitHub](README.md#cuenta-con-github)).

## Licencia de lo que aportes

Al enviar una PR aceptas que tu código se publique bajo la licencia **MIT** (`LICENSE`) y tu contenido didáctico bajo **CC BY-NC-SA 4.0** (`LICENSE-CONTENIDO.md`).

## Revisión

Revisamos las PR en cuanto podemos. Puede que pidamos cambios; no es nada personal, es para que el curso quede lo mejor posible. Si tu PR lleva tiempo sin respuesta, puedes dejar un comentario amable.
