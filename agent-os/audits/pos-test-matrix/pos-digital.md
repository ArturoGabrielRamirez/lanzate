# POS · Producto digital

Ver `README.md` de esta carpeta para los ejes, la leyenda de tags y la preparación de datos.

**Preparación:** Producto digital (`isDigital`, con archivo configurado), $500. No hay eje de Entrega: un digital no tiene retiro ni envío, se entrega liberando la descarga.

**Fuera de alcance de este archivo:** "Pagada" acá solo describe que el cobro cerró. Lo que pasa después con la descarga (cuándo se puede "Hacer disponible", si pide confirmar sin cobrar del todo, qué hace "Revocar acceso") ya está cubierto puntualmente por los puntos **D9** y **M29 (resto, digital)** de `pos-manual-test-plan.md` — no se repite esa combinatoria acá.

---

## Pagado ahora

### Online

| # | Medio de pago | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| PA.1 | Efectivo | Sin promoción | Pagada |  |
| PA.2 | Efectivo | Con una promoción activa | Pagada · + promo |  |
| PA.3 | Tarjeta (sin recargo) | Sin promoción | Pagada |  |
| PA.4 | Tarjeta (sin recargo) | Con una promoción activa | Pagada · + promo |  |
| PA.5 | Tarjeta (con recargo) | Sin promoción | Pagada · + recargo (ver 14.1) |  |
| PA.6 | Tarjeta (con recargo) | Con una promoción activa | Pagada · + recargo (ver 14.1) · + promo |  |
| PA.7 | Transferencia | Sin promoción | Pagada |  |
| PA.8 | Transferencia | Con una promoción activa | Pagada · + promo |  |
| PA.9 | Mercado Pago – QR (sin recargo) (ver A5) | Sin promoción | Pagada |  |
| PA.10 | Mercado Pago – QR (sin recargo) (ver A5) | Con una promoción activa | Pagada · + promo |  |
| PA.11 | Mercado Pago – QR (con recargo) | Sin promoción | Pagada · + recargo (ver 14.6) |  |
| PA.12 | Mercado Pago – QR (con recargo) | Con una promoción activa | Pagada · + recargo (ver 14.6) · + promo |  |
| PA.13 | Mercado Pago – alias manual | Sin promoción | Pagada |  |
| PA.14 | Mercado Pago – alias manual | Con una promoción activa | Pagada · + promo |  |
| PA.15 | Mixto (Efectivo + Tarjeta) | Sin promoción | Pagada |  |
| PA.16 | Mixto (Efectivo + Tarjeta) | Con una promoción activa | Pagada · + promo |  |

### Offline

*(Mercado Pago – QR no entra: necesita conexión en el momento.)*

| # | Medio de pago | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| PA.17 | Efectivo | Sin promoción | Pagada · offline |  |
| PA.18 | Efectivo | Con una promoción activa | Pagada · + promo · offline |  |
| PA.19 | Tarjeta (sin recargo) | Sin promoción | Pagada · offline |  |
| PA.20 | Tarjeta (sin recargo) | Con una promoción activa | Pagada · + promo · offline |  |
| PA.21 | Tarjeta (con recargo) | Sin promoción | Pagada · + recargo · offline |  |
| PA.22 | Tarjeta (con recargo) | Con una promoción activa | Pagada · + recargo · + promo · offline |  |
| PA.23 | Transferencia | Sin promoción | Pagada · offline |  |
| PA.24 | Transferencia | Con una promoción activa | Pagada · + promo · offline |  |
| PA.25 | Mercado Pago – alias manual | Sin promoción | Pagada · offline |  |
| PA.26 | Mercado Pago – alias manual | Con una promoción activa | Pagada · + promo · offline |  |
| PA.27 | Mixto (Efectivo + Tarjeta) | Sin promoción | Pagada · offline |  |
| PA.28 | Mixto (Efectivo + Tarjeta) | Con una promoción activa | Pagada · + promo · offline |  |

---

## Seña

### Online

| # | Medio de pago | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| SE.1 | Efectivo | Sin promoción | Seña |  |
| SE.2 | Efectivo | Con una promoción activa | Seña · + promo |  |
| SE.3 | Tarjeta (sin recargo) | Sin promoción | Seña |  |
| SE.4 | Tarjeta (sin recargo) | Con una promoción activa | Seña · + promo |  |
| SE.5 | Tarjeta (con recargo) | Sin promoción | Seña · + recargo (ver 14.7) |  |
| SE.6 | Tarjeta (con recargo) | Con una promoción activa | Seña · + recargo (ver 14.7) · + promo |  |
| SE.7 | Transferencia | Sin promoción | Seña |  |
| SE.8 | Transferencia | Con una promoción activa | Seña · + promo |  |
| SE.9 | Mercado Pago – QR (sin recargo) | Sin promoción | Seña |  |
| SE.10 | Mercado Pago – QR (sin recargo) | Con una promoción activa | Seña · + promo |  |
| SE.11 | Mercado Pago – QR (con recargo) | Sin promoción | Seña · + recargo |  |
| SE.12 | Mercado Pago – QR (con recargo) | Con una promoción activa | Seña · + recargo · + promo |  |
| SE.13 | Mercado Pago – alias manual | Sin promoción | Seña |  |
| SE.14 | Mercado Pago – alias manual | Con una promoción activa | Seña · + promo |  |
| SE.15 | Mixto (Efectivo + Tarjeta) | Sin promoción | Seña |  |
| SE.16 | Mixto (Efectivo + Tarjeta) | Con una promoción activa | Seña · + promo |  |

### Offline

*(Mercado Pago – QR no entra: necesita conexión en el momento.)*

| # | Medio de pago | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| SE.17 | Efectivo | Sin promoción | Seña · offline |  |
| SE.18 | Efectivo | Con una promoción activa | Seña · + promo · offline |  |
| SE.19 | Tarjeta (sin recargo) | Sin promoción | Seña · offline |  |
| SE.20 | Tarjeta (sin recargo) | Con una promoción activa | Seña · + promo · offline |  |
| SE.21 | Tarjeta (con recargo) | Sin promoción | Seña · + recargo · offline |  |
| SE.22 | Tarjeta (con recargo) | Con una promoción activa | Seña · + recargo · + promo · offline |  |
| SE.23 | Transferencia | Sin promoción | Seña · offline |  |
| SE.24 | Transferencia | Con una promoción activa | Seña · + promo · offline |  |
| SE.25 | Mercado Pago – alias manual | Sin promoción | Seña · offline |  |
| SE.26 | Mercado Pago – alias manual | Con una promoción activa | Seña · + promo · offline |  |
| SE.27 | Mixto (Efectivo + Tarjeta) | Sin promoción | Seña · offline |  |
| SE.28 | Mixto (Efectivo + Tarjeta) | Con una promoción activa | Seña · + promo · offline |  |

---

## Pagar después

Al crear la venta no se libera nada (ver D9: EE.1/EE.2 según el ajuste "Envíos/retiros sin pago"). Acá solo se prueba que la venta/pedido se registre bien "Sin cobrar" en cada combinación de conexión y promoción.

| # | Conexión | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| PD.1 | Online | Sin promoción | Sin cobrar |  |
| PD.2 | Online | Con una promoción activa | Sin cobrar · + promo |  |
| PD.3 | Offline | Sin promoción | Sin cobrar · offline |  |
| PD.4 | Offline | Con una promoción activa | Sin cobrar · + promo · offline |  |
