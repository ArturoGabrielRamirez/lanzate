Feature: POS Payment Feedback (`feature/pos-payment-feedback`)

**Por qué:** El vendedor genera el QR en el POS, el cliente escanea y paga, pero el POS no da ninguna señal de confirmación. El vendedor tiene que ir a otra pantalla o mirar el celular para saber si llegó el pago. Además, para pagos por alias/transferencia, no hay forma de verificar desde el POS sin salir.

### Alcance

#### 1. Auto-detección de pago en QR block (polling)
- Tras generar el QR, el `MpDynamicQrBlock` inicia polling al server action `checkPosMpPaymentAction(storeId, preferenceId)` cada ~4 segundos
- El action consulta la MP Merchant Orders API: `GET /merchant_orders?preference_id={id}`
- Cuando el status es `paid` (total_amount == paid_amount): reemplazar el QR por un check verde + toast `"¡Pago recibido! $X"` + opción "Limpiar carrito"
- Cancelar polling si el monto cambia (se edita el carrito) o se cierra el drawer
- Timeout de polling: ~5 minutos, luego mostrar mensaje "El QR expiró — generá uno nuevo"

#### 2. "Últimas ventas" drawer en POS
- Botón en el header del POS (ícono `ClipboardList` o similar)
- Drawer con las últimas 10–15 ventas confirmadas del día (cualquier método)
- Muestra: hora, total, método de pago, estado
- Permite al vendedor verificar si llegó una transferencia/alias sin salir del POS
- Read-only; sin paginación en V1

#### 3. Historial extendido
- El drawer de últimas ventas muestra pagos de cualquier canal del día (incluyendo alias/transferencia registrados manualmente)
- Requiere que la orden tenga `payment_method` registrado al crear — ya existe en el schema

### Lo que NO entra
- WebSockets o Server-Sent Events (el polling es suficiente para V1)
- Notificaciones push al celular del vendedor
- Sincronización con el saldo real de la cuenta MP (ver `feature/mp-account-dashboard`)
