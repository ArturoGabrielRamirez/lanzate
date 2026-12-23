# Etapa 1, revisión de código, vuelta 1

Resultado: LISTO. Estado de la etapa: en tests.

## Verificado
- Grep de `TaxRateCard`, `LimitToggleRow`, `PaymentsBranchesSection`, `AlertCard` (y sus `*Props` y nombres de archivo) en `features/`, `app/`, `__tests__/`, `messages/`: sin resultados. Solo quedan menciones en el spec, tasks y requisitos de esta obra.
- Los 4 archivos borrados no tenían importadores. `BranchPaymentCard` se mantiene.
- `MinimumsTaxesCardProps.initialTaxRate` pasó a `number` (mismo tipo que antes). Comentarios de `create-store.service.ts:70` y `create-store-form.types.ts:35` actualizados.
- `bunx tsc --noEmit`: sin errores. `bunx eslint` sobre los 3 archivos editados: sin avisos.
- Sin cambios de comportamiento, de permisos ni de escritura: solo código muerto y tipos.

## Hallazgos
Ninguno bloqueante ni importante.
- menor: las claves de `messages` usadas solo por los componentes borrados quedan para la etapa 9 (la tarea 1.5 lo pide; no se tocó messages).

## Tests que fallan (preexistentes)
`branch-payment-methods-collection-data.action.test.ts` y `branch-payment-methods.actions.test.ts` fallan cada uno en 1 test (`getBranchPaymentMethodsAction`, `hasError` true). Causa: `get-branch-payment-methods.action.ts` llama a `isStoreBranchData` (agregado en el commit 5d652a64e, M32), que el test no mockea, así que consulta la base real con `branch-id` y devuelve NOT_FOUND. Ninguno de los dos tests ni la cadena de imports de esa acción toca los archivos borrados ni los tipos borrados. No los causa este cambio.

## Documentación
- `tasks.md`: etapa 1 en `en tests`.
- `agent-os/audits/global-components.md:132`: nota de que `payments-branches-section` se borró (2026-12-03).
- `refactor-log.md`: sin fila (no se agregaron ni reemplazaron componentes de UI en uso).
- `spec.md`: sin diferencias con el plan.
