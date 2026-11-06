# Matriz de combinaciones — Armar una venta (POS + tienda online)

Esto es distinto a `agent-os/audits/pos-manual-test-plan.md`. Ese archivo prueba **arreglos puntuales** (un bug de la auditoría, ya solucionado). Esta carpeta prueba **todas las combinaciones reales de armar una venta**, cruzando medio de pago, tipo de producto, modo de pago, entrega, conexión y promoción — para ir tildando de a poco, sin depender de que haya "pasado algo raro" antes.

Cuando una fila de esta matriz coincide con una prueba que ya existe en `pos-manual-test-plan.md`, la columna "Resultado esperado" lo dice entre paréntesis (ej. `(ver C1)`) en vez de repetir la explicación larga.

---

## Ejes y valores

| Eje | Valores | Dónde aplica |
|---|---|---|
| **Canal** | POS, Tienda online | Define el prefijo del archivo (`pos-*` / `tienda-*`) |
| **Tipo de producto** | Simple, Con variantes, Con vencimiento, Digital | Define el archivo |
| **Estado del lote** | Normal, Vencidas (pide confirmar), Lote en reclamo, Desfase (stock sin lote) | Solo en "Con vencimiento" — define el archivo (`*-vencimiento-<estado>.md`) |
| **Medio de pago** | Efectivo, Tarjeta, Transferencia, Mercado Pago, (solo POS) Mixto | Columna |
| **Recargo** | Sin recargo / Con recargo | Modifica Tarjeta y Mercado Pago (columna propia) |
| **Modo de pago** | Pagado ahora, Seña, Pagar después | Agrupa el archivo en sub-tablas |
| **Entrega** | Retiro en la sucursal de la caja/elegida, Retiro en otra sucursal, Envío | Columna (no aplica a Digital) |
| **Conexión** | Online, Offline | Columna — **solo POS** (la tienda no tiene cola offline) |
| **Promoción** | Sin promoción, Con una promoción, (solo variantes) Con promoción de una sola variante | Columna |
| **Tipo de comprador** (invitado / con cuenta) | — | **No se cruza.** Solo cambia a qué cuenta queda atada la orden (A6), no el pago ni el stock. Se prueba como variación puntual en un par de filas marcadas "+ comprador", no en todas. |

### Combinaciones que se podaron por ser imposibles (no solo "improbables")

- **Medio de pago no se cruza con "Pagar después".** Cuando el modo es "Pagar después" todavía no se eligió ningún medio — se registra recién al cobrar más tarde (eso ya lo prueba el Punto 13 de `pos-manual-test-plan.md`). Por eso las filas de "Pagar después" no tienen columna de medio de pago.
- **Mercado Pago — QR no existe offline.** El QR dinámico necesita pedirle un cobro a Mercado Pago en el momento; sin conexión no se puede generar ni confirmar. Las filas de Conexión = Offline excluyen "Mercado Pago – QR" (con y sin recargo); "Mercado Pago – alias manual" sí funciona offline, porque ahí el cajero solo confirma la venta sin esperar ningún pago en tiempo real.
- **Tienda online no tiene "Seña".** El checkout de la tienda es por el total o queda pendiente; no hay una forma de dejar una seña parcial desde la tienda (la seña es una herramienta del POS). Por eso los archivos `tienda-*` solo tienen dos modos: "Pagado ahora" (solo eligiendo Mercado Pago y completando el pago) y "Pendiente de pago" (cualquier otro medio, o Mercado Pago sin terminar de pagar).
- **Tienda online no tiene "Mixto".** El comprador elige un solo medio en el checkout.
- **Tienda online no tiene eje de Conexión.** La cola offline es del dispositivo del cajero; el navegador del comprador no tiene ese mecanismo.

### Cómo leer "Resultado esperado"

Para no repetir la misma frase larga cientos de veces, la columna usa tags cortos separados por `·`. Significan:

