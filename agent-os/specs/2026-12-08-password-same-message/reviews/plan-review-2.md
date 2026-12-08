# Revisión del plan, vuelta 2

Resultado: **CON OBSERVACIONES** (sin bloqueantes ni importantes; 2 menores).

## Verificación de la vuelta 1

| Hallazgo 1 | Estado |
|---|---|
| 1 (importante, `notOneOf` corre antes) | Resuelto: spec 2, 4.1, 5, 8, 10 (D1) y tasks usan `.test('differs', ...)` al final de la cadena. |
| 2 (límite `onChange`) | Resuelto: anotado en 4.1, tabla de 8 y riesgos. |
| 3 (zona compartida) | Resuelto: cabecera y sección 11. |
| 4 (`security-components`) | Resuelto: está en los comandos. |
| 5 (`it` aparte para las claves JSON) | Resuelto en spec 9 y tasks. |

## (a) El test propuesto contra yup 1.7.1 y el esquema real

Lo ejecuté con un script en el directorio temporal (fuera del repo, `git status` limpio después). Usé `passwordField` y `AUTH_VALIDATION_MESSAGES` reales, y el `.test('differs', ...)` tal como figura en el spec. `this.parent.currentPassword` está disponible y funciona (`function`, no flecha).

## (b) Orden de mensajes (validación completa, `abortEarly: false`, y primer error como lo toma el resolver)

| Caso | Errores en `password` (en orden) | Primer error | Conforme al spec |
|---|---|---|---|
| Ambas vacías (`''`) | `minLength`, `uppercase`, `number`, `required` | `minLength` | NO es `mustDiffer`; ver hallazgo 1 |
| Todo `undefined` | `required` | `required` | Sí |
| Iguales y flojas (`abc`/`abc`) | `minLength`, `uppercase`, `number`, `mustDiffer` | `minLength` | Sí (fuerza primero) |
| Iguales y válidas (`OldPassword123`) | `mustDiffer` | `mustDiffer` | Sí |
| Distintas | ninguno | n/a | Sí |
| Actual vacía, nueva válida | solo `currentPassword` required | `required` en su campo | Sí, sin `mustDiffer` |
| Mayúsculas distintas / espacio de más | ninguno | n/a | Sí |

La acción usa `validate(input)` sin `abortEarly: false` y el `yupResolver` toma el primer error por campo: ambos dan el mismo orden. `mustDiffer` aparece en la lista completa del caso «iguales y flojas», pero nunca es el primero.

## Cobertura de requisitos (sin cambios respecto de la vuelta 1)

| Requisito | Spec | Etapa |
|---|---|---|
| Perfil: mensaje claro, sin Supabase, sin cerrar sesiones ni log | 4.1, 8, 10 | 1 |
| Recuperación: `same_password` -> mensaje neutro | 2, 4.3 | 1 |
| Perfil: respaldo `same_password` | 4.2 | 1 |
| Claves es/en, voseo, sin guion largo | 4.4 | 1 |
| Sin migraciones, env ni cambios de sesiones | 1, 3 | 1 |
| Tests unitarios | 9 | 1 |

## Hallazgos

1. **menor** | `spec.md:90` y `:174`, `tasks.md:269` (y `spec.md:200`) | Dice «ambas vacías -> `required` (no `mustDiffer`)». Con `''` en `password`, el primer error es `minLength`, no `required`, porque `passwordField` tiene sus reglas antes del `.required` y las reglas `min`/`matches` también fallan con cadena vacía (comportamiento de hoy, no lo introduce el plan). `required` en `password` solo sale con `undefined`. Si el tester afirma literalmente «primer error de `password` = `PASSWORD_REQUIRED`» con `''`, el test falla. Propone: reformular el caso como «ambas vacías -> `currentPassword` da `PASSWORD_REQUIRED` y `password` no contiene `mustDiffer`»; opcionalmente agregar «`undefined` -> `required`». No cambia el diseño.
2. **menor** | `spec.md:200` | El caso «iguales y flojas -> error de fuerza» conviene afirmarlo como «el primer error es de fuerza (`minLength`) y `mustDiffer` no es el primero», porque con `abortEarly: false` `mustDiffer` sí figura al final de la lista. Propone redactarlo así para que el test no use «no contiene `mustDiffer`».

## (c) Tests y filtros

Listados con el comando de la guía: `password-sessions`, `change-password`, `security-actions`, `auth.schema` y `security-components` agarran cada uno un solo archivo (`.test.ts`/`.test.tsx`, ninguno `.integration.`). `password-same-message` no existe todavía (esperado). No se usan `schemas`, `password-reset` ni `reset-password`. Los casos listados cubren el diseño completo (esquema, respaldo, recuperación, claves es/en). Los tests existentes usan actual y nueva distintas y no se rompen. Hay `bun test <archivo>` directo para dos archivos unitarios, aceptable (no son dbtest ni integration).

## (d) Resto del diseño

Sin cambios: la acción del perfil sigue validando antes de `requireAuth` (`handle-change-password.action.ts:59`), el respaldo `same_password` ya apunta a `:82-85` (hoy `GENERIC_ERROR`), la recuperación neutra a `handle-reset-password.action.ts:66-69`, y D2 a D6 intactas. `constants/index.ts` exporta `validation.constants` y `messages`, así que la constante nueva sale por el barrel. Las claves nuevas no existen todavía en el código (esperado).

## Preguntas para el usuario

Ninguna.

## Conclusión

CON OBSERVACIONES. El plan es implementable tal cual; los dos menores son de redacción de los casos de test (ambas vacías da `minLength` en `password`).

## Archivos tocados

Solo este informe. Script temporal en el directorio temporal de la sesión, fuera del repo.
