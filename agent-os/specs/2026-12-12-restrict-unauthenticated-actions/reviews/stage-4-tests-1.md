# Etapa 4, tests, vuelta 1

## Tests escritos
Mock de `@/features/auth/utils` (con `mockBarrelExports`), con `dbUser.email` = `LANZATE_AGENTS[0]` por defecto.

- `__tests__/features/landing/send-support-reply-action.test.ts` (adaptado, 4 casos nuevos sobre los 4 que ya tenía):
  - sin sesión: `hasError`, mensaje `auth.errors.notAuthenticated`, sin envío;
  - no agente: `auth.errors.unauthorized`, sin envío;
  - no agente con entrada inválida (mail roto, respuesta vacía): mismo `UNAUTHORIZED`, sin envío;
  - agente (cada mail de `LANZATE_AGENTS`): éxito y un envío.
  - Los 4 casos de validación y camino feliz que ya había siguen, ahora con sesión de agente.
- `__tests__/features/landing/contact-support-integration.test.ts` (adaptado): mock de sesión de agente para el bloque "reply action → email dispatch"; el resto sin cambios. Se acomodó el orden de imports (había 2 errores de `import/order` previos; ahora 0).

## Corridas
- `bun run test send-support-reply`: 1 archivo, 8 tests, 0 fallas. (El filtro agarra solo `send-support-reply-action.test.ts`.)
- `bun run test contact-support`: 2 archivos (`contact-support-integration.test.ts` y `contact-support-templates.test.tsx`), 15 tests, 0 fallas.
- No se corrió ningún `*.integration.test.ts` ni la suite sin filtro. No hay dbtests en esta etapa.
- `bunx eslint` sobre los 2 archivos: limpio. `bunx tsc --noEmit`: sin errores en esos archivos.

## Hallazgos
Ninguno bloqueante.

## Prueba manual
Servidor en marcha. Mail de agente = uno de `LANZATE_AGENTS` (`features/layout/constants/lanzate-agents.ts`).

1. Agente, camino feliz: iniciá sesión con la cuenta de un agente. Abrí un mail de contacto (o `/es/reply?data=...` armado desde el mail de notificación), escribí una respuesta de más de 10 caracteres y enviá. Tiene que mostrar el mensaje de éxito y llegar el mail "Re: Tu mensaje a Lanzate" al destinatario, con reply-to al soporte.
2. Agente, validación: respuesta de menos de 10 caracteres. Tiene que mostrar el error de validación y no enviar.
3. No agente: con un dueño o empleado normal, abrí `/es/reply?data=...` y probá enviar. Tiene que mostrar el error de no autorizado y no llegar ningún mail. Si la página redirige antes, es esperable (el chequeo está en el servidor).
4. Sin sesión: cerrá sesión, abrí la misma URL e intentá enviar. Tiene que pedir sesión o mostrar "no autenticado", sin mail.
5. Formulario de contacto público (`/es`, sección contacto) sin sesión: sigue funcionando y llega el mail a soporte (no cambió).
6. Modo avión del navegador: enviar la respuesta debe mostrar un error de red sin quedar colgado ni duplicar envíos al reconectar.
