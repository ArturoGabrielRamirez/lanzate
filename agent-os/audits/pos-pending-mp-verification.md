# Pendiente — Verificar los pagos de Mercado Pago del POS

Guía general: `agent-os/audits/pos-money-integrity-plan.md` (pendientes sueltos, "Mercado Pago") · Estado: **implementado (2026-10-28), A–D hechos. Pregunta 3 (aviso del webhook por pago huérfano) decidida (2026-11-01) e implementada (2026-11-04, `agent-os/audits/sales-c3-orphan-pos-payment-notice.md`).**

## Objetivo

Que una venta del POS cobrada con Mercado Pago quede como pagada **solo si el pago existe de verdad**: aprobado, por ese monto y en la cuenta de la tienda. Además, que el QR deje de poder pagarse cuando ya no lo espera nadie, y que el pago guarde sus datos de MP para poder reembolsarlo y rastrearlo.

---

## Qué encontré

### Cómo funciona hoy
1. **Se genera el QR** (`generate-pos-mp-qr.action.ts`). Con las credenciales de la tienda se crea una preferencia de MP por el monto del renglón (con su recargo, punto 14) y un `external_reference` al azar. El QR es el link de esa preferencia.
2. **La pantalla espera el pago** (`mp-dynamic-qr-block.tsx`). Cada 4 segundos llama a `checkPosMpPaymentAction`, que busca en MP:
   - primero, un pago aprobado con ese `external_reference`;
   - si no lo encuentra, una "merchant order" pagada de esa preferencia.

   A los 5 minutos deja de esperar y muestra "venció".
3. **Cuando lo encuentra,** la pantalla guarda el `mpPaymentId` en el renglón y habilita "Cobrar".
4. **El servidor crea la venta** (`createOrderTransaction` → `addOrderPaymentData`): el pago queda `CAPTURED` con el `mpPaymentId` **que mandó la pantalla**.

### Fallas
1. **El servidor no verifica nada.** Cree el `mpPaymentId` que llega del navegador, y no mira si existe, si está aprobado, si es por ese monto ni si es de la tienda.
   - Un pedido armado a mano (o un navegador modificado) con un renglón `MERCADOPAGO` y cualquier número cierra la venta como pagada.
   - Si se reusa el número de un pago real ya usado, la clave única de `mpPaymentId` lo frena. Uno inventado pasa.
2. **El QR no vence.** La preferencia se crea sin `expires`. Puede pasar esto:
   - la pantalla deja de esperar a los 5 minutos, o el cajero cambia el monto (y se genera un QR nuevo), o cancela el cobro;
   - pero el QR viejo sigue pudiéndose pagar;
   - si el cliente lo paga igual, la plata entra a la cuenta de MP sin ninguna venta asociada, y nadie se entera.
3. **El pago queda sin sus datos de MP.**
   - **Por el camino alternativo** (merchant order), la pantalla recibe "pagado" pero **sin `mpPaymentId`**. La venta queda con un pago de MP sin número, que no se puede reembolsar por la API (`mp-order-refund`) ni rastrear.
   - **Por cualquier camino,** no se guardan el estado ni la referencia de MP (`mpStatus`, `mpExternalReference`), aunque las columnas existen y la tienda online sí las llena.
4. **"Transferencia al alias de MP"** (`mpPaymentMode = 'transfer'`). El cajero confirma a mano que el cliente transfirió. No hay número ni verificación posible, y en el detalle se ve igual que un pago con QR verificado (pregunta 1).

### Lo que está bien
- **La tienda online** recibe los pagos de MP por el webhook, que consulta el pago en MP con las credenciales de la tienda antes de marcarlo.
- **El `mpPaymentId` es único** en la base: un mismo pago real no puede cerrar dos ventas.
- **El reembolso por la API** ya funciona para los pagos que tienen `mpPaymentId`.

---

## Qué se hace

### A. El servidor verifica cada pago con QR antes de crear la venta
Servicio nuevo `verifyPosMpPaymentsService(storeId, payments)`. Se llama en `createOrderTransaction` **antes de la transacción**, porque consulta a MP por la red. Para cada renglón `MERCADOPAGO` con `mpPaymentId`:
1. **Consulta el pago en MP con las credenciales de la tienda.** Si es de otra cuenta, MP no lo devuelve.
2. **Exige:**
   - `status === 'approved'`;
   - `transaction_amount` igual al monto del renglón, al centavo;
   - que el `external_reference` sea uno generado por el POS de esa tienda (punto C).
