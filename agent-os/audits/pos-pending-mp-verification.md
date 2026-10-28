# Pendiente — Verificar los pagos de Mercado Pago del POS

Guía general: `agent-os/audits/pos-money-integrity-plan.md` (pendientes sueltos, "Mercado Pago") · Estado: **planificado (2026-10-28), esperando respuestas**.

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
- **Pregunta 1:** en revisión. Antes de decidir hay que probar si la API de MP muestra las transferencias que entran al alias (ver "Prueba previa para la pregunta 1").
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
