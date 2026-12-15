# Política de seguridad

## Versiones con soporte

Solo se mantiene la última versión publicada en la rama `main` (<https://capa-8.vercel.app>).

## Cómo reportar una vulnerabilidad

**No abras un issue público.** Usa el aviso privado de GitHub:

1. Ve a la pestaña **Security** del repositorio.
2. Pulsa **Report a vulnerability**.
3. Describe el problema, cómo reproducirlo y qué impacto tiene.

Responderemos en cuanto sea posible y te mantendremos al tanto de la corrección. Cuando esté arreglado, puedes publicar los detalles; con gusto te daremos crédito si lo quieres.

## Qué nos interesa especialmente

- El login con GitHub y las sesiones (`src/pages/api/auth/`, `src/server/`).
- La sincronización del progreso y la tarjeta pública (`/api/progreso/`, `/api/tarjeta/`, `/tarjeta/<usuario>/`).
- Cualquier forma de leer o modificar datos de otras personas.

## Secretos

Nunca subas tokens ni claves. `.env` está en `.gitignore`; usa `.env.example` como plantilla. Si encuentras un secreto expuesto en el historial, avísanos por el aviso privado para rotarlo.
