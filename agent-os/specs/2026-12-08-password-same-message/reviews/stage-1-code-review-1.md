# Revisión de código, etapa 1, vuelta 1

Resultado: LISTO. Sin bloqueantes ni importantes. Estado de la etapa: en tests.

Verificado:
- `bunx tsc --noEmit` y `bunx eslint` sobre los 5 archivos de código: sin errores. `updateError.code` y `error.code` compilan (AuthError tiene `code`).
- Regla `differs`: va al final de la cadena de `password`, devuelve true si falta alguno de los dos valores, compara solo los dos textos del formulario (no revela nada, igual con actual correcta o equivocada), igualdad estricta. No cambia el orden de mensajes (`required` y fuerza primero).
- Acciones: el `throw` sigue antes de `closeOtherSessionsService`, `getUser`, `ensureDbUserService` y `fireLog`. Perfil lanza `SAME_PASSWORD`, recuperación `SAME_PASSWORD_RESET`; otro error sigue siendo `GENERIC_ERROR`.
- Constante exportada por el barrel (`validation.constants.ts` esta en `constants/index.ts`).
- Textos es/en iguales a la tabla 4.4 (voseo, sin guion largo); 3 claves por idioma, JSON validos, diff solo agrega lineas (sin duplicadas).
- Alcance: solo los 7 archivos del plan; formularios, `handleSetupPasswordAction` y `updateProfileSchema` sin tocar.
- Docs: no hay nota en `docs/` ni `agent-os/audits/` sobre el cambio de contraseña; sin fila en refactor-log (no hay UI nueva) ni en legal/06 (no cambia datos, correos ni sesiones).

Menores (sin accion): los tests de la etapa los escribe `feature-tester`; zona compartida `features/auth/`, avisar a Horacio antes del PR.
