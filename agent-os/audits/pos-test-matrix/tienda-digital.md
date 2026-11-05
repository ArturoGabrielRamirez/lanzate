# Tienda online · Producto digital

Ver `README.md` de esta carpeta para los ejes, la leyenda de tags y la preparación de datos.

**Preparación:** Producto digital (`isDigital`, con archivo configurado), $500. No hay eje de Entrega ni de Conexión ni de Seña.

**Fuera de alcance de este archivo:** igual que en `pos-digital.md`, lo que pasa con la descarga después de pagar (o sin pagar del todo) ya está cubierto por los puntos **D9** y **M29 (resto, digital)** de `pos-manual-test-plan.md`.

---

## Pagado ahora

*Único caso: el comprador elige Mercado Pago y termina de pagar en el checkout.*

| # | Medio de pago | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| PA.1 | Mercado Pago (sin recargo) | Sin promoción | Pagada |  |
| PA.2 | Mercado Pago (sin recargo) | Con una promoción activa | Pagada · + promo |  |
| PA.3 | Mercado Pago (con recargo) | Sin promoción | Pagada · + recargo (ver 14.12) |  |
| PA.4 | Mercado Pago (con recargo) | Con una promoción activa | Pagada · + recargo (ver 14.12) · + promo |  |

---

## Pendiente de pago

| # | Medio de pago | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| PND.1 | Efectivo | Sin promoción | pendiente |  |
| PND.2 | Efectivo | Con una promoción activa | pendiente · + promo |  |
| PND.3 | Tarjeta (sin recargo) | Sin promoción | pendiente |  |
| PND.4 | Tarjeta (sin recargo) | Con una promoción activa | pendiente · + promo |  |
| PND.5 | Tarjeta (con recargo) | Sin promoción | pendiente · + recargo (ver 14.10) |  |
| PND.6 | Tarjeta (con recargo) | Con una promoción activa | pendiente · + recargo (ver 14.10) · + promo |  |
| PND.7 | Transferencia | Sin promoción | pendiente |  |
| PND.8 | Transferencia | Con una promoción activa | pendiente · + promo |  |
| PND.9 | Mercado Pago (sin recargo, sin completar) | Sin promoción | pendiente |  |
| PND.10 | Mercado Pago (sin recargo, sin completar) | Con una promoción activa | pendiente · + promo |  |
| PND.11 | Mercado Pago (con recargo, sin completar) | Sin promoción | pendiente · + recargo |  |
| PND.12 | Mercado Pago (con recargo, sin completar) | Con una promoción activa | pendiente · + recargo · + promo |  |
