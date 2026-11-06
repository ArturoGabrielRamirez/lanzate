# POS · Producto con vencimiento (desfase sin lote)

Ver `README.md` de esta carpeta para los ejes, la leyenda de tags y la preparación de datos.

**Preparación:** Producto con vencimiento con un desfase armado a propósito (stock sin lote asociado — ver M9-G.3 de `pos-manual-test-plan.md`). El desfase no bloquea ni avisa al vender: la venta descuenta del stock total con normalidad, sin popup de vencidas (el desfase no está "vencido", solo sin lote). Se comporta igual que `pos-vencimiento-normal.md`.

---

## Pagado ahora

### Online

| # | Medio de pago | Entrega | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| PA.1 | Efectivo | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja |  |
| PA.2 | Efectivo | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo |  |
| PA.3 | Efectivo | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) |  |
| PA.4 | Efectivo | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo |  |
| PA.5 | Efectivo | Envío | Sin promoción | Pagada · envío |  |
| PA.6 | Efectivo | Envío | Con una promoción activa | Pagada · envío · + promo |  |
| PA.7 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja |  |
| PA.8 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo |  |
| PA.9 | Tarjeta (sin recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) |  |
| PA.10 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo |  |
| PA.11 | Tarjeta (sin recargo) | Envío | Sin promoción | Pagada · envío |  |
| PA.12 | Tarjeta (sin recargo) | Envío | Con una promoción activa | Pagada · envío · + promo |  |
| PA.13 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · + recargo (ver 14.1) |  |
| PA.14 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + recargo (ver 14.1) · + promo |  |
| PA.15 | Tarjeta (con recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) · + recargo (ver 14.1) |  |
| PA.16 | Tarjeta (con recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + recargo (ver 14.1) · + promo |  |
| PA.17 | Tarjeta (con recargo) | Envío | Sin promoción | Pagada · envío · + recargo (ver 14.1) |  |
| PA.18 | Tarjeta (con recargo) | Envío | Con una promoción activa | Pagada · envío · + recargo (ver 14.1) · + promo |  |
| PA.19 | Transferencia | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja |  |
| PA.20 | Transferencia | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo |  |
| PA.21 | Transferencia | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) |  |
| PA.22 | Transferencia | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo |  |
| PA.23 | Transferencia | Envío | Sin promoción | Pagada · envío |  |
| PA.24 | Transferencia | Envío | Con una promoción activa | Pagada · envío · + promo |  |
| PA.25 | Mercado Pago – QR (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja (ver A5) |  |
| PA.26 | Mercado Pago – QR (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja (ver A5) · + promo |  |
| PA.27 | Mercado Pago – QR (sin recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) |  |
| PA.28 | Mercado Pago – QR (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo |  |
| PA.29 | Mercado Pago – QR (sin recargo) | Envío | Sin promoción | Pagada · envío |  |
| PA.30 | Mercado Pago – QR (sin recargo) | Envío | Con una promoción activa | Pagada · envío · + promo |  |
| PA.31 | Mercado Pago – QR (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · + recargo (ver 14.6) |  |
| PA.32 | Mercado Pago – QR (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + recargo (ver 14.6) · + promo |  |
| PA.33 | Mercado Pago – QR (con recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) · + recargo (ver 14.6) |  |
| PA.34 | Mercado Pago – QR (con recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + recargo (ver 14.6) · + promo |  |
| PA.35 | Mercado Pago – QR (con recargo) | Envío | Sin promoción | Pagada · envío · + recargo (ver 14.6) |  |
| PA.36 | Mercado Pago – QR (con recargo) | Envío | Con una promoción activa | Pagada · envío · + recargo (ver 14.6) · + promo |  |
| PA.37 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja (ver K.7) |  |
| PA.38 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja (ver K.7) · + promo |  |
| PA.39 | Mercado Pago – alias manual | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) |  |
| PA.40 | Mercado Pago – alias manual | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo |  |
| PA.41 | Mercado Pago – alias manual | Envío | Sin promoción | Pagada · envío |  |
| PA.42 | Mercado Pago – alias manual | Envío | Con una promoción activa | Pagada · envío · + promo |  |
| PA.43 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja (ver C4 de 4/5) |  |
| PA.44 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja (ver C4 de 4/5) · + promo |  |
| PA.45 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) |  |
| PA.46 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo |  |
| PA.47 | Mixto (Efectivo + Tarjeta) | Envío | Sin promoción | Pagada · envío |  |
| PA.48 | Mixto (Efectivo + Tarjeta) | Envío | Con una promoción activa | Pagada · envío · + promo |  |

### Offline

*(Mercado Pago – QR no entra: necesita conexión en el momento. Ver README.)*

| # | Medio de pago | Entrega | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| PA.49 | Efectivo | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · offline (ver 8.1) |  |
| PA.50 | Efectivo | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · offline (ver E4) |  |
| PA.51 | Efectivo | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · offline |  |
| PA.52 | Efectivo | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + promo · offline |  |
| PA.53 | Efectivo | Envío | Sin promoción | Pagada · envío · offline |  |
| PA.54 | Efectivo | Envío | Con una promoción activa | Pagada · envío · + promo · offline |  |
| PA.55 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · offline |  |
| PA.56 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · offline |  |
| PA.57 | Tarjeta (sin recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · offline |  |
| PA.58 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + promo · offline |  |
| PA.59 | Tarjeta (sin recargo) | Envío | Sin promoción | Pagada · envío · offline |  |
| PA.60 | Tarjeta (sin recargo) | Envío | Con una promoción activa | Pagada · envío · + promo · offline |  |
| PA.61 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · + recargo · offline (ver 14.15) |  |
| PA.62 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + recargo · + promo · offline (ver 14.15) |  |
| PA.63 | Tarjeta (con recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · + recargo · offline |  |
| PA.64 | Tarjeta (con recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + recargo · + promo · offline |  |
| PA.65 | Tarjeta (con recargo) | Envío | Sin promoción | Pagada · envío · + recargo · offline |  |
| PA.66 | Tarjeta (con recargo) | Envío | Con una promoción activa | Pagada · envío · + recargo · + promo · offline |  |
| PA.67 | Transferencia | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · offline |  |
| PA.68 | Transferencia | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · offline |  |
| PA.69 | Transferencia | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · offline |  |
| PA.70 | Transferencia | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + promo · offline |  |
| PA.71 | Transferencia | Envío | Sin promoción | Pagada · envío · offline |  |
| PA.72 | Transferencia | Envío | Con una promoción activa | Pagada · envío · + promo · offline |  |
| PA.73 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · offline |  |
| PA.74 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · offline |  |
| PA.75 | Mercado Pago – alias manual | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · offline |  |
| PA.76 | Mercado Pago – alias manual | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + promo · offline |  |
| PA.77 | Mercado Pago – alias manual | Envío | Sin promoción | Pagada · envío · offline |  |
| PA.78 | Mercado Pago – alias manual | Envío | Con una promoción activa | Pagada · envío · + promo · offline |  |
| PA.79 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · offline |  |
| PA.80 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · offline |  |
| PA.81 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · offline |  |
| PA.82 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + promo · offline |  |
| PA.83 | Mixto (Efectivo + Tarjeta) | Envío | Sin promoción | Pagada · envío · offline |  |
| PA.84 | Mixto (Efectivo + Tarjeta) | Envío | Con una promoción activa | Pagada · envío · + promo · offline |  |

---

## Seña

Misma preparación. En vez de pagar el total, se cobra una seña parcial (ej. $300 de $1.000) con el medio de la fila.

### Online

| # | Medio de pago | Entrega | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| SE.1 | Efectivo | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja (ver 4/5-C6) |  |
| SE.2 | Efectivo | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo |  |
| SE.3 | Efectivo | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) |  |
| SE.4 | Efectivo | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo |  |
| SE.5 | Efectivo | Envío | Sin promoción | Seña · envío |  |
| SE.6 | Efectivo | Envío | Con una promoción activa | Seña · envío · + promo |  |
| SE.7 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja |  |
| SE.8 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo |  |
| SE.9 | Tarjeta (sin recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) |  |
| SE.10 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo |  |
| SE.11 | Tarjeta (sin recargo) | Envío | Sin promoción | Seña · envío |  |
| SE.12 | Tarjeta (sin recargo) | Envío | Con una promoción activa | Seña · envío · + promo |  |
| SE.13 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · + recargo (ver 14.7) |  |
| SE.14 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + recargo (ver 14.7) · + promo |  |
| SE.15 | Tarjeta (con recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) · + recargo (ver 14.7) |  |
| SE.16 | Tarjeta (con recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + recargo (ver 14.7) · + promo |  |
| SE.17 | Tarjeta (con recargo) | Envío | Sin promoción | Seña · envío · + recargo (ver 14.7) |  |
| SE.18 | Tarjeta (con recargo) | Envío | Con una promoción activa | Seña · envío · + recargo (ver 14.7) · + promo |  |
| SE.19 | Transferencia | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja |  |
| SE.20 | Transferencia | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo |  |
| SE.21 | Transferencia | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) |  |
| SE.22 | Transferencia | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo |  |
| SE.23 | Transferencia | Envío | Sin promoción | Seña · envío |  |
| SE.24 | Transferencia | Envío | Con una promoción activa | Seña · envío · + promo |  |
| SE.25 | Mercado Pago – QR (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja |  |
| SE.26 | Mercado Pago – QR (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo |  |
| SE.27 | Mercado Pago – QR (sin recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) |  |
| SE.28 | Mercado Pago – QR (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo |  |
| SE.29 | Mercado Pago – QR (sin recargo) | Envío | Sin promoción | Seña · envío |  |
| SE.30 | Mercado Pago – QR (sin recargo) | Envío | Con una promoción activa | Seña · envío · + promo |  |
| SE.31 | Mercado Pago – QR (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · + recargo |  |
| SE.32 | Mercado Pago – QR (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + recargo · + promo |  |
| SE.33 | Mercado Pago – QR (con recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) · + recargo |  |
| SE.34 | Mercado Pago – QR (con recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + recargo · + promo |  |
| SE.35 | Mercado Pago – QR (con recargo) | Envío | Sin promoción | Seña · envío · + recargo |  |
| SE.36 | Mercado Pago – QR (con recargo) | Envío | Con una promoción activa | Seña · envío · + recargo · + promo |  |
| SE.37 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja |  |
| SE.38 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo |  |
| SE.39 | Mercado Pago – alias manual | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) |  |
| SE.40 | Mercado Pago – alias manual | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo |  |
| SE.41 | Mercado Pago – alias manual | Envío | Sin promoción | Seña · envío |  |
| SE.42 | Mercado Pago – alias manual | Envío | Con una promoción activa | Seña · envío · + promo |  |
| SE.43 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja |  |
| SE.44 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo |  |
| SE.45 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) |  |
| SE.46 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo |  |
| SE.47 | Mixto (Efectivo + Tarjeta) | Envío | Sin promoción | Seña · envío |  |
| SE.48 | Mixto (Efectivo + Tarjeta) | Envío | Con una promoción activa | Seña · envío · + promo |  |

### Offline

*(Mercado Pago – QR no entra: necesita conexión en el momento.)*

| # | Medio de pago | Entrega | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| SE.49 | Efectivo | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · offline (ver H.3) |  |
| SE.50 | Efectivo | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · offline |  |
| SE.51 | Efectivo | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · offline |  |
| SE.52 | Efectivo | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + promo · offline |  |
| SE.53 | Efectivo | Envío | Sin promoción | Seña · envío · offline |  |
| SE.54 | Efectivo | Envío | Con una promoción activa | Seña · envío · + promo · offline |  |
| SE.55 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · offline |  |
| SE.56 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · offline |  |
| SE.57 | Tarjeta (sin recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · offline |  |
| SE.58 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + promo · offline |  |
| SE.59 | Tarjeta (sin recargo) | Envío | Sin promoción | Seña · envío · offline |  |
| SE.60 | Tarjeta (sin recargo) | Envío | Con una promoción activa | Seña · envío · + promo · offline |  |
| SE.61 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · + recargo · offline |  |
| SE.62 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + recargo · + promo · offline |  |
| SE.63 | Tarjeta (con recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · + recargo · offline |  |
| SE.64 | Tarjeta (con recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + recargo · + promo · offline |  |
| SE.65 | Tarjeta (con recargo) | Envío | Sin promoción | Seña · envío · + recargo · offline |  |
| SE.66 | Tarjeta (con recargo) | Envío | Con una promoción activa | Seña · envío · + recargo · + promo · offline |  |
| SE.67 | Transferencia | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · offline |  |
| SE.68 | Transferencia | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · offline |  |
| SE.69 | Transferencia | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · offline |  |
| SE.70 | Transferencia | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + promo · offline |  |
| SE.71 | Transferencia | Envío | Sin promoción | Seña · envío · offline |  |
| SE.72 | Transferencia | Envío | Con una promoción activa | Seña · envío · + promo · offline |  |
| SE.73 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · offline |  |
| SE.74 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · offline |  |
| SE.75 | Mercado Pago – alias manual | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · offline |  |
| SE.76 | Mercado Pago – alias manual | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + promo · offline |  |
| SE.77 | Mercado Pago – alias manual | Envío | Sin promoción | Seña · envío · offline |  |
| SE.78 | Mercado Pago – alias manual | Envío | Con una promoción activa | Seña · envío · + promo · offline |  |
| SE.79 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · offline |  |
| SE.80 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · offline |  |
| SE.81 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · offline |  |
| SE.82 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + promo · offline |  |
| SE.83 | Mixto (Efectivo + Tarjeta) | Envío | Sin promoción | Seña · envío · offline |  |
| SE.84 | Mixto (Efectivo + Tarjeta) | Envío | Con una promoción activa | Seña · envío · + promo · offline |  |

---

## Pagar después

No se elige medio de pago en el momento (eso lo cubre el Punto 13 de `pos-manual-test-plan.md`, cuando se registra el pago más tarde).

| # | Entrega | Conexión | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| PD.1 | Retiro en la sucursal de la caja | Online | Sin promoción | Sin cobrar · retiro caja (ver Punto 13) |  |
| PD.2 | Retiro en la sucursal de la caja | Online | Con una promoción activa | Sin cobrar · retiro caja · + promo |  |
| PD.3 | Retiro en la sucursal de la caja | Offline | Sin promoción | Sin cobrar · retiro caja · offline |  |
| PD.4 | Retiro en la sucursal de la caja | Offline | Con una promoción activa | Sin cobrar · retiro caja · + promo · offline |  |
| PD.5 | Retiro en otra sucursal | Online | Sin promoción | Sin cobrar · retiro otra suc. (ver M3-R.8) |  |
| PD.6 | Retiro en otra sucursal | Online | Con una promoción activa | Sin cobrar · retiro otra suc. (ver M3-R.8) · + promo |  |
| PD.7 | Retiro en otra sucursal | Offline | Sin promoción | Sin cobrar · retiro otra suc. · offline |  |
| PD.8 | Retiro en otra sucursal | Offline | Con una promoción activa | Sin cobrar · retiro otra suc. · + promo · offline |  |
| PD.9 | Envío | Online | Sin promoción | Sin cobrar · envío |  |
| PD.10 | Envío | Online | Con una promoción activa | Sin cobrar · envío · + promo |  |
| PD.11 | Envío | Offline | Sin promoción | Sin cobrar · envío · offline |  |
| PD.12 | Envío | Offline | Con una promoción activa | Sin cobrar · envío · + promo · offline |  |

