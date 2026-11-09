# Métodos de pago propios y cuenta corriente de clientes (análisis, diferido)

Análisis hecho el 2026-10-24 sobre `dev` v0.104.17. **No hay código cambiado.** Queda diferido hasta terminar el plan de componentes globales (3e, 3f y siguientes). Se anota ahora para no perder el hilo.

## 1. Cómo está hoy (verificado en el código)

### Método propio
- Es una fila `BranchPaymentMethod` con `method = OTHER`, un `customKey` (cuid) y un `label`. La clave única es `[branchId, method, customKey]`, así que puede haber varios por sucursal.
- Se configura con nombre, recargo (% o $), nota interna y qué mostrar en el POS. **No tiene datos de cobro** (alias, CBU, link): esos campos solo existen para Transferencia y MercadoPago.
- Al guardar, `update-branch-payment-methods.data.ts` borra todos los métodos de la sucursal y los vuelve a crear.

### Qué pasa con una venta
- `OrderPayment` guarda `method`, `provider`, `status`, `amount` y un `metadata Json?`. **No guarda `customKey` ni el nombre.**
- `resolvePaymentMethods` (POS) devuelve `m.method`: los métodos propios llegan como varios `OTHER` iguales. Una venta queda registrada como "Otro", y un reporte no distingue Ualá de un cheque.
- La tienda pública sí usa `customKey` y el nombre (`features/storefront`), pero está fuera de este análisis.

### Cuenta corriente / fiado
- Existe `ACCOUNT` en `OrderPaymentMethod` ("Cuenta corriente — cargo a cuenta del cliente") y un interruptor `fiadoEnabled` en Configuración → Pagos. Si está apagado, el POS oculta `ACCOUNT`.
- **No existe saldo, ni cliente persistente, ni libro de movimientos.** Hoy `ACCOUNT` solo marca el pago.
- `Order` ya tiene `customerUserId`, `customerName`, `customerEmail`, `customerPhone` (copia del dato al crear la orden) y `storeCustomerId` con el comentario "FK futura a StoreCustomer (cuenta corriente)". El modelo `StoreCustomer` no existe.
- Hay flujo de reclamar y desreclamar órdenes. La spec de ese flujo dejó fuera "StoreCustomer model integration" (`agent-os/specs/2026-08-31-claim-flow-ux-security/spec.md`).

## 2. Parte A: que el método propio sirva de algo

| Opción | Qué hace | Costo | Nota |
|---|---|---|---|
| A1 | Guardar `customKey` y nombre en `OrderPayment.metadata` | Sin migración | El JSON es difícil de filtrar y agrupar en reportes |
| **A2 (recomendada)** | Dos columnas nuevas, opcionales, en `OrderPayment`: `methodKey` y `methodLabel` | Migración aditiva, sin relleno de datos viejos | Permite agrupar y filtrar. El nombre queda como copia: si se borra el método propio, los pagos viejos conservan el nombre |
| A3 | Tabla propia de métodos por tienda y referencia desde cada pago | Alto | Sobreingeniería para este uso |

Con A2, el POS mostraría cada método propio por su nombre, el detalle de la orden lo mostraría, y el filtro de órdenes podría filtrar por método.

Pendiente de verificar al implementarlo: si el recargo de un método propio se aplica hoy en el POS. *Respondido (2026-11-08): no se aplicaba.*

> ✅ **Hecho (2026-11-08), opción A2:** `OrderPayment.customKey` y `OrderPayment.methodLabel` (nombres distintos a los de la tabla: `customKey` es la misma clave que `BranchPaymentMethod.customKey`). El POS muestra cada método propio por su nombre y cobra su recargo; el detalle, el ticket y el seguimiento muestran el nombre. El filtro de órdenes por método no se hizo. Plan: [`sales-bajo-custom-method-surcharge.md`](sales-bajo-custom-method-surcharge.md).

## 3. Parte B: cuenta corriente de clientes

