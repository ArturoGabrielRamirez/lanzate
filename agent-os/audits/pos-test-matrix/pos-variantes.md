# POS · Producto con variantes

Ver `README.md` de esta carpeta para los ejes, la leyenda de tags y la preparación de datos.

**Preparación:** Producto con 2 variantes (Talle S y Talle M), $1.000 cada una, sin vencimiento, con stock en Centro (sucursal de la caja) y en Norte. La promo "de una sola variante" (`+ promo variante`) aplica siempre sobre Talle S; Talle M queda a precio normal en esas filas — ver Punto 10 de `pos-manual-test-plan.md` ("Campañas por variante").

---

## Pagado ahora

### Online

| # | Medio de pago | Entrega | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| PA.1 | Efectivo | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja |  |
| PA.2 | Efectivo | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo |  |
| PA.3 | Efectivo | Retiro en la sucursal de la caja | Con promoción de una sola variante | Pagada · retiro caja · + promo variante (ver 10.12) |  |
| PA.4 | Efectivo | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) |  |
| PA.5 | Efectivo | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo |  |
| PA.6 | Efectivo | Retiro en otra sucursal | Con promoción de una sola variante | Pagada · retiro otra suc. (ver M3-R.1) · + promo variante (ver 10.12) |  |
| PA.7 | Efectivo | Envío | Sin promoción | Pagada · envío |  |
| PA.8 | Efectivo | Envío | Con una promoción activa | Pagada · envío · + promo |  |
| PA.9 | Efectivo | Envío | Con promoción de una sola variante | Pagada · envío · + promo variante (ver 10.12) |  |
| PA.10 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja |  |
| PA.11 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo |  |
| PA.12 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Pagada · retiro caja · + promo variante (ver 10.12) |  |
| PA.13 | Tarjeta (sin recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) |  |
| PA.14 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo |  |
| PA.15 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con promoción de una sola variante | Pagada · retiro otra suc. (ver M3-R.1) · + promo variante (ver 10.12) |  |
| PA.16 | Tarjeta (sin recargo) | Envío | Sin promoción | Pagada · envío |  |
| PA.17 | Tarjeta (sin recargo) | Envío | Con una promoción activa | Pagada · envío · + promo |  |
| PA.18 | Tarjeta (sin recargo) | Envío | Con promoción de una sola variante | Pagada · envío · + promo variante (ver 10.12) |  |
| PA.19 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · + recargo (ver 14.1) |  |
| PA.20 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + recargo (ver 14.1) · + promo |  |
| PA.21 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Pagada · retiro caja · + recargo (ver 14.1) · + promo variante (ver 10.12) |  |
| PA.22 | Tarjeta (con recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) · + recargo (ver 14.1) |  |
| PA.23 | Tarjeta (con recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + recargo (ver 14.1) · + promo |  |
| PA.24 | Tarjeta (con recargo) | Retiro en otra sucursal | Con promoción de una sola variante | Pagada · retiro otra suc. (ver M3-R.1) · + recargo (ver 14.1) · + promo variante (ver 10.12) |  |
| PA.25 | Tarjeta (con recargo) | Envío | Sin promoción | Pagada · envío · + recargo (ver 14.1) |  |
| PA.26 | Tarjeta (con recargo) | Envío | Con una promoción activa | Pagada · envío · + recargo (ver 14.1) · + promo |  |
| PA.27 | Tarjeta (con recargo) | Envío | Con promoción de una sola variante | Pagada · envío · + recargo (ver 14.1) · + promo variante (ver 10.12) |  |
| PA.28 | Transferencia | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja |  |
| PA.29 | Transferencia | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo |  |
| PA.30 | Transferencia | Retiro en la sucursal de la caja | Con promoción de una sola variante | Pagada · retiro caja · + promo variante (ver 10.12) |  |
| PA.31 | Transferencia | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) |  |
| PA.32 | Transferencia | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo |  |
| PA.33 | Transferencia | Retiro en otra sucursal | Con promoción de una sola variante | Pagada · retiro otra suc. (ver M3-R.1) · + promo variante (ver 10.12) |  |
| PA.34 | Transferencia | Envío | Sin promoción | Pagada · envío |  |
| PA.35 | Transferencia | Envío | Con una promoción activa | Pagada · envío · + promo |  |
| PA.36 | Transferencia | Envío | Con promoción de una sola variante | Pagada · envío · + promo variante (ver 10.12) |  |
| PA.37 | Mercado Pago – QR (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja (ver A5) |  |
| PA.38 | Mercado Pago – QR (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja (ver A5) · + promo |  |
| PA.39 | Mercado Pago – QR (sin recargo) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Pagada · retiro caja (ver A5) · + promo variante (ver 10.12) |  |
| PA.40 | Mercado Pago – QR (sin recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) |  |
| PA.41 | Mercado Pago – QR (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo |  |
| PA.42 | Mercado Pago – QR (sin recargo) | Retiro en otra sucursal | Con promoción de una sola variante | Pagada · retiro otra suc. (ver M3-R.1) · + promo variante (ver 10.12) |  |
| PA.43 | Mercado Pago – QR (sin recargo) | Envío | Sin promoción | Pagada · envío |  |
| PA.44 | Mercado Pago – QR (sin recargo) | Envío | Con una promoción activa | Pagada · envío · + promo |  |
| PA.45 | Mercado Pago – QR (sin recargo) | Envío | Con promoción de una sola variante | Pagada · envío · + promo variante (ver 10.12) |  |
| PA.46 | Mercado Pago – QR (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · + recargo (ver 14.6) |  |
| PA.47 | Mercado Pago – QR (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + recargo (ver 14.6) · + promo |  |
| PA.48 | Mercado Pago – QR (con recargo) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Pagada · retiro caja · + recargo (ver 14.6) · + promo variante (ver 10.12) |  |
| PA.49 | Mercado Pago – QR (con recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) · + recargo (ver 14.6) |  |
| PA.50 | Mercado Pago – QR (con recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + recargo (ver 14.6) · + promo |  |
| PA.51 | Mercado Pago – QR (con recargo) | Retiro en otra sucursal | Con promoción de una sola variante | Pagada · retiro otra suc. (ver M3-R.1) · + recargo (ver 14.6) · + promo variante (ver 10.12) |  |
| PA.52 | Mercado Pago – QR (con recargo) | Envío | Sin promoción | Pagada · envío · + recargo (ver 14.6) |  |
| PA.53 | Mercado Pago – QR (con recargo) | Envío | Con una promoción activa | Pagada · envío · + recargo (ver 14.6) · + promo |  |
| PA.54 | Mercado Pago – QR (con recargo) | Envío | Con promoción de una sola variante | Pagada · envío · + recargo (ver 14.6) · + promo variante (ver 10.12) |  |
| PA.55 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja (ver K.7) |  |
| PA.56 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja (ver K.7) · + promo |  |
| PA.57 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Con promoción de una sola variante | Pagada · retiro caja (ver K.7) · + promo variante (ver 10.12) |  |
| PA.58 | Mercado Pago – alias manual | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) |  |
| PA.59 | Mercado Pago – alias manual | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo |  |
| PA.60 | Mercado Pago – alias manual | Retiro en otra sucursal | Con promoción de una sola variante | Pagada · retiro otra suc. (ver M3-R.1) · + promo variante (ver 10.12) |  |
| PA.61 | Mercado Pago – alias manual | Envío | Sin promoción | Pagada · envío |  |
| PA.62 | Mercado Pago – alias manual | Envío | Con una promoción activa | Pagada · envío · + promo |  |
| PA.63 | Mercado Pago – alias manual | Envío | Con promoción de una sola variante | Pagada · envío · + promo variante (ver 10.12) |  |
| PA.64 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja (ver C4 de 4/5) |  |
| PA.65 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja (ver C4 de 4/5) · + promo |  |
| PA.66 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Pagada · retiro caja (ver C4 de 4/5) · + promo variante (ver 10.12) |  |
| PA.67 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. (ver M3-R.1) |  |
| PA.68 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. (ver M3-R.1) · + promo |  |
| PA.69 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Con promoción de una sola variante | Pagada · retiro otra suc. (ver M3-R.1) · + promo variante (ver 10.12) |  |
| PA.70 | Mixto (Efectivo + Tarjeta) | Envío | Sin promoción | Pagada · envío |  |
| PA.71 | Mixto (Efectivo + Tarjeta) | Envío | Con una promoción activa | Pagada · envío · + promo |  |
| PA.72 | Mixto (Efectivo + Tarjeta) | Envío | Con promoción de una sola variante | Pagada · envío · + promo variante (ver 10.12) |  |

### Offline

*(Mercado Pago – QR no entra: necesita conexión en el momento. Ver README.)*

| # | Medio de pago | Entrega | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| PA.73 | Efectivo | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · offline (ver 8.1) |  |
| PA.74 | Efectivo | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · offline (ver E4) |  |
| PA.75 | Efectivo | Retiro en la sucursal de la caja | Con promoción de una sola variante | Pagada · retiro caja · + promo variante · offline |  |
| PA.76 | Efectivo | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · offline |  |
| PA.77 | Efectivo | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + promo · offline |  |
| PA.78 | Efectivo | Retiro en otra sucursal | Con promoción de una sola variante | Pagada · retiro otra suc. · + promo variante · offline |  |
| PA.79 | Efectivo | Envío | Sin promoción | Pagada · envío · offline |  |
| PA.80 | Efectivo | Envío | Con una promoción activa | Pagada · envío · + promo · offline |  |
| PA.81 | Efectivo | Envío | Con promoción de una sola variante | Pagada · envío · + promo variante · offline |  |
| PA.82 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · offline |  |
| PA.83 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · offline |  |
| PA.84 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Pagada · retiro caja · + promo variante · offline |  |
| PA.85 | Tarjeta (sin recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · offline |  |
| PA.86 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + promo · offline |  |
| PA.87 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con promoción de una sola variante | Pagada · retiro otra suc. · + promo variante · offline |  |
| PA.88 | Tarjeta (sin recargo) | Envío | Sin promoción | Pagada · envío · offline |  |
| PA.89 | Tarjeta (sin recargo) | Envío | Con una promoción activa | Pagada · envío · + promo · offline |  |
| PA.90 | Tarjeta (sin recargo) | Envío | Con promoción de una sola variante | Pagada · envío · + promo variante · offline |  |
| PA.91 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · + recargo · offline (ver 14.15) |  |
| PA.92 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + recargo · + promo · offline (ver 14.15) |  |
| PA.93 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Pagada · retiro caja · + recargo · + promo variante · offline (ver 14.15) |  |
| PA.94 | Tarjeta (con recargo) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · + recargo · offline |  |
| PA.95 | Tarjeta (con recargo) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + recargo · + promo · offline |  |
| PA.96 | Tarjeta (con recargo) | Retiro en otra sucursal | Con promoción de una sola variante | Pagada · retiro otra suc. · + recargo · + promo variante · offline |  |
| PA.97 | Tarjeta (con recargo) | Envío | Sin promoción | Pagada · envío · + recargo · offline |  |
| PA.98 | Tarjeta (con recargo) | Envío | Con una promoción activa | Pagada · envío · + recargo · + promo · offline |  |
| PA.99 | Tarjeta (con recargo) | Envío | Con promoción de una sola variante | Pagada · envío · + recargo · + promo variante · offline |  |
| PA.100 | Transferencia | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · offline |  |
| PA.101 | Transferencia | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · offline |  |
| PA.102 | Transferencia | Retiro en la sucursal de la caja | Con promoción de una sola variante | Pagada · retiro caja · + promo variante · offline |  |
| PA.103 | Transferencia | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · offline |  |
| PA.104 | Transferencia | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + promo · offline |  |
| PA.105 | Transferencia | Retiro en otra sucursal | Con promoción de una sola variante | Pagada · retiro otra suc. · + promo variante · offline |  |
| PA.106 | Transferencia | Envío | Sin promoción | Pagada · envío · offline |  |
| PA.107 | Transferencia | Envío | Con una promoción activa | Pagada · envío · + promo · offline |  |
| PA.108 | Transferencia | Envío | Con promoción de una sola variante | Pagada · envío · + promo variante · offline |  |
| PA.109 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · offline |  |
| PA.110 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · offline |  |
| PA.111 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Con promoción de una sola variante | Pagada · retiro caja · + promo variante · offline |  |
| PA.112 | Mercado Pago – alias manual | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · offline |  |
| PA.113 | Mercado Pago – alias manual | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + promo · offline |  |
| PA.114 | Mercado Pago – alias manual | Retiro en otra sucursal | Con promoción de una sola variante | Pagada · retiro otra suc. · + promo variante · offline |  |
| PA.115 | Mercado Pago – alias manual | Envío | Sin promoción | Pagada · envío · offline |  |
| PA.116 | Mercado Pago – alias manual | Envío | Con una promoción activa | Pagada · envío · + promo · offline |  |
| PA.117 | Mercado Pago – alias manual | Envío | Con promoción de una sola variante | Pagada · envío · + promo variante · offline |  |
| PA.118 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Sin promoción | Pagada · retiro caja · offline |  |
| PA.119 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Con una promoción activa | Pagada · retiro caja · + promo · offline |  |
| PA.120 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Pagada · retiro caja · + promo variante · offline |  |
| PA.121 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Sin promoción | Pagada · retiro otra suc. · offline |  |
| PA.122 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Con una promoción activa | Pagada · retiro otra suc. · + promo · offline |  |
| PA.123 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Con promoción de una sola variante | Pagada · retiro otra suc. · + promo variante · offline |  |
| PA.124 | Mixto (Efectivo + Tarjeta) | Envío | Sin promoción | Pagada · envío · offline |  |
| PA.125 | Mixto (Efectivo + Tarjeta) | Envío | Con una promoción activa | Pagada · envío · + promo · offline |  |
| PA.126 | Mixto (Efectivo + Tarjeta) | Envío | Con promoción de una sola variante | Pagada · envío · + promo variante · offline |  |

---

## Seña

Misma preparación. En vez de pagar el total, se cobra una seña parcial (ej. $300 de $1.000) con el medio de la fila.

### Online

| # | Medio de pago | Entrega | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| SE.1 | Efectivo | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja (ver 4/5-C6) |  |
| SE.2 | Efectivo | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo |  |
| SE.3 | Efectivo | Retiro en la sucursal de la caja | Con promoción de una sola variante | Seña · retiro caja · + promo variante |  |
| SE.4 | Efectivo | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) |  |
| SE.5 | Efectivo | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo |  |
| SE.6 | Efectivo | Retiro en otra sucursal | Con promoción de una sola variante | Seña · retiro otra suc. (ver M3-R.9) · + promo variante |  |
| SE.7 | Efectivo | Envío | Sin promoción | Seña · envío |  |
| SE.8 | Efectivo | Envío | Con una promoción activa | Seña · envío · + promo |  |
| SE.9 | Efectivo | Envío | Con promoción de una sola variante | Seña · envío · + promo variante |  |
| SE.10 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja |  |
| SE.11 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo |  |
| SE.12 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Seña · retiro caja · + promo variante |  |
| SE.13 | Tarjeta (sin recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) |  |
| SE.14 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo |  |
| SE.15 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con promoción de una sola variante | Seña · retiro otra suc. (ver M3-R.9) · + promo variante |  |
| SE.16 | Tarjeta (sin recargo) | Envío | Sin promoción | Seña · envío |  |
| SE.17 | Tarjeta (sin recargo) | Envío | Con una promoción activa | Seña · envío · + promo |  |
| SE.18 | Tarjeta (sin recargo) | Envío | Con promoción de una sola variante | Seña · envío · + promo variante |  |
| SE.19 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · + recargo (ver 14.7) |  |
| SE.20 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + recargo (ver 14.7) · + promo |  |
| SE.21 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Seña · retiro caja · + recargo (ver 14.7) · + promo variante |  |
| SE.22 | Tarjeta (con recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) · + recargo (ver 14.7) |  |
| SE.23 | Tarjeta (con recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + recargo (ver 14.7) · + promo |  |
| SE.24 | Tarjeta (con recargo) | Retiro en otra sucursal | Con promoción de una sola variante | Seña · retiro otra suc. (ver M3-R.9) · + recargo (ver 14.7) · + promo variante |  |
| SE.25 | Tarjeta (con recargo) | Envío | Sin promoción | Seña · envío · + recargo (ver 14.7) |  |
| SE.26 | Tarjeta (con recargo) | Envío | Con una promoción activa | Seña · envío · + recargo (ver 14.7) · + promo |  |
| SE.27 | Tarjeta (con recargo) | Envío | Con promoción de una sola variante | Seña · envío · + recargo (ver 14.7) · + promo variante |  |
| SE.28 | Transferencia | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja |  |
| SE.29 | Transferencia | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo |  |
| SE.30 | Transferencia | Retiro en la sucursal de la caja | Con promoción de una sola variante | Seña · retiro caja · + promo variante |  |
| SE.31 | Transferencia | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) |  |
| SE.32 | Transferencia | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo |  |
| SE.33 | Transferencia | Retiro en otra sucursal | Con promoción de una sola variante | Seña · retiro otra suc. (ver M3-R.9) · + promo variante |  |
| SE.34 | Transferencia | Envío | Sin promoción | Seña · envío |  |
| SE.35 | Transferencia | Envío | Con una promoción activa | Seña · envío · + promo |  |
| SE.36 | Transferencia | Envío | Con promoción de una sola variante | Seña · envío · + promo variante |  |
| SE.37 | Mercado Pago – QR (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja |  |
| SE.38 | Mercado Pago – QR (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo |  |
| SE.39 | Mercado Pago – QR (sin recargo) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Seña · retiro caja · + promo variante |  |
| SE.40 | Mercado Pago – QR (sin recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) |  |
| SE.41 | Mercado Pago – QR (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo |  |
| SE.42 | Mercado Pago – QR (sin recargo) | Retiro en otra sucursal | Con promoción de una sola variante | Seña · retiro otra suc. (ver M3-R.9) · + promo variante |  |
| SE.43 | Mercado Pago – QR (sin recargo) | Envío | Sin promoción | Seña · envío |  |
| SE.44 | Mercado Pago – QR (sin recargo) | Envío | Con una promoción activa | Seña · envío · + promo |  |
| SE.45 | Mercado Pago – QR (sin recargo) | Envío | Con promoción de una sola variante | Seña · envío · + promo variante |  |
| SE.46 | Mercado Pago – QR (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · + recargo |  |
| SE.47 | Mercado Pago – QR (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + recargo · + promo |  |
| SE.48 | Mercado Pago – QR (con recargo) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Seña · retiro caja · + recargo · + promo variante |  |
| SE.49 | Mercado Pago – QR (con recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) · + recargo |  |
| SE.50 | Mercado Pago – QR (con recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + recargo · + promo |  |
| SE.51 | Mercado Pago – QR (con recargo) | Retiro en otra sucursal | Con promoción de una sola variante | Seña · retiro otra suc. (ver M3-R.9) · + recargo · + promo variante |  |
| SE.52 | Mercado Pago – QR (con recargo) | Envío | Sin promoción | Seña · envío · + recargo |  |
| SE.53 | Mercado Pago – QR (con recargo) | Envío | Con una promoción activa | Seña · envío · + recargo · + promo |  |
| SE.54 | Mercado Pago – QR (con recargo) | Envío | Con promoción de una sola variante | Seña · envío · + recargo · + promo variante |  |
| SE.55 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja |  |
| SE.56 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo |  |
| SE.57 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Con promoción de una sola variante | Seña · retiro caja · + promo variante |  |
| SE.58 | Mercado Pago – alias manual | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) |  |
| SE.59 | Mercado Pago – alias manual | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo |  |
| SE.60 | Mercado Pago – alias manual | Retiro en otra sucursal | Con promoción de una sola variante | Seña · retiro otra suc. (ver M3-R.9) · + promo variante |  |
| SE.61 | Mercado Pago – alias manual | Envío | Sin promoción | Seña · envío |  |
| SE.62 | Mercado Pago – alias manual | Envío | Con una promoción activa | Seña · envío · + promo |  |
| SE.63 | Mercado Pago – alias manual | Envío | Con promoción de una sola variante | Seña · envío · + promo variante |  |
| SE.64 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja |  |
| SE.65 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo |  |
| SE.66 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Seña · retiro caja · + promo variante |  |
| SE.67 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. (ver M3-R.9) |  |
| SE.68 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. (ver M3-R.9) · + promo |  |
| SE.69 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Con promoción de una sola variante | Seña · retiro otra suc. (ver M3-R.9) · + promo variante |  |
| SE.70 | Mixto (Efectivo + Tarjeta) | Envío | Sin promoción | Seña · envío |  |
| SE.71 | Mixto (Efectivo + Tarjeta) | Envío | Con una promoción activa | Seña · envío · + promo |  |
| SE.72 | Mixto (Efectivo + Tarjeta) | Envío | Con promoción de una sola variante | Seña · envío · + promo variante |  |

### Offline

*(Mercado Pago – QR no entra: necesita conexión en el momento.)*

| # | Medio de pago | Entrega | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| SE.73 | Efectivo | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · offline (ver H.3) |  |
| SE.74 | Efectivo | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · offline |  |
| SE.75 | Efectivo | Retiro en la sucursal de la caja | Con promoción de una sola variante | Seña · retiro caja · + promo variante · offline |  |
| SE.76 | Efectivo | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · offline |  |
| SE.77 | Efectivo | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + promo · offline |  |
| SE.78 | Efectivo | Retiro en otra sucursal | Con promoción de una sola variante | Seña · retiro otra suc. · + promo variante · offline |  |
| SE.79 | Efectivo | Envío | Sin promoción | Seña · envío · offline |  |
| SE.80 | Efectivo | Envío | Con una promoción activa | Seña · envío · + promo · offline |  |
| SE.81 | Efectivo | Envío | Con promoción de una sola variante | Seña · envío · + promo variante · offline |  |
| SE.82 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · offline |  |
| SE.83 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · offline |  |
| SE.84 | Tarjeta (sin recargo) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Seña · retiro caja · + promo variante · offline |  |
| SE.85 | Tarjeta (sin recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · offline |  |
| SE.86 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + promo · offline |  |
| SE.87 | Tarjeta (sin recargo) | Retiro en otra sucursal | Con promoción de una sola variante | Seña · retiro otra suc. · + promo variante · offline |  |
| SE.88 | Tarjeta (sin recargo) | Envío | Sin promoción | Seña · envío · offline |  |
| SE.89 | Tarjeta (sin recargo) | Envío | Con una promoción activa | Seña · envío · + promo · offline |  |
| SE.90 | Tarjeta (sin recargo) | Envío | Con promoción de una sola variante | Seña · envío · + promo variante · offline |  |
| SE.91 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · + recargo · offline |  |
| SE.92 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + recargo · + promo · offline |  |
| SE.93 | Tarjeta (con recargo) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Seña · retiro caja · + recargo · + promo variante · offline |  |
| SE.94 | Tarjeta (con recargo) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · + recargo · offline |  |
| SE.95 | Tarjeta (con recargo) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + recargo · + promo · offline |  |
| SE.96 | Tarjeta (con recargo) | Retiro en otra sucursal | Con promoción de una sola variante | Seña · retiro otra suc. · + recargo · + promo variante · offline |  |
| SE.97 | Tarjeta (con recargo) | Envío | Sin promoción | Seña · envío · + recargo · offline |  |
| SE.98 | Tarjeta (con recargo) | Envío | Con una promoción activa | Seña · envío · + recargo · + promo · offline |  |
| SE.99 | Tarjeta (con recargo) | Envío | Con promoción de una sola variante | Seña · envío · + recargo · + promo variante · offline |  |
| SE.100 | Transferencia | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · offline |  |
| SE.101 | Transferencia | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · offline |  |
| SE.102 | Transferencia | Retiro en la sucursal de la caja | Con promoción de una sola variante | Seña · retiro caja · + promo variante · offline |  |
| SE.103 | Transferencia | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · offline |  |
| SE.104 | Transferencia | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + promo · offline |  |
| SE.105 | Transferencia | Retiro en otra sucursal | Con promoción de una sola variante | Seña · retiro otra suc. · + promo variante · offline |  |
| SE.106 | Transferencia | Envío | Sin promoción | Seña · envío · offline |  |
| SE.107 | Transferencia | Envío | Con una promoción activa | Seña · envío · + promo · offline |  |
| SE.108 | Transferencia | Envío | Con promoción de una sola variante | Seña · envío · + promo variante · offline |  |
| SE.109 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · offline |  |
| SE.110 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · offline |  |
| SE.111 | Mercado Pago – alias manual | Retiro en la sucursal de la caja | Con promoción de una sola variante | Seña · retiro caja · + promo variante · offline |  |
| SE.112 | Mercado Pago – alias manual | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · offline |  |
| SE.113 | Mercado Pago – alias manual | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + promo · offline |  |
| SE.114 | Mercado Pago – alias manual | Retiro en otra sucursal | Con promoción de una sola variante | Seña · retiro otra suc. · + promo variante · offline |  |
| SE.115 | Mercado Pago – alias manual | Envío | Sin promoción | Seña · envío · offline |  |
| SE.116 | Mercado Pago – alias manual | Envío | Con una promoción activa | Seña · envío · + promo · offline |  |
| SE.117 | Mercado Pago – alias manual | Envío | Con promoción de una sola variante | Seña · envío · + promo variante · offline |  |
| SE.118 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Sin promoción | Seña · retiro caja · offline |  |
| SE.119 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Con una promoción activa | Seña · retiro caja · + promo · offline |  |
| SE.120 | Mixto (Efectivo + Tarjeta) | Retiro en la sucursal de la caja | Con promoción de una sola variante | Seña · retiro caja · + promo variante · offline |  |
| SE.121 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Sin promoción | Seña · retiro otra suc. · offline |  |
| SE.122 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Con una promoción activa | Seña · retiro otra suc. · + promo · offline |  |
| SE.123 | Mixto (Efectivo + Tarjeta) | Retiro en otra sucursal | Con promoción de una sola variante | Seña · retiro otra suc. · + promo variante · offline |  |
| SE.124 | Mixto (Efectivo + Tarjeta) | Envío | Sin promoción | Seña · envío · offline |  |
| SE.125 | Mixto (Efectivo + Tarjeta) | Envío | Con una promoción activa | Seña · envío · + promo · offline |  |
| SE.126 | Mixto (Efectivo + Tarjeta) | Envío | Con promoción de una sola variante | Seña · envío · + promo variante · offline |  |

---

## Pagar después

No se elige medio de pago en el momento (eso lo cubre el Punto 13 de `pos-manual-test-plan.md`, cuando se registra el pago más tarde).

| # | Entrega | Conexión | Promoción | Resultado esperado | ✅/❌ |
|---|---|---|---|---|---|
| PD.1 | Retiro en la sucursal de la caja | Online | Sin promoción | Sin cobrar · retiro caja (ver Punto 13) |  |
| PD.2 | Retiro en la sucursal de la caja | Online | Con una promoción activa | Sin cobrar · retiro caja · + promo |  |
| PD.3 | Retiro en la sucursal de la caja | Online | Con promoción de una sola variante | Sin cobrar · retiro caja · + promo variante |  |
| PD.4 | Retiro en la sucursal de la caja | Offline | Sin promoción | Sin cobrar · retiro caja · offline |  |
| PD.5 | Retiro en la sucursal de la caja | Offline | Con una promoción activa | Sin cobrar · retiro caja · + promo · offline |  |
| PD.6 | Retiro en la sucursal de la caja | Offline | Con promoción de una sola variante | Sin cobrar · retiro caja · + promo variante · offline |  |
| PD.7 | Retiro en otra sucursal | Online | Sin promoción | Sin cobrar · retiro otra suc. (ver M3-R.8) |  |
| PD.8 | Retiro en otra sucursal | Online | Con una promoción activa | Sin cobrar · retiro otra suc. (ver M3-R.8) · + promo |  |
| PD.9 | Retiro en otra sucursal | Online | Con promoción de una sola variante | Sin cobrar · retiro otra suc. (ver M3-R.8) · + promo variante |  |
| PD.10 | Retiro en otra sucursal | Offline | Sin promoción | Sin cobrar · retiro otra suc. · offline |  |
| PD.11 | Retiro en otra sucursal | Offline | Con una promoción activa | Sin cobrar · retiro otra suc. · + promo · offline |  |
| PD.12 | Retiro en otra sucursal | Offline | Con promoción de una sola variante | Sin cobrar · retiro otra suc. · + promo variante · offline |  |
| PD.13 | Envío | Online | Sin promoción | Sin cobrar · envío |  |
| PD.14 | Envío | Online | Con una promoción activa | Sin cobrar · envío · + promo |  |
| PD.15 | Envío | Online | Con promoción de una sola variante | Sin cobrar · envío · + promo variante |  |
| PD.16 | Envío | Offline | Sin promoción | Sin cobrar · envío · offline |  |
| PD.17 | Envío | Offline | Con una promoción activa | Sin cobrar · envío · + promo · offline |  |
| PD.18 | Envío | Offline | Con promoción de una sola variante | Sin cobrar · envío · + promo variante · offline |  |

