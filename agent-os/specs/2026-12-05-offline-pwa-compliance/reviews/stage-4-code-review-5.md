# Etapa 4: revisión de código, vuelta 5 (corrección de stage-4-code-review-4)

Veredicto: LISTO. Sin bloqueantes ni importantes.
Verificado: `bunx tsc --noEmit` sin errores. `bunx eslint`: solo los errores preexistentes (`reset` sin uso en pos-checkout-form-dialog, `react-hooks/immutability` en checkout-single-step:359), ninguno en líneas tocadas.

- (a) `useIsOnline`: `useSyncExternalStore` con snapshot de servidor `true` (sin desajuste de hidratación), suscribe `online`/`offline` y los quita en la limpieza. Es chico y no choca con nada hoy; la etapa 7 crea `useConnectivity` (tasks etapa 7): se anotó allí que debe delegar o reemplazar este hook.
- (b) `mpOffline = usingSavedData && !isOnline && fila MP`: con conexión no se activa, vuelve el rojo del QR y el ítem Pago sin azul; sin conexión con datos guardados, ítem azul y aviso completo en el QR (ambos usos del bloque pasan la prop).
- (c) `deposit` coincide con `needsDeposit` (`!payLaterEnabled && RESERVED && allocatedTotal <= 0`) y va antes de `payment`, después de `deliveryAddress`.
- (d) `blocked.deposit` presente en es y en.
- `trigger = (` ya tiene el espacio.

## Observaciones menores (no bloquean)
- No hay tests nuevos (`useIsOnline`, `mpOffline`, orden de `blockedReasonKey`); se piden en la etapa de tests.
- Indentación del ternario en `blockedReasonKey` (`: !isPaymentValid`), cosmético.
- `offlineNotice` en marketplace/types/components.ts dice "failed for lack of connection" pero el padre decide por conectividad; ahora es exacto en la práctica.
- Móvil: tooltip sin razón visible (límite conocido de vuelta 4).