3. **Si algo no cumple,** rechaza con `MP_PAYMENT_NOT_VERIFIED` y el motivo: "no aprobado", "monto distinto", "no es de esta tienda". El mensaje es en español, como los demás errores del cobro.
4. **Si MP no responde,** rechaza con "No se pudo verificar el pago de Mercado Pago, reintentá". Nunca se da por bueno sin verificar.
5. **Ventas sin conexión:** se verifica al subirlas. Si no se puede verificar, la venta se acepta igual y queda el aviso `MP_NOT_VERIFIED` en la orden, porque la mercadería ya salió. Es la misma regla que el resto de las ventas sin conexión.

### B. El pago guarda sus datos de MP
Con lo que devolvió la verificación, el pago se crea con:
- `mpPaymentId`, `mpStatus`, `mpStatusDetail` y `mpExternalReference`;
- `mpPreferenceId`, del QR que lo cobró;
- `provider = MERCADOPAGO`.

Así queda igual que un pago de la tienda online: se puede reembolsar por la API y el webhook lo encuentra.

**El camino alternativo de la espera** (`checkPosMpPaymentAction`) devuelve también el `mpPaymentId`: lo saca de los pagos aprobados de la merchant order. Sin número, no se habilita "Cobrar".

### C. El QR vence de verdad
- **La preferencia se crea con `expires: true` y `expiration_date_to`** = ahora + la duración de la pregunta 2. La espera de la pantalla dura lo mismo. Así, cuando la pantalla dice "venció", MP ya no acepta el pago.
- **Al generar un QR nuevo** (cambió el monto) **o al cerrar el cobro sin pagar,** el QR anterior se vence enseguida: su `expiration_date_to` pasa a ser ahora (acción `expirePosMpQrAction`).
- **El `external_reference` lleva un prefijo propio,** `pos:{storeId}:{nanoid}`. Así el punto A puede comprobar que el pago salió de un QR de esa tienda, y el webhook puede reconocerlo (pregunta 3).

### D. Transferencia al alias de MP
Según la pregunta 1.

### E. Tests (antes que el código)
**Unitarios** (con el cliente de MP simulado; solo se reemplaza el módulo de MP, nunca Prisma, para no repetir la contaminación de mocks):
- `verifyPosMpPaymentsService`:
  - aprobado y monto exacto: pasa;
  - pendiente: rechaza;
  - monto distinto: rechaza;
  - `external_reference` de otra tienda o sin el prefijo: rechaza;
  - MP no responde: rechaza;
  - sin conexión: aviso en lugar de rechazo.
- La espera devuelve el `mpPaymentId` también por el camino de la merchant order.
- La preferencia se crea con `expires` y con el prefijo.

**Integración:**
- venta del POS con un MP verificado (verificador simulado): el pago queda con `mpStatus`, `mpExternalReference` y `mpPreferenceId`;
- con un MP no verificado: no se crea la venta.

---

## Archivos

| Archivo | Cambio |
|---|---|
| `features/marketplace/services/verify-pos-mp-payments.service.ts` (nuevo) | verificación |
| `features/marketplace/actions/generate-pos-mp-qr.action.ts` | `expires`, prefijo del `external_reference` |
| `features/marketplace/actions/expire-pos-mp-qr.action.ts` (nuevo) | vencer el QR anterior |
| `features/marketplace/actions/check-pos-mp-payment.action.ts` | `mpPaymentId` también por la merchant order |
| `features/marketplace/components/mp-dynamic-qr-block.tsx`, `constants/pos-qr.constants.ts` | misma duración que el QR, vencer al regenerar o cerrar |
| `features/sales/services/create-order-transaction.service.ts`, `data/add-order-payment.data.ts`, `types/*` | llamar a la verificación y guardar los datos de MP |
| `features/sales/constants/messages.ts`, `messages/*.json` | errores y avisos |

**Sin cambios de base de datos:** las columnas de MP ya existen en `OrderPayment`.

## Fuera de este punto
- **La tienda online:** ya verifica por el webhook. Un control extra que se podría sumar: comparar `transaction_amount` con el monto del pago pendiente. Hoy la preferencia la arma el servidor con el total, así que no hay forma de pagar otro monto.
- **"Cambiar método" a Mercado Pago** (punto 13): sigue permitido como corrección de registro, sin número. Se ve como "sin verificar" si se elige (b) en la pregunta 1.
- **Notificaciones generales** de pagos o contracargos de MP: ya existen para la tienda.

---

## Decisiones (2026-10-28)

