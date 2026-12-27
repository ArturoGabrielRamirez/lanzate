# Etapa 8b, revisión de código 1 (2026-12-04)

Resultado: LISTO. Sin bloqueantes ni importantes. Estado de la etapa: en tests.

Verificado:
- Carrera de pedidos: `methodsRequestRef` se incrementa por pedido y el `.then` descarta lo que no es el último; `setMethodsStatus('loading')` al empezar (incluye "Reintentar").
- `paymentsRef.current` en la reconciliación (ya no `values.payments`).
- `canSubmit`: solo `error` con modo que exige pago bloquea; `loading` no.
- Aviso `Item role="alert"` + `Button` global fuera del `suffix`, para `error` y `offline`.
- Acción: auth -> esquema -> `requireStoreAccessForAction(..., 'can_create_orders')` -> `findActiveStoreBranchData(prisma, branchId, storeId)` -> lectura; sin escrituras; `internalNote: null`. Prisma solo vía `*.data.ts`.
- `resolvePosMethodsLoad`: éxito / `hasError` / rechazo correctos (`methods: null` en los dos últimos).
- i18n: tres claves en es y en (`checkout.methodsError|methodsOffline|methodsRetry`).
- Grep: ningún llamador del checkout usa ya `getBranchPaymentMethodsAction`/`getMainBranchPaymentMethodsAction`; quedan `order-detail-payments-fetcher.tsx` (Q9, sin tocar) y las acciones de `stores` intactas.
- `bunx tsc --noEmit`: sin errores fuera de `__tests__/`. `eslint`: solo errores preexistentes fuera del diff (`pos-checkout-form-dialog.tsx:20` `reset`; `checkout-single-step.tsx:351` regla de inmutabilidad de refs).

Hallazgos:
1. (menor) `features/sales/actions/get-pos-stores.action.ts:30`: el comentario sigue diciendo que los medios se cargan "via getBranchPaymentMethodsAction". Cambiarlo por `getPosPaymentMethodsAction` cuando se toque el archivo.
2. (menor, informativo) Al pulsar "Reintentar" desde `error`, durante `loading` `branchPaymentMethods` es `null` y se ofrecen los seis medios con el confirmar habilitado. Es lo que el spec define para `loading` (no bloquea); el servidor valida al cobrar.

Diferencias informadas por el implementador (`isLoadingMethods` -> `methodsStatus`, `PosMethodsStatus` en `checkout-form.types.ts`, placeholder en `error`): aceptadas y anotadas en spec.md.
Refactor-log: sin fila (solo se usan globales existentes: `Item`, `Button`). Auditorías/docs: sin nota que actualizar.
