# Etapa 1: tests, vuelta 1

Etapa de solo borrado de código muerto: no se escribieron tests nuevos.

## Corridas

- `bunx tsc --noEmit`: sin errores.
- Grep de `TaxRateCard|LimitToggleRow|PaymentsBranchesSection|AlertCard` en `features/` y `app/`: sin resultados.
- Filtro `stores`: agarra 56 archivos de test, uno es `.integration.` (`__tests__/features/stores/branch-payment-methods-stable-ids.integration.test.ts`). No se corrió. Los otros 55 se corrieron uno por uno con `bun test <archivo>`: 53 pasan, 2 fallan.
- `test:db`: no corrido (no hacía falta; no hay dbtests nuevos).

## Fallas (no son de la etapa)

- `__tests__/features/stores/branch-payment-methods.actions.test.ts` (1 fail: "authenticated owner")
- `__tests__/features/stores/branch-payment-methods-collection-data.action.test.ts` (1 fail: "returns new fields incl. internalNote")

Ambos esperan `hasError === false` y reciben error. Las acciones `get-branch-payment-methods.action.ts` y `get-all-branch-payment-methods.action.ts` llaman a `isStoreBranchData` (`@/features/stores/data/is-store-branch.data`, agregado en el commit 5d652a64e), y ninguno de los dos tests lo mockea (0 menciones). No tocan ningún archivo borrado. No se arreglaron.

## Prueba manual

Usuario: dueño de la tienda.

1. Configuración -> Pagos: se ven medios de pago (por sucursal), envío, mínimos con impuesto y plazos de reserva, igual que antes. Cambiar la tasa de impuesto y guardar; recargar y ver que persiste.
2. Configuración -> Alertas: se ve la pantalla "Próximamente", igual que antes.
3. Crear una tienda nueva (flujo de alta): el paso de mínimos/impuesto funciona igual (se tocó el comentario y el tipo `initialTaxRate: number`).
4. Que no haya errores en la consola del navegador ni pantalla de error en ninguna de las dos rutas.

Claves de `messages` sin uso: no se revisaron en esta etapa (se ven en la etapa 9).
