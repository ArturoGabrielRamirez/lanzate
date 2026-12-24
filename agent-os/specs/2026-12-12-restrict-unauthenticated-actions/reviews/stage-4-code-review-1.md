# Etapa 4, revisión de código, vuelta 1

Resultado: LISTO (sin bloqueantes ni importantes). Estado de la etapa: en tests.

Archivo revisado: `features/landing/actions/send-support-reply.action.ts` (único modificado, `git status` limpio fuera de él).

## Verificado contra spec 4.5
- Orden: `requireAuth()`, chequeo `LANZATE_AGENTS.includes(dbUser.email)` (mail de la base, comparación exacta, como la página `/reply`), recién después `supportReplySchema.validate`. Un no agente no recibe mensajes de Yup.
- Error de "no es agente": `AUTH_ERROR_MESSAGES.UNAUTHORIZED` (ya existía, sin constante nueva). Es el mismo para cualquier no agente, sea cual sea la entrada, y no dice nada de la lista ni del formato. El mensaje de sin sesión es distinto (`NOT_AUTHENTICATED`), lo que el spec permite.
- Envío del mail y `formatSuccess` sin cambios.
- Otros llamadores: solo `features/landing/components/support-reply-form.tsx` (formAction), usado por `app/[locale]/(private)/reply/page.tsx`, que ya restringe a agentes. No hay más (las copias en `.claude/worktrees` no cuentan).
- `bunx eslint` sin errores; `bunx tsc --noEmit` sin errores en este archivo.

## Pendiente para tests (no es hallazgo del código)
- `__tests__/features/landing/send-support-reply-action.test.ts` y `contact-support-integration.test.ts` solo mockean `resend`; ahora van a fallar sin mock de `@/features/auth/utils` (`requireAuth`) con un mail de `LANZATE_AGENTS`. Hay que adaptarlos y agregar: sin sesión, usuario no agente (y que no se llame a `sendEmail`, y que con entrada inválida el error siga siendo el mismo), agente con éxito.
