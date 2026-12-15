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

La estructura está en el [README](README.md#dónde-está-cada-cosa). Las guías más usadas:

- **Un módulo nuevo**: [Añadir un módulo](README.md#añadir-un-módulo).
- **Una guía de comando**: [Añadir una guía de comando](README.md#añadir-una-guía-de-comando).
- **Estilos**: [Estilo](README.md#estilo). Tailwind 4 sin preflight y **sin modificadores de opacidad de color** (`bg-x/50`), porque generan `color-mix()` y fallan en Chrome antiguos.

Reglas que conviene recordar:

- Las condiciones de los pasos de una lección se apoyan en eventos ya ocurridos, no en el estado de la interfaz en ese instante.
- Los motores (`src/engine/`) son TypeScript puro y llevan pruebas en `tests/`. Si cambias su comportamiento, actualiza o añade pruebas.
- Los textos del curso van en español, claros y para alguien que empieza. Explica el porqué, no solo el comando.
- Las capturas y diagramas deben verse bien en móvil (390 px) y en escritorio.

## Licencia de lo que aportes

Al enviar una PR aceptas que tu código se publique bajo la licencia **MIT** (`LICENSE`) y tu contenido didáctico bajo **CC BY-NC-SA 4.0** (`LICENSE-CONTENIDO.md`).

## Revisión

Revisamos las PR en cuanto podemos. Puede que pidamos cambios; no es nada personal, es para que el curso quede lo mejor posible. Si tu PR lleva tiempo sin respuesta, puedes dejar un comentario amable.
