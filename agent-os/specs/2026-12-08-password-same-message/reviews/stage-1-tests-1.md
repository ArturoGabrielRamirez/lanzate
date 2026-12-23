# Etapa 1: tests, vuelta 1

Resultado: **todos pasan**, sin hallazgos. No se tocó código de la aplicación. Verificado de nuevo por el coordinador: `bun run test password-same-message change-password password-sessions security-actions auth.schema security-components` = 6 archivos, 53 tests en verde; `eslint` limpio; `tsc` con tsconfig temporal sin `.next`: 0 errores.

## Tests escritos
- `__tests__/features/auth/schemas/change-password-schema.test.ts` (ampliado, de 4 a 13): ambas vacías («actual» da `required`; el primer error de «nueva» es el de largo mínimo, no `mustDiffer`); «nueva» `undefined` (primer error `required`); iguales y flojas (primer error de fuerza); iguales y válidas (solo `mustDiffer`, y `validate` rechaza con ese mensaje); distintas (sin errores); «actual» vacía con «nueva» válida (solo falla «actual»); mayúsculas distintas y espacio de más (pasan).
- `__tests__/features/auth/actions/password-same-message.test.ts` (nuevo, 10): perfil con contraseñas iguales (mensaje `mustDiffer`, sin llamar a `signInWithPassword`, `updateUser`, `signOut`, `getUser` ni `fireLog`); perfil con distintas (éxito y orden de llamadas); respaldo `same_password` del perfil (`samePassword`, sin cerrar sesiones ni registrar); otros errores del perfil (genérico); recuperación con `same_password` (`samePasswordReset`, sin cerrar sesiones ni registrar); otros errores y éxito de la recuperación; un `it` aparte que comprueba las 3 claves en `es.json` y `en.json`, con textos no vacíos y sin guion largo en es.

## Qué agarra cada filtro
Todos agarran un solo archivo `.test.ts(x)` y ninguno es `.integration.`: `password-same-message`, `change-password`, `password-sessions`, `security-actions`, `auth.schema`, `security-components`.

## Prueba manual
Ver `stage-1-manual-1.md`.
