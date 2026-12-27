# Etapa 8, revisión de código, vuelta 1

Resultado: LISTO. Estado de la etapa: en tests.

- Dato `findPosCheckoutSettingsData`: findUnique sin escritura, fila por defecto igual al `create` del upsert y a los `@default` del esquema (`allowGuestCheckout true`, `reservationMinutesMercadoPago 30`, `reservationHoursOther 48`), `id: ''`, `storeId` el recibido.
- Acción `getPosCheckoutSettingsAction`: `actionWrapper`, `requireAuth`, `requireStoreAccessForAction(..., 'can_create_orders')` antes de leer. Sin claves nuevas.
- Los dos llamadores del cliente cambiados; los dos tests de página con el mock actualizado. `getStoreCheckoutSettingsAction`, `getCheckoutSettingsData` y `order-detail-payments-fetcher.tsx` sin tocar.
- Grep de `checkoutSettings.id` / `settings.id` en `features/sales/`: sin usos.
- `tsc` sin errores en los archivos de la etapa; `eslint` sin errores (un warning preexistente de `react-hooks/exhaustive-deps` en `pos-checkout-form-content.tsx:473`, fuera del diff).

Menor: queda sin marcar la tarea de anotar en la etapa 7 (`HALLAZGOS.md`); no existe ese archivo en esta carpeta, se resuelve en la etapa 7.
