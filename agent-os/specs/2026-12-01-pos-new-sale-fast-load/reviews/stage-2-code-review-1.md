# Etapa 2: revisión de código, vuelta 1 (2026-12-04)

Resultado: LISTO (sin bloqueantes ni importantes; un hallazgo menor). Estado de la etapa: en tests.

Verificado: `bunx tsc --noEmit` sin errores fuera de `__tests__/`; `bunx eslint` sobre los 15 archivos, limpio; `use-my-cash-shift.test.tsx`, `use-my-cash-shift-device.test.tsx` y `pos-cash-shift-components.test.tsx` pasan. No se tocaron `createPosOrderAction` ni `use-offline-order-sync.ts`.

Puntos revisados
1. `use-my-cash-shift.ts` sin `seed`: la rama `currentSeed === undefined` hace lo de antes (`loading` + `load`), `load` y `settle` son el cuerpo anterior partido en dos, `refresh` y `setLocalShift` no usan la semilla. Sin diferencias de comportamiento.
2. `knownStoreIdRef`: correcto. Arranque que salta de tienda: no recuerda. Elección manual: recuerda. A, B, A: recuerda B y después A (comparar con el ref fijo del arranque no habría guardado el regreso a A). Se anotó como diferencia en spec.
3. Tabla de la semilla: `resolvePosCashShiftSeed` cubre una fila por caso; una vez por tienda (`appliedSeedStoreRef`, se reinicia con `pending`); semilla con otro `storeId` se trata como `pending`; falla de arranque o de cambio de tienda da `result: null` (la puerta REQUIRED se abre); `reloadBranches` y `refreshSaleNumber` no tocan `status` de la tienda, así que la semilla no vuelve a `pending`.
4. Carreras: `requestRef` en el cambio de tienda (A, B, A rápido descarta la respuesta de B); `sectionSeqRef` por parte en los refrescos; se descartan si cambió la tienda.
5. `loading` con semilla concreta: espera lecturas locales (`getQueueOwnerId`, `listQueuedCashShiftCloseKeys`), sin red. Aceptable, coincide con spec 8.
6. Fallo del arranque o del cambio de tienda: sin sucursal (`setSelectedBranch(null)`), coincide con spec 8.
7. Arranque fallido entero: `startup = 'error'`, `stores = []`, "Crear tienda", sin tienda y sin semilla (el hook queda `unavailable`).
8. `onSuccess` y `pos:requestStoreChange` intactos; el efecto de ajustes se borró y salen de `storeData`.
9. Convenciones: `@/`, sin Prisma ni relativos.

Hallazgos
1. menor, `features/sales/context/pos-startup-context.tsx:195-206` (`reloadBranches`) y `use-pos-branches.ts`: si la tienda quedó con `storeData.status = 'error'` (cambio de tienda o arranque con `dataError` fallidos), `reloadBranches` actualiza las sucursales pero deja `status = 'error'`; `usePosBranchesState` sigue informando `error` y `usePosSelectionSync` sigue sin sucursal. El "Reintentar" del diálogo de abrir caja no se recupera. Antes ese reintento sí funcionaba, aunque el selector tampoco. Propuesta: si la parte llega bien y `prev.status === 'error'`, pasar a `ready` (la semilla ya se usó y no se vuelve a leer).

Pendientes de otros: reescribir los tres tests de página acoplados (tester); aviso a Horacio por zona de cajas antes de mergear (anotado en tasks.md). Sin fila nueva en refactor-log (no hay componentes de UI). Las notas de audits/docs quedan para la etapa 7.
