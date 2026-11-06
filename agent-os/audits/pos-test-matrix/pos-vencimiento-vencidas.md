# POS · Producto con vencimiento (pide confirmar vencidas)

Ver `README.md` de esta carpeta para los ejes, la leyenda de tags y la preparación de datos.

**Preparación:** Producto con vencimiento, con el único stock disponible en un lote ya vencido. **Todas las filas de este archivo** disparan, al cobrar, el popup "Unidades de lotes vencidos" (ver 11.6 de `pos-manual-test-plan.md`) — hay que tocar "Vender igual" (ver 11.7) antes de que la venta se cree; "Cancelar" vuelve al cobro sin vender. Por eso el tag `vencidas` se repite en cada fila de abajo.

---

## Pagado ahora

### Online

| # | Medio de pago | Entrega | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| PA.1 | Efectivo | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · vencidas (ver 11.6/11.7) |  |
| PA.2 | Efectivo | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · vencidas (ver 11.6/11.7) |  |
| PA.3 | Efectivo | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) · vencidas (ver 11.6/11.7) |  |
| PA.4 | Efectivo | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo · vencidas (ver 11.6/11.7) |  |
| PA.5 | Efectivo | Envío | Sin promoción | Pagada · envío · vencidas (ver 11.6/11.7) |  |
| PA.6 | Efectivo | Envío | Con una promoción activa | Pagada · envío · + promo · vencidas (ver 11.6/11.7) |  |
| PA.7 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · vencidas (ver 11.6/11.7) |  |
| PA.8 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · vencidas (ver 11.6/11.7) |  |
| PA.9 | Tarjeta (sin recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) · vencidas (ver 11.6/11.7) |  |
| PA.10 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo · vencidas (ver 11.6/11.7) |  |
| PA.11 | Tarjeta (sin recargo) | Envío | Sin promoción | Pagada · envío · vencidas (ver 11.6/11.7) |  |
| PA.12 | Tarjeta (sin recargo) | Envío | Con una promoción activa | Pagada · envío · + promo · vencidas (ver 11.6/11.7) |  |
| PA.13 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · + recargo (ver 14.1) · vencidas (ver 11.6/11.7) |  |
| PA.14 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + recargo (ver 14.1) · + promo · vencidas (ver 11.6/11.7) |  |
| PA.15 | Tarjeta (con recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) · + recargo (ver 14.1) · vencidas (ver 11.6/11.7) |  |
| PA.16 | Tarjeta (con recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + recargo (ver 14.1) · + promo · vencidas (ver 11.6/11.7) |  |
| PA.17 | Tarjeta (con recargo) | Envío | Sin promoción | Pagada · envío · + recargo (ver 14.1) · vencidas (ver 11.6/11.7) |  |
| PA.18 | Tarjeta (con recargo) | Envío | Con una promoción activa | Pagada · envío · + recargo (ver 14.1) · + promo · vencidas (ver 11.6/11.7) |  |
| PA.19 | Transferencia | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · vencidas (ver 11.6/11.7) |  |
| PA.20 | Transferencia | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · vencidas (ver 11.6/11.7) |  |
| PA.21 | Transferencia | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) · vencidas (ver 11.6/11.7) |  |
| PA.22 | Transferencia | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo · vencidas (ver 11.6/11.7) |  |
| PA.23 | Transferencia | Envío | Sin promoción | Pagada · envío · vencidas (ver 11.6/11.7) |  |
| PA.24 | Transferencia | Envío | Con una promoción activa | Pagada · envío · + promo · vencidas (ver 11.6/11.7) |  |
| PA.25 | Mercado Pago – QR (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja (ver A5) · vencidas (ver 11.6/11.7) |  |
| PA.26 | Mercado Pago – QR (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja (ver A5) · + promo · vencidas (ver 11.6/11.7) |  |
| PA.27 | Mercado Pago – QR (sin recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) · vencidas (ver 11.6/11.7) |  |
| PA.28 | Mercado Pago – QR (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo · vencidas (ver 11.6/11.7) |  |
| PA.29 | Mercado Pago – QR (sin recargo) | Envío | Sin promoción | Pagada · envío · vencidas (ver 11.6/11.7) |  |
| PA.30 | Mercado Pago – QR (sin recargo) | Envío | Con una promoción activa | Pagada · envío · + promo · vencidas (ver 11.6/11.7) |  |
| PA.31 | Mercado Pago – QR (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · + recargo (ver 14.6) · vencidas (ver 11.6/11.7) |  |
| PA.32 | Mercado Pago – QR (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + recargo (ver 14.6) · + promo · vencidas (ver 11.6/11.7) |  |
| PA.33 | Mercado Pago – QR (con recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) · + recargo (ver 14.6) · vencidas (ver 11.6/11.7) |  |
| PA.34 | Mercado Pago – QR (con recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + recargo (ver 14.6) · + promo · vencidas (ver 11.6/11.7) |  |
| PA.35 | Mercado Pago – QR (con recargo) | Envío | Sin promoción | Pagada · envío · + recargo (ver 14.6) · vencidas (ver 11.6/11.7) |  |
| PA.36 | Mercado Pago – QR (con recargo) | Envío | Con una promoción activa | Pagada · envío · + recargo (ver 14.6) · + promo · vencidas (ver 11.6/11.7) |  |
| PA.37 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja (ver K.7) · vencidas (ver 11.6/11.7) |  |
| PA.38 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja (ver K.7) · + promo · vencidas (ver 11.6/11.7) |  |
| PA.39 | Mercado Pago – alias manual | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) · vencidas (ver 11.6/11.7) |  |
| PA.40 | Mercado Pago – alias manual | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo · vencidas (ver 11.6/11.7) |  |
| PA.41 | Mercado Pago – alias manual | Envío | Sin promoción | Pagada · envío · vencidas (ver 11.6/11.7) |  |
| PA.42 | Mercado Pago – alias manual | Envío | Con una promoción activa | Pagada · envío · + promo · vencidas (ver 11.6/11.7) |  |
| PA.43 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja (ver C4 de 4/5) · vencidas (ver 11.6/11.7) |  |
| PA.44 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja (ver C4 de 4/5) · + promo · vencidas (ver 11.6/11.7) |  |
| PA.45 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) · vencidas (ver 11.6/11.7) |  |
| PA.46 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo · vencidas (ver 11.6/11.7) |  |
| PA.47 | Mixto (Efectivo + Tarjeta) | Envío | Sin promoción | Pagada · envío · vencidas (ver 11.6/11.7) |  |
| PA.48 | Mixto (Efectivo + Tarjeta) | Envío | Con una promoción activa | Pagada · envío · + promo · vencidas (ver 11.6/11.7) |  |

### Offline

*(Mercado Pago – QR no entra: necesita conexión en el momento. Ver README.)*

| # | Medio de pago | Entrega | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| PA.49 | Efectivo | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · offline (ver 8.1) · vencidas (ver 11.6/11.7) |  |
| PA.50 | Efectivo | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · offline (ver E4) · vencidas (ver 11.6/11.7) |  |
| PA.51 | Efectivo | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · offline · vencidas (ver 11.6/11.7) |  |
| PA.52 | Efectivo | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + promo · offline · vencidas (ver 11.6/11.7) |  |
| PA.53 | Efectivo | Envío | Sin promoción | Pagada · envío · offline · vencidas (ver 11.6/11.7) |  |
| PA.54 | Efectivo | Envío | Con una promoción activa | Pagada · envío · + promo · offline · vencidas (ver 11.6/11.7) |  |
| PA.55 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · offline · vencidas (ver 11.6/11.7) |  |
| PA.56 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · offline · vencidas (ver 11.6/11.7) |  |
| PA.57 | Tarjeta (sin recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · offline · vencidas (ver 11.6/11.7) |  |
| PA.58 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + promo · offline · vencidas (ver 11.6/11.7) |  |
| PA.59 | Tarjeta (sin recargo) | Envío | Sin promoción | Pagada · envío · offline · vencidas (ver 11.6/11.7) |  |
| PA.60 | Tarjeta (sin recargo) | Envío | Con una promoción activa | Pagada · envío · + promo · offline · vencidas (ver 11.6/11.7) |  |
| PA.61 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · + recargo · offline (ver 14.15) · vencidas (ver 11.6/11.7) |  |
| PA.62 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + recargo · + promo · offline (ver 14.15) · vencidas (ver 11.6/11.7) |  |
| PA.63 | Tarjeta (con recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · + recargo · offline · vencidas (ver 11.6/11.7) |  |
| PA.64 | Tarjeta (con recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + recargo · + promo · offline · vencidas (ver 11.6/11.7) |  |
| PA.65 | Tarjeta (con recargo) | Envío | Sin promoción | Pagada · envío · + recargo · offline · vencidas (ver 11.6/11.7) |  |
| PA.66 | Tarjeta (con recargo) | Envío | Con una promoción activa | Pagada · envío · + recargo · + promo · offline · vencidas (ver 11.6/11.7) |  |
| PA.67 | Transferencia | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · offline · vencidas (ver 11.6/11.7) |  |
| PA.68 | Transferencia | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · offline · vencidas (ver 11.6/11.7) |  |
| PA.69 | Transferencia | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · offline · vencidas (ver 11.6/11.7) |  |
| PA.70 | Transferencia | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + promo · offline · vencidas (ver 11.6/11.7) |  |
| PA.71 | Transferencia | Envío | Sin promoción | Pagada · envío · offline · vencidas (ver 11.6/11.7) |  |
| PA.72 | Transferencia | Envío | Con una promoción activa | Pagada · envío · + promo · offline · vencidas (ver 11.6/11.7) |  |
| PA.73 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · offline · vencidas (ver 11.6/11.7) |  |
| PA.74 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · offline · vencidas (ver 11.6/11.7) |  |
| PA.75 | Mercado Pago – alias manual | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · offline · vencidas (ver 11.6/11.7) |  |
| PA.76 | Mercado Pago – alias manual | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + promo · offline · vencidas (ver 11.6/11.7) |  |
| PA.77 | Mercado Pago – alias manual | Envío | Sin promoción | Pagada · envío · offline · vencidas (ver 11.6/11.7) |  |
| PA.78 | Mercado Pago – alias manual | Envío | Con una promoción activa | Pagada · envío · + promo · offline · vencidas (ver 11.6/11.7) |  |
| PA.79 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · offline · vencidas (ver 11.6/11.7) |  |
| PA.80 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · offline · vencidas (ver 11.6/11.7) |  |
| PA.81 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · offline · vencidas (ver 11.6/11.7) |  |
| PA.82 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + promo · offline · vencidas (ver 11.6/11.7) |  |
| PA.83 | Mixto (Efectivo + Tarjeta) | Envío | Sin promoción | Pagada · envío · offline · vencidas (ver 11.6/11.7) |  |
| PA.84 | Mixto (Efectivo + Tarjeta) | Envío | Con una promoción activa | Pagada · envío · + promo · offline · vencidas (ver 11.6/11.7) |  |

---

## Seña

Misma preparación. En vez de pagar el total, se cobra una seña parcial (ej. $300 de $1.000) con el medio de la fila.

### Online

| # | Medio de pago | Entrega | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| SE.1 | Efectivo | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja (ver 4/5-C6) · vencidas (ver 11.6/11.7) |  |
| SE.2 | Efectivo | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · vencidas (ver 11.6/11.7) |  |
| SE.3 | Efectivo | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) · vencidas (ver 11.6/11.7) |  |
| SE.4 | Efectivo | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo · vencidas (ver 11.6/11.7) |  |
| SE.5 | Efectivo | Envío | Sin promoción | Seña · envío · vencidas (ver 11.6/11.7) |  |
| SE.6 | Efectivo | Envío | Con una promoción activa | Seña · envío · + promo · vencidas (ver 11.6/11.7) |  |
| SE.7 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · vencidas (ver 11.6/11.7) |  |
| SE.8 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · vencidas (ver 11.6/11.7) |  |
| SE.9 | Tarjeta (sin recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) · vencidas (ver 11.6/11.7) |  |
| SE.10 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo · vencidas (ver 11.6/11.7) |  |
| SE.11 | Tarjeta (sin recargo) | Envío | Sin promoción | Seña · envío · vencidas (ver 11.6/11.7) |  |
| SE.12 | Tarjeta (sin recargo) | Envío | Con una promoción activa | Seña · envío · + promo · vencidas (ver 11.6/11.7) |  |
| SE.13 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · + recargo (ver 14.7) · vencidas (ver 11.6/11.7) |  |
| SE.14 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + recargo (ver 14.7) · + promo · vencidas (ver 11.6/11.7) |  |
| SE.15 | Tarjeta (con recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) · + recargo (ver 14.7) · vencidas (ver 11.6/11.7) |  |
| SE.16 | Tarjeta (con recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + recargo (ver 14.7) · + promo · vencidas (ver 11.6/11.7) |  |
| SE.17 | Tarjeta (con recargo) | Envío | Sin promoción | Seña · envío · + recargo (ver 14.7) · vencidas (ver 11.6/11.7) |  |
| SE.18 | Tarjeta (con recargo) | Envío | Con una promoción activa | Seña · envío · + recargo (ver 14.7) · + promo · vencidas (ver 11.6/11.7) |  |
| SE.19 | Transferencia | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · vencidas (ver 11.6/11.7) |  |
| SE.20 | Transferencia | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · vencidas (ver 11.6/11.7) |  |
| SE.21 | Transferencia | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) · vencidas (ver 11.6/11.7) |  |
| SE.22 | Transferencia | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo · vencidas (ver 11.6/11.7) |  |
| SE.23 | Transferencia | Envío | Sin promoción | Seña · envío · vencidas (ver 11.6/11.7) |  |
| SE.24 | Transferencia | Envío | Con una promoción activa | Seña · envío · + promo · vencidas (ver 11.6/11.7) |  |
| SE.25 | Mercado Pago – QR (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · vencidas (ver 11.6/11.7) |  |
| SE.26 | Mercado Pago – QR (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · vencidas (ver 11.6/11.7) |  |
| SE.27 | Mercado Pago – QR (sin recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) · vencidas (ver 11.6/11.7) |  |
| SE.28 | Mercado Pago – QR (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo · vencidas (ver 11.6/11.7) |  |
| SE.29 | Mercado Pago – QR (sin recargo) | Envío | Sin promoción | Seña · envío · vencidas (ver 11.6/11.7) |  |
| SE.30 | Mercado Pago – QR (sin recargo) | Envío | Con una promoción activa | Seña · envío · + promo · vencidas (ver 11.6/11.7) |  |
| SE.31 | Mercado Pago – QR (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · + recargo · vencidas (ver 11.6/11.7) |  |
| SE.32 | Mercado Pago – QR (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + recargo · + promo · vencidas (ver 11.6/11.7) |  |
| SE.33 | Mercado Pago – QR (con recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) · + recargo · vencidas (ver 11.6/11.7) |  |
| SE.34 | Mercado Pago – QR (con recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + recargo · + promo · vencidas (ver 11.6/11.7) |  |
| SE.35 | Mercado Pago – QR (con recargo) | Envío | Sin promoción | Seña · envío · + recargo · vencidas (ver 11.6/11.7) |  |
| SE.36 | Mercado Pago – QR (con recargo) | Envío | Con una promoción activa | Seña · envío · + recargo · + promo · vencidas (ver 11.6/11.7) |  |
| SE.37 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · vencidas (ver 11.6/11.7) |  |
| SE.38 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · vencidas (ver 11.6/11.7) |  |
| SE.39 | Mercado Pago – alias manual | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) · vencidas (ver 11.6/11.7) |  |
| SE.40 | Mercado Pago – alias manual | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo · vencidas (ver 11.6/11.7) |  |
| SE.41 | Mercado Pago – alias manual | Envío | Sin promoción | Seña · envío · vencidas (ver 11.6/11.7) |  |
| SE.42 | Mercado Pago – alias manual | Envío | Con una promoción activa | Seña · envío · + promo · vencidas (ver 11.6/11.7) |  |
| SE.43 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · vencidas (ver 11.6/11.7) |  |
| SE.44 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · vencidas (ver 11.6/11.7) |  |
| SE.45 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) · vencidas (ver 11.6/11.7) |  |
| SE.46 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo · vencidas (ver 11.6/11.7) |  |
| SE.47 | Mixto (Efectivo + Tarjeta) | Envío | Sin promoción | Seña · envío · vencidas (ver 11.6/11.7) |  |
| SE.48 | Mixto (Efectivo + Tarjeta) | Envío | Con una promoción activa | Seña · envío · + promo · vencidas (ver 11.6/11.7) |  |

### Offline

*(Mercado Pago – QR no entra: necesita conexión en el momento.)*

| # | Medio de pago | Entrega | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| SE.49 | Efectivo | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · offline (ver H.3) · vencidas (ver 11.6/11.7) |  |
| SE.50 | Efectivo | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · offline · vencidas (ver 11.6/11.7) |  |
| SE.51 | Efectivo | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · offline · vencidas (ver 11.6/11.7) |  |
| SE.52 | Efectivo | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + promo · offline · vencidas (ver 11.6/11.7) |  |
| SE.53 | Efectivo | Envío | Sin promoción | Seña · envío · offline · vencidas (ver 11.6/11.7) |  |
| SE.54 | Efectivo | Envío | Con una promoción activa | Seña · envío · + promo · offline · vencidas (ver 11.6/11.7) |  |
| SE.55 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · offline · vencidas (ver 11.6/11.7) |  |
| SE.56 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · offline · vencidas (ver 11.6/11.7) |  |
| SE.57 | Tarjeta (sin recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · offline · vencidas (ver 11.6/11.7) |  |
| SE.58 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + promo · offline · vencidas (ver 11.6/11.7) |  |
| SE.59 | Tarjeta (sin recargo) | Envío | Sin promoción | Seña · envío · offline · vencidas (ver 11.6/11.7) |  |
| SE.60 | Tarjeta (sin recargo) | Envío | Con una promoción activa | Seña · envío · + promo · offline · vencidas (ver 11.6/11.7) |  |
| SE.61 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · + recargo · offline · vencidas (ver 11.6/11.7) |  |
| SE.62 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + recargo · + promo · offline · vencidas (ver 11.6/11.7) |  |
| SE.63 | Tarjeta (con recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · + recargo · offline · vencidas (ver 11.6/11.7) |  |
| SE.64 | Tarjeta (con recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + recargo · + promo · offline · vencidas (ver 11.6/11.7) |  |
| SE.65 | Tarjeta (con recargo) | Envío | Sin promoción | Seña · envío · + recargo · offline · vencidas (ver 11.6/11.7) |  |
| SE.66 | Tarjeta (con recargo) | Envío | Con una promoción activa | Seña · envío · + recargo · + promo · offline · vencidas (ver 11.6/11.7) |  |
| SE.67 | Transferencia | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · offline · vencidas (ver 11.6/11.7) |  |
| SE.68 | Transferencia | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · offline · vencidas (ver 11.6/11.7) |  |
| SE.69 | Transferencia | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · offline · vencidas (ver 11.6/11.7) |  |
| SE.70 | Transferencia | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + promo · offline · vencidas (ver 11.6/11.7) |  |
| SE.71 | Transferencia | Envío | Sin promoción | Seña · envío · offline · vencidas (ver 11.6/11.7) |  |
| SE.72 | Transferencia | Envío | Con una promoción activa | Seña · envío · + promo · offline · vencidas (ver 11.6/11.7) |  |
| SE.73 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · offline · vencidas (ver 11.6/11.7) |  |
| SE.74 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · offline · vencidas (ver 11.6/11.7) |  |
| SE.75 | Mercado Pago – alias manual | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · offline · vencidas (ver 11.6/11.7) |  |
| SE.76 | Mercado Pago – alias manual | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + promo · offline · vencidas (ver 11.6/11.7) |  |
| SE.77 | Mercado Pago – alias manual | Envío | Sin promoción | Seña · envío · offline · vencidas (ver 11.6/11.7) |  |
| SE.78 | Mercado Pago – alias manual | Envío | Con una promoción activa | Seña · envío · + promo · offline · vencidas (ver 11.6/11.7) |  |
| SE.79 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · offline · vencidas (ver 11.6/11.7) |  |
| SE.80 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · offline · vencidas (ver 11.6/11.7) |  |
| SE.81 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · offline · vencidas (ver 11.6/11.7) |  |
| SE.82 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + promo · offline · vencidas (ver 11.6/11.7) |  |
| SE.83 | Mixto (Efectivo + Tarjeta) | Envío | Sin promoción | Seña · envío · offline · vencidas (ver 11.6/11.7) |  |
| SE.84 | Mixto (Efectivo + Tarjeta) | Envío | Con una promoción activa | Seña · envío · + promo · offline · vencidas (ver 11.6/11.7) |  |

---

## Pagar después

No se elige medio de pago en el momento (eso lo cubre el Punto 13 de `pos-manual-test-plan.md`, cuando se registra el pago más tarde).

| # | Entrega | Conexión | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| PD.1 | Retiro en la sucursal de la caja | Online | Sin promoción | Sin cobrar · retiro caja (ver Punto 13) · vencidas (ver 11.6/11.7) |  |
| PD.2 | Retiro en la sucursal de la caja | Online | Con una promoción activa | Sin cobrar · retiro caja · + promo · vencidas (ver 11.6/11.7) |  |
| PD.3 | Retiro en la sucursal de la caja | Offline | Sin promoción | Sin cobrar · retiro caja · offline · vencidas (ver 11.6/11.7) |  |
| PD.4 | Retiro en la sucursal de la caja | Offline | Con una promoción activa | Sin cobrar · retiro caja · + promo · offline · vencidas (ver 11.6/11.7) |  |
| PD.5 | Retiro en otra sucursal | Online | Sin promoción | Sin cobrar · retiro otra suc. (ver M3-R.8) · vencidas (ver 11.6/11.7) |  |
| PD.6 | Retiro en otra sucursal | Online | Con una promoción activa | Sin cobrar · retiro otra suc. (ver M3-R.8) · + promo · vencidas (ver 11.6/11.7) |  |
| PD.7 | Retiro en otra sucursal | Offline | Sin promoción | Sin cobrar · retiro otra suc. · offline · vencidas (ver 11.6/11.7) |  |
| PD.8 | Retiro en otra sucursal | Offline | Con una promoción activa | Sin cobrar · retiro otra suc. · + promo · offline · vencidas (ver 11.6/11.7) |  |
| PD.9 | Envío | Online | Sin promoción | Sin cobrar · envío · vencidas (ver 11.6/11.7) |  |
| PD.10 | Envío | Online | Con una promoción activa | Sin cobrar · envío · + promo · vencidas (ver 11.6/11.7) |  |
| PD.11 | Envío | Offline | Sin promoción | Sin cobrar · envío · offline · vencidas (ver 11.6/11.7) |  |
| PD.12 | Envío | Offline | Con una promoción activa | Sin cobrar · envío · + promo · offline · vencidas (ver 11.6/11.7) |  |

