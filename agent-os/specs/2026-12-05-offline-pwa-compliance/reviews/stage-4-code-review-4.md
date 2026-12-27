# Etapa 4: revisión de código, vuelta 4 (corrección de UI de stage-4-manual-1)

Veredicto: CON OBSERVACIONES. Sin bloqueantes. Un importante (b) y dos menores.
Verificado: `bunx tsc --noEmit` sin errores. `bunx eslint` sobre los archivos: 4 errores, todos preexistentes y ninguno en líneas tocadas (2 `react-hooks/refs` en mp-dynamic-qr-block, 1 `react-hooks/immutability` en checkout-single-step:357, 1 `no-unused-vars` de `reset` en pos-checkout-form-dialog, que no se tocó).

## Hallazgos

### Importante (b): el aviso informativo del QR depende de `usingSavedData`, no de la conectividad
`usingSavedData = !!savedAt` es "algo en pantalla viene de la copia del aparato", no "no hay conexión". `savedAt` sigue puesto mientras se muestra el snapshot, aunque la conexión haya vuelto y antes de que llegue el dato fresco. Con esa combinación (conexión + snapshot mostrado + fila de Mercado Pago) pasa esto:
- Cualquier error real del QR (MP caído, token vencido, monto rechazado, 3 fallos seguidos del sondeo tras mostrarse el QR) se muestra como aviso azul "Sin conexión no se puede confirmar un pago con Mercado Pago". Oculta el error real y dice algo falso. La salida por Alias sí es válida, pero el cajero no se entera de que fue una falla de MP.
- El ítem Pago se pone azul con "Sin conexión" con conexión (mismo origen).
Esto contradice el criterio (a) en ese caso borde: "con conexión el cobro no cambia".
Decisión: sí conviene una señal real. Cambiar la condición a `usingSavedData && !online`, con `online` de `navigator.onLine` más los eventos `online`/`offline` (hook chico en `features/offline/hooks/`, patrón ya usado en `pos-header-indicators.tsx:60-66`; el SSR arranca en `true`). Esa condición alimenta `mpOffline` (ítem Pago) y `mpOfflineNotice` (QR). Así, con conexión el error real vuelve a mostrar el rojo "No se pudo generar el QR". Alternativa válida si prefieren no tocar la lógica: dejar el aviso informativo siempre que haya datos guardados, pero entonces el texto no puede afirmar "Sin conexión" y debería mostrar también el error. No lo recomiendo.
Además, `offlineNotice` en `features/marketplace/types/components.ts` documenta "when the QR failed for lack of connection", lo cual el componente no verifica. Ajustar el comentario si se mantiene la señal actual.

### Menor (c): razón `payment` incorrecta cuando falta la seña
Con "pagar después" apagado, modo RESERVED y nada cobrado, `needsDeposit` hace `isPaymentValid=false`. El tooltip dice "El importe cobrado no cubre el total", pero la causa real es la seña (aviso `depositRequired` en pantalla). Cambiar: agregar antes de `payment` una razón `deposit` (o reutilizar `depositRequired`) cuando `needsDeposit`, en es y en con las mismas claves.

### Menor (c): tooltip en móvil
`Button` pone `pointerEvents: auto` al deshabilitado con tooltip, y en escritorio funciona (hover y foco no, porque un `<button disabled>` no recibe foco). En táctil el tooltip de Radix no abre al tocar. Quedan sin razón visible en móvil: `digitalEmail`, `payment` y `waitingMpQr` (este último ya está en el texto del botón). `customer` sí tiene el ítem rojo y `deliveryAddress` el `showDeliveryError`. No bloquea; anotarlo como límite conocido o mostrar la razón como texto bajo el botón.

## Verificado sin hallazgos
- (a) Con conexión y sin datos guardados: `mpOffline` es false, `offlineNotice` undefined, el bloque del QR renderiza el mismo rojo y botones de antes. Salvo el caso de (b).
- (c) Orden y exactitud: cada razón coincide con su condición real de `canSubmit` (`isCustomerRequired && !hasCustomerData`, `waitsForMpQr`, `!digitalEmailOk`, `!isDeliveryValid`, `!isPaymentValid`). Las condiciones sin razón (`isSubmitting`, `isPricingPending`, sin métodos o error de métodos, stock, sin soporte de entrega, mínimo, notas obligatorias) tienen aviso propio en pantalla o son transitorias, y el tooltip queda en `undefined` (sin tooltip, no vacío). Un solo motivo por vez, la primera que aplica. `blockedReasonKey` es null cuando `canSubmit`.
- (d) La regla del ítem Cliente rojo es idéntica a `canSubmit`/`isCustomerRequired && !hasCustomerData` (nombre, teléfono o email vacíos; ambos usan truthiness sin trim). Se oculta con `NONE`.
- (e) Cambio en marketplace: mínimo, una prop opcional nueva, rama solo en el estado `error`. Los dos usos del bloque (únicos, ambos en checkout-single-step) pasan la prop; sin ella nada cambia. Mismo `Text` global (`tone="info"`, `align="center"`, `role="status"`).
- (f) Componentes globales: `Item` variants `info`/`destructive`, `iconVariant`, `ActionButton tooltip`, sin CSS propio nuevo. es/en con las mismas claves (`blocked.*` 5 claves en ambos, `offline.pos.mpOfflineShort`). `role="status"` presente en el Item de Pago y en el aviso del QR.
- (g) El scroll horizontal lo causaba la franja larga, ya quitada; la descripción del ítem Pago ahora es corta. No se puede verificar visualmente desde el código: con varios métodos la descripción `"A, B · Sin conexión"` podría ser larga. Confirmar en la prueba manual con 2+ métodos y viewport angosto.

## Detalle menor
- customer-item.tsx: `const trigger =(hovered ...` (falta el espacio). Cosmético; prettier.
- No hay tests nuevos para `blockedReasonKey` ni para `mpOffline`; sería bueno cubrir el orden de razones y el caso con conexión de (b) al corregir.

## Qué tiene que cambiar el implementador
1. (Importante) Condicionar `mpOffline` y `mpOfflineNotice` a `usingSavedData && !online` con una señal real de conectividad; test del caso con conexión + datos guardados + error del QR muestra el rojo.
2. (Menor) Razón `deposit` en el tooltip cuando `needsDeposit` (es/en).
3. (Menor) Espacio en `trigger =(`.
