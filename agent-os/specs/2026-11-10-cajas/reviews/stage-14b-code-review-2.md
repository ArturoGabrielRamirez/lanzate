# Etapa 14b · revisión de código 2

Fecha: 2026-11-13. Rama `feature/cash-branch-store-lifecycle`, cambios sin commitear. Solo la corrección de los hallazgos 1, 2, 4, 7 y 8 de la vuelta 1.

## Resultado

**LISTO.** Los cinco hallazgos quedaron corregidos. Quedan dos menores nuevos (el JSDoc del hallazgo 4 es impreciso en dos puntos y la constante del hallazgo 8 declara su tipo en línea), ninguno bloquea. La etapa pasa a `en tests`.

`bunx tsc --noEmit`: sin errores. `bunx eslint` sobre los 7 archivos tocados: sin errores ni avisos.

## Verificación de cada corrección

1. **Hallazgo 1, `revalidatePath` de Cajas: corregido.** En `delete-branch.action.ts:96` y `transfer-main-and-delete-branch.action.ts:90` se llama `revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page')` justo después de `STORES_REVALIDATE_DASHBOARD_PATH`, en el camino exitoso (después de `await` del servicio, que ya commiteó), sin condición y sin cambio de firma. El patrón `/[locale]/(private)/stores/[subdomain]/operations/cash-registers` con tipo `'page'` es el correcto para una ruta dinámica.
2. **Hallazgo 2, lectura de turnos del cierre automático: corregido.** `auto-close-store-cash-shifts.service.ts:29-36`: `listOpenCashShiftsOfStoreData` va en `try`, con `console.error` (con el `storeId`) y `return`. Es coherente con la garantía del servicio: la transacción de la tienda relee los turnos abiertos, así que saltear solo difiere la tienda a la próxima corrida.
3. **Hallazgo 7, permiso: corregido.** `get-branch-cash-blockers.action.ts:32` pide `'can_manage_branches'`, igual que las dos acciones de borrar.
4. **Hallazgo 8, constante del diálogo: corregido.** `delete-branch-dialog.tsx:248` recorre `BRANCH_CASH_BLOCKER_ITEMS.filter(...)`; la constante está en `features/stores/constants/branch-cash-blockers.constants.ts` y se exporta desde `features/stores/constants/index.ts:7`. Los tres ítems, su orden (turnos abiertos, efectivo, pagos a proveedores), las claves de mensaje y el componente `Item` (variante `warning`, `AlertTriangle`) no cambiaron: lo que se ve es lo mismo.
5. **Hallazgo 4, JSDoc de `cash-locks.data.ts`: aplicado pero impreciso** (ver menores 1 y 2).

## Hallazgos

1. **menor** · `features/cash-registers/data/cash-locks.data.ts:83` · el párrafo dice "closing and archiving a branch use `STOCK_TRANSACTION_OPTIONS`". Contra el código: lo que usa esas opciones es archivar una sucursal (`delete-branch.service.ts:144`) y transferir la principal y archivar (`transfer-main-and-delete-branch.service.ts:143`); no existe "cerrar una sucursal". Propone: "archiving a branch (plain, and transferring the main one)".
2. **menor** · mismo párrafo · "the automatic close keep their default options" es inexacto: solo la transacción de la propia tienda (`force-close-abandoned-stores.service.ts:105`) usa las opciones por defecto. Las transacciones por turno del cierre automático pasan por `runCashLifecycleTransactionData`, que sí hace `SET LOCAL lock_timeout = '10s'` y usa `STOCK_TRANSACTION_OPTIONS`, y la fila "Auto-close a store" de la tabla (línea 62) ya lo dice. Lo de cerrar la tienda (`delete-store.service.ts:111`, sin opciones) sí es exacto. Propone: "closing a store and the store's own transaction of the automatic close keep their default options; the automatic close's per-shift transactions run `runCashLifecycleTransactionData` (`SET LOCAL` and `STOCK_TRANSACTION_OPTIONS`)".
3. **menor** · `features/stores/constants/branch-cash-blockers.constants.ts:8-11` · la constante declara un tipo de objeto en línea (`ReadonlyArray<{ key: ...; messageKey: ... }>`); la convención pide los tipos en `types/`. Propone: crear `BranchCashBlockerItem` en `features/stores/types/branch.ts` (o un archivo `branch-cash-blockers.types.ts` en esa carpeta) con `key: keyof Pick<BranchCashBlockers, 'hasOpenShifts' | 'hasCashInRegisters' | 'hasPendingSupplierPayments'>` y `messageKey` con los tres literales, y tipar la constante como `ReadonlyArray<BranchCashBlockerItem>`.

## Preguntas para el usuario

Ninguna.

## Redocumentación

- `tasks.md`: `Estado` de la 14b pasó a `en tests`.
- `spec.md`, `refactor-log.md`, `audits/` y `docs/`: sin cambios en esta vuelta (la vuelta 1 ya dejó las notas).

## Archivos tocados

- `agent-os/specs/2026-11-10-cajas/tasks.md` (línea `Estado` de la 14b)
- `agent-os/specs/2026-11-10-cajas/reviews/stage-14b-code-review-2.md` (nuevo)