### Modelo propuesto
- **`StoreCustomer`** (por tienda): `id`, `storeId`, `name`, `email?`, `phone?`, `userId?` (cuenta de Lanzate, con `onDelete: SetNull`), `creditLimit?` (vacío = el tope por defecto de la tienda), `notes?`, `deletedAt?`. Único por `[storeId, userId]`.
- **Libro de movimientos** (`CustomerAccountEntry`): `storeCustomerId`, `orderId?`, `type` (`CHARGE`, `PAYMENT`, `ADJUSTMENT`), `amount`, `note?`, `createdByUserId`, `createdAt`. Solo se agrega, nunca se edita. El saldo es la suma de los movimientos (con un campo `balance` guardado y actualizado en la misma transacción si hace falta velocidad).
- **Venta a cuenta:** pagar con `ACCOUNT` crea un `CHARGE` y deja la orden en `UNPAID` o `PARTIALLY_PAID`. Un cobro posterior crea un `OrderPayment` sobre la orden y un `PAYMENT` en el libro.
- Las órdenes siguen guardando nombre, email y teléfono propios. Si alguien borra su cuenta de Lanzate, `userId` pasa a vacío, pero el cliente y las órdenes conservan el contacto para reclamos.

### Dónde vive en la interfaz
- **Sección "Clientes"** (ruta nueva): lista con saldo, filtro "con deuda", y detalle del cliente (órdenes, movimientos, registrar un cobro). Hace falta una entidad cliente para tener saldo consolidado.
- **Órdenes:** filtro "A cuenta" y columna de cliente. Es la alternativa barata, pero solo no da saldo por persona.
- **Recomendación:** las dos cosas. La sección Clientes es necesaria para el saldo, y el filtro en órdenes es el atajo.

### Selector de cliente en el POS
- Autocompletar entre los clientes cargados **y** los nombres que ya aparecen en órdenes anteriores (`customerName`), con un clic para convertir uno en cliente.
- Migración de datos: crear `StoreCustomer` a partir de las órdenes existentes, sin duplicar por email o teléfono.

### Vincular con la cuenta de Lanzate
- Por email coincidente o por invitación (con consentimiento del cliente). Al vincular, las órdenes del cliente se asocian a su cuenta y puede ver su saldo en "Mis pedidos". Eso es el aporte de engagement.
- Si elimina su cuenta: se desvincula, y el cliente y las órdenes conservan nombre, email y teléfono. **Hay que cruzarlo con el plan de anonimización** (`feature/gdpr-anonymization`, `cleanup_user_references()`): el email y el teléfono son datos personales y se necesita una base legal y un plazo de retención.

### Límite de crédito
Hay dos lecturas, y pueden convivir:
1. **Por cliente:** `creditLimit` en cada cliente, con un tope por defecto de la tienda.
2. **Por empleado:** cuánto fiado puede autorizar cada empleado en una venta, como un permiso con tope.

Decisiones: bloquear o solo avisar (recomendado avisar y exigir un permiso para sobrepasar). La comprobación va dentro de la transacción de crear la orden, con bloqueo del cliente, para que dos ventas simultáneas no pasen el tope.

### Riesgos
- **Dinero:** todo en `Decimal`, una sola moneda (ARS), y una devolución de una orden fiada tiene que generar un ajuste en el libro.
- **Concurrencia:** dos ventas al mismo tiempo contra el mismo cliente.
- **POS sin conexión:** hay `clientReferenceId` para evitar duplicados, pero un fiado sin conexión puede pasarse del límite.
- **Permisos:** hace falta uno nuevo (ver y gestionar cuentas corrientes).
- **Auditoría:** quién autorizó cada movimiento.

## 4. Etapas sugeridas
1. ✅ **A2:** nombre del método propio en cada pago (migración chica). Hecho el 2026-11-08.
2. **Clientes sin saldo:** `StoreCustomer`, selector en el POS y lista de clientes. Migración desde órdenes.
3. **Libro y fiado:** movimientos, cobros, saldo, filtro "A cuenta" en órdenes.
4. **Vínculo con la cuenta de Lanzate** y vista del cliente en "Mis pedidos".
5. **Límites de crédito** (por cliente y por empleado).

## 5. Preguntas abiertas
- ¿El cobro de una deuda se aplica a la orden más vieja primero, a una orden elegida, o a un saldo general?
- ¿Se permite fiado a clientes sin cuenta de Lanzate (solo nombre y teléfono)?
- ¿Intereses sobre la deuda? Sería un `ADJUSTMENT` automático y cambia el modelo. Recomendado dejarlo fuera de la primera versión.
- ¿Plazo de retención del contacto del cliente cuando se elimina la cuenta?
- ¿Un método propio con recargo debe sumar el recargo al total en el POS?