- **Pregunta 2:** el QR dura 10 minutos y la pantalla espera lo mismo.
- **Pregunta 1 — probado (2026-10-28): las transferencias al alias SÍ aparecen** en `/v1/payments/search` con el token de la tienda. Se vio en la tabla de "Últimos cobros" de Configuración → Pagos → Cuenta de MP:
  - una transferencia de $1 desde otra cuenta de MP sale como "Dinero en cuenta" (`account_money`), aprobada, con el email de quien pagó;
  - las transferencias desde un banco salen como "Transferencia" (`bank_transfer`).

  **Propuesta:** en el cobro con "MP por alias", el POS muestra **"Transferencias recibidas"**, que se actualiza cada pocos segundos.
  - **Qué entra en la lista:** pagos aprobados desde que se abrió el cobro, **sin `external_reference`** (eso deja afuera los QR y la tienda online, que siempre la llevan) y que **no estén usados en otra venta** (su `mpPaymentId` no está en la base).
  - **Qué muestra cada fila:** monto, hora, quién pagó y tipo.
  - **Al tocar una,** el renglón toma ese monto y ese `mpPaymentId`, y el servidor la verifica igual que un QR (aprobada, de la tienda y no usada).
  - **Si el cajero no encuentra la transferencia,** puede seguir con "sin verificar" (opción a): la decisión final es suya, pero ve lo que entró sin abrir la app de MP.
  - **La lista no distingue una transferencia de "otro ingreso"** a la cuenta (por ejemplo, un cobro hecho por fuera de la app). Por eso es el cajero quien elige.
- **Pregunta 3:** en revisión, para ver cómo afecta el flujo de la venta.

### Prueba previa para la pregunta 1
La documentación pública de MP no dice si una transferencia que entra al alias o CVU de la cuenta aparece en la búsqueda de pagos (`/v1/payments/search`) consultada con el token de la tienda. Se prueba con la cuenta real de MP de una tienda de prueba:
1. transferir $1 al alias, desde otra cuenta de MP y desde un banco;
2. consultar `/v1/payments/search` ordenado por fecha, con el token de la tienda;
3. ver si aparece, con qué `operation_type` y `payment_type_id`, monto, fecha y datos de quien pagó.

**Se puede hacer sin código:** la app ya consulta exactamente ese listado en dos lugares, con el token de la tienda (`getMpRecentPaymentsService`: `/v1/payments/search` ordenado por fecha, los últimos 20):
- Configuración → Pagos → Cuenta de MP: tabla "Pagos recientes" (`mp-recent-payments-table.tsx`);
- el drawer de "Últimas ventas" del POS: sección de pagos de MP (`getPosMpRecentPaymentsAction`).

Alcanza con transferir $1 al alias y refrescar cualquiera de las dos pantallas.

**Ya existe y se puede reusar:** el servicio de búsqueda (le faltan el `operation_type`, el nombre de quien pagó y un filtro por fecha) y el patrón de lista del drawer. Ojo: la acción del drawer exige ser dueño, así que un empleado no ve la sección (mismo tipo de falla que el punto 13). Habría que abrirla con el permiso de vender.

**Si aparece:** el POS puede mostrar "Transferencias recibidas" casi en tiempo real. El cajero elige la que corresponde, y queda verificada igual que un QR. **Si no aparece:** queda la opción (a).


**1. Mercado Pago por transferencia al alias (sin QR).**
El cliente transfiere al alias de MP y el cajero confirma a mano. No hay número de operación, así que el servidor no puede verificar nada.
- **(a) Se permite igual, como una transferencia bancaria,** y el detalle del pago dice "Mercado Pago (alias) · sin verificar". El cajero es responsable de mirar el celular, como con una transferencia.
- **(b) Se permite, pero el cajero escribe el número de operación** que ve el cliente en su comprobante. El servidor lo verifica igual que un QR: aprobado, monto y cuenta. Es más seguro, pero suma un paso en la caja.
- **(c) Se saca:** con MP solo se cobra por QR.
- **Recomiendo (a) por ahora.** Es lo mismo que pasa con una transferencia bancaria, y deja a la vista que no está verificado. Si después hace falta más control, (b) se agrega sin cambiar nada más.

**2. ¿Cuánto dura un QR?**
Hoy la pantalla espera 5 minutos, pero MP lo deja pagar para siempre.
- **(a) 10 minutos,** y la pantalla espera lo mismo. Da tiempo a un cliente lento sin dejar QRs vivos de más.
- **(b) 5 minutos,** igual que la espera de hoy.
- **Recomiendo (a).**

