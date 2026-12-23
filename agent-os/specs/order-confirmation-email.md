# Spec: Mail de confirmación de pedido al comprador

**Rama**: `feature/order-confirmation-email`
**Base**: `dev` (v0.111.1)
**Estado**: En implementación (decisiones aprobadas el 25/11/2026)

---

## Contexto

Cuando alguien compra en la tienda pública, hoy solo ve la página de seguimiento. **No recibe ningún mail del pedido** (solo el de descarga digital y el de reserva vencida). Un comprador invitado que cierra la pestaña pierde el enlace y no tiene cómo volver a su pedido ni cómo reclamar. El documento `agent-os/legal/05` (C.1.2) también pedía este mail para llevar el enlace de arrepentimiento.

## Decisiones aprobadas

| Decisión | Elección |
|---|---|
| ¿Cuándo se envía? | **Una sola vez, al crear el pedido online** (invitado o con cuenta), sin esperar el pago. El mail ya muestra el estado de pago. El mail de "pago recibido" queda para después. |
| ¿A quién? | Solo al comprador, al email que puso. Sin email, no se envía y no falla nada. Al dueño ya le llega la campanita. |
| ¿Qué lleva? | Número de pedido, productos y total, estado y forma de pago (con los datos para transferir si corresponde), cómo retira o recibe, contacto de la sucursal, botón "Ver mi pedido" y enlace al botón de arrepentimiento con el pedido cargado. |
| Pedido sin pagar | Lo dice claro y avisa hasta cuándo se reserva (si vence, se cancela y los productos vuelven a la venta). Con Mercado Pago, el botón lleva a la página del pedido, que ofrece "Pagar con Mercado Pago". |
| Tono | Voseo, como los demás mails a compradores; el texto se revisa al final con Arturo. |

## Cómo se arma

1. Los dos puntos donde se crea un pedido online (`createStorefrontOrderAction` con sesión y `createGuestStorefrontOrderAction`) llaman, justo después del aviso a la tienda y solo si el pedido no es una repetición (`replayed`), a `sendOrderConfirmationEmailService(orderId)`.
2. El servicio **reutiliza `getStorefrontOrderTrackingData`**: es la misma información que ve el comprador en la página de seguimiento, así el mail y la página no pueden contradecirse. Suma una consulta mínima (email, nombre y tienda).
3. Una función pura (`buildOrderConfirmationEmailProps`) convierte eso en el contenido del mail (importes y fechas ya formateados, qué bloque de pago corresponde).
4. El servicio **nunca lanza**: el pedido ya está creado; si el mail falla, solo se registra el error.

## Fuera de alcance

Mail de "pago recibido", mail al cambiar el estado del pedido, reenvío desde el panel de la tienda.

## Pruebas a mano

**Hechas en desarrollo (26/11/2026):** compra de invitado (#0030) y con cuenta (#0031) con pago en efectivo al retirar: llegó un solo mail por pedido, con productos, totales, forma de pago, cómo retira, botón "Ver mi pedido" y enlace de arrepentimiento. La página de seguimiento y "Mis pedidos" muestran los mismos datos.

**Pendiente de probar en producción** (ahí está la prueba real de Mercado Pago, y los enlaces del mail apuntan al dominio de producción):
1. **Mercado Pago sin pagar:** el mail dice "Todavía falta el pago", el monto y hasta cuándo se reserva el pedido, y el botón "Ver mi pedido" lleva a la página que ofrece "Pagar con Mercado Pago".
2. **Mercado Pago pagado:** que el pedido que se paga enseguida diga "El pago ya está acreditado".
3. **Transferencia:** que aparezcan alias, CBU, banco y titular de la sucursal (necesita ese medio de pago cargado).
4. **Envío a domicilio:** la frase "Te lo enviamos desde la sucursal".
5. **Enlaces:** que "Ver mi pedido" abra la tienda en español, y que el enlace de arrepentimiento abra el formulario con el pedido cargado (necesita que `main` tenga el botón de arrepentimiento desplegado).
