# Tienda online · Producto con vencimiento (pide confirmar vencidas)

Ver `README.md` de esta carpeta para los ejes, la leyenda de tags y la preparación de datos.

**Preparación:** Producto con vencimiento, con el único stock disponible en un lote vencido. A diferencia del POS, la tienda **no** pide confirmar nada: según 11.11 de `pos-manual-test-plan.md`, lo vencido simplemente no se puede comprar ("Sin vencidas ni reclamos... no deja pedir 6" cuando faltan buenas). Estas filas valen solo si antes de probarlas queda al menos 1 unidad buena en algún lote no vencido; si no queda ninguna, el producto aparece "Sin stock" y el checkout no se puede completar.

No hay eje de Conexión (la tienda no tiene cola offline) ni de Seña (el checkout de la tienda es por el total o queda pendiente).

---

## Pagado ahora

*Único caso: el comprador elige Mercado Pago y termina de pagar en el checkout.*

| # | Medio de pago | Entrega | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| PA.1 | Mercado Pago (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja (ver BLOQUE2-R.3) |  |
| PA.2 | Mercado Pago (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja (ver BLOQUE2-R.3) · + promo |  |
| PA.3 | Mercado Pago (sin recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. |  |
| PA.4 | Mercado Pago (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + promo |  |
| PA.5 | Mercado Pago (sin recargo) | Envío | Sin promoción | Pagada · envío |  |
| PA.6 | Mercado Pago (sin recargo) | Envío | Con una promoción activa | Pagada · envío · + promo |  |
| PA.7 | Mercado Pago (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · + recargo (ver 14.12) |  |
| PA.8 | Mercado Pago (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + recargo (ver 14.12) · + promo |  |
| PA.9 | Mercado Pago (con recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · + recargo (ver 14.12) |  |
| PA.10 | Mercado Pago (con recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + recargo (ver 14.12) · + promo |  |
| PA.11 | Mercado Pago (con recargo) | Envío | Sin promoción | Pagada · envío · + recargo (ver 14.12) |  |
| PA.12 | Mercado Pago (con recargo) | Envío | Con una promoción activa | Pagada · envío · + recargo (ver 14.12) · + promo |  |

---

## Pendiente de pago

*Cualquier otro medio, o Mercado Pago sin terminar de pagar. El total — con recargo, si corresponde — ya queda fijado en el pedido aunque todavía no se haya cobrado nada.*

| # | Medio de pago | Entrega | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| PND.1 | Efectivo | Retiro en la sucursal de la caja | Sin promoción | pendiente · retiro caja |  |
| PND.2 | Efectivo | Retiro en la sucursal de la caja | Con una promoción activa | pendiente · retiro caja · + promo |  |
| PND.3 | Efectivo | Retiro en otra sucursal | Sin promoción | pendiente · retiro otra suc. |  |
| PND.4 | Efectivo | Retiro en otra sucursal | Con una promoción activa | pendiente · retiro otra suc. · + promo |  |
| PND.5 | Efectivo | Envío | Sin promoción | pendiente · envío |  |
| PND.6 | Efectivo | Envío | Con una promoción activa | pendiente · envío · + promo |  |
| PND.7 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | pendiente · retiro caja |  |
| PND.8 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | pendiente · retiro caja · + promo |  |
| PND.9 | Tarjeta (sin recargo) | Retiro en otra sucursal | Sin promoción | pendiente · retiro otra suc. |  |
| PND.10 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con una promoción activa | pendiente · retiro otra suc. · + promo |  |
| PND.11 | Tarjeta (sin recargo) | Envío | Sin promoción | pendiente · envío |  |
| PND.12 | Tarjeta (sin recargo) | Envío | Con una promoción activa | pendiente · envío · + promo |  |
| PND.13 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Sin promoción | pendiente · retiro caja · + recargo (ver 14.10) |  |
| PND.14 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | pendiente · retiro caja · + recargo (ver 14.10) · + promo |  |
| PND.15 | Tarjeta (con recargo) | Retiro en otra sucursal | Sin promoción | pendiente · retiro otra suc. · + recargo (ver 14.10) |  |
| PND.16 | Tarjeta (con recargo) | Retiro en otra sucursal | Con una promoción activa | pendiente · retiro otra suc. · + recargo (ver 14.10) · + promo |  |
| PND.17 | Tarjeta (con recargo) | Envío | Sin promoción | pendiente · envío · + recargo (ver 14.10) |  |
| PND.18 | Tarjeta (con recargo) | Envío | Con una promoción activa | pendiente · envío · + recargo (ver 14.10) · + promo |  |
| PND.19 | Transferencia | Retiro en la sucursal de la caja | Sin promoción | pendiente · retiro caja (ver 6.13) |  |
| PND.20 | Transferencia | Retiro en la sucursal de la caja | Con una promoción activa | pendiente · retiro caja (ver 6.13) · + promo |  |
| PND.21 | Transferencia | Retiro en otra sucursal | Sin promoción | pendiente · retiro otra suc. |  |
| PND.22 | Transferencia | Retiro en otra sucursal | Con una promoción activa | pendiente · retiro otra suc. · + promo |  |
| PND.23 | Transferencia | Envío | Sin promoción | pendiente · envío |  |
| PND.24 | Transferencia | Envío | Con una promoción activa | pendiente · envío · + promo |  |
| PND.25 | Mercado Pago (sin recargo, sin completar) | Retiro en la sucursal de la caja | Sin promoción | pendiente · retiro caja (ver BLOQUE2-R.4) |  |
| PND.26 | Mercado Pago (sin recargo, sin completar) | Retiro en la sucursal de la caja | Con una promoción activa | pendiente · retiro caja (ver BLOQUE2-R.4) · + promo |  |
| PND.27 | Mercado Pago (sin recargo, sin completar) | Retiro en otra sucursal | Sin promoción | pendiente · retiro otra suc. |  |
| PND.28 | Mercado Pago (sin recargo, sin completar) | Retiro en otra sucursal | Con una promoción activa | pendiente · retiro otra suc. · + promo |  |
| PND.29 | Mercado Pago (sin recargo, sin completar) | Envío | Sin promoción | pendiente · envío |  |
| PND.30 | Mercado Pago (sin recargo, sin completar) | Envío | Con una promoción activa | pendiente · envío · + promo |  |
| PND.31 | Mercado Pago (con recargo, sin completar) | Retiro en la sucursal de la caja | Sin promoción | pendiente · retiro caja · + recargo |  |
| PND.32 | Mercado Pago (con recargo, sin completar) | Retiro en la sucursal de la caja | Con una promoción activa | pendiente · retiro caja · + recargo · + promo |  |
| PND.33 | Mercado Pago (con recargo, sin completar) | Retiro en otra sucursal | Sin promoción | pendiente · retiro otra suc. · + recargo |  |
| PND.34 | Mercado Pago (con recargo, sin completar) | Retiro en otra sucursal | Con una promoción activa | pendiente · retiro otra suc. · + recargo · + promo |  |
| PND.35 | Mercado Pago (con recargo, sin completar) | Envío | Sin promoción | pendiente · envío · + recargo |  |
| PND.36 | Mercado Pago (con recargo, sin completar) | Envío | Con una promoción activa | pendiente · envío · + recargo · + promo |  |