**3. Un pago de QR que llega cuando ya nadie lo espera.**
Con el vencimiento esto casi no pasa, pero puede pasar justo en el límite: el cliente paga en el segundo 9:59 y el cajero ya cerró el cobro.
- **(a) El webhook lo detecta y avisa al dueño.** Un pago con el prefijo `pos:` que no corresponde a ninguna venta genera una notificación: "Entró un pago de Mercado Pago de $X sin venta asociada". Usa el sistema de notificaciones que ya existe.
- **(b) No se hace nada.** El dueño lo ve en su cuenta de MP.
- **Recomiendo (a).** Es chico, y es la única forma de que no quede plata sin explicar.
- **Decidido (2026-11-01) e implementado (2026-11-04):** opción (a), hecha en la conciliación programada (`reconcile-mp-payments`), no en el webhook. Ver `agent-os/audits/sales-c3-orphan-pos-payment-notice.md`.

---

## Implementado (2026-10-28)

### A + B — El servidor verifica cada pago antes de crear la venta
`verifyPosMpPaymentsService(storeId, payments, offline)` (nuevo, `features/marketplace/services/verify-pos-mp-payments.service.ts`). Se llama en `createOrderTransaction` **antes** de `prisma.$transaction` (consulta a MP por la red). Por cada renglón `MERCADOPAGO` con `mpPaymentId`:
- consulta el pago en MP con el token de la tienda (`Payment.get`);
- exige aprobado, monto exacto (±0.005) y `external_reference` ausente (transferencia elegida de la lista) o con el prefijo `pos:{storeId}:` de esta tienda;
- rechaza también si el `mpPaymentId` ya está en otra `OrderPayment` (antes esto dependía de que la base chocara con la clave única; ahora el motivo es claro: `MP_PAYMENT_ALREADY_USED`);
- si no cumple: **online** rechaza con un mensaje por motivo (`MP_PAYMENT_NOT_APPROVED`, `MP_PAYMENT_AMOUNT_MISMATCH`, `MP_PAYMENT_WRONG_STORE`, `MP_PAYMENT_ALREADY_USED`, `MP_PAYMENT_VERIFICATION_UNAVAILABLE` si MP no responde o la tienda no está conectada); **offline** no rechaza — guarda el aviso `MP_NOT_VERIFIED` (con el motivo) en `warnings` y el `mpPaymentId` no se guarda (evita chocar con la clave única si era uno real reusado).
- Lo verificado (`mpStatus`, `mpStatusDetail`, `mpExternalReference`) se mezcla en el pago antes de `addOrderPaymentData`, que ahora también guarda `mpPreferenceId` (viaja desde la pantalla, que lo tiene en memoria desde el QR) y pone `provider = MERCADOPAGO` en **todo** pago con `method = MERCADOPAGO`, con o sin número — así el detalle siempre puede mostrar "Mercado Pago" y, si falta `mpStatus`, "sin verificar" (`payment-card-row.tsx`).

### C — El QR vence de verdad
Ya estaba (sesión anterior): la preferencia se crea con `expires` + `expiration_date_to` = ahora + `MP_QR_TTL_MS` (10 min), y el `external_reference` lleva el prefijo `pos:{storeId}:`. Esta sesión agregó:
- `expirePosMpQrAction` (nuevo, `features/marketplace/actions/expire-pos-mp-qr.action.ts`): pone `expiration_date_to = ahora` en la preferencia. Mejor esfuerzo — si falla (tienda desconectada, MP no responde) no se le muestra nada al cajero, porque la preferencia igual vence sola y la venta se verifica igual.
- `mp-dynamic-qr-block.tsx` la llama al generar un QR nuevo (cambió el monto, refrescar) y al desmontarse sin haber cobrado (cerrar el cobro, cambiar de método).
- El `mpPreferenceId` del QR que cobró viaja: `onQrPaid` ahora manda también el `preferenceId` → `pos-checkout-form-content.tsx` lo guarda en el renglón → `mapCheckoutFormToOrderInput`/`mapFormStateToActionInput` lo suman al payload → `addOrderPaymentData` lo persiste.

### D — "Transferencias recibidas" (pregunta 1, con la variante (a) de respaldo)
- `getPosMpTransferCandidatesService` (nuevo): busca pagos aprobados de la cuenta de la tienda, sin `external_reference`, que no estén en otra `OrderPayment`, desde que se abrió el cobro.
- `getPosMpTransferCandidatesAction` (nuevo): a diferencia del drawer de "Últimas ventas" (solo dueño), este exige `can_create_orders` — cualquier empleado que puede vender la ve.
- `MpTransferCandidatesList` (nuevo componente): se actualiza cada 5 s en la pestaña "Alias / Transferencia" del cobro con MP. Al tocar una fila, el renglón toma su monto y `mpPaymentId`, y el servidor la verifica igual que un QR.
- Si el cajero no encuentra la transferencia, puede cobrar igual sin tocar ninguna fila: queda "sin verificar" (opción (a) de la pregunta 1), con la etiqueta en el detalle del pago.

