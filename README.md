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

Lo hacemos profesores de redes de la [Universidad de Matanzas](https://www.umcc.cu/) para que el curso sea más ameno y entretenido: que los alumnos se diviertan mientras aprenden, con laboratorios interactivos y retos, sin instalar nada.

Capa 8 es un curso de redes de **30 módulos en tres niveles** (Básico, Intermedio y Avanzado). Cada módulo trae:

- **Conceptos**: la teoría con diagramas y sin prisas.
- **Aprender**: lecciones guiadas paso a paso dentro de un laboratorio.
- **Retos**: problemas para resolver solo, con estrellas según las pistas usadas.
- **Libre**: el laboratorio entero para probar lo que quieras.
- **Test**: para completar el módulo y desbloquear los siguientes.

Y en **Ponte a prueba** (`/reto/`) cada uno se monta su reto: elige los temas, cuántas preguntas y cuántos laboratorios, y lo hace a pantalla completa y contra el reloj, las veces que quiera. Puede activar las pistas: cada una quita un cuarto de punto.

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
| 23 | IPv6 | Avanzado |
| 24 | VPN: WireGuard e IPsec | Avanzado |
| 25 | Wi-Fi empresarial | Avanzado |
| 26 | Redes en Proxmox | Avanzado |
| 27 | Redes en Docker | Avanzado |
| 28 | Seguridad en capa 2 | Avanzado |
| 29 | Diagnóstico avanzado | Avanzado |
| 30 | Proyecto: la red de un campus | Avanzado |

Los 30 módulos del temario están disponibles. [Mira el catálogo](https://capa-8.vercel.app/catalogo/) o propón algo en un [issue](https://github.com/wolfsouldev/capa-8/issues/new/choose).

El progreso se guarda en tu navegador y, si entras con GitHub, también en tu cuenta (ver [Cuenta con GitHub](#cuenta-con-github)).

## Cuenta con GitHub

Es opcional: sin cuenta todo funciona igual, solo en el navegador. Con cuenta, el progreso se guarda en [Turso](https://turso.tech) (SQLite en la nube) y se sincroniza entre dispositivos.

- Solo se pide el perfil público de GitHub (sin permisos). El token de GitHub se usa una vez para leer el perfil y no se guarda.
- La sesión es una cookie `httpOnly` de 30 días; en la base de datos solo queda su hash SHA-256.
- El servidor nunca sobrescribe: fusiona lo que llega con lo guardado (`merge.ts`: unión de lo hecho, mejor nota, más estrellas), así dos dispositivos a la vez no se pisan.
- Al cerrar sesión se borra el progreso de ese navegador (pensado para ordenadores compartidos); sigue en la cuenta.

### Credencial

En Mi progreso hay una tarjeta de identificación 3D: se inclina con el ratón, se gira para ver el reverso con un QR, tiene pestañas Nivel y Módulos (sin insignias) y se personaliza con color, acabado (mate, brillo u holográfico), fondo, nombre y frase. «Descargar PNG» guarda cada cara a 1020×1617 con `modern-screenshot`.

Con cuenta, las opciones se guardan en `cards` y se puede activar un enlace público, `/tarjeta/<usuario>/`, que se renderiza en el servidor con vista previa para redes (`og:image` = avatar). Es privada por defecto y la página lleva `noindex`. Lo único que enseña es el nombre, el avatar de GitHub, el rango, el XP y los módulos.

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
