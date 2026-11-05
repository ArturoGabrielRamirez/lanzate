# Tienda online · Producto con variantes

Ver `README.md` de esta carpeta para los ejes, la leyenda de tags y la preparación de datos.

**Preparación:** Producto con 2 variantes (Talle S y Talle M), $1.000 cada una, sin vencimiento, con stock en Centro y en Norte. La promo "de una sola variante" aplica siempre sobre Talle S (ver 10.13/10.14 de `pos-manual-test-plan.md`, "Tienda online").

No hay eje de Conexión (la tienda no tiene cola offline) ni de Seña (el checkout de la tienda es por el total o queda pendiente).

---

## Pagado ahora

*Único caso: el comprador elige Mercado Pago y termina de pagar en el checkout.*

| # | Medio de pago | Entrega | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| PA.1 | Mercado Pago (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja (ver BLOQUE2-R.3) |  |
| PA.2 | Mercado Pago (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja (ver BLOQUE2-R.3) · + promo |  |
| PA.3 | Mercado Pago (sin recargo) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Pagada · retiro caja (ver BLOQUE2-R.3) · + promo variante (ver 10.14) |  |
| PA.4 | Mercado Pago (sin recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. |  |
| PA.5 | Mercado Pago (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + promo |  |
| PA.6 | Mercado Pago (sin recargo) | Retiro en otra sucursal | Con promoción de una sola variante | Pagada · retiro otra suc. · + promo variante (ver 10.14) |  |
| PA.7 | Mercado Pago (sin recargo) | Envío | Sin promoción | Pagada · envío |  |
| PA.8 | Mercado Pago (sin recargo) | Envío | Con una promoción activa | Pagada · envío · + promo |  |
| PA.9 | Mercado Pago (sin recargo) | Envío | Con promoción de una sola variante | Pagada · envío · + promo variante (ver 10.14) |  |
| PA.10 | Mercado Pago (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · + recargo (ver 14.12) |  |
| PA.11 | Mercado Pago (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + recargo (ver 14.12) · + promo |  |
| PA.12 | Mercado Pago (con recargo) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Pagada · retiro caja · + recargo (ver 14.12) · + promo variante (ver 10.14) |  |
| PA.13 | Mercado Pago (con recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · + recargo (ver 14.12) |  |
| PA.14 | Mercado Pago (con recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + recargo (ver 14.12) · + promo |  |
| PA.15 | Mercado Pago (con recargo) | Retiro en otra sucursal | Con promoción de una sola variante | Pagada · retiro otra suc. · + recargo (ver 14.12) · + promo variante (ver 10.14) |  |
| PA.16 | Mercado Pago (con recargo) | Envío | Sin promoción | Pagada · envío · + recargo (ver 14.12) |  |
| PA.17 | Mercado Pago (con recargo) | Envío | Con una promoción activa | Pagada · envío · + recargo (ver 14.12) · + promo |  |
| PA.18 | Mercado Pago (con recargo) | Envío | Con promoción de una sola variante | Pagada · envío · + recargo (ver 14.12) · + promo variante (ver 10.14) |  |

---

## Pendiente de pago

*Cualquier otro medio, o Mercado Pago sin terminar de pagar. El total — con recargo, si corresponde — ya queda fijado en el pedido aunque todavía no se haya cobrado nada.*

| # | Medio de pago | Entrega | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| PND.1 | Efectivo | Retiro en la sucursal de la caja | Sin promoción | pendiente · retiro caja |  |
| PND.2 | Efectivo | Retiro en la sucursal de la caja | Con una promoción activa | pendiente · retiro caja · + promo |  |
| PND.3 | Efectivo | Retiro en la sucursal de la caja | Con promoción de una sola variante | pendiente · retiro caja · + promo variante |  |
| PND.4 | Efectivo | Retiro en otra sucursal | Sin promoción | pendiente · retiro otra suc. |  |
| PND.5 | Efectivo | Retiro en otra sucursal | Con una promoción activa | pendiente · retiro otra suc. · + promo |  |
| PND.6 | Efectivo | Retiro en otra sucursal | Con promoción de una sola variante | pendiente · retiro otra suc. · + promo variante |  |
| PND.7 | Efectivo | Envío | Sin promoción | pendiente · envío |  |
| PND.8 | Efectivo | Envío | Con una promoción activa | pendiente · envío · + promo |  |
| PND.9 | Efectivo | Envío | Con promoción de una sola variante | pendiente · envío · + promo variante |  |
| PND.10 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | pendiente · retiro caja |  |
| PND.11 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | pendiente · retiro caja · + promo |  |
| PND.12 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con promoción de una sola variante | pendiente · retiro caja · + promo variante |  |
| PND.13 | Tarjeta (sin recargo) | Retiro en otra sucursal | Sin promoción | pendiente · retiro otra suc. |  |
| PND.14 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con una promoción activa | pendiente · retiro otra suc. · + promo |  |
| PND.15 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con promoción de una sola variante | pendiente · retiro otra suc. · + promo variante |  |
| PND.16 | Tarjeta (sin recargo) | Envío | Sin promoción | pendiente · envío |  |
| PND.17 | Tarjeta (sin recargo) | Envío | Con una promoción activa | pendiente · envío · + promo |  |
| PND.18 | Tarjeta (sin recargo) | Envío | Con promoción de una sola variante | pendiente · envío · + promo variante |  |
| PND.19 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Sin promoción | pendiente · retiro caja · + recargo (ver 14.10) |  |
| PND.20 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | pendiente · retiro caja · + recargo (ver 14.10) · + promo |  |
| PND.21 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con promoción de una sola variante | pendiente · retiro caja · + recargo (ver 14.10) · + promo variante |  |
| PND.22 | Tarjeta (con recargo) | Retiro en otra sucursal | Sin promoción | pendiente · retiro otra suc. · + recargo (ver 14.10) |  |
| PND.23 | Tarjeta (con recargo) | Retiro en otra sucursal | Con una promoción activa | pendiente · retiro otra suc. · + recargo (ver 14.10) · + promo |  |
| PND.24 | Tarjeta (con recargo) | Retiro en otra sucursal | Con promoción de una sola variante | pendiente · retiro otra suc. · + recargo (ver 14.10) · + promo variante |  |
| PND.25 | Tarjeta (con recargo) | Envío | Sin promoción | pendiente · envío · + recargo (ver 14.10) |  |
| PND.26 | Tarjeta (con recargo) | Envío | Con una promoción activa | pendiente · envío · + recargo (ver 14.10) · + promo |  |
| PND.27 | Tarjeta (con recargo) | Envío | Con promoción de una sola variante | pendiente · envío · + recargo (ver 14.10) · + promo variante |  |
| PND.28 | Transferencia | Retiro en la sucursal de la caja | Sin promoción | pendiente · retiro caja (ver 6.13) |  |
| PND.29 | Transferencia | Retiro en la sucursal de la caja | Con una promoción activa | pendiente · retiro caja (ver 6.13) · + promo |  |
| PND.30 | Transferencia | Retiro en la sucursal de la caja | Con promoción de una sola variante | pendiente · retiro caja (ver 6.13) · + promo variante |  |
| PND.31 | Transferencia | Retiro en otra sucursal | Sin promoción | pendiente · retiro otra suc. |  |
| PND.32 | Transferencia | Retiro en otra sucursal | Con una promoción activa | pendiente · retiro otra suc. · + promo |  |
| PND.33 | Transferencia | Retiro en otra sucursal | Con promoción de una sola variante | pendiente · retiro otra suc. · + promo variante |  |
| PND.34 | Transferencia | Envío | Sin promoción | pendiente · envío |  |
| PND.35 | Transferencia | Envío | Con una promoción activa | pendiente · envío · + promo |  |
| PND.36 | Transferencia | Envío | Con promoción de una sola variante | pendiente · envío · + promo variante |  |
| PND.37 | Mercado Pago (sin recargo, sin completar) | Retiro en la sucursal de la caja | Sin promoción | pendiente · retiro caja (ver BLOQUE2-R.4) |  |
| PND.38 | Mercado Pago (sin recargo, sin completar) | Retiro en la sucursal de la caja | Con una promoción activa | pendiente · retiro caja (ver BLOQUE2-R.4) · + promo |  |
| PND.39 | Mercado Pago (sin recargo, sin completar) | Retiro en la sucursal de la caja | Con promoción de una sola variante | pendiente · retiro caja (ver BLOQUE2-R.4) · + promo variante |  |
| PND.40 | Mercado Pago (sin recargo, sin completar) | Retiro en otra sucursal | Sin promoción | pendiente · retiro otra suc. |  |
| PND.41 | Mercado Pago (sin recargo, sin completar) | Retiro en otra sucursal | Con una promoción activa | pendiente · retiro otra suc. · + promo |  |
| PND.42 | Mercado Pago (sin recargo, sin completar) | Retiro en otra sucursal | Con promoción de una sola variante | pendiente · retiro otra suc. · + promo variante |  |
| PND.43 | Mercado Pago (sin recargo, sin completar) | Envío | Sin promoción | pendiente · envío |  |
| PND.44 | Mercado Pago (sin recargo, sin completar) | Envío | Con una promoción activa | pendiente · envío · + promo |  |
| PND.45 | Mercado Pago (sin recargo, sin completar) | Envío | Con promoción de una sola variante | pendiente · envío · + promo variante |  |
| PND.46 | Mercado Pago (con recargo, sin completar) | Retiro en la sucursal de la caja | Sin promoción | pendiente · retiro caja · + recargo |  |
| PND.47 | Mercado Pago (con recargo, sin completar) | Retiro en la sucursal de la caja | Con una promoción activa | pendiente · retiro caja · + recargo · + promo |  |
| PND.48 | Mercado Pago (con recargo, sin completar) | Retiro en la sucursal de la caja | Con promoción de una sola variante | pendiente · retiro caja · + recargo · + promo variante |  |
| PND.49 | Mercado Pago (con recargo, sin completar) | Retiro en otra sucursal | Sin promoción | pendiente · retiro otra suc. · + recargo |  |
| PND.50 | Mercado Pago (con recargo, sin completar) | Retiro en otra sucursal | Con una promoción activa | pendiente · retiro otra suc. · + recargo · + promo |  |
| PND.51 | Mercado Pago (con recargo, sin completar) | Retiro en otra sucursal | Con promoción de una sola variante | pendiente · retiro otra suc. · + recargo · + promo variante |  |
| PND.52 | Mercado Pago (con recargo, sin completar) | Envío | Sin promoción | pendiente · envío · + recargo |  |
| PND.53 | Mercado Pago (con recargo, sin completar) | Envío | Con una promoción activa | pendiente · envío · + recargo · + promo |  |
| PND.54 | Mercado Pago (con recargo, sin completar) | Envío | Con promoción de una sola variante | pendiente · envío · + recargo · + promo variante |  |
