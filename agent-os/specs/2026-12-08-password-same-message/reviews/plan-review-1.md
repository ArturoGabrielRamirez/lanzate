# Revisión del plan, vuelta 1

Resultado: **CON OBSERVACIONES** (sin bloqueantes; 1 importante y 4 menores).

## Cobertura de requisitos

| Requisito | Spec | Etapa |
|---|---|---|
| 1. Perfil: mensaje claro, sin Supabase, sin cerrar sesiones ni log | 4.1, 8, 10 D1 | Etapa 1 (esquema) |
| 2. Recuperación: `same_password` -> mensaje neutro | 2 (pregunta 1), 4.3 | Etapa 1 |
| 3. Perfil, respaldo `same_password` | 4.2 | Etapa 1 |
| 4. Claves en `AUTH_ERROR_MESSAGES`, es/en, voseo, sin guion largo | 4.4 | Etapa 1 |
| 5. Sin migraciones, env, ni cambios de sesiones/reauth/`passwordField` | 3, 1 | Etapa 1 |
| 6. Tests unitarios (perfil, recuperación, esquema) | 9 | Etapa 1 |
| Fuera de alcance (SetupPasswordForm, historial) | 12 | respetado (no se toca `handle-setup-password`) |

## Hallazgos

1. **importante** | `spec.md:55-62` y `:74`, `:156`; `tasks.md:17` | Con `notOneOf(ref)` Yup 1.7.1 corre la regla **antes** que las demás reglas del campo (es un `internalTest`, como `typeError`/`whitelist`). Lo comprobé ejecutando el esquema equivalente: `{current:'abc', new:'abc'}` da `["differ"]` (no `"min"`), y `{current:'', new:''}` también da `["differ"]` en lugar de `"required"`. Consecuencias: (a) el spec afirma que sale primero el error de fuerza (4.1 y fila de 8): es falso; (b) con el formulario vacío o con «actual» vacía y «nueva» vacía, bajo «Contraseña nueva» aparece «tiene que ser distinta de la actual» en vez de «obligatoria», un mensaje equivocado (`Form` usa `mode: "onChange"` y revalida todo el esquema). Propone: en lugar de `notOneOf`, un `.test('differs', PASSWORD_MUST_DIFFER, function (value) { const current = this.parent.currentPassword; return !value || !current || value !== current; })` agregado al final de la cadena (los tests comunes corren en orden y los vacíos no disparan el mensaje), o `.when('currentPassword', ...)`. Corregir 4.1, la fila de 8 y los tests: agregar caso «ambas vacías -> `PASSWORD_REQUIRED`» y «iguales y flojas -> error de fuerza» (ahora el plan solo dice «cualquier error»).
2. **menor** | `spec.md:4.1` / `ChangePasswordForm.tsx:45` | Con `mode: "onChange"` RHF solo actualiza el error del campo editado: si la persona ve «distinta» bajo «nueva» y luego corrige «actual», el error queda viejo hasta el próximo cambio de «nueva» o el envío (el envío revalida todo). No es un bug de seguridad. Propone anotarlo como límite conocido (no tocar `Form`) o, si es barato, nada.
3. **menor** | `spec.md:11` (título), `:3`, `:208`, `tasks.md:3` | «Zona de Horacio (autenticación)». La hoja de ruta (`agent-os/audits/launch-roadmap-2026-11.md:37-42`) asigna a Horacio solo POS y tienda pública, y a Arturo «todo lo demás»; autenticación no figura. Lo que sí dice el plan anterior (`2026-11-28-password-change-sessions/spec.md:226`) es que cae en la zona compartida porque «el traspaso exigía su revisión en todo lo de autenticación». Propone reescribir como «zona compartida: avisar a Horacio» en vez de «zona de Horacio». Sobre la sección 11: confirmé que ningún ítem choca (R-11, R-12, R-15, R-16 son POS, cajas y Link de pago; no hay ítem de autenticación). La mención a «las tres ramas de pendientes chicos» no se puede verificar en ese archivo.
4. **menor** | `spec.md:178`, `tasks.md:35` | Los tests existentes de `security-components.test.tsx` figuran en «siguen pasando» pero ningún comando los corre. Agregar `bun run test security-components` (listar antes lo que agarra). Los demás filtros los verifiqué: `password-sessions`, `change-password`, `security-actions` y `auth.schema` agarran un solo archivo cada uno, sin `.integration.`; `password-same-message` no existe todavía. Los tests actuales usan actual y nueva distintas (`OldPassword123`/`NewPassword456`/`NewPassword123`), así que ninguno se rompe con la regla nueva.
5. **menor** | `spec.md:191`, `tasks.md:34` | El chequeo de claves en los JSON dentro del test de acción mezcla responsabilidades; podría ir en un `it` aparte o en el test del esquema. Opcional.

## Puntos pedidos

- **(a) D1.** La comparación no revela nada: usa solo los dos textos del formulario, igual con la actual correcta o equivocada. El orden de la acción es correcto: `changePasswordSchema.validate` (`handle-change-password.action.ts:59`) va antes de `requireAuth`, de `signInWithPassword` y de `closeOtherSessionsService`/`fireLog`, así que no se cierran sesiones ni se registra actividad. `notOneOf` con `yup.ref` funciona en Yup 1.7.1 (comprobado), pero con el problema de orden del hallazgo 1. Las claves siguen el mismo camino que `PASSWORDS_MUST_MATCH` (clave `auth.validation.*` traducida en el cliente), consistente con los demás mensajes del esquema.
- **(b)** Confirmado en `@supabase/auth-js` 2.89.0: `error-codes.ts:65` declara `'same_password'` y `fetch.ts:65-69` toma `code` de `data.code` o `data.error_code`. Detectar solo por `code` es correcto; un respaldo por status 422 daría falsos positivos (`weak_password` también es 422) y el texto es del servidor. No agregar respaldo.
- **(c)** El mensaje neutro cumple la decisión del usuario y el límite conocido (Supabase ya confirma al dueño del enlace) está bien explicado en 4.3 y en riesgos.
- **(d)** Textos: voseo y sin guion largo correctos; las claves `mustDiffer`, `samePassword`, `samePasswordReset` no existen en `messages/*.json` ni en `messages.ts`. Ubicaciones citadas (`es.json:518-525` y `:530-554`) correctas.
- **(e)** El estilo de mocks de `password-sessions.test.ts:19-53` se reutiliza bien.
- **(g)** Alcance respetado; `ChangePasswordForm` usa `createChangePasswordSchema()` (mismo objeto) y no tiene otros llamadores de la acción.

## Conclusión

CON OBSERVACIONES. Corregir el hallazgo 1 antes de implementar (cambia la forma del código del esquema y los tests); los demás son menores.