### E — Tests
- Unitarios con el cliente de MP simulado (nunca Prisma): `__tests__/features/marketplace/services/verify-pos-mp-payments.service.test.ts` (12 casos — aprobado, pendiente, monto distinto, referencia de otra tienda, sin referencia, ya usado, MP no responde, sin conexión en cada caso, sin `mpPaymentId`) y el fix al test existente de `checkPosMpPaymentAction` (ahora exige `mpPaymentId` también por el camino de la merchant order).
- Integración contra la base de dev real (mismo patrón que `payment-surcharges.test.ts`, solo se reemplaza `mercadopago`): `__tests__/features/sales/mp-payment-verification.integration.test.ts`. Cubre pago verificado (guarda todos los campos de MP), inventado, pendiente, monto distinto, otra tienda, transferencia sin referencia, sin número (decisión 1.a), y aviso sin conexión. **Un caso quedó afuera** ("reusar un `mpPaymentId` ya usado") porque dos llamadas reales a `createPosOrderService` en el mismo test traban un bug de Bun + Prisma 7 ajeno a esta feature (confirmado con pagos en efectivo, sin nada de MP de por medio: una consulta justo después de una `$transaction` fallida/revertida se cuelga para siempre; en `pg_stat_activity` no hay ninguna sesión ni lock real). Ese caso queda cubierto por el unitario.

### Archivos
| Archivo | Cambio |
|---|---|
| `features/marketplace/services/verify-pos-mp-payments.service.ts` (nuevo) | verificación |
| `features/marketplace/services/get-pos-mp-transfer-candidates.service.ts` (nuevo) | lista de transferencias |
| `features/marketplace/actions/expire-pos-mp-qr.action.ts` (nuevo) | vencer el QR anterior |
| `features/marketplace/actions/get-pos-mp-transfer-candidates.action.ts` (nuevo) | acción con permiso de vender |
| `features/marketplace/components/mp-transfer-candidates-list.tsx` (nuevo) | UI de "Transferencias recibidas" |
| `features/marketplace/actions/generate-pos-mp-qr.action.ts`, `constants/pos-qr.constants.ts` | `expires`, prefijo (sesión anterior) |
| `features/marketplace/actions/check-pos-mp-payment.action.ts` | `mpPaymentId` también por merchant order (sesión anterior) |
| `features/marketplace/components/mp-dynamic-qr-block.tsx` | vencer al regenerar/cerrar, mandar `mpPreferenceId` |
| `features/marketplace/types/marketplace.types.ts`, `types/components.ts` | tipos nuevos |
| `features/sales/services/create-order-transaction.service.ts` | llama a la verificación antes de la transacción |
| `features/sales/data/add-order-payment.data.ts` | guarda `mpStatus`/`mpStatusDetail`/`mpExternalReference`/`mpPreferenceId`, `provider` para todo MP |
| `features/sales/types/order-creation.types.ts`, `types/pos-order-rules.types.ts`, `types/checkout-form.types.ts`, `schemas/order-creation.schema.ts` | `mpPreferenceId` en el payload, nuevo warning `MP_NOT_VERIFIED` |
| `features/sales/utils/describe-offline-warnings.ts`, `utils/map-checkout-form-to-order-input.ts` | idem |
| `features/sales/components/checkout-form/steps/checkout-single-step.tsx`, `pos-checkout-form-content.tsx` | pestaña de transferencias, `mpPreferenceId` |
| `features/sales/components/order-detail/payment-card-row.tsx` | etiqueta "sin verificar" |
| `features/sales/constants/messages.ts`, `messages/es.json`, `messages/en.json` | mensajes nuevos |

### Pendiente real
- **Pregunta 3** (aviso del webhook por un pago `pos:` sin venta asociada): decidida e implementada (2026-11-04) en la conciliación, no en el webhook — ver `agent-os/audits/sales-c3-orphan-pos-payment-notice.md`.
- **Punto 1(b)** (cajero escribe el número de operación a mano): no hace falta, (a) + "Transferencias recibidas" ya cubre el caso con más contexto que un número tipeado.
- El bug de Bun + Prisma 7 en `afterAll` después de una transacción revertida (ver "Tests" arriba) no es de esta feature — vale la pena investigarlo aparte si se repite en otros tests nuevos.
