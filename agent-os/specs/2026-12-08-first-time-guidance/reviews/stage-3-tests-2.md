# Etapa 3, tests, vuelta 2

Resultado: LISTO. El hallazgo 1 de `stage-3-tests-1.md` quedó resuelto en el código. No hay hallazgos nuevos.

## Tests actualizados (solo estos 3 archivos)

| Archivo | Cambio |
|---|---|
| `__tests__/features/onboarding/guides/concept-explainer.test.tsx` (ahora 6) | «compact» ahora muestra nombres, insignia y las 3 pistas (storeHint, branchHint, registerHint). Nuevo: `full` también muestra storeHint. Nuevo, para `full` y `compact`: las tres cajas (tienda, sucursal, caja) tienen la clase `rounded-none` (se busca con `closest('.rounded-none')` desde cada nombre, y se comprueba que esa caja contiene su pista, para no depender del árbol exacto). |
| `__tests__/features/stores/create-store-steps-guidance.test.tsx` (5) | Al tocar el «?», el diagrama compacto muestra nombres, insignia y las tres pistas. |
| `__tests__/features/onboarding/guides/store-created-guide-provider.test.tsx` (21) | Se reemplazó «Esc pressed twice». El nuevo comprueba que el foco inicial queda en «Ir a mi tienda» (no en «Copiar enlace») y que un solo Esc marca la bandera, libera el turno y no navega. «Esc marks the flag, closes and releases...» sin cambios y pasa. |

## Corridas (uno por uno con `bun test <archivo>`; ninguno `*.integration.test.ts`)

Todos con 0 fallas: branches-list 14, create-store-form-first-store 16, create-store-steps-guidance 5, first-store-cta 2, build-onboarding-steps 6, use-onboarding-tour 6, concept-explainer 6, guide-dialog 11, guide-manager-provider 12, is-recent-account 7, onboarding-provider 9, onboarding-storage 10, store-created-guide-provider 21, use-first-time-guide 15, private-shell 17, dashboard-welcome-dialog 10, logout-button 8, new-store-card.offline 7, store-stats-first-step 5. `__tests__/features/dashboard/integration.test.tsx` (no usa la base, sin prisma) tiene 10 `todo`, 0 pass, 0 fail: ya era así.

- `bunx tsc --noEmit`: sin errores en los 3 archivos tocados.
- `bunx eslint` sobre los 3 archivos: limpio.
- dbtests: no escritos (la etapa no toca transacciones, bloqueos ni restricciones) y `TEST_DATABASE_URL` no está definida; no se corrió `test:db`.

## Cambios en los pasos de prueba manual respecto de la vuelta 1

Valen los pasos de `stage-3-tests-1.md` con estas correcciones:

- **Paso 3 (el «?»):** el diagrama ahora trae textos de apoyo en ambos tamaños (en el «?» y en cualquier otra superficie). Ver «Tu tienda» con su frase, «Sucursal principal» con la insignia «Principal» y su frase, y «Caja principal» con su frase. Las tres cajas con **esquinas rectas** (sin redondeo), en claro y oscuro, en escritorio y celular. Ver que con las frases el panel siga sin recortarse ni desbordar en celular angosto, y que en `/en` las frases estén en inglés.
- **Paso 6, Esc:** ahora al abrirse la pantalla «Tu tienda está lista» el foco está en «Ir a mi tienda» (se ve el anillo de foco ahí, no en «Copiar enlace», y no aparece el tooltip de copiar). **Un solo Esc** tiene que cerrarla, marcar y liberar. Si hace falta apretar dos veces, anotarlo. Con Enter sobre el foco inicial se navega a la tienda (mismo comportamiento que clic en «Ir a mi tienda»). Tab hasta «Copiar enlace» debe seguir funcionando y mostrar su tooltip.
