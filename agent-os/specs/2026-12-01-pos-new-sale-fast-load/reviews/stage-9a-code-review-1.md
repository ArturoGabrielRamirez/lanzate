# Etapa 9a, revisión de código, vuelta 1

Resultado: LISTO. Sin bloqueantes ni importantes. Estado de la etapa: en tests.

Verificación: `bunx tsc --noEmit` sin errores en `features/sales`; `bunx eslint` sobre los 7 archivos de código, sin errores.

## Puntos revisados
1. Reglas de la etapa 1 intactas: `POS_STORE_SECTION_KEYS` sin cambios (cuatro); `getPosStartupService` llama `loadPosStoreSections(..., undefined, reference)`, así que nunca pide `paymentMethods`; `Promise.allSettled` por parte; `localShiftReference` solo en `cashShift`.
2. Yup: `branchId` obligatorio solo si `sections` incluye `paymentMethods`; `POS_STORE_DATA_SECTION_KEYS` solo en `getPosStoreDataSchema`. Sin `sections`, el valor por defecto (las cuatro) no activa `.required()`.
3. Acceso: `requireStoreAccessForAction(..., 'can_create_orders')` sin cambios y antes de cargar partes. El dato nuevo verifica sucursal de la tienda y no archivada antes de leer medios y lanza `BRANCH_ERROR_MESSAGES.NOT_FOUND`.
4. Prisma: el dato nuevo importa `prisma` y lo pasa a `findActiveStoreBranchData`, como `get-pos-payment-methods.action.ts`. Está en un `*.data.ts` y el servicio no importa Prisma: cumple el estándar (sección 4).
5. `toPosMethodsOutcome` cubre rechazo, `hasError`, parte ok (incluida `[]`), parte ausente y `{ ok: false }`. El tipo `PosMethodsLoadOutcome` es el real de `resolve-pos-methods-load.ts`.
6. `getPosPaymentMethodsAction` sin cambios. Sin llamadores de cliente nuevos (grep).
7. `PosStoreData.paymentMethods` es opcional. `pos-startup-context.tsx` solo usa `PosStoreSectionKey` en un `Partial<Record>`, que sigue compilando.
8. El texto fijo `'branchId is required for paymentMethods'` es solo para el log (`toSection`) y no llega al cliente: aceptable, y coincide con el spec 4.7.
9. No se tocó `features/stores/`, cajas, `prisma/` ni `messages/` (`git status`).

## Hallazgos
1. menor, `get-pos-store-data.service.ts:99-107`: la parte se pide con un `Promise.allSettled` de un solo elemento, igual que las otras. Sin cambios: es el patrón del archivo y del spec.

Pendiente para el tester: los tests listados en tasks.md (9a), incluido confirmar que `.when` ve el valor por defecto de `sections`. Los `mock.module` de los tests existentes también quedan para él.

## Documentación
- `tasks.md`: Estado de la 9a en `en tests`. Casillas verificadas contra el diff, salvo la de tests existentes (`mock.module`), que corresponde al tester.
- `spec.md`: sin diferencias con el plan, no hay cambios que anotar.
- `refactor-log.md`: no aplica (sin UI). `audits/` y `docs/`: sin notas que cambien.