| Tag | Qué dice |
|---|---|
| `Pagada` | La venta/pedido queda completada, con el stock descontado |
| `Seña` | Queda "Parcialmente pagada": se descuenta/aparta solo lo que corresponde a la seña |
| `Sin cobrar` | Queda "Pagar después" / "Sin pagar": sin ningún pago registrado en el momento |
| `retiro caja` / `retiro otra suc.` / `envío` | De qué sucursal sale el stock (la de la caja/elegida, otra por M3, o la del envío) |
| `+ recargo` | El total incluye el recargo del medio elegido |
| `+ promo` | El total tiene el descuento de la promo activa aplicado |
| `+ promo variante` | El descuento aplica solo a la variante de la promo, no a las demás |
| `offline` | La venta se guarda en la cola del dispositivo y sube sola al reconectar |
| `pendiente` | El pedido de la tienda queda "sin pagar" esperando que se cobre (en el local, por link o por las instrucciones del medio elegido) |

Si una fila ya tiene una prueba dedicada en `pos-manual-test-plan.md`, el tag va seguido de `(ver <ID>)`.

---

## Preparación de datos (una sola vez por tipo de producto)

Reutilizá lo que ya armaste para `pos-manual-test-plan.md` (Punto 0) y sumale:

| Qué | Para qué |
|---|---|
| Producto simple, $1.000, sin vencimiento, con stock en Centro y en Norte | archivos `*-simple.md` |
| Producto con 2 variantes (ej. talle S y M), $1.000, con stock en Centro y Norte | archivos `*-variantes.md` |
| Producto con vencimiento, con un lote normal, uno por vencer (para forzar "vencidas"), uno en reclamo, y un desfase armado a propósito (stock sin lote) | archivos `*-vencimiento-*.md`, uno por estado |
| Producto digital (`isDigital`, con archivo configurado), $500 | archivos `*-digital.md` |
| Dos sucursales (Centro y Norte), las dos con retiro y envío habilitados | Entrega |
| Medios de pago habilitados en Centro: Efectivo, Tarjeta (con 10% de recargo), Transferencia, Mercado Pago (con 5% de recargo, sandbox conectado) | Medio de pago + Recargo |
| "Pagos múltiples" prendido | Mixto (solo POS) |
| Una promo activa de ejemplo ("Finde 20%", toda la tienda) y, para `*-variantes.md`, una promo de una sola variante | Promoción |

---

## Índice

| Archivo | Canal | Tipo de producto | Filas aprox. |
|---|---|---|---|
| `pos-simple.md` | POS | Simple | ~180 |
| `pos-variantes.md` | POS | Con variantes | ~270 |
| `pos-vencimiento-normal.md` | POS | Con vencimiento (lotes normales) | ~180 |
| `pos-vencimiento-vencidas.md` | POS | Con vencimiento (pide confirmar vencidas) | ~180 |
| `pos-vencimiento-reclamo.md` | POS | Con vencimiento (lote en reclamo) | ~180 |
| `pos-vencimiento-desfase.md` | POS | Con vencimiento (desfase sin lote) | ~180 |
| `pos-digital.md` | POS | Digital | ~60 |
| `tienda-simple.md` | Tienda online | Simple | ~48 |
| `tienda-variantes.md` | Tienda online | Con variantes | ~72 |
| `tienda-vencimiento-normal.md` | Tienda online | Con vencimiento (lotes normales) | ~48 |
| `tienda-vencimiento-vencidas.md` | Tienda online | Con vencimiento (pide confirmar vencidas) | ~48 |
| `tienda-vencimiento-reclamo.md` | Tienda online | Con vencimiento (lote en reclamo) | ~48 |
| `tienda-vencimiento-desfase.md` | Tienda online | Con vencimiento (desfase sin lote) | ~48 |
| `tienda-digital.md` | Tienda online | Digital | ~16 |

**Total: ~1.560 filas.** (Bajó de la estimación original de ~2.400 al podar las combinaciones imposibles de arriba — no porque se haya sacado cobertura, sino porque esas combinaciones no pueden pasar en la vida real.)

---

## Si algo falla

Mismo criterio que `pos-manual-test-plan.md`: anotá la fila, qué esperabas, qué pasó (con captura si podés) y si estabas en POS o tienda, celular o escritorio.
