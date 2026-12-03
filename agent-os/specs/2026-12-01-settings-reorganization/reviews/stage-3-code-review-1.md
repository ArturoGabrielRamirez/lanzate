# Etapa 3, revisión de código, vuelta 1 (2026-12-03)

**Resultado: LISTO** (sin bloqueantes ni importantes). Estado de la etapa: `en tests`.

## Verificación
- `bunx tsc --noEmit`: sin errores fuera de `__tests__/`.
- `bunx eslint` sobre los 7 archivos de código: 1 error y 2 warnings, **todos preexistentes** (se comprobó contra la copia de `HEAD` de `checkout-single-step.tsx`: el error `react-hooks/immutability` en `justAddedRowIdRef.current = null` (`:349`) sale igual sin el cambio). Warnings: `setIsMpQrPaid` faltante en `pos-checkout-form-content.tsx:473` y `<img>` en `:686`.
- No se tocó servidor, `resyncSinglePaymentRow`, `resolve-pos-order-error.ts` ni `payment-item.tsx` (`git status`). Todos los usos de `singlePaymentRow` llaman con un argumento (el default `base = orderTotal` mantiene `payment-item.tsx` y la fila automática igual que antes).

## Seguimiento de casos con datos
- **Caso A** (RESERVED por defecto, 30 %, total 1000 a 1100): `handleCheckout` crea la fila en 300; `resyncOpeningPaymentRow` la mueve a 330 solo si seguía en 300; con `%` 0 o modo `PAID` delega en `resyncSinglePaymentRow`. El hook en su primera corrida adopta 300 y, si el `.then` llega primero, adopta 330 sin escribir. Correcto.
- **Caso B** (lista vacía al entrar a RESERVED): `pendingEntry` se enciende, el hook declara su efecto antes que el auto-init (`:106` contra `:331`), así que en el mismo commit espera y la corrida siguiente reemplaza la fila por el total por la seña. Varias filas o monto distinto apagan la marca sin tocar. Correcto.
- **Tolerancia 0,005 con y sin recargo:** `isRowAt` compara contra `base` y contra `buildRow(key, base).amount` (que usa `amountToCover`, con recargo). La fila plana de apertura se adopta aunque el método tenga recargo; salir de RESERVED vuelve al total con recargo. Correcto.
- **No pisa ediciones:** solo escribe con exactamente una fila y solo si vale el total (al entrar) o la última propuesta (al salir o al cambiar el total). Una fila editada o varias: no toca y deja de proponer. El hook solo actúa por modo, total o `pendingEntry` (previousTotal se actualiza en cada corrida, así que una edición de monto no dispara nada). Correcto.
- **Remonte tras PRICES_CHANGED / PROMO_ENDED (D16):** `paymentsRef` se actualiza en un `useEffect` con `[values.payments]` (no en el render, sin `eslint-disable`); la continuación lee `paymentsRef.current` y el total viejo sigue siendo el capturado. Sea cual sea el orden entre el hook y la continuación, la fila de 300 no coincide con el total viejo y no se pisa; en `PAID` las filas vigentes son las capturadas. `resyncRowsAfterRefresh` calcula el recargo con la primera fila vigente y el total nuevo, igual que las líneas que reemplaza.
- **Porcentaje 0 / seña < 0,01:** `depositAmount` devuelve `null`; el hook no escribe ni propone, `handleCheckout` deja la fila en el total, `resyncOpeningPaymentRow` delega. Correcto.
- **Todos los caminos de escritura de `payments`:** `handleCheckout` (cubierto), auto-init (sin cambios, el hook lo espera), hook (nuevo), `handleComplete` (cubierto), `payment-item.tsx` (sin cambios, el hook no reacciona), efecto de recarga de métodos `:146-189` (sin cambios, anotado como (c) en el spec; el plan de carga rápida no lo tocó aún en esta rama).

## Las diferencias con el plan
Los siete puntos del implementador no llegaron en el pedido; se evaluaron las que se ven en el código y quedaron anotadas en `spec.md`, sección "Lo que cambió al implementar". Todas aceptables:
1. `previousTotal` como entrada: necesaria para "el total cambió"; aceptable.
2. `lastProposal` en base **sin** recargo: es consistente con `isRowAt` (compara con y sin recargo); aceptable y más simple.
3. Regla extra: adoptar al entrar (y con `pendingEntry`) una fila que ya vale la seña: evita escribir lo mismo y no contradice ningún caso del spec; aceptable.
4. Regla extra: al cambiar el total con la fila editada, `lastProposal = null` ("dejar de proponer"): es lo que el spec pedía en el caso de test "remonte con fila editada"; aceptable.
5. Firma de `resyncRowsAfterRefresh` (recibe total nuevo sin recargo y `surchargeOf`): mismo resultado que el código original; aceptable.
6. `depositAmount` con un solo redondeo: aceptable.
7. Plan B (3.7) no usado, queda sin marcar a propósito.

## Hallazgos
1. **menor** `calculate-deposit-prefill.ts:37-41` (`isRowAt`): llama a `buildRow` (que genera un `nanoid`) solo para leer el monto. Funciona, pero conviene no depender de que `buildRow` sea barata; si molesta, exponer `amountToCover` y usarlo directo. No bloquea.
2. **menor** `pos-page-content.tsx:288-294`: el `.then` escribe `payments` capturadas al abrir. Si el cajero editó la fila o cambió de modo antes de que termine el `refresh`, se pisa. Es el comportamiento que ya tenía con `resyncSinglePaymentRow`; no empeora con esta etapa. Solo anotarlo.
3. **menor** `depositAmount` con un total que da `.xx5` flotante (por ejemplo 10,05 al 30 %) puede redondear 1 centavo hacia abajo. El servidor acepta cualquier seña >= 0,01. Sin acción.
4. **menor (informativo para el tester)** no hay todavía tests de `calculate-deposit-prefill`, `use-deposit-prefill`, `resyncRowsAfterRefresh` ni `singlePaymentRow(key, base)`; los casos están en la tarea "Tests de la etapa". Casos a no olvidar: primera corrida con fila editada tras remonte, `percent = 100` (seña = total), tolerancia 0,004 / 0,006, y orden hook-continuación en el rechazo.

## Preguntas para el usuario
Ninguna.

## Documentación
- `tasks.md`: estado de la etapa 3 en `en tests` (casillas ya marcadas por el implementador, verificadas; 3.7 queda sin marcar porque era el plan B).
- `spec.md`: sección nueva `## Lo que cambió al implementar`.
- `refactor-log.md`: sin cambios (no hay componentes de UI nuevos). `audits/` y `docs/`: sin menciones de la seña por defecto.

## Archivos tocados (por el revisor)
- `agent-os/specs/2026-12-01-settings-reorganization/tasks.md`
- `agent-os/specs/2026-12-01-settings-reorganization/spec.md`
- `agent-os/specs/2026-12-01-settings-reorganization/reviews/stage-3-code-review-1.md`
