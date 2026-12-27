# Etapa 2a: revisión de código, vuelta 2

Alcance: solo la corrección del hallazgo 1 de `stage-2a-tests-1.md` (`gapsMatchExpected`).

## Veredicto: LISTO

Sin bloqueantes ni importantes. La etapa queda en `en tests`.

## Verificación

1. Corrección. `gapsMatchExpected` ahora exige 4 cosas: mismo largo, claves de los desfases reales únicas, claves de `expected` únicas y cada esperado igual en stock y lotes. Con expected [A, A] y reales [A, B] el largo es igual, pero el Set de claves de expected tiene tamaño 1, distinto de 2, así que devuelve false (STOCK_LOT_GAP_CHANGED). Casos legítimos:
   - Mismos desfases en otro orden: claves únicas y búsqueda por clave, devuelve true.
   - Un solo desfase: true.
   - Lotes existentes en 0: se compara `lots === exp.lots`, true.
   - Misma variante en otra sucursal: la clave es variante × sucursal, así que son 2 claves distintas, true.
   - Expected vacío con gaps vacíos: la función devuelve true, pero el servicio corta antes con `gaps.length === 0` y lanza STOCK_LOT_GAP_CHANGED. Sigue bien.
2. Nada más cambió en el servicio. El orden de pasos (ramas, producto, variantes, stock FOR UPDATE, desfases, comparación, estados, validación, creación, autochequeo) y los códigos de error son los de la revisión 1.
3. El test "expectedGaps with the same combination twice does not match one real gap" arma reales [A, B] y expected [A, A], y comprueba el error y que no se escribió nada. Falla sin la corrección. Con la corrección la suite pasa: 40 pass, 0 fail.
4. `bunx tsc --noEmit` y `bunx eslint` sobre el servicio y el test: sin errores.

## Documentación

`tasks.md` ya dice `Estado: en tests` en la etapa 2a. `spec.md` no necesita cambios, porque la corrección no se aparta del plan. No hay UI nueva, así que no toca `refactor-log.md`.

## Hallazgos

Ninguno.
