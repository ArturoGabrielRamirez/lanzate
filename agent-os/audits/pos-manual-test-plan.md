# Pruebas manuales — Integridad de dinero (POS + tienda online)

Guía general: `agent-os/audits/pos-money-integrity-plan.md`
Cubre los puntos **1 a 7**. Cada punto que se termine suma su sección acá.

Cada prueba tiene: **preparación**, **pasos** y **resultado esperado**. Marcá ✅ / ❌ en la columna y, si algo falla, anotá qué viste.

Cada ID es único en todo el documento (la sección lo deja ver: por ejemplo `A2-R.1` es la prueba R.1 del punto A2, no la de Bloque 2, M3 ni M13, que usan la misma letra con otro prefijo).

**Este archivo prueba arreglos puntuales** (el bug que describe cada punto de `sales-full-audit-2026-10-28.md`, ya solucionado). Para probar **todas las combinaciones posibles de armar una venta** (medio de pago × tipo de producto × modo de pago × entrega × conexión × promoción × estado del lote), ver la carpeta `agent-os/audits/pos-test-matrix/`.

---

## 0. Preparación general (una sola vez)

Armá una **tienda de prueba** con:

| Qué | Cómo | Para qué |
|---|---|---|
| Producto A | Precio **$1.000**, una sola variante, con control de stock y **stock 10** en la sucursal principal. Con código de barras cargado (por ejemplo `7790001000011`) | casi todas las pruebas |
| Producto B | Precio **$300**, una variante | campañas que podrían subir el precio |
| Producto C | Precio **$333,33** | centavos |
| Producto D | Precio **$1.000**, con **"Permitir promociones" apagado** | campañas que no aplican |
| Producto E | Producto con **2 variantes** (talle S y M), $1.000 cada una | variantes |
| Sucursal principal | Medios de pago habilitados: **Efectivo, Tarjeta, Transferencia, Mercado Pago** (si tenés la cuenta conectada) | pagos |
| Segunda sucursal (opcional) | Con **tarifa de envío propia** ($1.500) y entrega habilitada | envío por sucursal |
| Configuración → Pagos | Al principio: **impuesto 0%, sin mínimo, sin envío, pagos múltiples apagados, fiado apagado** | se cambian por prueba |

Tené abiertas dos pestañas: **POS** (`/new-sale`) y **panel** (productos, campañas, configuración). Para la tienda online, una pestaña de **incógnito** con la tienda pública.

> Después de cada prueba que cambie la configuración (impuesto, mínimo, envío, campañas), **volvé al estado inicial** antes de seguir.

---

## Punto 1 — Precio promocional eliminado

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 1.1 | El campo ya no existe | Panel → Producto A → editar la variante | No aparece "Precio Promo". El precio queda solo en su fila. Guardar funciona | |
| 1.2 | Crear producto | Panel → crear un producto nuevo de punta a punta | En ningún paso aparece precio promocional ni "En oferta". Se crea bien | |
| 1.3 | Duplicar producto | Duplicá el Producto A | El duplicado se crea con el precio normal y sin precio promocional | |
| 1.4 | Listado y detalle del panel | Panel → listado de productos; abrí el detalle de una variante (en escritorio y en celular) | Solo se ve el precio normal: sin precio tachado ni línea "Promo". En celular, la fila muestra el precio normal | |
| 1.5 | Búsqueda del POS sin campaña | POS → buscá el Producto A | Muestra $1.000, sin tachado | |
| 1.6 | Tienda online sin campaña | Tienda pública → grilla y ficha del Producto A | $1.000, sin precio tachado ni cartel rojo "Oferta" | |
| 1.7 | Vista previa del editor de la tienda | Panel → editor de la tienda online → vista previa de productos | Los productos de ejemplo 2 y 4 muestran una campaña de ejemplo ("Hot Sale"), con precio tachado y cartel | |
| 1.8 | Dato viejo en la base (si podés) | Si alguna variante tiene precio promocional cargado de antes, vendela en el POS y en la tienda | Se cobra el **precio normal**. El promocional no se usa en ningún lado | |

---

## Punto 2 — Regla única de precio (campañas)

**Campaña base:** "Finde 20%", porcentaje 20, toda la tienda, activa, sin fecha de fin.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 2.1 | Campaña en la grilla de la tienda | Creá "Finde 20%". Tienda → inicio y `/products` | Producto A: **$800**, con $1.000 tachado y cartel "Finde 20%". *Puede tardar hasta 1 h en aparecer, porque la página se regenera cada hora; para verlo enseguida, redeploy o esperá* | |
| 2.2 | Campaña en la ficha | Tienda → ficha del Producto A | $800, $1.000 tachado y el cartel de la campaña | |
| 2.3 | Campaña en el POS | POS → agregá el Producto A | El carrito muestra $800 y $1.000 tachado, con el nombre de la campaña | |
| 2.4 | Producto que no acepta promos | POS y tienda → Producto D | Se ve y se cobra **$1.000**, sin campaña | |
| 2.5 | Precio fijo que subiría el precio | Pausá "Finde 20%". Creá "Fijo $500", precio fijo 500, toda la tienda | Producto B ($300) queda en **$300, sin promo**. Producto A ($1.000) queda en **$500** | |
| 2.6 | Precio fijo igual al normal | Creá "Fijo $300" sobre productos específicos: Producto B | Producto B sigue en $300, **sin** cartel de promo | |
| 2.7 | Dos campañas: gana la más barata | Activá "Finde 20%" y "Super 30%" (porcentaje 30, toda la tienda) | Producto A: **$700** con el cartel "Super 30%" | |
| 2.8 | Empate | Dos campañas del 20%, una que termina mañana y otra sin fin | Se muestra la que **termina antes** (mañana) | |
| 2.9 | Productos específicos | Campaña 20% solo para el Producto A | A: $800. B y C: precio normal | |
| 2.10 | Centavos | Campaña 15% sobre el Producto C ($333,33) | Se ve **$283,33**, no $283,3305 | |
| 2.11 | Campaña del 100% | Campaña 100% sobre el Producto B | Producto B a **$0**. Se puede vender | |
| 2.12 | Pausar | Con "Finde 20%" activa, pausala | En el POS deja de aplicar al instante, al agregar un producto o al abrir el cobro. En la tienda, cuando se regenera la página | |
| 2.13 | Campaña programada | Campaña que empieza mañana | Hoy no aplica en ningún lado | |
| 2.14 | Formulario: valor 0 | Crear campaña de precio fijo con valor 0 | No deja guardar | |
| 2.15 | Formulario: Combo | Crear campaña → tipo de descuento | **"Combo" no aparece** en las opciones | |
| 2.16 | Combo viejo (si existe en la base) | Si hay una campaña Combo creada antes | Se ve en la lista con su etiqueta, pero **no aplica descuento**. Al editarla, hay que elegir otro tipo para poder guardar | |
| 2.17 | Banner de promociones de la tienda | Tienda → sección de promociones activas | No muestra campañas Combo | |

---

## Punto 3 — Calculadora de totales y sin redondeo

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 3.1 | Opción de redondeo eliminada | Configuración → POS → Pantalla | No aparece "Redondear totales" | |
| 3.2 | Centavos exactos en el POS | Campaña 15% sobre el Producto C. POS → agregalo 3 veces | Total **$849,99** (3 × $283,33), sin redondeo a $850 | |
| 3.3 | Impuesto con centavos | Impuesto 21%. POS → Producto C × 3 sin campaña ($999,99) | IVA **$210,00**, total **$1.209,99** | |
| 3.4 | Envío en la tienda (sin cambios) | Configuración → envío de tienda $800. Tienda → checkout con entrega | Envío $800. Igual que antes de este cambio | |

---

## Puntos 4 y 5 — POS: servidor y pantalla

### 4/5-A. Impuesto

**Preparación:** impuesto **21%**.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| A1 | Resumen con IVA | POS → Producto A | Resumen: Subtotal $1.000, IVA (21%) $210, **Total $1.210**. El botón dice "Cobrar $1.210" | |
| A2 | Precarga del cobro | Abrí el cobro | La fila de pago se precarga con **$1.210** y la barra dice "Balanceado" | |
| A3 | Venta pagada | Confirmá en efectivo $1.210 | La venta queda **Pagada / Completada** y el stock del Producto A baja 1 | |
| A4 | Ticket | Abrí la orden → imprimir ticket | Subtotal $1.000, Impuestos $210, **TOTAL $1.210**. La cuenta cierra | |
| A5 | QR de Mercado Pago | Abrí el cobro → método Mercado Pago → QR | El QR se genera por **$1.210** | |
| A6 | Impuesto + campaña | Con "Finde 20%" activa | Subtotal $1.000, Descuento −$200, IVA $168 (21% de $800), **Total $968** | |

### 4/5-B. Campañas y cambio de precio

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| B1 | Desde la búsqueda | "Finde 20%" activa. POS → buscá el Producto A | El resultado muestra **$800**, $1.000 tachado y el cartel de la campaña | |
| B2 | Con el lector de códigos | Escaneá el código del Producto A (lector USB o cámara) | El carrito muestra **$800** con la campaña. Antes se veía siempre $1.000 | |
| B3 | Línea "Descuento" | Con el Producto A en el carrito | El resumen muestra Subtotal $1.000, **Descuento −$200**, Total $800 | |
| B4 | Promo que termina antes de confirmar | Armá el carrito con la campaña aplicada y abrí el cobro. En otra pestaña **pausá la campaña**. Volvé y confirmá | Aviso: *"Lamentablemente la promoción de Producto A ya terminó…"*. No se crea la venta. El carrito pasa a $1.000 y el cobro se actualiza a $1.000 si había una sola fila de pago | |
| B5 | Cambio del precio base | Carrito con el Producto A y el cobro abierto. En el panel cambiá su precio a $1.100. Confirmá | Aviso *"Los precios cambiaron…"*. No se crea la venta. Todo se actualiza a $1.100 | |
| B6 | Varias filas de pago y precio cambiado | Pagos múltiples activados. Pagá con 2 filas ($400 + $400) y repetí B4 | Aparece el aviso. Las filas **no** se tocan y la barra muestra cuánto falta | |
| B7 | Cambiar la cantidad | Producto A × 1 → subí a 3 | El total se actualiza solo (con la campaña: $2.400). Mientras actualiza, Confirmar queda deshabilitado un instante | |
| B8 | Cambiar de sucursal | Con productos en el carrito, cambiá de sucursal | Los precios y el envío se recalculan para la sucursal nueva | |

### 4/5-C. Pagos

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| C1 | Vuelto | Venta de $1.000 pagada con **$1.500 en efectivo** | La barra dice "Vuelto: $500". La venta queda **Pagada**. En el detalle, el pago figura por **$1.000**. El ticket muestra "Vuelto $500" | |
| C2 | Reembolso con vuelto | En la venta de C1, reembolsá todo | El máximo a reembolsar es **$1.000**, no $1.500. Después del reembolso queda "Reembolsada" | |
| C3 | Tarjeta de más | Venta de $1.000, pagá $1.200 con tarjeta | No se puede confirmar, o el servidor responde *"El pago supera el total por $200. Solo el efectivo puede tener vuelto"* | |
| C4 | Mixto con vuelto | Pagos múltiples activados. Venta de $800: tarjeta $500 + efectivo $500 | Vuelto $200. El pago en efectivo queda en $300 y el ticket muestra "Vuelto $200" | |
| C5 | Pago insuficiente | Venta de $1.000, pagá $700 (modo Cobrada) | No deja confirmar. Si se fuerza, el servidor responde *"faltan $300"* | |
| C6 | Seña | Modo Reservada (seña), pagá $200 sobre $1.000 | Se crea la venta "Parcialmente pagada" | |
| C7 | Método apagado | Apagá Transferencia en la sucursal *con el cobro ya abierto* y confirmá con Transferencia | Aviso *"El medio de pago no está habilitado en esta sucursal"* y los métodos se recargan | |
| C8 | Fiado apagado | Fiado desactivado | "Cuenta corriente" no aparece. *(Nota: el fiado igual tiene sus propios pendientes; ver la guía)* | |
| C9 | Pagos múltiples apagados | Con pagos múltiples desactivados, intentá agregar una segunda fila | No se puede. El servidor también lo rechaza | |
| C10 | Doble confirmación | En la confirmación, apretá **Enter dos veces rápido** (o doble clic) | Se crea **una sola** venta | |

### 4/5-D. Mínimo, envío y modos

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| D1 | Debajo del mínimo | Mínimo $5.000. Carrito de $1.000 | El resumen avisa del mínimo y "Cobrar" queda deshabilitado | |
| D2 | Mínimo sobre productos | Mínimo $1.100, impuesto 21%, Producto A ($1.000 + IVA = $1.210) | **No llega**: el mínimo se mide sobre los productos con descuento, sin impuesto ni envío | |
| D3 | ~~Presupuesto debajo del mínimo~~ | **No aplica (2026-10-30):** los presupuestos se quitaron del POS (auditoría de ventas, M5). En su lugar: el checkout muestra solo Cobrado, Sin cobrar y Seña, y la tecla `4` no cambia el modo | Sin opción "Presupuesto" en el checkout ni en Configuración → POS | |
| D4 | Envío de la sucursal | Sucursal con tarifa propia $1.500 y entrega | El resumen muestra **Envío $1.500** (no la tarifa de la tienda) | |
| D5 | Envío gratis por umbral | Umbral de envío gratis $5.000, carrito de $6.000 con entrega | Envío "Gratis" | |
| D6 | Umbral después del descuento | Umbral $10.000, productos por $11.000 con $2.000 de descuento | **Paga envío** (se mide sobre $9.000) | |
| D7 | Notas | Escribí notas en la orden y confirmá | Las notas aparecen en el detalle de la orden | |

### 4/5-E. Sin conexión

> Para simular falta de conexión: en las herramientas del navegador (F12) → Network → **Offline**.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| E1 | Precio estimado | Con productos en el carrito, poné **Offline** y cambiá una cantidad | El resumen muestra "Precio estimado…" y el total se calcula igual | |
| E2 | Venta sin conexión | Offline → confirmá una venta en efectivo | Aparece "venta encolada". Volvé a **Online**: en unos segundos la venta aparece en "Últimas ventas" | |
| E3 | Hora de la venta | Repetí E2 dejando unos minutos en Offline antes de volver | La venta queda con la **hora en que se hizo**, no con la hora en que se sincronizó | |
| E4 | Promo que termina mientras no hay conexión | Creá una campaña 20% con **fecha de fin dentro de ~5 minutos**. Offline → vendé el Producto A a $800 → esperá a que pase la fecha de fin → volvé a Online | La venta se crea a **$800**, porque se evalúa a la hora en que se hizo. No se rechaza | |
| E4b | Pausar no es retroactivo | Igual que E4, pero en vez de esperar la fecha de fin, **pausá** la campaña desde otro dispositivo antes de volver a Online | La venta se crea a **$1.000** y queda Parcialmente pagada (faltan $200), con aviso. La pausa no tiene fecha, así que una campaña pausada ya no aplica a ninguna venta, tampoco a las hechas antes. *Es el comportamiento esperado* | |
| E5 | Precio base cambiado sin conexión | Offline → vendé a $1.000 → cambiá el precio a $1.100 desde otro dispositivo → Online | La venta se crea a $1.100 y queda **Parcialmente pagada** (faltan $100). El stock baja igual | |
| E6 | Cobrar la diferencia | En la venta de E5, agregá un pago de $100 | Queda Pagada y **el stock no vuelve a bajar** | |

---

## Punto 6 — Tienda online

**Preparación:** impuesto **21%**. Usá la tienda en una pestaña de incógnito.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 6.1 | "+ IVA" en el catálogo | Grilla y ficha del Producto A | Al lado del precio aparece "+ IVA". Con impuesto 0% **no** aparece | |
| 6.2 | IVA en el checkout | Agregá el Producto A al carrito → checkout | Resumen: Subtotal $1.000, **IVA (21%) $210**, Total **$1.210** | |
| 6.3 | Pago con Mercado Pago | Confirmá con Mercado Pago | Bricks cobra **$1.210** | |
| 6.4 | Orden en el panel | Abrí la orden en el panel → ticket | IVA $210, total $1.210, la cuenta cierra | |
| 6.5 | Descuento en el resumen | "Finde 20%" activa, impuesto 0% | Resumen: Subtotal $1.000, **Descuento −$200**, Total $800. Ticket del panel: Subtotal $1.000, Descuento −$200, Total $800 | |
| 6.6 | Descuento + IVA | "Finde 20%" e impuesto 21% | Subtotal $1.000, Descuento −$200, IVA $168, Total **$968** | |
| 6.7 | Mínimo | Mínimo $5.000, carrito de $3.000 | Aviso *"El monto mínimo de compra es $5.000"* y el botón de confirmar deshabilitado | |
| 6.8 | Promo que termina en el checkout | Con el resumen mostrando la campaña, pausala desde el panel y confirmá | Aviso *"Lamentablemente la promoción de… ya terminó"*. No se crea la orden. El resumen pasa a $1.000 y al confirmar de nuevo se crea | |
| 6.9 | Precio base cambiado | Con el checkout abierto, cambiá el precio en el panel y confirmá | Aviso *"Los precios cambiaron…"* y el resumen se actualiza | |
| 6.10 | Sin recargo | Poné un recargo de 10% en "Tarjeta" (configuración del medio de pago). Checkout → elegí Tarjeta | **No** aparece "Recargo" ni en el selector ni en el resumen. El total no cambia | |
| 6.11 | Envío de la sucursal | Elegí la segunda sucursal (tarifa $1.500) con entrega | El resumen muestra Envío $1.500 | |
| 6.12 | Comprador con sesión | Repetí 6.2 logueado como comprador | Mismo resultado. La orden queda asociada a la cuenta | |
| 6.13 | Pago no-MP | Confirmá con Transferencia o Efectivo | Se crea la orden (pendiente de pago) con el total con IVA | |

---

## Punto 7 — Ticket, detalle y seguimiento

**Dónde:**
- **Ticket:** Panel → Órdenes → botón imprimir de una orden, o Detalle de la orden → "Imprimir".
- **Detalle:** Panel → Órdenes → abrir la orden.
- **Seguimiento del comprador:** tienda online → `/s/{tienda}/orders/{orden}`, la página a la que te lleva después de comprar.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 7.1 | Renglón con campaña (ticket) | "Finde 20%" activa. Vendé el Producto A en el POS e imprimí el ticket | Renglón "Producto A · 1 · $1.000 · **$1.000**" y debajo "**Descuento · Finde 20%** −$200". Bloque: Subtotal $1.000, Descuento −$200, TOTAL $800. **Nada tachado** | |
| 7.2 | Dos productos, uno con campaña | Campaña solo para el Producto A. Vendé A + B | Los renglones suman el Subtotal ($1.300) y el total cierra ($1.100) | |
| 7.3 | Con IVA y envío | Impuesto 21% + entrega con envío. Imprimí el ticket | Subtotal − Descuento + Impuestos + Envío = TOTAL, y se ve | |
| 7.4 | Recibido y vuelto (ticket) | Venta de $1.000 pagada con $1.500 en efectivo | En "Pagado con": Efectivo $1.000 y debajo "Recibido $1.500". Abajo, "Vuelto $500" | |
| 7.5 | Recibido y vuelto (panel) | Abrí la venta de 7.4 en el panel → Pagos | Debajo del monto: "Recibido $1.500 · Vuelto $500" | |
| 7.6 | Campaña en el detalle del panel | Abrí la venta de 7.1 → Productos | Debajo del total del producto: "−$200 · Finde 20%" | |
| 7.7 | Renombrar la campaña | Renombrá "Finde 20%" a "Otro nombre" y volvé a imprimir el ticket de 7.1 | Sigue diciendo "**Finde 20%**" (el nombre que tenía cuando se vendió) | |
| 7.8 | Seguimiento del comprador | Comprá en la tienda online el Producto A con campaña, IVA y envío. Abrí el seguimiento | Renglón $1.000 con "Descuento · Finde 20% −$200" debajo. Después Subtotal, Descuento, IVA, Envío y Total, y la cuenta cierra | |
| 7.9 | Seguimiento sin extras | Compra sin campaña, sin IVA y con retiro | Solo el renglón, Subtotal y Total: no aparecen líneas en $0 | |
| 7.10 | Orden vieja | Imprimí el ticket de una venta hecha **antes** de estos cambios que haya tenido descuento | Se imprime sin romperse. "Descuento" aparece sin nombre de campaña. *Si tenía el subtotal mal grabado, la cuenta puede no cerrar: ver `pos-point-9-legacy-subtotal.md` — descartado desde el 2026-10-26, solo se retoma si aparece data real con el formato viejo* | |
| 7.11 | Venta de la tienda online en el panel | Abrí en el panel la compra de 7.8 e imprimí el ticket | Mismo formato que una venta del POS, con "Descuento · Finde 20%" | |

---

## Punto 8 — Ventas sin internet

> **Cómo simular cada cosa (F12 → Network):**
> - **Sin conexión:** desplegable de velocidad → **Offline**.
> - **"Internet mentiroso"** (el navegador cree que hay conexión pero el servidor no responde): clic derecho sobre cualquier pedido a tu dominio → **Block request domain**. Para desbloquear: pestaña **Network request blocking** → destildar.
> - **Ver la cola del aparato:** F12 → Application → IndexedDB → la base de la cola de ventas.

**Dónde se ve:**
- **POS:** arriba de todo aparece una barra **ámbar** ("N ventas sin subir") o **roja** ("…necesitan revisión") mientras haya ventas guardadas en el aparato. "Ver" abre el panel "Ventas sin subir".
- **Panel → Órdenes:** ícono de wifi tachado junto al número de las ventas sin conexión **con avisos**.
- **Detalle de la orden:** tarjeta "Venta cobrada sin conexión", y en el historial el evento "Venta cobrada sin conexión" en lugar de "Orden creada".

### 8-A. Cola confiable

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 8.1 | Venta sin conexión básica | Offline → vendé el Producto A en efectivo | Toast "Guardada offline…", el carrito se limpia y aparece la barra ámbar "1 venta sin subir". Volvé a Online: en unos segundos la barra desaparece y la venta está en "Últimas ventas" | |
| 8.2 | Panel de ventas sin subir | Offline → hacé 2 ventas → tocá "Ver" en la barra | El panel lista las 2 con hora, "N productos · CASH", total y estado "Pendiente". El texto explica que no hay que borrar los datos del navegador | |
| 8.3 | Internet mentiroso | Online, pero bloqueá el dominio (Block request domain) → confirmá una venta | **No** aparece "error inesperado": aparece "No hubo respuesta del servidor. La venta quedó guardada…", el cobro se cierra y la barra muestra 1. Desbloqueá: la venta sube sola | |
| 8.4 | Sin duplicados | Repetí 8.3 pero desbloqueá **justo después** de confirmar (para que el servidor sí la haya grabado) | En Órdenes hay **una sola** venta, no dos | |
| 8.5 | Corte a mitad de envío | Offline → venta → volvé a Online y en el mismo segundo pasá a Offline otra vez | La venta queda "Reintentando" (nunca trabada en "Subiendo…"). Al volver a Online, sube | |
| 8.6 | Pestaña cerrada a mitad de envío | Como 8.5, pero cerrá la pestaña en lugar de volver a Offline. Esperá **2 minutos** y abrí el POS | La venta se reintenta y sube | |
| 8.7 | Servidor caído un rato largo | Bloqueá el dominio con ventas en la cola y dejá pasar **5 minutos o más** | Siguen en "Reintentando" con "Próximo intento: HH:MM:SS" (espera de hasta 60 s). **No** pasan a revisión. Al desbloquear, suben | |
| 8.8 | Reintentar ahora | Con una venta "Reintentando", tocá "Reintentar ahora" ya desbloqueado | Sube enseguida, sin esperar el próximo intento | |
| 8.9 | Dos pestañas del POS | Abrí el POS en dos pestañas. Offline → venta en una → Online con las dos abiertas | Se crea **una** venta, sin errores ni toasts falsos en la otra pestaña. La barra desaparece en las dos | |
| 8.10 | No se pudo guardar en el aparato | *Difícil de forzar:* en una ventana de incógnito de Firefox, o con el almacenamiento del sitio lleno. Offline → confirmá | Error "No se pudo guardar la venta en este dispositivo. No cierres el cobro…". El cobro **queda abierto** y el carrito **no se limpia** | |

### 8-B. Revisión y descarte

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 8.11 | Stock insuficiente al subir | Producto con stock 1. Offline → vendé 1 en el POS → desde otro dispositivo vendé ese último → Online | La barra se pone **roja**, la venta queda "Necesita revisión" con "No hay stock suficiente para cargarla. Ajustá el stock y reintentá, o descartala" | |
| 8.12 | Reintentar después de arreglar | En 8.11, cargá stock y tocá "Reintentar ahora" | Sube, la barra desaparece y la venta queda en Órdenes | |
| 8.13 | Descartar | Repetí 8.11 → "Descartar" | Confirmación con hora, total, cantidad y medio de pago. Al confirmar: "Venta descartada…" y desaparece del panel. En **Actividad** aparece "Venta sin conexión descartada", con quién la descartó | |
| 8.14 | Descartar sin permiso | Repetí 8.11 con un empleado **sin** "Modificar y cancelar órdenes" → "Descartar" → confirmar | Error de permiso. La venta **sigue** en el panel | |
| 8.15 | Descartar sin conexión | Con una venta en revisión, Offline → "Descartar" → confirmar | "No se pudo descartar la venta…". La venta sigue en el panel (no se borra sin dejar registro) | |

### 8-C. Otro usuario u otra tienda en el mismo aparato

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 8.16 | Otro cajero | Cajero A: Offline → venta → cerrá sesión (ya Online). Entrá con el cajero B al POS de la misma tienda | La venta **no** sube a nombre de B. La barra muestra 1 y el panel dice "1 venta es de otro cajero u otra tienda…". Volvé a entrar con A: sube a nombre de A | |
| 8.17 | Otra tienda | Mismo usuario: Offline → venta en la tienda 1 → Online → abrí el POS de la tienda 2 | Igual que 8.16: espera. Al volver al POS de la tienda 1, sube | |

### 8-D. Avisos en la orden

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 8.18 | Precio cambiado sin conexión | Repetí E5 (Offline → vendé a $1.000 → cambiá el precio a $1.100 desde otro dispositivo → Online). Abrí la orden | Tarjeta ámbar "Venta cobrada sin conexión": "Se cobró el dd/mm/aaaa hh:mm y se subió el …", y los avisos "Producto A: en el mostrador se cobró $1.000, pero el precio vigente era $1.100", la diferencia del total y "Faltaron $100 por cobrar" | |
| 8.19 | Historial | En la misma orden → historial | El primer evento dice "Venta cobrada sin conexión" | |
| 8.20 | Ícono en la lista | Panel → Órdenes | La venta de 8.18 tiene el ícono de wifi tachado junto al número, con el texto "Cobrada sin conexión, con avisos…" al pasar el mouse. Probalo en la vista de **filas** y en la de **tarjetas** | |
| 8.21 | Sin avisos, sin ícono | Abrí la venta de 8.1 (sin cambios de precio) | En el detalle aparece la tarjeta gris "Venta cobrada sin conexión" **sin** lista de avisos. En la lista de órdenes **no** tiene ícono | |
| 8.22 | Venta normal | Abrí una venta hecha con conexión | No aparece la tarjeta y el historial dice "Orden creada" | |
| 8.23 | Más de 72 h | *Opcional:* Offline → venta → cambiá la hora del sistema 4 días hacia adelante → Online | La orden muestra el aviso "Se subió más de 72 horas después de cobrarse" y se evaluó a precios actuales | |

---

## Punto 10 — Campañas por variante

**Preparación:** un producto "Remera" con 4 variantes a $1.000: Rojo / M, Rojo / L, Azul / M y Azul / L. Las campañas se crean en Panel → Productos → Campañas.

### 10-A. Crear y editar

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 10.1 | Selector de variantes | Nueva campaña "Rojo 20%" → Productos específicos → buscá y elegí "Remera" | Debajo de la Remera aparece "Todas las variantes / Elegir variantes", con "Todas" marcado | |
| 10.2 | Elegir dos variantes | "Elegir variantes" → marcá Rojo / M y Rojo / L → guardá | Se guarda. En la lista de campañas, debajo de "Productos específicos" dice "Remera · Rojo / M, Rojo / L". El detalle de la campaña muestra lo mismo | |
| 10.3 | Ninguna marcada | "Elegir variantes" sin marcar ninguna → guardar | No guarda. Debajo de la Remera dice "Elegí al menos una variante" | |
| 10.4 | Todas marcadas | "Elegir variantes" con las 4 marcadas → guardá → reabrí la campaña | Al reabrirla dice "Todas las variantes": se guardó como producto entero | |
| 10.5 | Editar | Abrí "Rojo 20%" (de 10.2) | Arranca en "Elegir variantes" con Rojo / M y Rojo / L marcadas | |
| 10.6 | Pasar a todas | En 10.5 elegí "Todas las variantes" y guardá | La lista dice "Remera" sola. Las 4 variantes salen a $800 en el POS | |
| 10.7 | Producto de una variante | Elegí un producto que tiene una sola variante | No aparece el selector | |
| 10.8 | Muchas variantes | Elegí un producto con más de 8 variantes → "Elegir variantes" | Aparece "Filtrar variantes…". Al escribir "Rojo" quedan solo esas | |
| 10.9 | Cambiar a toda la tienda | Editá "Rojo 20%" → alcance "Toda la tienda" → guardá → volvé a "Productos específicos" | La campaña aplica a todo mientras está en "Toda la tienda". Al volver, la lista de productos arranca vacía | |
| 10.10 | Campañas viejas | Abrí una campaña creada antes de este cambio | Sus productos aparecen con "Todas las variantes" y se cobra igual que antes | |

### 10-B. Precio en el POS y en la tienda

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 10.11 | POS: búsqueda | Con "Rojo 20%" (Rojo / M y Rojo / L), buscá "Remera" en el POS | Rojo / M y Rojo / L a $800 con la campaña; Azul / M y Azul / L a $1.000 | |
| 10.12 | POS: venta | Vendé Rojo / M + Azul / M e imprimí el ticket | Total $1.800. "Descuento · Rojo 20%" aparece **solo** debajo de Rojo / M | |
| 10.13 | Tienda online: detalle | Abrí la Remera en la tienda | Al elegir Rojo / M se ve $800 con la campaña; al elegir Azul / M, $1.000 | |
| 10.14 | Tienda online: compra | Comprá Rojo / M + Azul / M | El checkout y la orden dan $1.800; el seguimiento muestra el descuento solo en Rojo / M | |
| 10.15 | Dos campañas | "Remera 10%" (producto entero) y "Rojo 20%" (Rojo / M y Rojo / L) a la vez | Rojo / M a $800 (gana la más barata); Azul / M a $900 | |
| 10.16 | Variante nueva con "Elegir variantes" | Con "Rojo 20%" activa, creá la variante Rojo / XL | Rojo / XL sale a $1.000: no entra hasta que edites la campaña | |
| 10.17 | Variante nueva con "Todas" | Con "Remera 10%" (producto entero), creá Verde / M | Verde / M sale a $900: entra sola | |
| 10.18 | Promo que cambia en el carrito | En el POS cargá Rojo / M a $800 → desde otra pestaña sacá Rojo / M de la campaña → cobrá | Aviso de que la promo terminó y el precio pasa a $1.000 (igual que con una campaña terminada, punto 5) | |
| 10.19 | Sin conexión: se saca la variante | Offline → vendé Rojo / M a $800 → desde otro dispositivo sacá Rojo / M de la campaña → Online | La venta se graba a $1.000 y queda Parcialmente pagada (faltan $200), con aviso en la orden. Igual que E4b: la lista de productos y variantes de la campaña no tiene historial, vale la de cuando se sube la venta. *Es el comportamiento esperado* | |

### 10-C. Lista, flyer y avisos

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 10.20 | Flyer | Generá el flyer de "Rojo 20%" | La línea de productos dice "Remera · Rojo / M, Rojo / L" y usa la foto de la Remera | |
| 10.21 | Vencidos en otra variante | Lote vencido solo en Azul / M | "Rojo 20%" **no** muestra el aviso de vencidos; una campaña de la Remera entera **sí** | |
| 10.22 | Vencidos en la variante elegida | Lote vencido en Rojo / M | "Rojo 20%" **sí** muestra el aviso | |
| 10.23 | Marca "En campaña" | Panel → Productos con "Rojo 20%" activa | La Remera tiene la marca "En campaña" | |

---

## Punto 11 — Stock y lotes en los dos canales

**Preparación:**
- **Remera** (sin vencimiento) con 2 unidades en la sucursal.
- **Yogur** (con vencimiento) con estos lotes en la misma sucursal, cargados desde Vencimientos:

| Lote | Unidades | Vence |
|---|---|---|
| A | 2 | en 10 días |
| B | 3 | en 20 días |
| C | 2 | ayer (vencido) |
| D | 4 | en 15 días, **en reclamo** (reportá un ajuste "a crédito" y aprobalo) |

El stock del Yogur es 11, la suma de los lotes. Cada prueba parte de esta preparación, salvo que diga otra cosa.

### 11-A. Reservas online

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 11.1 | El POS respeta lo reservado | En la tienda online, pedí 2 Remeras con retiro, sin pagar. En el POS buscá "Remera" | Muestra "Sin stock". Si ya estaba en el carrito, al cobrar sale *"Sin stock suficiente de Remera: no quedan unidades para vender (2 reservadas por pedidos)"* | |
| 11.2 | Se libera al cancelar | Cancelá el pedido online de 11.1 y volvé a buscar en el POS | Remera: 2 unidades | |
| 11.3 | Reservas y lotes buenos | En la tienda pedí 5 Yogures. En el POS vendé 1 Yogur | El POS muestra "0 unidades · +2 vencidas" y pide confirmar. Al vender, baja el lote **C**, no el A ni el B. Cuando se cobra el pedido online, salen A y B | |

### 11-B. Lotes en la venta del POS

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 11.4 | Lo que muestra la búsqueda | Buscá "Yogur" en el POS | "5 unidades · +2 vencidas": el lote en reclamo no cuenta | |
| 11.5 | Venta normal | Vendé 3 Yogures | Sin popup. Lotes: A queda en 0, B en 2. El stock baja a 8 | |
| 11.6 | Vencidas con confirmación | Cargá 6 Yogures en el carrito → Cobrar | El renglón dice "Incluye 1 vencida". Al cobrar aparece **"Unidades de lotes vencidos"**: *"Yogur: 1 unidad sale de lotes vencidos. ¿Querés venderlas igual?"*. **Cancelar** vuelve al cobro sin vender | |
| 11.7 | Vender igual | En 11.6, apretá **Vender igual** | Se vende. A y B quedan en 0, C en 1. En el detalle de la orden: *"Avisos de stock de esta venta · Yogur: se vendió 1 unidad de lotes vencidos (confirmado por el cajero)"*, y en la línea de tiempo "Aviso de stock" | |
| 11.8 | Tope del carrito | Sumá Yogures con + | No pasa de 7: *"Solo hay 7 unidades para vender"* | |
| 11.9 | Lote en reclamo | Cualquier venta de Yogur | El lote D nunca baja | |
| 11.10 | Cambió mientras armabas el carrito | Cargá 5 Yogures. En otra pestaña del POS vendé 1. Volvé y cobrá | El popup aparece al cobrar (1 unidad de lotes vencidos), aunque el carrito no lo mostraba | |

### 11-C. Tienda online

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 11.11 | Sin vencidas ni reclamos | Abrí el Yogur en la tienda | Se pueden comprar hasta 5. No deja pedir 6 | |

### 11-D. Cobros posteriores

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 11.12 | "Pagar después" | Vendé 2 Yogures con "Pagar después". Después registrá el pago desde el detalle | Al crearla no se toca ningún lote. Al cobrarla baja el lote A | |
| 11.13 | Cobro posterior con vencidas | Dejá solo el lote C (vencido). Vendé 1 con "Pagar después" y registrá el pago | Se cobra sin popup (la mercadería ya salió). En la orden: *"se descontó 1 unidad de lotes vencidos"* | |

### 11-E. Cancelar y devolver

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 11.14 | Cancelar algo que no descontó | Cancelá un "Pagar después" y una seña de Remera (los presupuestos ya no existen) | El stock de Remera **no cambia**. Antes subía | |
| 11.15 | Devolver a los mismos lotes | Vendé 3 Yogures (salen 2 de A y 1 de B). Hacé un reembolso con devolución de productos | A vuelve a 2 y B a 3. Stock = suma de lotes | |
| 11.16 | Sin stock fantasma | Después de 11.15, cargá un lote nuevo de 4 | El stock sube exactamente 4 | |
| 11.17 | Dos reembolsos | Reembolsá en dos partes la misma venta, las dos con devolución | Las unidades vuelven una sola vez | |

### 11-F. Sin conexión y empleados

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 11.18 | Vencidas sin conexión | Con el carrito cargado (6 Yogures), cortá internet → Cobrar | Aparece el mismo popup. Al volver la conexión, la venta sube con el aviso "confirmado por el cajero" | |
| 11.19 | Sin stock al subir | Sin conexión vendé 2 Remeras. Mientras tanto, en otra caja con conexión vendé las 2 | La venta offline queda en **revisión**: *"No hay stock suficiente para cargarla…"*. Cargá stock y "Reintentar ahora" la sube | |
| 11.20 | Empleado cambia de sucursal | Con un empleado (no dueño), cargá Remeras en el carrito y cambiá a una sucursal sin stock | Los renglones se marcan "Sin stock" y aparece el aviso. Antes no pasaba nada | |

---

## Punto 12 — Una sola creación de ventas

**Preparación:**
- **Remera** a $1.000 y **Taza** a $800 con la campaña "Taza 50%". Los dos productos, activos.
- Una sucursal que hace retiro y envío.
- Para 12.7, una segunda sucursal que solo hace retiro.

Casi todo debería verse **igual que antes**: el punto cambia cómo se crea la venta por dentro, no la pantalla.

### 12-A. Nada cambió para lo normal

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 12.1 | Venta del POS | Vendé 2 Tazas + 1 Remera en efectivo | Total $1.800. Ticket, detalle de la orden y "Descuento · Taza 50%" como siempre | |
| 12.2 | Pedido online | Comprá lo mismo en la tienda, con retiro | Total $1.800. La orden aparece "Sin pagar", con el retiro "En preparación" y la reserva del stock | |
| 12.3 | Pedido online con envío | Comprá con envío | El costo de envío es el de siempre (sucursal → tienda). La entrega queda "Esperando courier" | |
| 12.4 | Pago con MP | Pagá con Mercado Pago un pedido online | Se descuenta el stock al aprobarse el pago (punto 11) | |

### 12-B. Lo que ahora se bloquea

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 12.5 | Producto archivado en el POS | Cargá una Remera en el carrito. En otra pestaña, archivá la Remera. Cobrá | *"Remera ya no está a la venta (se archivó o se borró). Sacalo del carrito y volvé a cobrar."* No se crea la venta | |
| 12.6 | Producto archivado en la tienda | Con la Remera en el carrito de la tienda, archivala desde el panel. Confirmá el pedido | El mismo mensaje. No se crea el pedido | |
| 12.7 | Envío a una sucursal que no hace envíos | En el checkout de la tienda elegí envío. Antes de confirmar, desactivá el envío de esa sucursal desde el panel. Confirmá | *"La sucursal elegida no admite esta forma de entrega."* | |
| 12.8 | Tienda online apagada | Con el checkout abierto, apagá la tienda online desde Configuración → General. Confirmá el pedido | *"La tienda online está cerrada por el momento."* Los pedidos que ya existían siguen igual, incluido el pago con MP | |
| 12.9 | Sin stock al reservar | En dos pestañas de la tienda pedí la última unidad de un producto con stock. Confirmá en las dos | La segunda dice *"Sin stock suficiente de …: no quedan unidades para vender (1 reservada por pedidos)."* Antes salía un error en inglés | |
| 12.10 | Seña sin stock en el POS | Cobrá una seña de más unidades de las que hay | El mismo mensaje en español | |

### 12-C. Sin conexión y doble clic

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 12.11 | Archivado mientras estabas sin conexión | Sin conexión vendé una Remera. Archivá la Remera desde otro dispositivo. Volvé a conectarte | La venta sube igual. En el detalle, el aviso dice que la Remera ya no estaba a la venta, pero se registró porque la mercadería ya había salido | |
| 12.12 | Doble clic en "Confirmar pedido" | En la tienda, hacé doble clic rápido en confirmar | Se crea **un solo** pedido, sin error | |

---

## Punto 13 — Pagos posteriores

**Preparación:**
- Una sucursal con Efectivo y Tarjeta habilitados, y Transferencia apagada.
- "Varios pagos" prendido en la configuración del cobro.
- Un empleado **A** con "Editar órdenes" y sin "Procesar reembolsos" (así viene un empleado nuevo).
- Un empleado **B** con los dos permisos.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 13.1 | Empleado registra un pago | Con el empleado A, abrí un "Pagar después" y registrá el pago en efectivo | Queda "Pagado". Antes daba "Order not found or access denied" | |
| 13.2 | "Anular" según el permiso | Con A, abrí una seña con un pago | No aparece "Anular". Con B aparece, y al anular el pago la seña vuelve a "Sin pagar" | |
| 13.3 | Sin "Editar órdenes" | Sacale a A "Editar órdenes" y abrí una orden | No aparecen ni "Registrar pago" ni "Cambiar método" | |
| 13.4 | Cambiar método de una venta completada | Con A, en una venta del POS ya completada (efectivo), cambiá el método a Tarjeta | Funciona. La orden sigue "Completada" y "Pagada". El pago en efectivo queda tachado y el nuevo dice Tarjeta. En la línea de tiempo: "Método cambiado". Antes fallaba siempre | |
| 13.5 | Método apagado | Intentá cambiar a Transferencia, o registrar un pago con Transferencia | *"El medio de pago no está habilitado en esta sucursal."* | |
| 13.6 | Tarjeta por más del saldo | En un "Pagar después" de $1.000, registrá $1.500 con tarjeta | *"El pago supera el total por $500. Solo el efectivo puede tener vuelto."* | |
| 13.7 | Efectivo de más | En un "Pagar después" de $1.000, registrá $2.000 en efectivo | Se registra $1.000 y el pago muestra "Entregó $2.000 · Vuelto $1.000". El pagado es igual al total | |
| 13.8 | Dos pestañas a la vez | Abrí el mismo "Pagar después" en dos pestañas y registrá el pago completo en las dos | Entra uno. El otro dice *"El pedido ya está pagado: no queda saldo para cobrar."* | |
| 13.9 | Drawer: método cambiado y mixto | Abrí "Últimas ventas" en el POS | La venta de 13.4 dice "Tarjeta". Una venta cobrada mitad efectivo y mitad tarjeta dice "Efectivo + Tarjeta". Un pago anulado no aparece | |
| 13.10 | Drawer: tres métodos | Cobrá una venta con tres métodos | El drawer dice "Mixto (3 pagos)" | |

---

## Punto 14 — Recargos por medio de pago

**Preparación:**
- En los medios de pago de la sucursal: **Tarjeta con 10% de recargo**; Efectivo y Transferencia sin recargo. Si Mercado Pago está conectado, ponele 5%.
- Un producto de $1.000 y la tienda sin impuesto, salvo en 14.13.
- "Varios pagos" prendido.

### 14-A. POS

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 14.1 | Cobro con tarjeta | Cargá el producto → Cobrar → elegí Tarjeta | El monto propuesto es $1.100. Debajo del renglón: "+ $100 de recargo". El total dice $1.100 e "Incluye $100 de recargo". La confirmación muestra lo mismo | |
| 14.2 | La venta queda con el recargo | Confirmá 14.1 | Detalle de la orden: total $1.100, línea "Recargo $100", y el pago dice "Incluye $100 de recargo". El ticket tiene la línea "Recargo" y la cuenta cierra | |
| 14.3 | Cambiar el medio del renglón | En el cobro, pasá de Tarjeta a Efectivo | El monto vuelve a $1.000 y desaparece el recargo | |
| 14.4 | Pago mixto | Efectivo $400 → agregá un renglón y elegí Tarjeta | El renglón de tarjeta propone $660. Total $1.060. Se cobra bien | |
| 14.5 | Tarjeta sin el recargo | Con Tarjeta, escribí $1.000 | La barra dice que faltan $90,91 y no deja cobrar como pagado | |
| 14.6 | QR de Mercado Pago | Con MP al 5%, generá el QR | El QR es por $1.050 | |
| 14.7 | Seña con tarjeta | Seña de $330 con tarjeta | La orden queda en $1.030 (recargo $30), parcialmente pagada. Desde el detalle registrá $700 en efectivo → pagada | |
| 14.8 | Anular el pago con recargo | En una seña como la de 14.7, anulá el pago con tarjeta | El total vuelve a $1.000 | |
| 14.9 | Cambiar método no cambia montos | En la venta de 14.2, cambiá el método a Efectivo | El total sigue en $1.100 y el pago conserva "Incluye $100 de recargo" | |

### 14-B. Tienda online

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 14.10 | Elegir tarjeta | En el checkout elegí Tarjeta | El resumen muestra "Recargo por medio de pago $100" y el total es $1.100. El pedido se crea por $1.100 y el seguimiento muestra "Recargo" | |
| 14.11 | Elegir transferencia | Elegí Transferencia | Sin recargo: total $1.000 | |
| 14.12 | Pagar con Mercado Pago | Con MP al 5%, pagá con MP | MP cobra $1.050 | |
| 14.13 | Pagado en el local con otro medio | Pedido online con Tarjeta ($1.100). En el local, registrá el pago en efectivo por $1.000 | El pedido pasa a $1.000 y queda pagado. En la línea de tiempo aparece una nota con el recargo recalculado | |

### 14-C. Impuesto y sin conexión

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 14.14 | Con impuesto | Impuesto 21%, venta de $1.000 con tarjeta | Total $1.331: $1.210 + 10% de recargo. El recargo no paga impuesto | |
| 14.15 | Recargo cambiado sin conexión | Sin conexión, vendé con tarjeta ($1.100). Antes de volver la conexión, cambiá el recargo a 20% desde otro dispositivo. Volvé a conectarte | La venta sube con dos avisos: que el recargo cambió ($100 en la caja, $183,33 con la configuración actual) y que faltó cobrar una parte | |

---

## Pendiente — Fechas de campañas y vencimientos

**Preparación:** el navegador en hora argentina.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| FECHAS.1 | Editar muestra la hora real | Creá una campaña del 05/11 12:00 al 05/11 18:00 → Editar | Los campos dicen 12:00 y 18:00. Antes decían 15:00 y 21:00 | |
| FECHAS.2 | Editar no corre las fechas | Cambiá solo el nombre y guardá. Repetilo tres veces | La tabla y el detalle siguen diciendo 12:00 a 18:00 | |
| FECHAS.3 | La promo arranca a su hora | Campaña que empieza en 5 minutos. Editala sin tocar las fechas. Mirá el precio en el POS | El precio de campaña aparece a la hora indicada, no 3 horas después | |
| FECHAS.4 | Fechas del flyer | Generá el flyer de una campaña que termina a las 23:00 de un día | El flyer dice ese día, no el siguiente | |
| FECHAS.5 | Lote que vence hoy, de noche | Un lote que vence hoy. Después de las 21:00, mirá el producto en la tienda y en el POS | Se sigue vendiendo como bueno: en la tienda está disponible y el POS no muestra "+ vencidas". Al día siguiente sí pasa a vencido | |
| FECHAS.6 | Fecha de recepción propuesta | Cargá un lote después de las 21:00 | La fecha de recepción propuesta es hoy, no mañana | |

---

## Auditoría 2026-10-28 · A2 — Devoluciones al mismo tiempo

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, punto A2.

**Preparación:** una venta del POS cobrada en efectivo por $1.000. Para A2-R.3 y A2-R.4, una venta cobrada con Mercado Pago en sandbox.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| A2-R.1 | Dos devoluciones totales a la vez | Abrí la misma venta en dos pestañas. En las dos abrí "Reembolsar" y cargá $1.000. Confirmá las dos lo más juntas posible | Una pasa. La otra muestra que el monto supera lo que queda por devolver. En el detalle hay una sola devolución de $1.000 y la venta dice "Reembolsada" | |
| A2-R.2 | Dos parciales que no entran | Misma preparación, en dos pestañas: $600 en cada una, confirmadas juntas | Pasa una sola. El total devuelto nunca supera $1.000 | |
| A2-R.3 | Doble clic en "Reembolsar por Mercado Pago" | Venta con MP. Doble clic rápido en el reembolso por Mercado Pago | En el detalle hay **una sola** devolución por el total. Antes quedaban dos y la venta figuraba con el doble devuelto | |
| A2-R.4 | Devolución en efectivo + Mercado Pago | Venta con MP. Primero cargá una devolución manual de $300. Después usá "Reembolsar por Mercado Pago" | Quedan las dos devoluciones registradas (la manual y la de MP) | |

---

## Auditoría 2026-10-28 · C5 — Editar un producto no toca el stock + "Ajustar stock"

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, punto C5.

**Preparación:** una tienda con dos sucursales, Centro (principal) y Norte.
- **Producto A** (simple): 5 unidades en Centro y 3 en Norte.
- **Producto B** (con variantes, talle S y M): S con 4 en Centro.
- **Producto C** (simple): controla vencimientos y tiene un lote.
- Un empleado **sin** permiso de stock.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| S.1 | Editar sin tocar el stock | Producto A → Editar → cambiá solo la descripción → Guardar | Sigue 5 en Centro y 3 en Norte. Antes quedaban 8 en Centro y nada en Norte | |
| S.2 | Cambiar el SKU | Producto A → Editar → cambiá el SKU → Guardar | Mismo producto, mismo stock por sucursal, mismas ventas. No aparece una variante nueva | |
| S.3 | El stock se ve, no se escribe | Producto A → Editar, paso de variantes | El stock dice 8, en un campo que no se puede editar, con el botón "Ajustar stock" | |
| S.4 | Ajustar desde la edición | En S.3, "Ajustar stock" → Norte a 6, motivo "Ingreso de mercadería", nota "proveedor" → Guardar ajuste | Toast "Stock actualizado". El campo pasa a 11. Si cancelás la edición del producto, el ajuste queda igual | |
| S.5 | Ajustar desde la ficha | Ficha de la variante S del Producto B → "Ajustar stock" → Norte (sin stock) a 2 → Guardar | Norte queda con 2. En la tabla, Norte aparecía con "—" antes de guardar | |
| S.6 | Variante con stock en la tabla | Producto B → Editar | S muestra 4, solo para ver, con el ícono de ajustar. M (sin stock) sigue con su campo para cargar stock inicial | |
| S.7 | Variante nueva | Producto B → Editar → agregá el talle L con stock 3 → Guardar | L queda con 3 en Centro (la principal) | |
| S.8 | El stock cambió mientras tanto | Abrí "Ajustar stock" del Producto A. En otra pestaña vendé 1 en el POS desde Centro. Volvé y guardá un número nuevo para Centro | Aviso de que el stock de Centro cambió (dice cuánto hay ahora). La tabla se recarga con el número real. No se guarda nada | |
| S.9 | Debajo de lo apartado | Hacé un pedido online de 2 unidades del Producto A (sin pagar). En "Ajustar stock", intentá dejar Centro en 1 | El campo avisa que no puede quedar debajo de 2 y no deja guardar | |
| S.10 | Producto con vencimiento | Producto C → Editar | El stock se ve pero no se puede ajustar (el tooltip remite a los lotes). En la ficha de la variante no aparece "Ajustar stock" | |
| S.11 | Sin permiso | Entrá con el empleado sin permiso de stock → Editar el Producto A | Ve el stock, sin botón, con el aviso de que hace falta el permiso | |
| S.12 | Historial | Después de S.4, mirá los movimientos de inventario del Producto A | Hay un movimiento de ajuste manual con el motivo, la nota, el antes y el después | |
| S.13 | Navi | Pedile a Navi que cambie el stock de un producto simple con stock en una sola sucursal | Se cambia y queda un movimiento de ajuste con la nota "Navi" | |
| S.14 | Desde todas las entradas | Abrí "Editar producto" desde el lápiz de la tarjeta de detalle del producto, desde el lápiz de la barra de la tienda (escritorio y el menú en celular) y desde la fila del listado | En las cuatro aparece "Ajustar stock" al lado del stock (con el empleado sin permiso, el aviso de S.11) | |

## Auditoría 2026-10-28 · A1 — Devolver productos y unidades puntuales

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, punto A1. El diálogo está en el detalle de la venta → "Reembolsar" (o la tecla R).

**Preparación:** una venta del POS pagada en efectivo con **3 Remeras** (talle M), **1 Remera** talle S y **1 Pantalón**. Anotá el stock de cada uno antes de empezar. Si podés, una segunda venta igual pagada con Mercado Pago.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| D.1 | La lista | Abrí "Reembolsar" | Aparecen "Remera" con sus dos talles abajo y "Pantalón" en una sola fila. Cada fila dice "Compró N". Nada viene marcado y el monto es el total cobrado | |
| D.2 | Unidades sueltas | Marcá Remera M y bajala a 1 con el − | El monto pasa a lo que se cobró una remera. Aparece "Vuelven al stock" prendido | |
| D.3 | Confirmar parcial | Con D.2, Confirmar devolución | Se suma **1** remera M al stock. La talle S y el pantalón no cambian. En el detalle, la línea dice "Devueltas 1" | |
| D.4 | Segunda visita | Volvé a "Reembolsar" (el botón sigue estando) | Remera M dice "Compró 3 · devolvió 1" y el − y + no pasan de 2 | |
| D.5 | Monto a mano | Marcá el pantalón, cambiá el monto a otro número | Aparece "Según lo seleccionado: $X" con "Usar ese monto". Al tocarlo vuelve el monto sugerido | |
| D.6 | Sin volver al stock | Marcá el pantalón, apagá "Vuelven al stock", confirmá | El stock del pantalón no cambia, pero en una nueva devolución ya figura "Ya devuelto" | |
| D.7 | Solo plata | Sin marcar nada, devolvé un monto chico | Dice que se registra solo la devolución de dinero; no cambia ningún stock | |
| D.8 | Todo | Marcá "Seleccionar todo" en una venta nueva | El monto es el saldo completo (incluye envío o recargo si hubo). Al confirmar vuelve todo al stock | |
| D.9 | Comprobante | Después de D.3, "Imprimir comprobante de devolución" | Lista solo la remera devuelta, con 1 unidad, y el total devuelto | |
| D.10 | Mercado Pago | En la venta pagada con MP, "Reembolsar" → marcá solo el pantalón → confirmá | MP devuelve el monto propuesto (lo que se cobró el pantalón); solo el pantalón vuelve al stock. Desde A1-MP el monto se puede cambiar: ver la sección Y | |

## Auditoría 2026-10-28 · A3 — Ventas con muchos productos

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, punto A3. Antes, una venta de unos 10 productos podía fallar con "error al procesar".

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| T.1 | Carrito grande | En el POS, cargá 15 a 20 productos distintos y cobrá en efectivo | La venta sale de una; cada producto baja su stock en lo vendido | |
| T.2 | Uno sin stock | Repetí T.1 con un producto con más unidades que su stock | Avisa qué producto no alcanza y no descuenta nada de los demás | |
| T.3 | Devolver todo | En la venta de T.1, "Reembolsar" → "Seleccionar todo" → confirmar | Todo vuelve al stock | |
| T.4 | Con vencimiento | Repetí T.1 sumando dos productos con lotes | Sale bien; los lotes bajan como antes | |

## Auditoría 2026-10-28 · D1 — Promociones que se combinan

Detalle: `agent-os/audits/sales-d1-combinable-promotions.md`. Antes, si dos promos aplicaban al mismo producto, siempre ganaba la más barata. Ahora se pueden marcar para que se encadenen.

Preparación: una remera de $10.000 sin otras promos activas en la tienda.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| D1-P.1 | Las de antes no cambian | Abrí cualquier promo que ya existía | La casilla "Se combina con otras promos" está apagada; los precios del POS y de la tienda son los de siempre | |
| D1-P.2 | Casilla y precio fijo | Creá una promo, elegí "Precio fijo" | La casilla queda deshabilitada y dice que un precio fijo no se combina. Volvé a "Porcentaje": se puede marcar | |
| D1-P.3 | Dos combinables | Creá "Tienda 10%" (toda la tienda) y "Remera 20%" (solo la remera), las dos con la casilla marcada | En la tabla de promos las dos muestran el chip "Combinable" | |
| D1-P.4 | POS | Cargá la remera en el POS | Sale $7.200, con "Tienda 10% + Remera 20%" en el carrito. Cobrá: el ticket y el detalle de la venta muestran los dos nombres y un descuento de $2.800 | |
| D1-P.5 | Solo una combinable | Editá "Tienda 10%" y desmarcá la casilla | La remera vuelve a $8.000 con "Remera 20%" solamente (gana la mejor, como antes) | |
| D1-P.6 | Tienda online | Volvé a marcar "Tienda 10%". En la tienda: ficha, carrito y checkout de la remera | Todos muestran $7.200 y los dos nombres; el pedido se guarda a $7.200 | |
| D1-P.7 | Promo pausada a mitad de camino | Con la remera en el carrito del POS a $7.200, pausá "Tienda 10%" desde otra pestaña y cobrá | Aviso de "la promo terminó"; al aceptarlo el precio pasa a $8.000 | |
| D1-P.8 | Sección de promos de la tienda | Mirá la sección "Promociones" del inicio de la tienda | Cada tarjeta dice si se suma a otras promos o no | |
| D1-P.9 | Tickets viejos | Abrí una venta con promo hecha antes de este cambio | Sigue mostrando su promo como antes | |

---

## Auditoría 2026-10-28 · D5 y D6 — Precio fijo, 100% de descuento y fechas de promo

Detalle: `agent-os/audits/sales-d5-d6-promotions.md`.

**Preparación:** una Remera de $1.000.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| CC.1 | Sin "toda la tienda" en precio fijo | Creá una promo, elegí "Precio fijo" | El selector de alcance no ofrece "Toda la tienda", solo "Productos específicos" | |
| CC.2 | El tipo cambia solo si estaba en "toda la tienda" | Elegí "Porcentaje" y "Toda la tienda". Cambiá el tipo a "Precio fijo" | El alcance pasa solo a "Productos específicos" | |
| CC.3 | 100% pide confirmación | Creá una promo "Porcentaje" del 100% y guardá | Aparece "¿Regalar los productos?" antes de guardar; si cancelás, no se guarda nada | |
| CC.4 | 100% confirmado | Confirmá el diálogo de CC.3 | La promo se guarda; la Remera queda a $0 en el POS y en la tienda | |
| CC.5 | Fecha de fin, un solo día | Creá una promo con la misma fecha de inicio y fin (hoy) | Se guarda sin error (antes pedía una fecha de fin posterior) | |
| CC.6 | El fin es inclusivo hasta las 23:59 Argentina | Creá una promo que termina hoy. Mirá el precio de la Remera unos minutos antes de medianoche (hora de Argentina) | La promo sigue activa | |
| CC.7 | No se corre por el navegador | Si tenés forma de cambiar la zona horaria del navegador o del sistema (u otro dispositivo en otra zona), editá una promo existente sin tocar las fechas | Las fechas se muestran igual, no se corren | |

---

## Auditoría 2026-10-28 · A6 — Datos de compradores en la tienda online

Detalle: `agent-os/audits/sales-a6-buyer-data-exposure.md`. Antes, el seguimiento del pedido mostraba notas internas en inglés y mandaba el email del comprador, "Mis pedidos" listaba las ventas del POS de quien las cobró y la ficha de producto mandaba el costo.

Preparación: un producto con dos variantes, con costo cargado (por ejemplo **$1234,56**) y stock en dos sucursales.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| A6-E.1 | Ficha sin costo | Abrí la ficha del producto en la tienda. Click derecho → "Ver código fuente" y buscá `1234` | No aparece. La línea de stock dice lo mismo que antes ("N disponibles" o "Quedan N unidades", con el total de las dos sucursales) | |
| A6-E.2 | Banner sin email | Comprá como invitado con tu email y abrí el seguimiento | Aparece el banner "Creá una cuenta con el mismo email…". Al tocar "Crear cuenta", la dirección no tiene tu email y el campo está vacío | |
| A6-E.3 | Reclamar el pedido | Registrate con el mismo email y entrá a "Mis pedidos" | Te ofrece sumar el pedido de A6-E.2 | |
| A6-E.4 | Sin nota de recargo | Hacé un pedido online eligiendo transferencia. En el panel, cobralo con un medio que tenga recargo (por ejemplo, tarjeta con 10%) | El detalle de la venta en el panel muestra la nota de recargo recalculado. En el seguimiento del comprador se ve el pago, sin ningún texto en inglés | |
| A6-E.5 | Sin motivo de cancelación | Hacé otro pedido online y cancelalo desde el panel escribiendo un motivo | El panel muestra tu motivo. El seguimiento del comprador dice "Cancelado", sin tu motivo | |
| A6-E.6 | Otra tienda | Copiá la dirección del seguimiento y cambiá el subdominio por el de otra tienda tuya | "Pedido no encontrado" | |
| A6-E.7 | Mis pedidos sin POS | Con tu cuenta de dueño, cobrá una venta en el POS. Después entrá a "Mis pedidos" y al perfil de la tienda | La venta del POS no aparece en ninguno de los dos. Si compraste online en tu tienda, eso sí aparece | |
| A6-E.8 | Cargar más | Con más pedidos online que los que entran en una página, tocá "Cargar más" | Trae los siguientes, sin errores | |

## Auditoría 2026-10-28 · Bloque 1 — Avisos de Mercado Pago

Detalle: `agent-os/audits/sales-block1-mp-webhooks.md`. Necesita **sandbox de Mercado Pago**: una tienda conectada con una cuenta de prueba (skill `mp-test-setup`) y la app desplegada en una URL pública. Los avisos no llegan a `localhost`.

Preparación:
- en Vercel: `CRON_SECRET`, `MP_RECONCILE_SECRET`, el secreto del webhook de Mercado Pago y `MP_WEBHOOK_URL`;
- en Supabase: el bloque SQL de pg_cron;
- en el panel de Mercado Pago: el webhook con el tema `payment`.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| W.1 | Tareas programadas | En Vercel → Cron Jobs, ejecutá a mano `refresh-tokens` y `reconcile-mp-payments` | Las dos responden 200 (antes, 405) | |
| W.2 | El aviso llega y paga | Pagá un pedido de la tienda con una tarjeta de prueba aprobada | En menos de un minuto el pedido figura **pagado**, y el stock baja una sola vez | |
| W.3 | Rechazo y después aprobación | En otro pedido, pagá primero con una tarjeta de prueba rechazada y después con una aprobada | Queda pagado, con el id del pago aprobado. Un rato después sigue pagado | |
| W.4 | Verificar pago | Hacé un pedido, pagalo y, antes de que llegue el aviso (o con el webhook apagado en Mercado Pago), tocá "Verificar pago" en el detalle | Dice "El pago está aprobado…" y el pedido queda pagado | |
| W.5 | Conciliación | Con el webhook apagado en Mercado Pago, pagá un pedido y esperá 20 minutos | Queda pagado solo (pg_cron). En Supabase, `cron.job_run_details` muestra las corridas | |
| W.6 | Devolución parcial desde Mercado Pago | En el panel de Mercado Pago, devolvé una parte de un pago | El pedido muestra esa devolución con el monto exacto | |
| W.7 | Pago duplicado | Abrí el link de pago de un pedido en dos pestañas y pagá en las dos | El pedido muestra los dos pagos, la tarjeta "Revisá los pagos de Mercado Pago…" y una notificación en la campanita | |
| W.8 | Firma | Con `curl`, mandá un aviso inventado a `/api/mercadopago` | 401, y nada cambia | |
| W.9 | Sin secreto | En un despliegue de prueba sin el secreto del webhook, mandá un aviso | 503 | |
| W.10 | Pago huérfano del POS (C3) | Cobrá con el QR del POS, pagalo desde el celular, pero cerrá la pantalla de cobro (o cambiá de medio) antes de que la caja registre la venta. Esperá más de 15 minutos y llamá a `/api/sales/reconcile-mp-payments` (o esperá al pg_cron) | Llega la notificación al dueño: "Entró un pago de Mercado Pago de $X por QR de la caja…", con el monto y el id del pago. Si la conciliación vuelve a correr, no llega de nuevo | |

## Auditoría 2026-10-28 · Bloque 2 — La tienda cobra en Mercado Pago, sin formulario de tarjeta

Detalle: `agent-os/audits/sales-block2-storefront-mp-redirect.md`. Necesita lo mismo que el bloque 1: sandbox, URL pública y tienda conectada con una cuenta de prueba.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| BLOQUE2-R.1 | Sin tarjeta en Lanzate | En la tienda, armá un carrito y elegí Mercado Pago | Sobre el botón aparece el aviso de los 30 minutos. Al confirmar, vas a la página de Mercado Pago, sin formulario de tarjeta en la tienda | |
| BLOQUE2-R.2 | Sin efectivo | En la página de Mercado Pago, mirá los medios | No aparecen Rapipago, Pago Fácil ni otros pagos en efectivo | |
| BLOQUE2-R.3 | Pago y vuelta | Pagá con una tarjeta de prueba aprobada | Volvés al pedido con "¡Listo! Recibimos tu pago" y el pedido figura pagado | |
| BLOQUE2-R.4 | Cerrar y volver a pagar | Hacé otro pedido, cerrá Mercado Pago sin pagar y abrí el pedido (desde "Mis pedidos" o el link) | Aparece "Pagá con Mercado Pago" con el saldo. El botón te lleva a pagar y, al terminar, queda pagado | |
| BLOQUE2-R.5 | Pago rechazado | Pagá con una tarjeta de prueba rechazada | Volvés con "El pago no se completó…" y el botón para intentar de nuevo | |
| BLOQUE2-R.6 | QR en la computadora | En un pedido sin pagar, en la computadora, tocá "Pagar con el celular (QR)" y escanealo con la app | Se paga desde el celular; el pedido figura pagado | |
| BLOQUE2-R.7 | Otro medio elegido | Hacé un pedido con transferencia | El pedido muestra las instrucciones **de transferencia** (con tu alias), sin el botón de Mercado Pago | |
| BLOQUE2-R.8 | Cobrar en el local con el link abierto | Generá el link de un pedido y, sin pagarlo, cobralo completo en el panel | Si después intentás pagar con ese link, Mercado Pago dice que venció | |
| BLOQUE2-R.9 | QR del POS | Cobrá una venta con el QR del POS | Funciona como antes, y la página de Mercado Pago no ofrece efectivo | |

## Auditoría 2026-10-28 · Bloque 3 — Reservas que vencen y pedidos falsos

Detalle: `agent-os/audits/sales-block3-reservations-and-abuse.md`. Para no esperar 30 minutos, en Ajustes → Pagos → "Plazo de reserva" poné **10 minutos** para Mercado Pago y **1 hora** para el resto. La tarea corre cada 10 minutos (pg_cron), o se puede llamar a mano a `/api/sales/expire-reservations` con el secreto.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| BLOQUE3-V.1 | Aviso del checkout | En la tienda, elegí Mercado Pago y después efectivo | El aviso dice "Tenés 10 minutos…" y "Te guardamos los productos 1 hora…" | |
| BLOQUE3-V.2 | Reservado hasta | Hacé un pedido con efectivo y abrí su seguimiento | "Te guardamos los productos hasta …" con la hora. En el panel, la tarjeta "Reserva hasta …" | |
| BLOQUE3-V.3 | Vence y libera | Con un producto de 2 unidades, hacé un pedido de 2 y esperá a que venza | Apenas vence, el POS ya deja vender esas 2. Cuando corre la tarea, el pedido queda cancelado ("Venció sin pago" en el panel, el seguimiento y "Mis pedidos"), llega la notificación y el email al comprador | |
| BLOQUE3-V.4 | Mercado Pago vencido | Hacé un pedido con Mercado Pago, no lo pagues y esperá a que venza | El seguimiento ya no muestra "Pagar con Mercado Pago". El link viejo no deja pagar | |
| BLOQUE3-V.5 | Pagó justo al límite | Hacé un pedido con Mercado Pago, pagalo y apagá el webhook en Mercado Pago antes de que llegue el aviso | Cuando corre la tarea, el pedido queda **pagado**, no cancelado | |
| BLOQUE3-V.6 | Extender | En un pedido abierto, tocá "Extender reserva" | La hora avanza el plazo del medio y el historial dice "Reserva extendida" | |
| BLOQUE3-V.7 | Extender sin stock | Dejá vencer un pedido, vendé esas unidades en el POS y tocá "Extender reserva" | Avisa "sin stock" y no extiende | |
| BLOQUE3-V.8 | Cobrar vencido | Dejá vencer un pedido (sin que corra la tarea) y cobralo en el panel | Si hay stock, se cobra y descuenta; si no, avisa "sin stock" | |
| BLOQUE3-V.9 | Pago sobre cancelado | Cancelá un pedido de Mercado Pago y pagá el link viejo antes de que venza | El pedido queda cancelado, con el pago registrado, la tarjeta "Llegó un pago después de cancelar…", la notificación y el stock sin tocar | |
| BLOQUE3-V.9b | Reactivar pedido (M23) | Sobre el pedido de BLOQUE3-V.9, en Acciones tocá "Reactivar pedido" y confirmá | El pedido vuelve a "Abierto", queda pagado y el stock del pedido se descuenta (la reserva ya se había liberado al cancelar) | |
| BLOQUE3-V.9c | Reactivar bloqueado | Cancelá un pedido ya entregado o retirado (D7) y, por otro lado, uno pagado en el local antes de cancelarlo (stock ya descontado) | En los dos, "Reactivar pedido" aparece deshabilitado con el motivo ("ya se le descontó el stock" / "ya se retiró o entregó") | |
| BLOQUE3-V.10 | Pedido pagado | Pagá un pedido online por Mercado Pago | Llega la notificación "Se pagó el pedido #…" | |
| BLOQUE3-V.11 | Tope por email | Como invitado, hacé 3 pedidos sin pagar con el mismo email y probá un 4.º | El 4.º dice "Ya tenés pedidos pendientes de pago en esta tienda…" | |
| BLOQUE3-V.11b | Tope por IP (C4) | (técnico) Desde la misma IP, con 15 emails distintos espaciados en el tiempo (para no pisar el tope de 10 por hora), hacé 15 pedidos sin pagar y probá un 16.º | El 16.º dice "Hay muchos pedidos sin pagar desde esta conexión. Probá en unos minutos o terminá de pagar uno pendiente." — no acusa al comprador | |
| BLOQUE3-V.12 | Líneas repetidas (M1) | (técnico) Mandá a mano un pedido con dos líneas del mismo producto que juntas superan el stock | Se rechaza por stock | |
| BLOQUE3-V.13 | Seña del POS | Hacé una seña en el POS | Nunca vence: no aparece "Reserva hasta" y la tarea no la toca | |
| BLOQUE3-V.14 | Anular mientras se cobra (M4) | En dos pestañas abrí la misma seña; en una tocá "Anular pago" y en la otra cobrá el saldo, lo más juntos posible | Una de las dos avisa ("el pedido ya está completado o cancelado" o se cobra el total); nunca queda completado con el pago anulado | |
| BLOQUE3-V.15 | Doble anulación (M4) | En dos pestañas anulá el mismo pago, lo más juntos posible | La segunda dice "Este pago ya fue anulado o reemplazado" | |
| BLOQUE3-V.16 | Anular con devolución (M4) | En una seña de $600, devolvé $600 y después tocá "Anular pago" | Avisa que la plata se devolvería dos veces y no anula | |

---

## Auditoría 2026-10-28 · M3 — Retirar en otra sucursal

Detalle: `agent-os/audits/sales-m3-pickup-branch.md`. Hacen falta dos sucursales con retiro (por ejemplo **Centro** y **Norte**) y una tercera con el retiro apagado (**Sur**). Cargá un producto con 5 unidades en Centro y 5 en Norte. Cobrá siempre desde la caja de Centro.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| M3-R.1 | Selector | Abrí el cobro con retiro | "Sucursal de retiro" muestra Centro (la caja, no la principal). La lista no ofrece Sur. Con envío, el selector no aparece | |
| M3-R.2 | Stock de Norte | Elegí Norte y cobrá 2 en efectivo | Norte queda con 3, Centro con 5 | |
| M3-R.3 | Pendiente de retiro | Abrí esa venta | Está pagada y abierta; la entrega dice "Retiro · Norte" y está en preparación. El ticket dice "Retira en: Norte" | |
| M3-R.4 | Norte la ve | Abrí la ficha de Norte → actividad de hoy | Aparece la venta con "Retira acá · cobrada en Centro" | |
| M3-R.5 | Retirado | En la venta, marcá la entrega como retirada | La venta pasa a completada | |
| M3-R.6 | Sin stock en Norte | Dejá Norte en 0 (Centro con stock), elegí Norte | El cobro avisa "Sin stock suficiente en Norte para retirar…" y no deja confirmar. Volviendo a Centro, deja | |
| M3-R.7 | Confirmación | Elegí Norte y llegá a la confirmación | La fila de retiro dice "Retira en Norte · Inmediato" | |
| M3-R.8 | Pagar después | Guardá sin cobrar con retiro en Norte y cobrala después desde el detalle | Al cobrar, baja el stock de Norte | |
| M3-R.9 | Seña | Hacé una seña con retiro en Norte y completala | El stock de Norte queda apartado y se descuenta al completar | |
| M3-R.10 | Cancelar y devolver | Cancelá una venta de M3-R.2 (repone todo) y devolvé 1 unidad de otra | Las unidades vuelven a Norte | |
| M3-R.11 | Misma caja | Cobrá con retiro en Centro | Como antes: baja Centro y la venta queda completada al instante | |
| M3-R.12 | Vencidos en Norte | Con un producto con vencimiento cuyo lote vencido está en Norte, elegí Norte | Te pregunta por las unidades vencidas de Norte | |

## Auditoría 2026-10-28 · A9 — Alta de productos con vencimiento

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, punto A9. El lote inicial ahora se crea junto con el producto, en la misma operación: el stock de un producto con vencimiento sale solo de sus lotes.

**Preparación:** una tienda con dos sucursales, Centro (principal) y Norte. Un empleado con permiso para crear productos pero **sin** permiso de stock.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| A9-V.1 | Simple, lote en Norte | Nuevo producto simple → prendé "Vencimiento" → lote inicial: Norte, 20, una fecha → Crear | En Vencimientos hay un lote de 20 en Norte. El stock es 20 en Norte y nada en Centro (antes: 20 + 20 = 40) | |
| A9-V.2 | Con variantes | Nuevo producto con variantes Entera y Descremada → "Vencimiento" → Entera: 5 con lote en Norte; Descremada: 3 con lote en Centro → Crear | Entera: 5 en Norte, con su lote. Descremada: 3 en Centro, con su lote. Nada más | |
| A9-V.3 | De simple a variantes | Simple → "Vencimiento" → completá el lote inicial (Centro, 10) → pasá a "Con variantes" → armá Entera y Descremada con sus lotes → Crear | Cada variante tiene solo su lote. No aparece un lote de 10 en la primera variante | |
| A9-V.4 | De variantes a simple | Después de A9-V.3 sin crear, volvé a "Simple" | El lote inicial aparece vacío (la cantidad, con el stock cargado) y hay que completarlo de nuevo | |
| A9-V.5 | Apagar y prender el vencimiento | Con variantes y sus lotes completos, apagá "Vencimiento" y prendelo de nuevo | Los lotes de las variantes quedaron vacíos y el paso pide completarlos | |
| A9-V.6 | Stock ilimitado | Simple con "Stock ilimitado" prendido → prendé "Vencimiento" | "Stock ilimitado" se apaga solo y el paso pide el lote inicial | |
| A9-V.7 | Sin vencimiento, como antes | Producto simple sin vencimiento, stock 6 → Crear | 6 en Centro (la principal) | |
| A9-V.8 | Se vende de donde está | Con el producto de A9-V.1, vendé 1 en el POS desde Centro, y después desde Norte (o con retiro en Norte) | Desde Centro: "sin stock". Desde Norte: se vende y el lote baja a 19 | |
| A9-V.9 | Empleado sin permiso de stock | Con ese empleado, creá un producto con vencimiento y lote inicial | El producto se crea con su lote (antes el lote fallaba con un aviso y quedaba stock sin lote) | |

## Auditoría 2026-10-28 · A10 — Los lotes mueven el stock por la diferencia

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, punto A10. Cada cambio de un lote suma o resta al stock solo lo que cambió el lote, y queda en los movimientos de inventario.

**Preparación:** una tienda con dos sucursales, Centro y Norte. Un producto simple con vencimiento, el **Yogur**, con un lote de 5 en Centro. Anotá el stock de Centro antes de cada prueba.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| L.1 | Cargar un lote | Vencimientos → Yogur → nuevo lote de 4 en Centro | El stock de Centro sube 4. En los movimientos hay un ajuste de +4 | |
| L.2 | Lote desde Editar producto | Editar producto → Yogur → "Agregar lote" de 2 en Centro → Guardar | El stock sube 2, con su movimiento | |
| L.3 | Pérdida total | Reportá un lote de Centro como pérdida total y aprobalo | El stock baja exactamente lo que tenía ese lote, con un movimiento negativo | |
| L.4 | Corrección | Reportá un lote de 5 como corrección y aprobalo con 3 | El stock baja 2 | |
| L.5 | Renovación con una venta en el medio | Reportá un lote de 5 como renovado. Antes de aprobar, vendé 2 en el POS. Aprobá sin cambiar la cantidad | El lote nuevo queda con 3 (no 5) y el stock no sube | |
| L.6 | Reclamo con crédito parcial | Reportá un lote de 10 como reclamo al proveedor, aprobalo y resolvelo con 6 acreditadas | El lote queda en 6 y el stock baja 4 | |
| L.7 | Transferir con lotes | Transferí 3 Yogures de Centro a Norte | Centro baja 3, Norte sube 3, y los lotes se mueven con ellos | |
| L.8 | Activar vencimiento con stock que no coincide | Un producto sin vencimiento con stock 5 en Centro → activá "Vencimiento" | No deja: avisa que el stock no coincide con sus lotes y pide dejarlo en 0 primero | |

## Auditoría 2026-10-28 · M9 — Stock sin lote y desfases

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, punto M9. Para armar un desfase hace falta tocar la base o tener un producto viejo con stock sin lote (por ejemplo, uno creado antes del arreglo de A9).

**Preparación:** Yogur en Centro con stock 3, un lote bueno de 1 y un lote vencido de 1 (queda 1 unidad sin lote). Un empleado sin permiso de stock.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| M9-G.1 | Vender sin tocar vencidos | En el POS, vendé 2 Yogures | No pregunta por vencidos. El lote vencido sigue con 1. El detalle de la venta dice que los lotes no alcanzaron por 1 unidad, no que vendiste vencidos | |
| M9-G.2 | Vencidos solo si hacen falta | Con la preparación, vendé 3 | Pide confirmar 1 vencido. Al confirmar, el lote vencido queda en 0 | |
| M9-G.3 | Ver el desfase | Vencimientos → Yogur | El producto tiene la etiqueta "Desfase". Al abrirlo: "Centro — Stock 3 · lotes 2 · 1 unidad sin lote" con dos botones | |
| M9-G.4 | En la ficha de la variante | Ficha del Yogur → Inventario | Centro dice "3 u. · lotes 2" con la etiqueta "Desfase" | |
| M9-G.5 | Cargar como lote | En M9-G.3, "Cargar como lote" → fecha → Cargar lote | Aparece un lote de 1. El stock sigue en 3 y la etiqueta "Desfase" desaparece | |
| M9-G.6 | No más de las que hay | Con 1 sin lote, intentá cargar 2 | El campo no deja pasar de 1 | |
| M9-G.7 | Igualar a los lotes (sobra stock) | Rearmá el desfase → "Igualar a los lotes" → Igualar | El stock pasa de 3 a 2. En los movimientos hay un ajuste de −1 | |
| M9-G.8 | Igualar a los lotes (faltan) | Con stock 1 y lotes que suman 3 → "Igualar a los lotes" | El stock pasa a 3 | |
| M9-G.9 | Cambió mientras tanto | Abrí "Igualar", en otra pestaña vendé 1, volvé y confirmá | Avisa que el stock o los lotes cambiaron y la pantalla se recarga | |
| M9-G.10 | Sin permiso | Entrá con el empleado sin permiso de stock | Ve el desfase, pero sin los botones | |

## Auditoría 2026-10-28 · A7 + A8 — Lo apartado no se puede sacar

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, puntos A7 y A8.

**Preparación:** Yogur (con vencimiento) en Centro con dos lotes, A de 3 y B de 2 (stock 5). Remera (sin vencimiento) con 5 en Centro. Un pedido online sin pagar de 3 Yogures y otro de 3 Remeras, para retirar en Centro. Anotá sus números.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| A7A8-P.1 | Pérdida total bloqueada | Reportá el lote A como pérdida total y aprobalo | No deja: "hay 3 unidades apartadas por pedidos que todavía no se retiraron (#N)… Se pueden sacar hasta 2". El lote sigue en 3 | |
| A7A8-P.2 | Pérdida total que sí se puede | Reportá el lote B (2) como pérdida total y aprobalo | Se aprueba: quedan 3, justo lo apartado | |
| A7A8-P.3 | Reclamo bloqueado (A7) | Con los dos lotes, reportá el lote A como reclamo al proveedor y aprobalo | No deja, con el mismo mensaje | |
| A7A8-P.4 | Corrección | Reportá una corrección del lote A a 1 y aprobala | No deja. Una corrección a 3 o más se aprueba | |
| A7A8-P.5 | Transferir sin lotes | Transferí 3 Remeras a Norte | No deja: "Se pueden sacar hasta 2". Con 2, se transfiere | |
| A7A8-P.6 | Transferir con lotes | Transferí 3 Yogures a Norte | No deja; con 2 sí | |
| A7A8-P.7 | Seña del POS | Hacé una seña de 2 Remeras en el POS y transferí 4 | No deja: la seña cuenta como apartado | |
| A7A8-P.8 | Pedido cancelado | Cancelá el pedido online de Yogures y repetí A7A8-P.1 | Se aprueba | |
| A7A8-P.9 | Mensaje del POS | (Requiere datos de antes del arreglo) Cobrá en el POS un pedido online cuyas unidades ya no están | Mensaje claro en castellano en vez del error en inglés | |

## Auditoría 2026-10-28 · M13 — Lotes en revisión y reportes rechazados

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, punto M13.

**Preparación:** Yogur en Centro con dos lotes, A de 3 (vence antes) y B de 2. Un empleado con permiso de stock pero sin permiso de aprobar reportes.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| M13-R.1 | En revisión | Con el empleado, reportá el lote A como pérdida total | El lote A muestra "En revisión" en Vencimientos | |
| M13-R.2 | No se vende | En el POS, vendé 3 Yogures | Avisa que no hay stock suficiente: solo quedan las 2 del lote B. Vendé 2 y el lote A sigue con 3 | |
| M13-R.3 | Corrección no frena | Reportá el lote B como corrección de cantidad | No aparece "En revisión" y se sigue vendiendo | |
| M13-R.4 | Con unidades apartadas | Hacé un pedido online de 3 sin pagar y después reportá el lote A como pérdida total | No deja reportar: avisa que hay 3 apartadas por el pedido #N | |
| M13-R.5 | Rechazar | Con el dueño, abrí el reporte de M13-R.1 → Rechazar → sin motivo | No deja confirmar hasta escribir el motivo | |
| M13-R.6 | Rechazado | Escribí un motivo y confirmá | El reporte dice "Rechazado". El lote A deja de estar "En revisión" y se puede vender. El empleado recibe la notificación con el motivo | |
| M13-R.7 | Ver el rechazado | En la lista de reportes, abrí el rechazado | Se ve en modo lectura con quién, cuándo y el motivo. No hay botón de aprobar | |
| M13-R.8 | Filtro | Filtrá la lista por "Rechazados" | Aparece solo ese | |
| M13-R.9 | Retirar | Con el empleado, reportá de nuevo el lote A → editá el reporte → Retirar reporte → confirmá | El reporte dice "Retirado" y el lote se puede vender | |
| M13-R.10 | Retirar uno ajeno | Con el dueño, editá un reporte del empleado → Retirar reporte | Avisa que solo quien lo hizo lo puede retirar (el dueño usa Rechazar) | |
| M13-R.11 | Aprobar sigue igual | Reportá el lote A como pérdida total y aprobalo | El lote queda en 0 y el stock baja 3 | |

## Auditoría 2026-10-28 · M10 + M12 — Vencidas al entregar y devoluciones de sucursales cerradas

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, puntos M10 y M12.

**Preparación:** Yogur con un lote en Centro. Dos sucursales, Centro y Norte.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| M10M12-E.1 | Pedido online que vence esperando | Hacé un pedido online de 2 sin pagar. Cambiá en la base la fecha del lote a ayer. En el detalle, "Agregar pago" en efectivo | Pregunta "2 unidades de Yogur salen de lotes vencidos… ¿Vender igual?". Al confirmar, se cobra | |
| M10M12-E.2 | No vuelve a preguntar | Con M10M12-E.1, marcá el pedido como retirado | No pregunta | |
| M10M12-E.3 | Pagar después sin retirar | Venta "pagar después" con un lote vencido y cobrala desde el detalle | Pregunta antes de cobrar | |
| M10M12-E.4 | Pagar después ya retirado | Igual que M10M12-E.3, pero marcala como retirada antes de cobrar | No pregunta; el detalle anota las vencidas | |
| M10M12-E.5 | Mercado Pago (sandbox) | Pedido online pagado por Mercado Pago cuyo lote venció | Llega la notificación "El pedido #N se pagó e incluye unidades vencidas". Al marcarlo retirado, pregunta "¿Las entregás igual?" | |
| M10M12-E.6 | Envío | Mismo caso que M10M12-E.5 con envío → Despachar | Pregunta antes de despachar | |
| M10M12-E.7 | Devolución de una sucursal cerrada | Vendé 2 en Norte, cerrá Norte pasando el stock a Centro y devolvé la venta con "Vuelven al stock" | Aparece "¿A qué sucursal vuelven?" con Centro elegida. Las 2 vuelven a Centro, al lote | |
| M10M12-E.8 | Cerrada con stock descartado | Igual que M10M12-E.7, pero al cerrar Norte descartá el stock | Sugiere la principal. Vuelven como stock sin lote: en Vencimientos aparece "Desfase" | |
| M10M12-E.9 | Sucursal abierta | Devolvé una venta de una sucursal abierta | No aparece la pregunta; vuelve a esa sucursal como antes | |

---

## Auditoría 2026-10-28 · M14 — Stock ilimitado en productos con vencimiento

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, punto M14. La pantalla ya bloqueaba esto; lo nuevo es el control del servidor, así que acá solo se confirma que lo de siempre sigue andando.

**Preparación:** Yogur (con vencimiento) con un lote de 4 en Centro, y Pan (sin vencimiento).

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| M14-F.1 | Botón bloqueado | Editar producto → Yogur | "Stock ilimitado" está apagado y no se puede tocar | |
| M14-F.2 | Guardar normal | Cambiá el precio del Yogur y guardá | Se guarda; el stock sigue en 4 y el lote igual | |
| M14-F.3 | Producto sin vencimiento | Editá Pan y pasalo a "Stock ilimitado" | Se guarda como antes | |
| M14-F.4 | Alta con variante ilimitada | Creá un producto con vencimiento y dos variantes, una con "Stock ilimitado" y otra con lote | Se crea; solo la variante con lote tiene stock | |

---

## Auditoría 2026-10-28 · M15 + M16 — Medios de pago en la tienda, y cuenta corriente pausada

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, puntos M15 y M16.

**Preparación:** dos sucursales, Centro (principal) y Norte, las dos con retiro en la tienda. Centro tiene Efectivo y Transferencia; Norte no tiene medios propios.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| M15M16-G.1 | Mismos medios para todas | Ajustes → Pagos: apagá "Medios de pago por sucursal". En la tienda, comprá retirando en Norte | El checkout ofrece Efectivo y Transferencia (los de Centro), y el pedido se crea | |
| M15M16-G.2 | Datos de cobro | Con M15M16-G.1 hecho con Transferencia, abrí la página de seguimiento | Muestra el alias de Centro | |
| M15M16-G.3 | Medios por sucursal | Prendé "Medios de pago por sucursal" y volvé a comprar retirando en Norte | No ofrece medios de pago (Norte no tiene) | |
| M15M16-G.4 | Ocultar de la tienda | Centro → Medios de pago → Transferencia → apagá "Mostrar en la tienda online" y guardá | En la tienda ya no aparece Transferencia; en el POS de Centro sí | |
| M15M16-G.5 | Se guarda | Volvé a abrir el diálogo de Transferencia | El interruptor sigue apagado | |
| M15M16-G.6 | Cuenta corriente oculta | Mirá Ajustes → Pagos, los medios de una sucursal, el POS y "Cambiar medio de pago" en una venta | En ningún lado aparece "Fiado" ni "Cuenta corriente" | |
| M15M16-G.7 | Ventas viejas | Abrí una venta vieja pagada con cuenta corriente, si hay | Se ve igual que antes, con "Cuenta corriente" como medio | |

---

## Auditoría 2026-10-28 · M6 + M7 + M8 — Ventas sin conexión

Detalle: `agent-os/audits/sales-m6-m8-offline-sales.md`. Para "cortar internet": DevTools → Network → Offline (la venta queda en "Ventas sin subir"); para reconectar, volver a "No throttling".

**Preparación:** Remera con stock 1 en Centro. Una promo del 20% en toda la tienda, activa. Un segundo dispositivo o pestaña con la sesión del dueño.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| H.1 | Sin stock al subir | Cortá internet, vendé 3 Remeras en efectivo y reconectá | La venta se sube sola (no queda "Necesita revisión"). En el detalle, la alerta de venta sin conexión dice "faltaban 2 unidades en el sistema". El stock queda en 0, no en negativo | |
| H.2 | Aviso al dueño | Con H.1 hecha por un empleado | El dueño recibe "La venta #N se cobró sin conexión y llegó con 1 diferencia" | |
| H.3 | Unidades apartadas | Stock 3. Hacé una seña de 3 Remeras. Cortá internet, vendé 2 y reconectá | La alerta dice "2 unidades estaban apartadas por #N". Al cobrar el saldo de la seña aparece "Las unidades apartadas de Remera… ya no están en la sucursal" | |
| H.4 | Promo pausada mientras tanto | Cortá internet, vendé una Remera con la promo ($80). Desde el otro dispositivo pausá la promo. Reconectá | La venta queda pagada a $80, sin deuda ni aviso de precio | |
| H.5 | Promo creada después | Sin promos. Cortá internet y vendé. Creá una promo con fecha de inicio anterior. Reconectá | La venta queda a precio de lista, sin avisos | |
| H.6 | Reloj adelantado | Adelantá la hora de la máquina 10 minutos, cortá internet, vendé y reconectá (volvé la hora a la normal) | La venta queda con la hora en que se subió; la alerta dice "El reloj de la caja estaba adelantado" | |
| H.7 | Venta normal sin stock | Con internet, vendé más de lo que hay | Sigue saliendo "Sin stock suficiente de…" y no se cobra | |

---

## Auditoría 2026-10-28 · M21 — Guardar medios de pago sin cambiarles el ID, y Mercado Pago sin conectar

Detalle: `agent-os/audits/sales-m21-payment-methods-save.md`.

**Preparación:** Centro con Efectivo y Transferencia (alias `tienda.banco`), los dos con "Mostrar en la tienda online" prendido y retiro en la tienda. Para K.6 a K.10, una tienda **sin** Mercado Pago conectado (Ajustes → Pagos → Cuenta de Mercado Pago) y otra que sí lo tenga.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| K.1 | Checkout abierto mientras se guarda | En incógnito, llegá al checkout con Transferencia elegida, sin confirmar. En el panel, Centro → Medios de pago → cambiá el nombre de Efectivo y guardá. Volvé al checkout y confirmá | El pedido se crea (antes: "medio de pago no habilitado") | |
| K.2 | Seguimiento después de guardar | Con el pedido de K.1, guardá otra vez los medios de Centro y abrí la página de seguimiento | Sigue mostrando el alias `tienda.banco` | |
| K.3 | Apagar no borra los datos | Apagá Transferencia y guardá. Volvé a prenderla y abrí "Configurar" | El alias `tienda.banco` sigue cargado. Mientras estuvo apagada, no aparecía ni en la tienda ni en el POS | |
| K.4 | Transferencia sin datos | Prendé Transferencia, borrá alias y CBU | "Confirmar" del diálogo queda deshabilitado con "Transferencia está habilitada sin alias ni CBU…"; el paso Pagos muestra el mismo aviso y no deja guardar. Con solo el CBU cargado, sí deja | |
| K.5 | Alta de sucursal | Creá una sucursal con Transferencia prendida sin alias ni CBU e intentá terminar | No crea la sucursal: vuelve al paso Pagos con el aviso | |
| K.6 | Mercado Pago sin conectar y sin datos | Tienda sin conexión: prendé Mercado Pago sin alias MP, link ni QR | El diálogo avisa que no está conectado (con link a conectarlo) y no deja confirmar | |
| K.7 | Mercado Pago a mano con alias | Misma tienda: cargá un alias MP y guardá. En el POS, cobrá con Mercado Pago | No aparece la pestaña "QR Dinámico" ni "Transferencias recibidas". Se ve el alias con el aviso "el pago no se verifica solo". "Confirmar" queda habilitado y la venta se cobra | |
| K.8 | Mercado Pago a mano con solo QR | Sacá el alias MP, subí una imagen de QR y guardá. En el POS, cobrá con Mercado Pago | Se ve la imagen del QR (antes no aparecía en ningún lado) | |
| K.9 | Tienda online sin conexión | En la tienda online de esa tienda, andá al checkout | Mercado Pago no aparece como opción | |
| K.10 | Con conexión, sin cambios | Tienda conectada, con alias MP y QR subido. En el POS, cobrá con Mercado Pago | Siguen las pestañas "QR Dinámico" y "Alias / Transferencia"; el botón espera el pago del QR. En la pestaña de alias también se ve el QR subido | |

---

## Auditoría 2026-10-28 · M27 — El checkout no cambia la sucursal ni la entrega por su cuenta

Detalle: `agent-os/audits/sales-m27-checkout-selection-reset.md`.

**Preparación:** dos sucursales con retiro y envío, Centro (primera en la lista) y Norte, las dos con stock de la Remera y un medio de pago que no sea Mercado Pago. Una promo del 20% activa sobre la Remera. Otra pestaña con el panel del dueño.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| N.1 | Precios cambiaron | En la tienda, agregá una Remera y andá al checkout. Elegí **Norte** y **envío**, completá la dirección y elegí el medio de pago. En la otra pestaña pausá la promo. Confirmá el pedido | Sale "los precios cambiaron" y el resumen muestra el precio sin promo. Siguen elegidos Norte, envío, la dirección y el medio de pago. No aparece aviso de sucursal | |
| N.2 | Reintento | Con N.1 hecha, volvé a confirmar | El pedido se crea en Norte, con envío y al precio nuevo | |
| N.3 | Entrar y elegir rápido | Recargá el checkout y, apenas aparecen las sucursales, elegí Norte y envío | La elección no vuelve sola a Centro / retiro | |
| N.4 | Sucursal sin stock | En el checkout con Norte elegido, dejá en 0 el stock de Norte desde el panel. Cambiá la cantidad de la Remera en el carrito | Queda elegida Centro y aparece el aviso "La sucursal o el tipo de entrega que elegiste ya no está disponible…". Al elegir otra sucursal o entrega, el aviso se va | |
| N.5 | Ya no ofrece envío | Con Norte y envío elegidos, apagá el envío en Norte. Cambiá la cantidad en el carrito | Sigue Norte, pasa a retiro, desaparece el paso de dirección y aparece el aviso | |

---

## Auditoría 2026-10-28 · M17 — "Pagar después" apagado también en el servidor

Detalle: `agent-os/audits/sales-m17-pay-later-server.md` y, para el interruptor "Reservas" y el arreglo de la tienda online, `agent-os/audits/sales-m17-reservations-toggle.md`.

**Preparación:** Ajustes → Pagos con "Pagar después" (antes "Envíos/retiros sin pago") y "Reservas" prendidos. Una Remera con stock.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| X.1 | Prendido, como antes | Cobrá una Remera con "Pagar después", y otra con "Reservar" sin seña | Las dos se crean como antes | |
| X.2 | Apagado: sin "Pagar después" | Apagá "Pagar después" y abrí el cobro del POS | El menú de modos no muestra "Pagar después" y la tecla `2` no hace nada | |
| X.3 | Apagado: reserva sin seña | Elegí "Reservar" sin cargar ningún pago | Confirmar queda apagado y el pie dice "Para reservar sin \"pagar después\" habilitado, cobrá una seña" | |
| X.4 | Apagado: reserva con seña | Cargá una seña de $100 en efectivo y confirmá | La reserva se crea, parcialmente pagada | |
| X.5 | Ajuste cambiado con el POS abierto | Con "Pagar después" prendido, abrí el cobro y elegí "Pagar después". En otra pestaña, apagalo. Volvé y confirmá | Sale "La tienda no tiene habilitado \"pagar después\"…", el cobro vuelve a "Pagado" y el menú ya no ofrece "Pagar después" | |
| X.6 | Venta sin conexión | Con el ajuste prendido, abrí el POS, cortá internet, cobrá con "Pagar después". En otra pestaña con conexión, apagá el ajuste. Reconectá | La venta se sube igual; en el detalle, la alerta de venta sin conexión dice "Se guardó como \"pagar después\", que la tienda tiene apagado" | |
| X.7 | Venta normal | Con el ajuste apagado, cobrá una Remera pagada | Se cobra como siempre | |
| X.8 | "Reservas" apagado: desaparece del menú | Ajustes → Pagos → apagá "Reservas". Abrí el cobro del POS | El menú de modos no muestra "Reservar" y la tecla `3` no hace nada | |
| X.9 | "Reservas" apagado: rechaza aunque haya seña | (técnico, o con el ajuste reactivado por un instante en otra sesión para forzar el estado) Intentá crear una reserva con seña mientras "Reservas" está apagado | Se rechaza con "La tienda no tiene habilitadas las reservas: cobrá la venta completa." — ni con seña se permite | |
| X.10 | Ajuste cambiado con el POS en "Reservar" | Con "Reservas" prendido, elegí "Reservar". En otra pestaña, apagalo. Volvé | El cobro vuelve a "Cobrar ahora" solo | |
| X.11 | "Pagar después" no se confunde con "Reservas" | Apagá solo "Pagar después" (deja "Reservas" prendido) | "Reservar" sigue en el menú; solo "Pagar después" desaparece | |
| X.12 | La tienda online no se entera de ninguno de los dos | Con "Pagar después" y "Reservas" apagados, comprá algo desde la tienda pública | El pedido se crea igual, queda "sin cobrar" esperando el pago (Mercado Pago, transferencia o efectivo al retirar), sin ningún error | |

---

## Auditoría 2026-10-28 · M29 — El envío solo avanza por los pasos permitidos

Detalle: `agent-os/audits/sales-m29-fulfillment-transitions.md`.

**Preparación:** "Envíos/retiros sin pago" prendido. Una sucursal con envío. Una Remera con stock.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| Q.1 | Retiro "Pagar después" | Cobrá una Remera con "Pagar después" y retiro. Abrí el pedido | Se ven "Marcar listo" y "Retiró directo" | |
| Q.2 | Listo y vuelta atrás | En ese pedido, tocá "Marcar listo" y después "Todavía no está" | Cada paso avisa que se guardó; vuelve a mostrar "Marcar listo" | |
| Q.3 | Retirado | Tocá "Marcar listo" y después "Marcar retirado" | El retiro queda completado y no quedan botones de entrega | |
| Q.4 | Envío completo | Cobrá una Remera pagada con envío. En el pedido, tocá "Despachar", cargá transportista y número, confirmá. Después "Marcar entregado" | Queda en camino con el transportista y el número, y después entregado. Como estaba pagado, el pedido queda completado | |
| Q.5 | Dos pestañas | Abrí en dos pestañas el mismo pedido con un retiro "listo". En la primera, "Marcar retirado". En la segunda, sin recargar, "Todavía no está" | La segunda muestra "Ese cambio de estado no se puede hacer desde el estado actual del pedido." y, al recargar, el retiro sigue completado | |
| Q.6 | Pedido cancelado | Cancelá un pedido con retiro pendiente | El pedido no muestra botones de entrega | |

---

## Auditoría 2026-10-28 · D7 — Entregar un pedido sin cobrar

Detalle: `agent-os/audits/sales-d7-unpaid-handover.md`.

**Preparación:** una Remera de $100 con stock 10. Para cada bloque, poné el ajuste Ajustes → Pagos → "Envíos/retiros sin pago" como indica la prueba.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| AA.1 | Apagado: retiro rechazado | Ajuste apagado. Vendé 2 Remeras "Pagar después" y tocá "Marcar retirado" | Sale "Cobrá los $200 que faltan antes de entregarlo." El pedido sigue pendiente y el stock no se mueve | |
| AA.2 | Apagado: seña con saldo | Ajuste apagado. Vendé con una seña de $50 sobre $200 y tocá "Marcar retirado" | Mismo rechazo que AA.1 | |
| AA.3 | Apagado: el envío se frena al despachar | Ajuste apagado. Vendé 1 Remera "Pagar después" con envío y tocá "Despachar" | Se rechaza antes de pedir transportista y número | |
| AA.4 | Prendido: pide confirmación | Ajuste prendido. Vendé 2 Remeras "Pagar después" y tocá "Marcar retirado" | Aparece "Pedido no cobrado: faltan $200. ¿Lo entregás igual?". Cancelar el diálogo no mueve nada | |
| AA.5 | Prendido: confirmado | En el diálogo de AA.4, confirmá | El retiro queda marcado, el stock baja 2 unidades y el pedido queda abierto (no completado) | |
| AA.6 | El cobro posterior no descuenta de nuevo | Sobre el pedido de AA.5, cargá el pago de $200 desde el detalle | El pedido pasa a completado; el stock no vuelve a bajar | |
| AA.7 | La seña se consume al entregar | Vendé con una seña y entregá confirmando | La reserva de ese pedido desaparece y el stock baja igual | |
| AA.8 | Envío: despachar y entregar preguntan cada uno | Ajuste prendido, pedido con envío sin cobrar. Despachá confirmando (el stock baja) y después "Marcar entregado" | Vuelve a preguntar "Pedido sin cobrar" antes de marcar entregado; el stock no baja una segunda vez | |
| AA.9 | Cancelar lo entregado sin cobrar no repone | Sobre el pedido de AA.5, cancelalo con "Devolver todos los artículos al stock" | El diálogo avisa que la mercadería ya se entregó; al cancelar, el stock no sube | |
| AA.10 | Cancelar un envío en camino sí repone | Pedido con envío despachado (sin entregar todavía) y "reponer todo" al cancelar | El stock vuelve a subir, como antes de D7 | |
| AA.11 | El vencimiento no cancela lo ya entregado | Pedido online "Pagar después", entregado sin cobrar (AA.5) con reserva vencida | La tarea de vencimiento no lo cancela: sigue abierto | |

---

## Auditoría 2026-10-28 · Bajo "seña al cancelar" — Decidir qué pasa con la plata cobrada en el local

Detalle: `agent-os/audits/sales-deposit-on-cancel.md`.

**Preparación:** una Remera de $1.000. Un empleado con "Editar órdenes" y "Procesar reembolsos" prendidos, y otro con solo "Editar órdenes".

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| BB.1 | Sin plata local | Cancelá una venta pagada solo con Mercado Pago (o sin cobrar nada) | No aparece ninguna pregunta sobre seña; cancela como siempre | |
| BB.2 | Sin elegir | Vendé con una seña de $200 en efectivo. Abrí "Cancelar" y tocá confirmar sin elegir nada | El botón de confirmar queda deshabilitado | |
| BB.3 | Devolver | En el mismo diálogo, elegí "Devolver $200" y confirmá | El pedido queda cancelado y aparece un reembolso de $200 en el detalle | |
| BB.4 | Quedarse, sin motivo | Otra venta con seña de $200. Elegí "La tienda se queda con la seña" sin escribir motivo | El botón de confirmar sigue deshabilitado hasta escribir algo | |
| BB.5 | Quedarse, con motivo | Escribí un motivo y confirmá | El pedido queda cancelado, sin reembolso nuevo, y el motivo queda en el historial del pedido | |
| BB.6 | Falta el permiso | Con el empleado que solo tiene "Editar órdenes", abrí "Cancelar" en un pedido con seña | Aparece el aviso de que falta el permiso de Procesar reembolsos, y el botón de confirmar está deshabilitado | |
| BB.7 | Ese mismo empleado, sin plata de por medio | El mismo empleado cancela una venta "Sin cobrar" (sin seña) | Cancela normal, sin ningún aviso de permisos | |
| BB.8 | Mercado Pago y seña juntos | Una venta con una seña en efectivo y además un pago de Mercado Pago | Aparecen los dos avisos: el de Mercado Pago (ya existente) y la pregunta de la seña | |

---

## Auditoría 2026-10-28 · A1-MP — Devoluciones parciales por Mercado Pago

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, punto A1-MP. Hay que probarlo con **Mercado Pago en sandbox** (cuenta de prueba conectada y webhooks llegando).

**Preparación:** dos ventas del POS de **$1.000** pagadas con Mercado Pago (QR o link), cada una con **2 Remeras** y **1 Pantalón**. Anotá el stock antes de empezar.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| Y.1 | El diálogo | En la venta 1, "Reembolsar" | Título "Devolución del pago" con el logo de Mercado Pago, "Reembolsar hasta $1.000…", lista de productos y campo de monto en $1.000 | |
| Y.2 | Primera parcial | Marcá 1 Remera, dejá el monto propuesto y confirmá | MP devuelve solo ese monto. En el pago aparece una devolución con su "N° op. MP" y 1 remera vuelve al stock. El pedido queda parcialmente devuelto | |
| Y.3 | Lo que queda | Volvé a "Reembolsar" | Dice "De este pago de $1.000 quedan $X por devolver" y el monto propuesto es ese resto | |
| Y.4 | Segunda parcial, solo plata | Sin marcar productos, poné $100 y confirmá | Segunda devolución con su propio N° de MP; el stock no cambia | |
| Y.5 | El resto | "Reembolsar" sin cambiar el monto | MP devuelve el resto; el pago queda devuelto y el botón "Reembolsar" desaparece | |
| Y.6 | Más de lo que queda | En la venta 2, poné un monto mayor a $1.000 (o, después de una parcial, mayor al resto) | Sale "El monto supera lo que queda por devolver de este pago." y MP no devuelve nada | |
| Y.7 | Doble clic | En la venta 2, poné $100 y hacé doble clic rápido en "Reembolsar vía MercadoPago" | Una sola devolución en MP y en Lanzate; el segundo clic avisa que ya hay una en curso | |
| Y.8 | Parcial desde el panel | En el panel de MP, devolvé $200 de la venta 2. Esperá el aviso (o "Verificar pago") | En Lanzate aparece la devolución de $200 con su N° de MP, una sola vez. En Acciones: "Se devolvieron $200 desde el panel de Mercado Pago. ¿Volvieron productos?" | |
| Y.9 | Marcar productos | En el cartel de Y.8, "Marcar productos" → marcá el Pantalón con "Vuelven al stock" → "Guardar productos" | El pantalón vuelve al stock, el cartel desaparece y el monto devuelto sigue en $200 | |
| Y.10 | Nada volvió | Repetí Y.8 con otro monto y elegí "No volvió ningún producto" | El cartel desaparece y el stock no cambia | |
| Y.11 | Después del panel | En la venta 2, "Reembolsar" | El monto propuesto descuenta lo devuelto desde el panel; se puede devolver el resto por Lanzate | |

---

## Auditoría 2026-10-28 · M30 — Una venta repetida no repite avisos, y el alias que se usó queda guardado

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, punto M30.

**Preparación:** tienda con dos sucursales, **Centro** (principal) y **Norte**. En Centro: Transferencia con alias `centro.alias` y Mercado Pago **sin conectar** con alias MP `centro.mp` y un link de pago. En Norte: Transferencia con alias `norte.alias`. Un empleado con permiso de ver órdenes, para mirar su campana.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| Z.1 | Alias por sucursal | "Medios de pago por sucursal" prendido. En el POS de Norte, vendé algo cobrado con Transferencia. Abrí la venta | En el pago dice "Alias: norte.alias" | |
| Z.2 | Alias compartido | Apagá "Medios de pago por sucursal" (mismos medios para todas). Repetí Z.1 en Norte | Dice "Alias: centro.alias". Antes no mostraba ningún alias | |
| Z.3 | Mercado Pago a mano | En Centro, vendé algo cobrado con Mercado Pago (sin QR dinámico). Abrí la venta | En el pago aparecen "Alias MP: centro.mp" y "Link" | |
| Z.4 | No se reescribe | Cambiá el alias de Transferencia de Centro a `centro.nuevo` y volvé a abrir la venta de Z.2 | Sigue diciendo `centro.alias` | |
| Z.5 | Cobrar después | En Centro, una venta "Pagar después". En su detalle, "Agregar pago" con Transferencia y una referencia | El pago muestra el alias de Centro **y** la referencia | |
| Z.6 | Cambiar medio | En una venta cobrada en efectivo, "Cambiar medio de pago" a Transferencia | El pago nuevo muestra el alias | |
| Z.7 | Pedido online cobrado en el local | Un pedido de la tienda online, cobrado en el local con "Agregar pago" por Transferencia | El pago muestra el alias de la sucursal del pedido | |
| Z.8 | Venta repetida (difícil de forzar a mano) | Vendé sin conexión, volvé a conectar y, mientras la barra de la cola sube la venta, recargá la página. La cola la vuelve a mandar | Una sola venta en Órdenes, **una** notificación "Nueva venta" en la campana del empleado y **una** entrada "Orden creada desde el POS" en Actividad. Si no se logra repetir, lo cubre `order-replay-side-effects.test.ts` | |

---

## Auditoría 2026-10-28 · M22 — Si el recargo cambia antes de confirmar, la tienda no cobra el nuevo sin avisar

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, punto M22.

**Preparación:** Centro con Efectivo y Tarjeta, los dos con "Mostrar en la tienda online" prendido y retiro en la tienda. Tarjeta con recargo de **10%**, Efectivo sin recargo. Una Remera de $1.000. Dos pestañas: la tienda en incógnito y el panel.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| J.1 | Sin cambios | En la tienda, llegá al checkout con la Remera, elegí Tarjeta y confirmá | El resumen dice Recargo $100 y Total $1.100. El pedido se crea por $1.100 | |
| J.2 | El recargo sube | Otra vez al checkout, elegí Tarjeta sin confirmar (Total $1.100). En el panel, Centro → Medios de pago → Tarjeta al **15%** y guardá. Volvé a la tienda y confirmá | No se crea el pedido. Sale "El recargo del medio de pago cambió. Actualizamos el total: revisalo y confirmá de nuevo." Tarjeta sigue elegida y el resumen pasa a Recargo $150 y Total $1.150 | |
| J.3 | Confirmar después del aviso | Después de J.2, confirmá otra vez | El pedido se crea por $1.150 | |
| J.4 | El recargo se saca | Con Tarjeta elegida en el checkout, poné Tarjeta en **0%** en el panel y confirmá | Mismo aviso que J.2; el resumen ya no muestra recargo y el total queda en $1.000 | |
| J.5 | El medio se apaga | Con Tarjeta elegida en el checkout, apagá Tarjeta en el panel y confirmá | Sale "El medio de pago no está habilitado en esta sucursal." Tarjeta desaparece de la lista y no queda nada elegido, así que el botón de confirmar no se ve hasta elegir otro medio | |
| J.6 | Medio sin recargo | Con Efectivo elegido, cambiá el recargo de Tarjeta y confirmá | El pedido se crea normal: el cambio no toca a Efectivo | |
| J.7 | Mercado Pago | Si la tienda tiene Mercado Pago conectado con recargo, repetí J.2 con Mercado Pago | No se abre Mercado Pago: sale el aviso y el resumen se actualiza | |

---

## Auditoría 2026-10-28 · M31 — Ventas a la vez en la misma tienda, y cada duplicado con su mensaje

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, punto M31.

**Preparación:** una tienda con dos cajas abiertas a la vez (dos pestañas o dos dispositivos con el POS de la misma tienda), con Efectivo. Para U.3, Mercado Pago conectado y un pago aprobado en "Transferencias recibidas". Lo de "a la vez" es difícil de forzar a mano: si no sale, lo cubre `sale-number-concurrency.integration.test.ts`.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| U.1 | Dos cajas al mismo tiempo | Armá una venta en efectivo en cada caja y cobrá en las dos casi juntas | Se guardan las dos, con números seguidos (por ejemplo 41 y 42), sin error ni demora visible | |
| U.2 | Número que se muestra | Antes de cobrar, las dos cajas muestran el mismo "próximo número". Cobrá en las dos | Cada venta sale con su propio número; el que se mostraba es solo orientativo | |
| U.3 | El mismo pago de Mercado Pago en dos cajas | En las dos cajas elegí el mismo pago de "Transferencias recibidas" y cobrá casi juntas | Una venta se guarda; la otra no y sale "Ese pago de Mercado Pago ya se usó en otra venta.", nunca un error técnico | |
| U.4 | Dos cancelaciones de la misma venta | Abrí la misma venta en dos pestañas y cancelala en las dos casi juntas | La venta queda cancelada una sola vez (el stock vuelve una vez) y la segunda pestaña no muestra un error técnico | |
| U.5 | Usuario repetido al registrarse | Registrate con un mail cuyo nombre antes de la @ ya es el usuario de otra cuenta (por ejemplo `juan@otro.com` si ya existe `juan`) | La cuenta se crea con un usuario con sufijo (`juan7k2p`), sin error | |

---

## Auditoría 2026-10-28 · A5 (notas) — Un link viejo de Mercado Pago no cobra de más sin aviso, y las acciones públicas tienen límite

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, punto A5 (notas del pago parcial y del límite por IP).

**Preparación:** una tienda con Mercado Pago conectado (sandbox) y Efectivo en la sucursal. Un pedido online de $1.000 con Mercado Pago elegido. Dos pestañas: la página del pedido en la tienda (incógnito) y el detalle del pedido en el panel. O.6 y O.7 necesitan producción o una vista previa de Vercel con `ORDER_IP_HASH_SECRET` cargado: en `next dev` BotID siempre deja pasar y sin el secreto no se cuenta por IP (lo cubre `storefront-mp-action-guard.integration.test.ts`).

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| O.1 | Cobro parcial en el local | En la tienda tocá "Pagar con Mercado Pago" y copiá el link sin pagar. En el panel cobrá $400 en efectivo. Abrí el link copiado | Mercado Pago dice que el link venció o ya no se puede pagar | |
| O.2 | Link nuevo por el saldo | Después de O.1, en la tienda tocá "Pagar con Mercado Pago" otra vez | El link nuevo cobra $600 | |
| O.3 | Pagar el saldo | Pagá el link de O.2 | El pedido queda pagado ($1.000) sin ningún aviso | |
| O.4 | Link viejo pagado igual | Otro pedido de $1.000: abrí el link de Mercado Pago y dejá la pantalla de pago abierta. En el panel cobrá $400 en efectivo. Volvé a Mercado Pago y pagá (si el sandbox ya no deja, lo cubre `storefront-mp-link.integration.test.ts`) | El pago se registra (cobrado $1.400). El detalle del pedido muestra "Mercado Pago cobró $1.000 y el pedido debía $600…" y el dueño recibe "quedó cobrado de más… devolvé la diferencia" | |
| O.5 | Volver de Mercado Pago dos veces | Después de un pago aprobado, recargá la página del pedido (con `payment_id` en la dirección) varias veces | Siempre dice pagado; no aparecen avisos ni pagos repetidos | |
| O.6 | Muchos links seguidos | En producción, desde la misma conexión, tocá "Pagar con Mercado Pago" más de 20 veces en una hora | Desde la 21.ª sale "Hubo muchos intentos seguidos desde tu conexión. Esperá un rato y probá de nuevo." Otra conexión (datos del celular) sigue pudiendo | |
| O.7 | Navegador normal | En producción, pagá un pedido normal desde la tienda y desde la página del pedido | Nunca sale "No pudimos verificar tu navegador" | |

---

## Auditoría 2026-10-28 · A4 (moneda) — Un pago de Mercado Pago en otra moneda no se suma como si fueran pesos

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, punto A4 y el bajo de la moneda.

**Preparación:** una tienda con Mercado Pago conectado (sandbox). Un pago en otra moneda es difícil de conseguir con una cuenta argentina: si el sandbox no lo deja, MC.1 a MC.3 los cubren `verify-pos-mp-payments.service.test.ts`, `get-pos-mp-transfer-candidates.service.test.ts` y `mp-payments-block1.integration.test.ts`. MC.4 y MC.5 se pueden probar siempre.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| MC.1 | Segundo pago en otra moneda | Pedido online ya pagado por Mercado Pago; que llegue un segundo pago aprobado del mismo pedido en otra moneda | El pedido sigue con lo cobrado de antes (no suma el segundo pago); la línea de tiempo tiene una sola nota y el dueño recibe "Un pago llegó en USD y no se registró…" | |
| MC.2 | POS con pago en otra moneda | En el POS, cobrá con un número de pago de Mercado Pago que esté en otra moneda | La venta no se guarda y sale "El pago de Mercado Pago está en otra moneda. La venta solo acepta pesos." | |
| MC.3 | Transferencias recibidas | Que llegue a la cuenta una transferencia en otra moneda y abrí "Transferencias recibidas" en el POS | No aparece en la lista; las transferencias en pesos sí | |
| MC.4 | Pago en pesos en el POS | Cobrá con QR o con una transferencia en pesos de la lista | La venta se guarda normal | |
| MC.5 | Segundo pago en pesos | Pedido online ya pagado; pagá el mismo link otra vez en pesos | Se registra el segundo pago con la nota "devolvé uno", como antes | |

---

## Auditoría 2026-10-28 · M29 (resto) — "Volvió al local" y "Deshacer retiro/entrega"

Detalle: `agent-os/audits/sales-m29-undo-fulfillment.md`.

**Preparación:** una sucursal con envío. Un empleado sin `can_process_refunds` ni `can_manage_store`, y otro con alguno de los dos.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| DD.1 | Volvió al local, con motivo | Despachá un envío. En el pedido, tocá "Volvió al local", escribí un motivo y confirmá | El envío vuelve a "Esperando courier"; el pedido sigue abierto; el motivo queda en el historial, separado del movimiento | |
| DD.2 | Volvió al local, sin motivo | Repetí sin escribir motivo | El envío vuelve igual; no aparece ninguna nota en el historial | |
| DD.3 | Deshacer un retiro, dueño | Marcá un pedido como "retirado". Como dueño, tocá "Deshacer retiro/entrega", escribí el motivo y confirmá | El retiro vuelve a "Esperando retiro"; el pedido vuelve a estar abierto; el motivo queda en el historial | |
| DD.4 | Sin el permiso, no se ve el botón | Marcá otro pedido como "entregado". Entrá con el empleado sin `can_process_refunds` ni `can_manage_store` | No aparece el botón "Deshacer retiro/entrega" | |
| DD.5 | Con uno de los dos permisos alcanza | Entrá con el empleado que tiene uno solo de los dos permisos | El botón aparece y deshace la entrega igual que el dueño | |
| DD.6 | Motivo obligatorio | Como dueño, abrí "Deshacer retiro/entrega" y tocá confirmar sin escribir nada | El botón de confirmar queda deshabilitado hasta escribir un motivo | |
| DD.7 | Pasadas 48 h | En un pedido entregado hace más de 48 h (ajustá la fecha en la base si hace falta) | No aparece el botón "Deshacer retiro/entrega" | |
| DD.8 | No toca stock ni pagos | Deshacé una entrega de un pedido pagado | El stock y los pagos del pedido quedan iguales que antes | |

---

## Auditoría 2026-10-28 · M25 (resto) — El stock total del panel suma sucursales cerradas

Detalle: `agent-os/audits/sales-m25-admin-stock-closed-branches.md`.

**Preparación:** un producto con stock en dos sucursales: la principal (3 unidades) y otra que después vas a archivar/cerrar (5 unidades).

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| ST.1 | Detalle de producto y listado | Archivá la segunda sucursal. Abrí "Editar producto" (ya andaba bien), el detalle del producto en el panel y el listado de productos | Los tres muestran "Stock total: 3", no 8 | |
| ST.2 | Detalle de una variante | Abrí la ficha de esa variante en particular | También muestra 3, y la sucursal cerrada no aparece en el desglose por sucursal | |
| ST.3 | Todo el stock en la sucursal cerrada | Con otro producto que tenga stock únicamente en la sucursal cerrada | Las tres pantallas muestran "Sin stock" / 0, no el número de la sucursal cerrada | |

---

## Auditoría 2026-10-28 · D9 — Liberar la descarga de un producto digital sin cobrar

Detalle: `agent-os/audits/sales-d9-digital-unpaid-handover.md`.

**Preparación:** un producto digital (`isDigital` prendido, con archivo configurado) de $100. Para cada bloque, poné el ajuste Ajustes → Pagos → "Envíos/retiros sin pago" como indica la prueba.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| EE.1 | Apagado: rechazado | Ajuste apagado. Vendé el producto digital "Pagar después" y en el pedido tocá "Hacer disponible" | Sale "Cobrá los $100 que faltan antes de entregarlo." El pedido sigue sin liberar | |
| EE.2 | Prendido: pide confirmación | Ajuste prendido. Repetí la venta sin cobrar y tocá "Hacer disponible" | Aparece "Pedido no cobrado: faltan $100. ¿Liberás la descarga igual?". Cancelar el diálogo no mueve nada | |
| EE.3 | Prendido: confirmado | En el diálogo de EE.2, confirmá | El producto queda "Disponible" y la acción queda anotada en el historial del pedido | |
| EE.4 | El cobro posterior no pide nada de nuevo | Sobre el pedido de EE.3, cargá el pago de $100 desde el detalle | El pedido no vuelve a preguntar nada sobre el digital | |
| EE.5 | Cobrado, sin preguntar | Vendé el mismo producto ya cobrado del todo y tocá "Hacer disponible" | Queda "Disponible" directo, sin ningún diálogo | |
| EE.6 | Revocar nunca pregunta por el pago | Sobre un pedido sin cobrar con el digital ya "Disponible" (EE.3), tocá "Revocar acceso" | Revoca directo, sin ninguna pregunta sobre cobrar | |

---

## Auditoría 2026-10-28 · M29 (resto, digital) — "Hacer disponible" cierra el pedido solo, y "Revocar acceso" no lo reabre

Detalle: `agent-os/audits/sales-m29-digital-revoke-completion.md`.

**Preparación:** un producto digital (`isDigital` prendido, con archivo configurado) de $100, cobrado del todo.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| FF.1 | "Hacer disponible" cierra el pedido solo | Vendé el producto digital cobrado del todo. En el pedido, tocá "Hacer disponible" | El pedido pasa a "Completado" en el listado y en el detalle, sin ninguna acción más (ya no es "Pagar después", es que no queda nada por hacer) | |
| FF.2 | El botón "Revocar acceso" sigue ahí | Sobre el pedido de FF.1, ya "Completado" | El botón "Revocar acceso" sigue visible (antes del arreglo, un pedido completado no mostraba ninguna acción) | |
| FF.3 | Revocar acceso no reabre el pedido | Tocá "Revocar acceso" y confirmá | El acceso queda "Revocado"; el pedido **sigue** "Completado" en el listado y el detalle, no vuelve a "Abierto" | |
| FF.4 | Ni cancelar ni anular un pago funcionan después de revocar | Sobre el pedido de FF.3, intentá cancelar el pedido o anular el pago | Los dos se rechazan: el pedido ya está completado (mismo comportamiento que cualquier venta física ya entregada) | |
| FF.5 | "Deshacer retiro/entrega" no aparece para un digital | Sobre cualquier pedido digital ya "Disponible" (antes de revocar) | No aparece el botón "Deshacer retiro/entrega" — solo "Revocar acceso" | |

---

## Auditoría 2026-10-28 · Bajo "costo/variante/promo/impuesto de la línea" — La venta guarda estos cuatro datos al momento de vender

Detalle: `agent-os/audits/sales-bajo-order-item-snapshots.md`.

**No hay pantalla que muestre estos datos todavía** — son solo para la base, pensados para un futuro reporte de rentabilidad o para auditar una venta vieja. Las pruebas de acá son "revisar en la base" (consola de Supabase o `psql`), no de pantalla.

**Preparación:** un producto con costo cargado en la variante, uno sin costo cargado, uno con variantes por Talla/Color, impuesto de la tienda en 21%, y una campaña (puede ser la misma de otros puntos).

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| GG.1 | Costo real | Vendé una variante con costo cargado (ej. $40 de costo, $100 de precio) | La fila de `order_items` tiene `cost_snapshot = 40` y `cost_snapshot_is_estimate = false` | |
| GG.2 | Sin costo cargado | Vendé una variante sin costo cargado | `cost_snapshot` queda igual al precio de lista (no al precio con descuento si había promo) y `cost_snapshot_is_estimate = true` | |
| GG.3 | Nombre de variante | Vendé una variante con Talla M y Color Rojo | `variant_name_snapshot` dice "M / Rojo" (o el orden que tenga la ficha) | |
| GG.4 | Variante simple | Vendé un producto de una sola variante sin atributos | `variant_name_snapshot` queda vacío (`null`) | |
| GG.5 | Id de promo | Vendé con una campaña activa | `sale_event_ids_snapshot` tiene el id de esa campaña | |
| GG.6 | Dos promos combinables | Vendé con dos campañas combinables a la vez (D1) | `sale_event_ids_snapshot` tiene los dos ids | |
| GG.7 | Tasa de impuesto | Con la tienda al 21%, vendé. Cambiá el impuesto a otro valor y vendé de nuevo | La primera venta quedó con `tax_rate_snapshot = 21`; la segunda, con el valor nuevo. La primera no cambia al mirar la tienda cambiar su impuesto | |
| GG.8 | Venta vieja | Mirá una venta hecha antes de este cambio | Las cinco columnas nuevas están vacías (`null`/`[]`/`false`) — no se completaron para atrás | |

---

## Auditoría 2026-10-28 · Bajo "registro de actividad con `fireLog`" — Las ventas siguen anotando su actividad

Detalle: `agent-os/audits/sales-bajo-activity-log-firelog.md`.

**Qué se arregló:** si fallaba anotar en el registro de actividad después de agregar un pago, cancelar, cambiar el medio de pago o anular un pago, el error quedaba suelto en el servidor. Ahora queda en la consola del servidor y nada más. La falla no se puede provocar a mano, así que estas pruebas son de **no-regresión**: que el registro se siga escribiendo como antes.

**Preparación:** Producto A con stock y un usuario con permiso para ver el registro de actividad (el dueño alcanza).

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| HH.1 | Pago que completa la venta | En el POS, vendé el Producto A con "Pagar después". Desde el detalle de la venta, "Agregar pago" por el total | En el registro de actividad aparece la entrada de "venta pagada por completo" de esa venta | |
| HH.2 | Cancelar | Cancelá una venta abierta | Aparece la entrada de "pedido cancelado" con el motivo | |
| HH.3 | Cancelar devolviendo la seña | Hacé una reserva con seña en efectivo y cancelala eligiendo "Devolver $X" | Aparecen dos entradas: la cancelación y la devolución con el monto | |
| HH.4 | Cambiar medio de pago | En una venta con un pago en efectivo, cambiá el medio a tarjeta | Aparece la entrada de "medio de pago cambiado" | |
| HH.5 | Anular un pago | Anulá un pago de una venta | Aparece la entrada de "pago anulado" | |

## Auditoría 2026-10-28 · Bajo "`clientReferenceId` por HTTP" — El POS y la tienda andan abiertos por HTTP en la red local

Detalle: `agent-os/audits/sales-bajo-client-reference-uuid.md`.

**Qué se arregló:** abierto por HTTP desde otra máquina (no `localhost`), el POS rechazaba todas las ventas porque el identificador de la venta no era un UUID, y el checkout de la tienda no abría. Ahora los dos arman un UUID válido también por HTTP. Las ventas que hayan quedado trabadas en la cola con el identificador viejo suben con "Reintentar ahora".

**Preparación:** el servidor de desarrollo corriendo y escuchando en la red (por ejemplo `bun dev -H 0.0.0.0`), y otra máquina o el celular en la misma red. Usá la IP de la máquina del servidor, no `localhost`: en `localhost` el navegador ya tenía `crypto.randomUUID()` y no se veía el problema.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| II.1 | Venta en el POS por HTTP | Desde la otra máquina, abrí `http://<ip>:3000`, entrá al POS y cobrá una venta en efectivo | La venta se crea. No aparece "No se pudo identificar la venta" | |
| II.2 | Doble Enter por HTTP | Mismo POS: al confirmar, apretá Enter dos veces seguidas | Se crea una sola venta | |
| II.3 | Checkout de la tienda por HTTP | Desde la otra máquina, abrí la tienda por HTTP, agregá un producto y andá al checkout | La página abre y el pedido se crea al confirmar | |
| II.4 | Por HTTPS / localhost no cambia | Repetí II.1 desde `localhost` | La venta se crea como antes | |

---

## Auditoría 2026-10-28 · Bajo "desempate entre lotes" — Dos lotes con el mismo vencimiento salen en orden de llegada

Detalle: `agent-os/audits/sales-bajo-batch-tiebreak.md`.

**Qué se arregló:** con dos lotes de la misma variante y sucursal que vencen el mismo día, el sistema no tenía regla para elegir de cuál sacar, y el orden dependía de cómo devolviera las filas la base. Ahora, a igual vencimiento, sale primero el lote **recibido antes**; si se recibieron el mismo día, el cargado antes. La misma regla vale para la devolución parcial y para transferir a otra sucursal.

**Preparación:** un producto con control de vencimiento y una variante en la Sucursal 1. Cargá dos lotes con **el mismo vencimiento** (por ejemplo, dentro de un mes): lote **A** con código `A`, 2 unidades, recibido hace 10 días; lote **B** con código `B`, 2 unidades, recibido hoy. Cargá primero **B** y después **A**, así el orden de carga no coincide con el de recepción. Los lotes se ven en Vencimientos o en el detalle del producto.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| LD.1 | La venta toma el recibido antes | En el POS, vendé 1 unidad de la variante en la Sucursal 1 | El lote **A** baja a 1; **B** sigue en 2 | |
| LD.2 | Una venta que toma de los dos | Vendé 2 unidades más | **A** queda en 0 y **B** baja a 1 | |
| LD.3 | Devolución parcial vuelve al recibido antes | De la venta de LD.2 (salió 1 de **A** y 1 de **B**), devolvé 1 unidad | La unidad vuelve a **A** (queda en 1); **B** sigue en 1 | |
| LD.4 | La transferencia sigue la misma regla | Con **A** en 1 y **B** en 1, transferí 1 unidad a la Sucursal 2 | Sale de **A**; en la Sucursal 2 aparece un lote con código `A`, mismo vencimiento | |
| LD.5 | El vencimiento sigue mandando | Cargá un lote **C** recibido hace un mes pero que vence una semana **después** que A y B, y vendé 1 unidad | Sale del lote con vencimiento más cercano (A o B), no de **C** | |

## Auditoría 2026-10-28 · Bajo "cancelar sin control de stock" — "Stock ilimitado" funciona igual en el producto simple y en cada variante

Detalle: `agent-os/audits/sales-bajo-restock-untracked.md`.

**Qué se arregló:** el ∞ ("Stock ilimitado") de un producto simple dejaba guardados los números de stock viejos. Si después se cancelaba una venta, esos números quedaban cortos, y al volver a controlar el stock aparecían unidades de menos. Ahora el ∞ del producto simple funciona igual que el de una variante: borra el stock y deja un ajuste "stock ilimitado" en el historial. Al volver a controlar, el stock arranca del número que cargues. También se arregló que un producto simple en ∞ al que le agregás variantes mostraba las variantes como controladas cuando en realidad eran ilimitadas.

**Preparación:** dos sucursales (Sucursal 1 principal, Sucursal 2). Un producto **simple** "Producto U" con 7 unidades en la Sucursal 1 y 3 en la Sucursal 2 (cargalas con "Ajustar stock").

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| UV.1 | Pasar a ∞ borra el stock con su ajuste | Editá "Producto U", tocá ∞ al lado del stock y guardá | El detalle dice stock "Ilimitado" e Inventario "No controlado". En el historial de stock hay dos ajustes "stock ilimitado" (−7 y −3). El resumen de stock de cada sucursal ya no lo cuenta | |
| UV.2 | Volver a controlar arranca del número cargado | Editá de nuevo, sacá el ∞, cargá 10 y guardá | Stock 10 en la sucursal principal, sin los 7 y 3 de antes | |
| UV.3 | Sin ajustar ni transferir en ∞ | Con "Producto U" en ∞, abrí el detalle de su variante | No aparecen "Ajustar stock" ni "Transferir stock" | |
| UV.4 | El caso del bajo | Con "Producto U" controlado en 10, vendé 3 con retiro en la Sucursal 2 (que quede abierta). Pasalo a ∞, cancelá la venta reponiendo stock, y volvé a controlarlo cargando 10 | La cancelación no da error. Al volver a controlar, el stock es 10 | |
| UV.5 | Simple en ∞ → agregar variantes | Creá un producto simple con ∞, pasalo a "con variantes" y agregá talles S y M | Los talles aparecen con el ∞ marcado. Sacale el ∞ solo a M y cargale 5 → al guardar, S es ilimitado y M tiene 5 | |
| UV.6 | Digital y Físico con variantes | En un producto con variantes, elegí "Digital" | Todas las variantes quedan con ∞. Volvé a "Físico" → todas vuelven a controlar stock | |
| UV.7 | Productos que ya estaban en ∞ | Abrí un producto que estaba en ∞ antes de esta versión | Se abre con el ∞ marcado; en el POS y en la tienda sigue sin agotarse | |

## Auditoría 2026-10-28 · Bajo "tope de 9999 del stock ilimitado" — Lo ilimitado no tiene techo

Detalle: `agent-os/audits/sales-bajo-unlimited-9999.md`.

**Qué se arregló:** para algo en "Stock ilimitado", el sistema calculaba la disponibilidad como 9999. Una seña de más de 9999 unidades se rechazaba como "sin stock", y una seña sin conexión avisaba que faltaban unidades. Ahora lo ilimitado no tiene techo.

**Preparación:** un producto en ∞ ("Producto I", precio bajo, por ejemplo $1) y otro controlado con 5 unidades.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| NC.1 | Seña grande de algo ilimitado | En el POS, hacé una seña de 10000 unidades de "Producto I" | La venta se crea, sin error de stock | |
| NC.2 | Lo controlado sigue con su techo | Hacé una seña de 6 del producto con 5 | Sale el error de stock, como antes | |

---

## Auditoría 2026-10-28 · Bajo "cambiar a Mercado Pago" — Un pago cambiado a Mercado Pago tiene vuelta atrás

Detalle: `agent-os/audits/sales-bajo-mp-payment-change.md`.

**Qué se arregló:** en el detalle de una venta se podía cambiar un pago **a** Mercado Pago, pero después el botón "Cambiar método" (y "Anular") desaparecía: si el cajero se equivocaba, no había forma de corregirlo. Ahora un pago de Mercado Pago **cargado a mano** (sin número de pago) se puede cambiar y anular como una transferencia. El de Mercado Pago **real** (entró por un link o QR, o se verificó con su número en el POS) sigue sin "Cambiar" ni "Anular": se devuelve con "Devolver". Además, al cancelar una venta con un Mercado Pago cargado a mano, el diálogo lo trata como plata cobrada en el local (pide devolverla o quedársela) y ya no dice que se reembolsa por Mercado Pago.

**Preparación:** una sucursal con Efectivo, Tarjeta y Mercado Pago habilitados. Un usuario con "Editar órdenes" y "Procesar reembolsos" (o el dueño). Para MPC.6, una venta de la tienda pagada con Mercado Pago en sandbox, o una venta del POS cobrada con el QR y verificada.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| MPC.1 | Cambiar a Mercado Pago | En el POS, hacé una venta de $1000 en efectivo. Abrila en Ventas, tocá "Cambiar método" en el pago y elegí Mercado Pago | El pago pasa a Mercado Pago, dice "Vía Mercado Pago · sin verificar" y **sigue mostrando "Cambiar método"** | |
| MPC.2 | Volver atrás | En esa misma venta, tocá "Cambiar método" y elegí Efectivo | El pago vuelve a Efectivo por $1000. En el historial hay dos "cambio de medio de pago" (efectivo → Mercado Pago → efectivo) | |
| MPC.3 | Anular un Mercado Pago a mano | En el POS hacé una venta **reservada** de $1000 con una seña de $300 en efectivo. En el detalle, cambiá la seña a Mercado Pago y después tocá "Anular" en ese pago y confirmá | Se anula: el pago queda tachado y la venta pasa a "Sin pagar" | |
| MPC.4 | Cancelar con un Mercado Pago a mano | Repetí la venta reservada con seña de $300 y cambiala a Mercado Pago. Tocá "Cancelar venta" | El diálogo **no** dice "fue pagada con MercadoPago… podrás reembolsar"; muestra los $300 cobrados en el local y pide elegir entre "Devolver $300" y "La tienda se queda con la seña" | |
| MPC.5 | Devolver un Mercado Pago a mano | En la venta de MPC.1 dejada en Mercado Pago (o una nueva), tocá "Devolver" | El diálogo es la devolución manual de siempre (no el panel azul de Mercado Pago) | |
| MPC.6 | Un Mercado Pago real sigue bloqueado | Abrí la venta con el pago real de Mercado Pago (ver Preparación) | El pago **no** muestra "Cambiar método" ni "Anular". "Devolver" abre el panel de Mercado Pago. Al cancelar, sale el aviso de que se reembolsa por Mercado Pago | |

---

## Auditoría 2026-10-28 · Bajo "lotes huérfanos" — Eliminar una variante con lotes

Detalle: `agent-os/audits/sales-bajo-variant-delete-orphan-lots.md`.

**Qué se arregló:** eliminar una variante que nunca se vendió dejaba sus lotes con unidades y sin variante: seguían en Vencimientos y en las alertas, no se podían vender y no dejaban apagar el control de vencimientos. Ahora no se puede eliminar (ni archivar, si tuvo ventas) una variante mientras alguno de sus lotes tenga unidades, un reclamo al proveedor esperando crédito o un reporte pendiente. Sale un mensaje que dice qué hacer. Si los lotes ya están en 0, se borran con la variante.

**Preparación:** un producto con control de vencimientos y dos variantes (A y B), cada una con stock en la sucursal. En B, un lote de 5 unidades. Para VL.4, otro producto igual en el que B tenga una venta completada en el POS.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| VL.1 | Con unidades no se elimina | En el detalle de la variante B, tocá "Eliminar variante" y confirmá | Sale "No se puede eliminar esta variante: tiene lotes con unidades o en revisión…". B sigue ahí, y en Vencimientos el lote de 5 sigue igual, con su variante | |
| VL.2 | Con el lote dado de baja, se elimina | En Vencimientos, "Reportar lote" sobre el lote de B → "Error de carga" → aprobalo. Volvé a "Eliminar variante" en B | Se elimina. El lote ya no aparece en Vencimientos (ni como lote sin variante) ni en la campanita de alertas | |
| VL.3 | Lo mismo desde "Editar producto" | Con otro lote con unidades en B, abrí "Editar producto", sacá la variante B y guardá | El guardado falla con el mismo mensaje y no cambia nada del producto (ni otros campos que hayas tocado) | |
| VL.4 | Con ventas, tampoco se archiva | En el producto donde B tiene una venta y un lote con unidades, tocá "Eliminar variante" | Sale el mismo mensaje. Dalo de baja (como en VL.2) y repetí: la variante se archiva (desaparece del producto y del POS) | |
| VL.5 | Reclamo al proveedor pendiente | En un lote de B, "Reportar lote" → "Reclamo al proveedor" y aprobalo (queda esperando crédito). Tocá "Eliminar variante" | No deja eliminarla, con el mismo mensaje | |
| VL.6 | Reporte sin aprobar | Reportá un lote de B y **no** lo apruebes. Tocá "Eliminar variante" | No deja eliminarla, con el mismo mensaje | |

## Auditoría 2026-10-28 · Bajo "stock de variantes archivadas" — Eliminar una variante con ventas pone su stock en 0

Detalle: `agent-os/audits/sales-bajo-archived-variant-stock.md`.

**Qué se arregló:** eliminar una variante que ya se vendió la archiva (no se borra), pero su stock quedaba guardado: nadie podía venderlo y seguía sumando en el stock de la sucursal. Ahora archivar pone ese stock en 0 (con un ajuste en el historial), cancelar o devolver una venta vieja de esa variante no le devuelve unidades (el pedido lo avisa), "Ajustar stock" y "Transferir" no la aceptan, y reactivar un pedido cancelado de esa variante dice que la variante ya no existe.

**Preparación:** un producto **sin** control de vencimientos con tres variantes (A, B y C). B con 3 unidades en la sucursal principal y 2 en otra; C con stock. Una venta completada en el POS que tenga B y C (una unidad de cada una). Anotá el stock de las dos sucursales en su ficha antes de empezar. Para VA.5, otro producto **con** vencimiento cuya variante tenga una venta, los lotes en 0 y un desfase de stock sin lote. Para VA.7, un pedido de la tienda (o una seña del POS) de la variante A, sin cobrar, cancelado.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| VA.1 | Eliminar con ventas pone el stock en 0 | En el detalle de B, tocá "Eliminar variante" | El diálogo dice que, si tiene ventas, se archiva y su stock pasa a 0. Al confirmar, B desaparece del producto y del POS. En la ficha de las dos sucursales, el stock bajó 3 y 2 | |
| VA.2 | Lo mismo desde "Editar producto" | Repetí la preparación con otra variante con ventas y stock, sacala en "Editar producto" y guardá | Se guarda; la variante desaparece y su stock deja de contar en las sucursales | |
| VA.3 | Devolver la venta de B no le repone stock | En la venta de la preparación, devolvé la línea de B con "volver al stock" | La devolución se hace. El stock de la sucursal no cambia, y el pedido muestra en "Avisos de stock de esta venta": "… 1 unidad no volvió al stock porque la variante fue eliminada" | |
| VA.4 | Una línea archivada y otra no | En la misma venta, devolvé la línea de C con "volver al stock" (o devolvé las dos juntas en otra venta igual) | C vuelve al stock; B, si está, sale en el aviso | |
| VA.5 | Con vencimiento, el desfase se va | En el producto con vencimiento, eliminá la variante con el desfase | Se archiva; el desfase de stock sin lote ya no aparece en Vencimientos | |
| VA.6 | Sin ventas, como antes | Eliminá una variante que nunca se vendió | Se elimina con todo su inventario, como siempre | |
| VA.7 | Reactivar un pedido de una variante eliminada | Con el pedido cancelado de A, eliminá A (se archiva). Después, en el pedido, tocá "Reactivar pedido" | Sale "No se puede reactivar este pedido: … ya no existe (la variante fue eliminada)…", no "sin stock". El pedido sigue cancelado | |
| VA.8 | El detalle de una variante eliminada no ajusta ni transfiere | Abrí el detalle de B por su dirección (o desde el link de un lote en Vencimientos, si tenía) | La página abre, pero no muestra "Ajustar stock" ni "Transferir" | |
| VA.9 | Eliminar un producto con ventas pone su stock en 0 | Producto **sin** vencimiento, con una venta completada y stock en dos sucursales. En su ficha, "Eliminar producto" | Desaparece de la lista. En la ficha de las sucursales, el stock de todas sus variantes dejó de contar. Si lo buscás con el filtro "Archivados" y lo activás, vuelve con stock 0 | |
| VA.10 | Con un pedido en curso no se elimina | Producto con una seña o un pedido de la tienda sin cobrar. "Eliminar producto" | Sale "No se puede eliminar este producto: todavía tiene un pedido en curso…". Nada cambia | |
| VA.11 | Con lotes con unidades no se elimina | Producto **con** vencimiento, con una venta y un lote con unidades. "Eliminar producto" | Sale "No se puede eliminar este producto: tiene lotes con unidades o en revisión…". Dalo de baja (como en VL.2) y repetí: se elimina | |
| VA.12 | Archivar desde el estado no toca el stock | En otro producto con stock, cambiá el estado a "Archivado" desde "Editar producto" (o el selector de estado). Después volvé a "Activo" | El stock sigue igual en todo momento | |
| VA.13 | Un producto eliminado no aparece en ningún lado | Eliminá un producto con ventas (como en VA.9). Buscalo en la lista de productos con el filtro "Archivados", por nombre y por SKU, en el POS y en la tienda | No aparece en ninguna parte. Si abrís su dirección vieja del panel, da "no encontrado" | |
| VA.14 | Devolver una venta de un producto eliminado | En una venta de ese producto, devolvé su línea con "volver al stock" | La devolución se hace, el stock no cambia y el pedido muestra "… no volvió al stock porque la variante fue eliminada". En el detalle del pedido la línea muestra su nombre y SKU de siempre, sin link | |
| VA.15 | Reactivar un pedido de un producto eliminado | Con un pedido cancelado (sin cobrar) de un producto, eliminá el producto y tocá "Reactivar pedido" | Sale "No se puede reactivar este pedido: … ya no existe…" | |
| VA.16 | El SKU de una variante eliminada se puede reusar | Eliminá una variante con ventas (anotá su SKU). Creá una variante nueva (en otro producto o en el mismo) con ese SKU | Se guarda sin error | |
| VA.17 | Lo mismo con un producto eliminado | Eliminá un producto con ventas y creá otro producto con el mismo SKU que tenía | Se guarda sin error | |
| VA.18 | El SKU viejo se ve bien | Después de VA.16, abrí la venta vieja de esa variante, Vencimientos (si tenía lotes) y el historial de actividad | Muestran el SKU original; nunca aparece "~del~" | |
| VA.19 | El escáner no encuentra una variante eliminada | Antes de eliminar una variante, poné un código de barras. Eliminala y escaneá ese código en el POS | No la encuentra (y si otra variante viva tiene el mismo código, aparece esa) | |

## Auditoría 2026-10-28 · Bajo "borrado real sin historia" — Eliminar no borra el historial de stock, y avisa qué promos pierden la variante

Detalle: `agent-os/audits/sales-bajo-variant-hard-delete-history.md`.

**Qué se arregló:** eliminar una variante o un producto que nunca se vendió la borraba de verdad, y con ella todo su historial de stock (ajustes y transferencias). Ahora, si tiene ventas **o** algún movimiento de stock, se archiva (desaparece igual, su stock pasa a 0). Además, eliminar saca a la variante o al producto de sus promos, el diálogo lo avisa con el nombre de la promo, y una promo con una variante ya eliminada se puede volver a editar.

**Preparación:** un producto **sin** control de vencimientos con tres variantes (A, B y C), ninguna vendida. A con stock ajustado una vez con "Ajustar stock" (o transferido). B y C recién creadas, sin tocar. Una promo activa de "productos seleccionados" llamada "Promo HD" que elija **solo la variante B** (no el producto entero). Otro producto sin ventas, con un ajuste de stock, en una promo "Promo HD 2" de producto entero.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| HD.1 | Con un ajuste de stock se archiva | En el detalle de A, "Eliminar variante" y confirmá | A desaparece del producto y del POS. Si abrís su dirección vieja, la página abre como variante eliminada (sin "Ajustar stock" ni "Transferir"). Su SKU se puede volver a usar | |
| HD.2 | Sin nada se borra de verdad | Eliminá C (sin ventas ni movimientos) | Desaparece; su dirección vieja da "no encontrado" | |
| HD.3 | El diálogo avisa la promo | Tocá "Eliminar variante" en B y mirá el diálogo (no confirmes todavía) | Además del texto de siempre dice: "Esta variante está en la promo «Promo HD» y va a salir de ella." | |
| HD.4 | Sale de la promo | Confirmá. Abrí "Promo HD" en Promociones | B ya no aparece en la promo. La promo se abre y se puede editar y guardar (eligiendo otro producto) sin "destinos inválidos" | |
| HD.5 | Una variante con ventas también sale de la promo | Poné otra variante con una venta en una promo, eliminala (se archiva) y abrí la promo | El diálogo avisó la promo; la variante ya no aparece en ella y la promo se puede editar | |
| HD.6 | Producto: aviso y archivado | En el segundo producto, "Eliminar producto" desde la lista | El diálogo dice "Este producto está en la promo «Promo HD 2» y va a salir de ella." Al confirmar desaparece; "Promo HD 2" ya no lo muestra y se puede editar | |
| HD.7 | Sin promo, sin aviso | Eliminá una variante que no está en ninguna promo | El diálogo muestra solo su texto de siempre | |
| HD.8 | La última variante no avisa | En un producto con una sola variante con atributos, que esté en una promo, tocá eliminar | Ofrece "Convertir a simple", sin aviso de promo (la variante no se borra) | |
| HD.9 | Desde "Editar producto" | En otro producto, ajustá el stock de una variante y después sacala en "Editar producto" y guardá | Se guarda; la variante desaparece y su stock deja de contar en las sucursales (se archivó, no se borró) | |

## Auditoría 2026-10-28 · Bajo "SKU único por tienda" — Dos tiendas pueden usar el mismo SKU

Detalle: `agent-os/audits/sales-bajo-sku-per-store.md`.

**Qué se arregló:** el SKU era único en toda la plataforma: si otra tienda ya usaba `REMERA-M`, no lo podías cargar y te decía "Ya existe un registro con este sku" sin que pudieras ver de quién. Ahora el SKU es único **dentro de cada tienda**.

**Preparación:** dos tiendas tuyas (A y B), cada una con su sucursal principal. En la tienda A, un producto "Remera SK" con SKU `SK-REMERA`.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| SK.1 | Mismo SKU en otra tienda | En la tienda B, creá un producto simple con SKU `SK-REMERA` | Se crea sin error | |
| SK.2 | Repetido en la misma tienda | En la tienda A, creá otro producto con SKU `SK-REMERA` | No se crea; dice "Ya existe una variante con este SKU en tu tienda" (no "store_id" ni "sku") | |
| SK.3 | Repetido al editar | En la tienda A, en otro producto, cambiá el SKU de una variante a `SK-REMERA` (desde "Editar producto" y desde "Editar variante") | Las dos veces dice el mismo mensaje y no guarda | |
| SK.4 | Variante con atributos | En la tienda B, creá un producto con dos variantes y poné a una el SKU `SK-REMERA-AZUL`; en la tienda A, otro con el mismo SKU | Las dos se crean | |
| SK.5 | Duplicar | En la tienda A, "Duplicar" la Remera SK | Se crea la copia con `SK-REMERA-copia`. Duplicarla otra vez da el mensaje de SKU repetido (la copia ya existe), igual que antes | |
| SK.6 | Archivar libera el SKU en la tienda | En la tienda A, vendé la Remera SK, eliminala (se archiva) y creá un producto nuevo con `SK-REMERA` | Se crea. La venta vieja sigue mostrando `SK-REMERA` | |
| SK.7 | Buscar y escanear | En la tienda A, buscá `SK-REMERA` en la lista de productos y en el POS; si tiene código de barras, escanealo | Aparece solo el de la tienda A, nunca el de la tienda B | |
| SK.8 | Lanzatito | En la tienda B, pedile a Lanzatito que cree un producto | Se crea con su SKU automático | |

## Auditoría 2026-10-28 · Bajo "producto con lotes" — Eliminar un producto sin ventas con lotes, y cargar un lote mientras se elimina

Detalle: `agent-os/audits/sales-bajo-product-delete-lots-and-batch-lock.md`.

**Qué se arregló:** eliminar un producto que nunca se vendió borraba sus lotes sin aviso, aunque tuvieran unidades o un reclamo al proveedor esperando crédito. Ahora no se elimina mientras alguno de sus lotes tenga unidades, un reclamo o un reporte pendiente (igual que una variante, o un producto con ventas). Además, cargar un lote espera a que termine de eliminarse el producto o la variante, y entonces lo rechaza en vez de dejar el lote en algo que nadie puede vender.

**Preparación:** un producto **con** control de vencimientos, **sin** ventas, con un lote de 5 unidades en la sucursal. Para PB.5, dos pestañas abiertas en el mismo producto.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| PB.1 | Sin ventas y con unidades no se elimina | En la ficha del producto, "Eliminar producto" | Sale "No se puede eliminar este producto: tiene lotes con unidades o en revisión…". El producto y su lote siguen igual en la lista y en Vencimientos | |
| PB.2 | Con el lote dado de baja, se elimina | En Vencimientos, "Reportar lote" → "Error de carga" → aprobalo. Repetí "Eliminar producto" | Se elimina. Ni el producto ni el lote aparecen en la lista, en Vencimientos ni en la campanita de alertas | |
| PB.3 | Reclamo o reporte pendiente | En otro producto igual, reportá el lote como "Reclamo al proveedor" y aprobalo (queda esperando crédito); en un tercero, reportalo y **no** lo apruebes. "Eliminar producto" en cada uno | Los dos dan el mismo mensaje y no se eliminan | |
| PB.4 | Borrado masivo | Si hay una pantalla que elimine varios productos a la vez (hoy no hay ninguna), elegí uno como el de PB.1 y otro sin lotes | Se elimina el que no tiene lotes y dice "1 no se pudo eliminar: tienen un pedido en curso o lotes con unidades o en revisión." | |
| PB.5 | Cargar un lote en un producto que se acaba de eliminar | Con un producto con ventas y sus lotes en 0, abrí en una pestaña "Nuevo lote" en Vencimientos (sin guardar). En otra, eliminá el producto. Volvé a la primera y guardá el lote | Sale "Este producto o variante fue eliminado: no se le pueden cargar lotes." No aparece ningún lote nuevo (tampoco "sin variante") y el stock no cambia | |
| PB.6 | Lo mismo con una variante | En un producto con dos variantes, abrí "Nuevo lote" para la variante B; en otra pestaña, eliminá B (con sus lotes en 0). Guardá el lote | Mismo mensaje; ningún lote nuevo | |
| PB.7 | Cargar un lote normal sigue igual | "Nuevo lote" en una variante activa, y "Agregar lote" desde "Editar producto" | Se cargan y el stock de la sucursal sube lo mismo que el lote, como siempre | |

## Auditoría 2026-10-28 · Bajo "producto archivado con lotes" — Los lotes de un producto archivado siguen a la vista, con la etiqueta "Archivado"

Detalle: `agent-os/audits/sales-bajo-archived-product-lots.md`.

**Qué se arregló:** archivar un producto desde su estado (no "Eliminar producto") lo saca del POS y de la tienda, pero sus lotes seguían en Vencimientos y en las alertas sin decir por qué no se vendían. Ahora siguen ahí y se siguen contando (se vencen igual), con la etiqueta "Archivado" (o "Borrador") y un tooltip que dice qué hacer: reactivar el producto o dar de baja el lote.

**Preparación:** un producto **con** control de vencimientos y un lote de 5 unidades que venza en 2 o 3 días (que salga "Por vencer"), y otro lote ya vencido si se puede. Cambiale el estado a "Archivado" desde el selector de estado de la lista de productos.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| AP.1 | Vencimientos lo muestra con la etiqueta | Abrí Productos → Vencimientos | El producto sigue en la lista con sus lotes, y al lado del nombre dice "Archivado". Pasando el mouse: "El producto está archivado: no se vende en el POS ni en la tienda…" | |
| AP.2 | Un producto activo no tiene etiqueta | Mirá otro producto con vencimiento, activo | Sin etiqueta | |
| AP.3 | La campanita lo cuenta y lo marca | Abrí la campanita de la tienda | El aviso "… vence el …" (o "venció el …") del lote sigue, con la etiqueta "Archivado". El número de la campanita lo cuenta | |
| AP.4 | La tarjeta "Vencimientos" del resumen lo cuenta | Entrá al resumen de la tienda | El número de la tarjeta "Vencimientos" incluye ese lote (no cambia al archivar) | |
| AP.5 | No se vende | Buscá el producto en el POS | No aparece (como antes) | |
| AP.6 | Dar de baja el lote sigue funcionando | En Vencimientos, "Reportar lote" → "Pérdida total" (o "Error de carga") → aprobalo | Se aprueba; el lote sale de Vencimientos y de la campanita | |
| AP.7 | Reactivar saca la etiqueta | Volvé a poner el producto en "Activo" y recargá Vencimientos | Sin etiqueta; el producto se vuelve a encontrar en el POS | |
| AP.8 | Reportes | Con el producto archivado, reportá uno de sus lotes y abrí "Reportes" (y la página de reportes) | El reporte muestra el nombre del producto con la etiqueta "Archivado" | |
| AP.9 | Productos sin seguir | Archivá un producto **sin** control de vencimientos y abrí "Productos sin seguir" en Vencimientos | Aparece con la etiqueta "Archivado"; "Activar" sigue funcionando | |
| AP.10 | Borrador | Poné otro producto con lotes en "Borrador" | Misma etiqueta pero "Borrador", con su tooltip | |
| AP.11 | Agregar lote a un archivado | Con el producto archivado, "Agregar lote" en Vencimientos | Se carga (archivar es una pausa; reponer antes de reactivar vale) | |

## Auditoría 2026-10-28 · Bajo "límites de cantidad y de líneas" — El servidor pone techo a cada venta

Detalle: `agent-os/audits/sales-bajo-order-limits.md`.

**Qué se arregló:** el servidor no limitaba la cantidad por línea ni cuántas líneas tenía una venta. El tope de 99 de la tienda vivía solo en el carrito. Ahora:
- **POS:** hasta 9.999 unidades por línea y 300 líneas.
- **Tienda:** hasta 99 unidades por línea y 50 líneas.
- **Total:** si la venta pasa de 99.999.999,99, se rechaza con un mensaje claro en lugar de un error técnico.

**Preparación:** un producto cualquiera ("Producto L").

El POS suma de a una unidad, así que los topes (10.000 unidades en una línea, un total de $100.000.000) no se pueden alcanzar a mano: los cubren los tests (`pos-order-schema`, `storefront-order-limits` y `unlimited-availability`). A mano se prueba que lo normal no cambió.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| OL.1 | Venta normal sin cambios | En el POS, vendé 3 unidades de "Producto L", y hacé también una seña | Las dos se crean como siempre | |
| OL.2 | El carrito de la tienda sigue igual | En la tienda, sumá unidades de un producto hasta el tope | El botón "+" se frena en 99, como antes, y el pedido se crea | |

## Auditoría 2026-10-28 · Bajo "traducciones de ventas" — Los rechazos del POS dicen el motivo

Detalle: `agent-os/audits/sales-full-audit-2026-10-28.md`, bajos de "Órdenes y stock".

**Qué se arregló:** 15 mensajes de validación de la venta del POS (cantidad, precio, sucursal, productos, dirección de envío, monto de cada pago…) y los de "sesión cerrada" y "no encontrado" no tenían traducción: se veía "Ocurrió un error inesperado". La mayoría no se pueden provocar desde la pantalla (el POS no deja mandar esos datos mal); los cubre `__tests__/features/sales/sales-messages-i18n.test.ts`.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| TR.1 | Sesión cerrada | Con el POS abierto y un producto en el carrito, cerrá sesión en otra pestaña. Volvé al POS y confirmá la venta | El aviso dice "Iniciá sesión para continuar." (o la venta queda en la cola sin conexión para reintentar), no "Ocurrió un error inesperado" | |
| TR.2 | En inglés | Repetí TR.1 con el panel en inglés | El aviso dice "Sign in to continue." | |

## Auditoría 2026-10-28 · Bajo "deadlock entre aprobar un lote y vender" — Aprobar un reporte mientras se vende

Detalle: `agent-os/audits/sales-bajo-batch-approval-deadlock.md`.

**Qué se revisó:** antes de A10 la aprobación de un reporte de lote cambiaba el lote y después bloqueaba el stock; la venta hace al revés, así que las dos podían esperarse una a la otra. Desde A10 la aprobación bloquea primero el stock, igual que la venta. No hubo cambio de código: lo fijan los tests. Es una **prueba de humo**: la ventana de un deadlock dura milisegundos y no se reproduce a mano; lo que se prueba es que hacer las dos cosas a la vez sigue andando y deja el stock bien.

**Preparación:** un producto con control de vencimientos ("Yogur LA") en la Sucursal 1 con dos lotes: **A** de 3 unidades que vence pronto y **B** de 5 que vence más tarde (stock 8). Dos pestañas: una en Vencimientos y otra en el POS con 1 unidad de "Yogur LA" en el carrito, lista para cobrar en efectivo.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| LA.1 | Pérdida total mientras se cobra | Reportá el lote **A** como "Pérdida total". Con el reporte pendiente, aprobalo en una pestaña y cobrá en la otra lo más juntos que puedas | Las dos terminan sin error. La venta sale de **B** (A está en revisión). Al final A en 0, B en 4 y el stock de la variante en 4 (igual a la suma de lotes) | |
| LA.2 | Renovación mientras se cobra | Con lotes nuevos como en la preparación, reportá **A** como "Renovado" y, al aprobar, poné 2 unidades nuevas; cobrá 1 unidad en la otra pestaña a la vez | Las dos terminan sin error. A en 0, aparece el lote renovado (código con `-R`) y el stock queda en 6. Depende de cuál termina primero: si la venta, sale de B (`-R` con 2, B en 4); si la aprobación, sale del `-R`, que vence antes que B (`-R` con 1, B en 5). En los dos casos, stock = suma de lotes | |
| LA.3 | Si algo falla | Si alguna de las dos muestra un error técnico (no un mensaje de negocio), anotá cuál y el texto | No debería pasar. Si pasa, repetir funciona y no queda nada a medias (stock = suma de lotes) | |

## Auditoría 2026-10-28 · Bajo "orden de candados del stock" — Transferir o cerrar una sucursal mientras se opera con su stock

Detalle: `agent-os/audits/sales-bajo-stock-lock-order.md`.

**Qué se arregló:** transferir stock entre sucursales y cerrar una sucursal podían trabarse (deadlock: una de las dos cancelada con un error técnico) contra operaciones de stock hechas en el mismo instante: aprobar un reporte de lote, cargar un lote, "Cargar como lote", igualar el stock a los lotes, resolver un reclamo, cancelar, devolver, cobrar después, entregar sin cobrar, ajustar stock, eliminar una variante o un producto y guardar el formulario de edición. Ahora todas toman la sucursal primero, y solo esperan si en ese momento se la está transfiriendo o cerrando. Además, aprobar un reporte o resolver un reclamo de un lote cuya sucursal se cerró mientras tanto ya no mueve el stock de la sucursal vieja: avisa y pide repetir.

Es una **prueba de humo**: la ventana de un deadlock dura milisegundos y no se reproduce a mano. Lo que se prueba es que hacer dos cosas a la vez sigue andando y deja el stock bien, y que aprobar un lote cuya sucursal se cerró actúa sobre la sucursal nueva (CS.5).

**Preparación:** dos sucursales (**S1** y **S2**). Un producto con control de vencimientos ("Yogur CS") en S1 con un lote de 5 unidades, y un producto común ("Taza CS") con 10 en S1. Dos pestañas abiertas en la misma tienda.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| CS.1 | Ajuste mientras se transfiere | En una pestaña, "Ajustar stock" de "Taza CS" en S1 (+2). En la otra, transferí 3 de "Taza CS" de S1 a S2. Confirmá las dos lo más juntas que puedas | Las dos terminan sin error técnico. Al final S1 = 9 y S2 = 3 | |
| CS.2 | Cargar un lote mientras se transfiere | En una pestaña, "Nuevo lote" de "Yogur CS" en S1 (3 unidades). En la otra, transferí 2 de "Yogur CS" de S1 a S2. Guardá las dos a la vez | Las dos terminan. En Vencimientos, el stock de cada sucursal es igual a la suma de sus lotes | |
| CS.3 | Cancelar mientras se transfiere | Vendé 2 "Taza CS" en el POS (S1). En una pestaña cancelá esa venta reponiendo stock; en la otra transferí 1 de S1 a S2, a la vez | Las dos terminan; el stock de S1 vuelve a sumar las 2 de la venta | |
| CS.4 | Eliminar una variante mientras se transfiere otra cosa | En un producto con dos variantes sin lotes y con ventas, eliminá la variante B en una pestaña mientras en la otra transferís stock de la variante A entre S1 y S2 | Las dos terminan. B queda con stock 0 (con su ajuste "Variante eliminada") y la transferencia de A se ve en las dos sucursales | |
| CS.5 | Aprobar un reporte de un lote cuya sucursal se cerró | Con "Yogur CS" con un lote de unidades en S2: reportalo como "Pérdida total" (no lo apruebes). Abrí el reporte para aprobar en una pestaña. En la otra, cerrá S2 transfiriendo su stock a S1. Volvé a la primera y aprobá | Se aprueba sobre el lote **ya en S1**: queda en 0 y el stock de S1 baja lo mismo que el lote (antes, si las dos caían a la vez, se movía el stock de S2 cerrada). Si se aprueba exactamente mientras se cierra, sale "El lote cambió mientras lo procesabas (se cerró su sucursal o se movió a otra). Volvé a intentar." y repetir funciona; ese caso no se reproduce a mano (lo cubre un test) | |
| CS.6 | "Cargar como lote" sigue andando | En un producto con vencimiento con stock sin lote ("Desfase"), "Cargar como lote" | Se crea el lote, el stock no cambia y el desfase desaparece (como M9-G.5) | |
| CS.7 | Si algo falla | Si alguna de las de arriba muestra un error técnico (no un mensaje de negocio), anotá cuál y el texto | No debería pasar. Si pasa, repetir funciona y no queda nada a medias | |

---

## Auditoría 2026-10-28 · Bajo "candados de la venta" — Vender mientras se edita, se cambia la principal o se cierra una sucursal

Detalle: `agent-os/audits/sales-bajo-sale-branch-locks.md`.

**Qué se arregló:** la venta (POS y tienda) podía trabarse con "Cambiar sucursal principal"; una venta del POS con retiro en otra sucursal podía trabarse con una transferencia entre esas dos sucursales, y quedar con retiro en una sucursal recién cerrada; cargar un lote o ajustar stock justo mientras se cerraba la sucursal dejaba las unidades en la sucursal cerrada. Ahora la venta toma la tienda y sus sucursales al empezar (ordenadas), y cargar un lote y ajustar stock vuelven a mirar la sucursal adentro de la operación.

Es una **prueba de humo**: las trabas duran milisegundos y no se reproducen a mano, y los rechazos "en el medio" solo salen si las dos cosas caen en el mismo instante (los cubren los tests unitarios). Lo que se prueba es que todo sigue andando y que los mensajes de siempre siguen saliendo.

**Preparación:** dos sucursales (**S1** principal y **S2**, con "Hace retiros" activado). Un producto común ("Taza SL") con 10 en S1 y 10 en S2, y uno con control de vencimientos ("Yogur SL"). El POS abierto en S1 y otra pestaña en la administración de la tienda.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| SL.1 | Vender mientras se cambia la principal | En el POS de S1 armá una venta de 1 "Taza SL". En la otra pestaña, en Sucursales, marcá S2 como principal. Cobrá la venta lo más junto que puedas | Las dos terminan sin error técnico. La venta queda en S1 y S2 es la principal. Volvé a dejar S1 como principal | |
| SL.2 | Editar la sucursal no espera a la venta | Con el POS de S1 en una venta con envío, cambiá en la otra pestaña el costo de envío de S1 y guardá; después cobrá la venta | Las dos terminan. La venta cobra el envío que vio el cajero (o, si el cambio llegó antes, avisa que cambió el precio, como siempre) | |
| SL.3 | Venta con retiro en otra sucursal | En el POS de S1 vendé 2 "Taza SL" con "Retiro" en S2 y cobrala | Se crea; el stock baja en **S2** (8) y no en S1. La entrega dice S2 | |
| SL.4 | Retiro en otra sucursal mientras se transfiere | Armá en el POS de S1 una venta de 1 "Taza SL" con retiro en S2. En la otra pestaña transferí 2 de "Taza SL" de S2 a S1. Confirmá las dos lo más juntas que puedas | Las dos terminan sin error técnico. S2 queda con 1 unidad menos por la venta y 2 menos por la transferencia; S1, con 2 más | |
| SL.5 | Retiro en una sucursal que ya no hace retiros | Con el POS de S1 en una venta con retiro en S2, desactivá "Hace retiros" en S2 desde la otra pestaña y después cobrá | Rechaza con el mensaje de sucursal de retiro inválida (como antes). Volvé a activar "Hace retiros" | |
| SL.6 | Cargar un lote en una sucursal recién cerrada | Abrí "Nuevo lote" de "Yogur SL" eligiendo S2 (no guardes). En la otra pestaña cerrá S2 (transferí su stock a S1). Volvé y guardá el lote | Rechaza: si el cierre terminó antes de abrir el diálogo, "Lote no encontrado" (como siempre); si cae en el mismo instante que guardar, "Esta sucursal se cerró: no se le pueden cargar lotes." Ese segundo caso no se reproduce a mano. En ningún caso aparece un lote en S2 | |
| SL.7 | Ajustar stock en una sucursal recién cerrada | Con una sucursal S3 de prueba con "Taza SL", abrí "Ajustar stock" en S3. Cerrá S3 desde la otra pestaña y después guardá el ajuste | Rechaza con "Sucursal no encontrada." y el stock de S3 no cambia | |
| SL.8 | Si algo falla | Si alguna de las de arriba muestra un error técnico (no un mensaje de negocio), anotá cuál y el texto | No debería pasar. Si pasa, repetir funciona y no queda nada a medias | |
| SL.9 | Crear un producto con stock inicial | Creá "Mate SL" (sin vencimiento) con 5 de stock y guardá | Se crea; las 5 unidades están en la sucursal principal (S1) | |
| SL.10 | Lote inicial en una sucursal recién cerrada | Creá una sucursal de prueba S4. Empezá a crear "Queso SL" con control de vencimientos y el lote inicial en S4 (no guardes). En la otra pestaña cerrá S4. Volvé y guardá | Rechaza con "Sucursal no encontrada." y el producto no se crea. Elegí otra sucursal y guardá: se crea con el lote y el stock en esa sucursal | |
| SL.11 | Duplicar con una sucursal cerrada | Duplicá "Taza SL" (tenía stock en S2, cerrada en SL.6) | La copia tiene filas de stock en 0 solo en las sucursales abiertas; ninguna en S2 | |
| SL.12 | Lanzatito con stock | Pedile a Lanzatito "creá el producto Vaso SL a $500 con 4 de stock" | Se crea con las 4 unidades en la sucursal principal | |

---

## Auditoría 2026-10-28 · Bajo "monto máximo y compra de invitado" — Máximo de compra online, login de la tienda y compra sin cuenta

Detalle: `agent-os/audits/sales-bajo-checkout-unused-settings.md`.

**Qué se arregló:** dos opciones de la configuración de cobro existían en la base y no hacían nada. Ahora:
- el **monto máximo de pedido online** frena los pedidos de la tienda que lo superan en productos (con descuentos, sin envío ni recargo), y no los del POS;
- la tienda puede **pedir una cuenta para comprar** ("Compra sin cuenta" apagado).

Para eso hacía falta que el comprador pudiera iniciar sesión desde la tienda. En el subdominio de una tienda, `/login` daba 404. Ahora "Iniciar sesión" y "Crear cuenta" llevan al login y al registro de `lanzate.app` y vuelven a la página de la tienda. **Corrección (2026-11-27):** la sesión no se comparte entre `lanzate.app` y la tienda: se traspasa (`start` → `issue` → `complete`), y cada tienda guarda su propia sesión.

**Preparación:**
- Una tienda con la tienda online prendida, una sucursal con retiro y envío (envío fijo de $3.000) y un medio de pago en efectivo para la tienda.
- Un producto de $10.000 ("Producto MX").
- Un usuario de prueba **sin** sesión (ventana privada) y otro con cuenta.
- Las pruebas marcadas "(producción)" necesitan el subdominio real (`mitienda.lanzate.app`). En `localhost:3000/es/s/{tienda}/…` es el mismo host y no se ve el arreglo, salvo MX.14.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| MX.1 | Guardar el máximo | Ajustes → Pagos → "Límites y envíos": prendé "Monto máximo de pedido online", cargá 50.000 y guardá | Se guarda; al recargar sigue en $50.000 | |
| MX.2 | Máximo que no supera al mínimo | Con mínimo 10.000, probá máximo 8.000 y después 10.000 | Los dos dan "El monto máximo tiene que ser mayor que el mínimo." y no se guardan. Con 10.000,01 se guarda | |
| MX.3 | Mínimo que pasa al máximo | Con máximo 50.000, probá mínimo 60.000 | Mismo mensaje; el mínimo no cambia | |
| MX.4 | Tope técnico | Probá máximo 100.000.000 | "El monto no es válido: tiene que estar entre $0 y $99.999.999,99." | |
| MX.5 | Aviso en el checkout | Con máximo 50.000, armá un carrito de 6 "Producto MX" ($60.000) y andá al checkout | En el resumen: "El monto máximo de compra online es $50.000,00"; el botón para confirmar queda deshabilitado | |
| MX.6 | Justo en el máximo, con envío | Carrito de 5 "Producto MX" ($50.000, justo el máximo) con envío a domicilio ($3.000) | No aparece el aviso; se puede confirmar aunque el total con envío ($53.000) pase el máximo | |
| MX.7 | El servidor rechaza | Con el checkout abierto en $45.000, bajá el máximo a 40.000 en otra pestaña y confirmá | "El pedido supera el monto máximo de compra online…"; no se crea el pedido | |
| MX.8 | El POS no se afecta | Con máximo 50.000, vendé 6 "Producto MX" en la caja | La venta pasa, sin aviso | |
| MX.9 | Login desde la tienda (producción) | En `mitienda.lanzate.app/es/products/…`, sin sesión, tocá "Iniciar sesión" en escritorio y en el menú del celular | Va a `lanzate.app/es/login?redirect=…`. Al entrar con email y contraseña vuelve a esa misma página de la tienda, con la sesión iniciada | |
| MX.10 | Login con Google (producción) | Igual que MX.9 con "Continuar con Google" (y con Facebook si está activo) | Vuelve a la página de la tienda con sesión. Si Supabase muestra un error de dirección no permitida, revisar la lista de "Redirect URLs" del proyecto (que acepte `https://lanzate.app/auth/callback?…`) | |
| MX.11 | Registro nuevo (producción) | Desde la tienda: "Iniciar sesión" → "Crear cuenta" (el link conserva la vuelta), registrate y confirmá el mail | Tras confirmar y aceptar los términos, vuelve a la página de la tienda | |
| MX.12 | "Mis pedidos" sin sesión (producción) | Abrí `mitienda.lanzate.app/es/s/mitienda/my-orders` sin sesión | Va al login de `lanzate.app` y, al entrar, vuelve a "Mis pedidos" de la tienda | |
| MX.13 | Redirección a otro sitio | Abrí `lanzate.app/es/login?redirect=https://google.com` y entrá. Repetí con `redirect=//google.com`, `redirect=https://lanzate.app.google.com` y con Google en vez de contraseña | Siempre termina en el panel (`/dashboard`), nunca en google.com | |
| MX.14 | Desarrollo | En `localhost:3000/es/s/{tienda}/products`, sin sesión, "Iniciar sesión" | Va a `localhost:3000/es/login?redirect=/s/{tienda}/products` y vuelve con sesión, como antes | |
| MX.15 | Cuenta y perfil público desde la tienda (producción) | Con sesión, en "Perfil" de la tienda tocá "Configuración de la cuenta" y "Perfil público" | Abren en `lanzate.app`, no un 404 | |
| MX.16 | Apagar la compra sin cuenta | Ajustes → Pagos: apagá "Compra sin cuenta" y guardá | Debajo del interruptor se lee "Tus clientes van a tener que crear una cuenta para comprar."; al recargar sigue apagado | |
| MX.17 | Checkout sin sesión, opción apagada | Sin sesión, llená el carrito y andá al checkout | En vez del formulario: "Esta tienda pide una cuenta para comprar", con "Iniciar sesión" y "Crear cuenta". El resumen del pedido sigue a la vista | |
| MX.18 | Volver al checkout | Desde MX.17, tocá "Iniciar sesión" y entrá (en producción, en el subdominio real) | Vuelve al checkout con el carrito intacto y el formulario normal; el pedido queda en "Mis pedidos" | |
| MX.19 | El servidor rechaza al invitado | Abrí el checkout sin sesión con la opción prendida, apagala en otra pestaña y confirmá | "Esta tienda pide iniciar sesión para comprar."; no se crea el pedido | |
| MX.20 | Pedidos de invitado viejos | Con la opción apagada, abrí el seguimiento de un pedido de invitado anterior y su link de Mercado Pago | Se ven y se pueden pagar como antes | |
| MX.21 | Opción prendida | Volvé a prenderla y comprá sin sesión | Compra de invitado normal | |

## Auditoría 2026-10-28 · Bajo "esquema con sesión más flojo" — Comprar con sesión valida lo mismo que comprar como invitado

Detalle: `agent-os/audits/sales-bajo-signed-in-checkout-schema.md`.

**Qué se arregló:** el servidor de la compra con sesión aceptaba "entrega digital" (también para productos físicos, sin mirar si la sucursal hace retiro o envío) y cualquier cosa como dirección. Ahora las dos compras usan las mismas reglas: retiro o envío, dirección validada, nombre y email obligatorios. La pantalla ya mandaba todo eso, así que nada cambia a la vista. El rechazo de "digital" y de una dirección vacía no se puede provocar desde la pantalla: lo cubre `storefront-checkout-schema-parity.test.ts`.

**Preparación:** una tienda online con una sucursal con retiro y envío, un medio de pago en efectivo, un producto físico y un producto digital (`Producto SC` y `E-book SC`), un usuario con cuenta y una ventana privada sin sesión.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| SC.1 | Con sesión, retiro | Con sesión, comprá "Producto SC" con retiro en la sucursal | El pedido se crea como antes, con retiro y tu nombre y email | |
| SC.2 | Con sesión, envío | Con sesión, comprá "Producto SC" con envío, completando la dirección | El pedido se crea; en el panel, la entrega muestra la dirección cargada | |
| SC.3 | Invitado, retiro y envío | Repetí SC.1 y SC.2 en la ventana privada | Igual que con sesión | |
| SC.4 | Producto digital | Con sesión, comprá "E-book SC" | Se crea como siempre, con retiro o envío (la entrega digital armada por el servidor es trabajo aparte, `sales-digital-delivery-design.md`) | |

---

## Auditoría 2026-10-28 · Bajo "sesión vencida en el checkout" — Si la sesión se cierra antes de confirmar, se puede seguir como invitado o volver a entrar

Detalle: `agent-os/audits/sales-bajo-checkout-session-expired.md`.

**Qué se arregló:** el checkout decidía al abrirse si la compra iba "con cuenta" o "como invitado". Si la sesión se cerraba mientras se completaban los datos, al confirmar aparecía un error suelto. Ahora aparece "Tu sesión se cerró" con "Seguir como invitado" e "Iniciar sesión de nuevo" (solo el login si la tienda pide cuenta). Y al revés: si un invitado inicia sesión en otra pestaña antes de confirmar, el pedido queda en su cuenta.

**Preparación:** una tienda online con una sucursal con retiro, efectivo y Mercado Pago como medios, un producto (`Producto SV`), un usuario con cuenta y dos pestañas del mismo navegador (una en la tienda, otra en la tienda o en `lanzate.app` para cerrar sesión).

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| SV.1 | Sesión cerrada al confirmar | Con sesión, abrí el checkout con "Producto SV" y completá los datos con efectivo. En la otra pestaña cerrá sesión. Volvé, tocá "Confirmar" y aceptá los términos | Aparece "Tu sesión se cerró" con "Seguir como invitado" e "Iniciar sesión de nuevo", y la línea de que se puede vincular después con el mismo email. El botón de confirmar desaparece. No hay pedido nuevo en el panel | |
| SV.2 | Seguir como invitado | Desde SV.1, tocá "Seguir como invitado" | Se crea **un** pedido, sin cuenta, con tus datos, sin volver a mostrar los términos; la página del pedido ofrece vincularlo a una cuenta. En el panel, un solo pedido y un solo aviso de "pedido recibido" | |
| SV.3 | Iniciar sesión de nuevo | Repetí SV.1 y tocá "Iniciar sesión de nuevo" | Va al login; al entrar vuelve al checkout con el carrito lleno y los datos vacíos. Comprá: el pedido aparece en "Mis pedidos" | |
| SV.4 | Con Mercado Pago | Repetí SV.1 con Mercado Pago y tocá "Seguir como invitado" | Se crea el pedido y lleva a pagar en Mercado Pago | |
| SV.5 | La tienda pide cuenta | Apagá "Compra sin cuenta" (Ajustes → Pagos) y repetí SV.1 | El aviso dice que la tienda pide una cuenta y que hay que volver a completar los datos; solo hay "Iniciar sesión de nuevo" | |
| SV.6 | La apagan mientras tanto | Con "Compra sin cuenta" prendida, hacé SV.1. Antes de tocar "Seguir como invitado", apagala desde el panel. Tocá "Seguir como invitado" | El aviso pasa a "Esta tienda pide una cuenta para comprar" con el botón de login; no se crea pedido | |
| SV.7 | Vincular después | Hacé SV.2 con el mismo email de tu cuenta; después iniciá sesión | Se ofrece vincular ese pedido a tu cuenta | |
| SV.8 | Al revés | Abrí el checkout sin sesión; en la otra pestaña iniciá sesión; volvé y comprá | El pedido aparece en "Mis pedidos" sin tener que vincularlo | |
| SV.9 | Sin cambios | Comprá con sesión sin cerrar nada, y como invitado en una ventana privada | Igual que antes | |

---

## Auditoría 2026-10-28 · Bajo "recargo de los medios propios" — Cada medio propio cobra su recargo en el POS

Detalle: `agent-os/audits/sales-bajo-custom-method-surcharge.md`.

**Qué se arregló:** un medio propio ("Otro" con nombre, como "Ualá" o "Cheque") cobraba su recargo en la tienda online pero no en el POS. Además, en el POS todos se veían como "Otro" con el mismo nombre, el segundo no se podía elegir, y la venta quedaba guardada como "Otro". Ahora cada medio propio es una opción aparte en el POS, en "Agregar pago" y en "Cambiar método", cobra su propio recargo, y el pago guarda cuál fue: el detalle, el ticket, las últimas ventas y el seguimiento del comprador muestran su nombre. De paso: "Agregar pago" ya no ofrece Mercado Pago, el POS cambia solo una fila cuyo medio dejó de estar habilitado, y la cola sin conexión muestra los medios por nombre.

**Preparación:** una sucursal con Efectivo y dos medios propios: "Ualá" con 10% de recargo y "Cheque" sin recargo, los dos habilitados y visibles en la tienda. "Pagos múltiples" prendido. Para MPR.10 y MPR.11, el POS sin conexión (por ejemplo, el modo sin conexión del navegador).

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| MPR.1 | Dos medios propios en la lista | En el POS, armá una venta de $1000 y abrí el medio de pago (la lista y también el select de cada fila con varios pagos) | Aparecen "Ualá" y "Cheque" por separado, con su nombre; elegir uno marca solo ese | |
| MPR.2 | Recargo en el POS | Elegí "Ualá" | Propone $1100, la línea "Recargo" dice $100 y el total $1100. La confirmación dice "Ualá" | |
| MPR.3 | Se guarda cuál fue | Confirmá la venta de MPR.2 y abrila en Ventas. Imprimí el ticket. Abrí "Últimas ventas" en el POS | El pago dice "Ualá" (no "Otro") con "incluye $100 de recargo"; el ticket y "Últimas ventas" también | |
| MPR.4 | Mixto | Venta de $1000: $400 en efectivo y el resto con "Ualá" | "Ualá" propone $660; total $1060 | |
| MPR.5 | Medio sin recargo | Venta de $1000 con "Cheque" | $1000, sin línea de recargo; el detalle dice "Cheque" | |
| MPR.6 | Cambiar entre medios propios | En la venta de MPR.3, "Cambiar método" → "Cheque" | El pago pasa a "Cheque", mismo monto ($1100) y mismo recargo; el historial muestra el cambio | |
| MPR.7 | Igual que la tienda | En la tienda, pedí lo mismo ($1000) con retiro y elegí "Ualá" | El resumen muestra recargo $100, igual que el POS | |
| MPR.8 | Pedido de la tienda pagado en el local | Abrí el pedido de MPR.7 y tocá "Agregar pago" | La lista muestra Efectivo, "Ualá" y "Cheque" (no Mercado Pago). Con "Ualá" cobra $1100; con "Cheque", $1000 y una nota en el historial de que el recargo se recalculó. En el seguimiento del comprador el pago dice el nombre del medio | |
| MPR.9 | Medio borrado | Borrá "Ualá" de la configuración y volvé a la venta de MPR.3 (si la cambiaste en MPR.6, usá otra venta con "Ualá") | El pago sigue diciendo "Ualá". "Cambiar método" ya no lo ofrece y abre sin medio elegido | |
| MPR.10 | Sin conexión, recargo cambiado | Sin conexión, vendé $1000 con "Cheque". Antes de reconectar, poné 5% al "Cheque". Reconectá | La cola muestra "Cheque" (no "OTHER"). La venta sube con el aviso de recargo distinto en el detalle | |
| MPR.11 | Sin conexión, medio borrado | Sin conexión, vendé con "Cheque". Antes de reconectar, borralo. Reconectá | La venta sube; el pago dice "Cheque" y el detalle avisa que se usó "Cheque", que no está habilitado | |
| MPR.12 | El POS no se queda con un medio que ya no está | Con el POS abierto y "Cheque" elegido, deshabilitalo desde otra pestaña y confirmá la venta | El servidor la rechaza, los medios se recargan y la fila pasa sola a otro medio habilitado | |
| MPR.13 | Venta vieja | Abrí una venta anterior a este cambio pagada con "Otro" | Sigue diciendo "Otro" | |

---

## Entrega de productos digitales — El servidor arma la entrega, se libera al cobrar y la descarga se cuenta

Detalle: `agent-os/audits/sales-digital-delivery-plan.md` (diseño en `sales-digital-delivery-design.md`).

**Qué se hizo:** antes, un producto digital se vendía como si fuera físico (retiro o envío) y el comprador nunca recibía el link. Ahora:
- **El servidor arma las entregas:** un pedido solo digital tiene una entrega digital, sin retiro, sin dirección y sin envío; uno mixto tiene dos.
- **Se libera solo al cobrar:** cuando el pedido queda cobrado del todo, le llega al comprador un email con un link de Lanzate.
- **La descarga se cuenta:** el link abre una página de descarga que cuenta cada descarga contra el límite de esa compra y recién ahí lleva al archivo.
- **Se revoca solo:** cancelar el pedido o devolver la línea saca el acceso.
- **En el panel:** cada descarga muestra su estado, y "Reenviar link" manda los links de nuevo.

**Preparación:**
- **Producto F:** digital, $2.000, sin variantes. Link: un archivo de prueba en Drive o Dropbox. **Límite de descargas: 2**.
- **Producto G:** digital, $1.000, con dos variantes (PDF y EPUB). Cada variante tiene su propio link y **ninguna tiene límite**.
- **Producto A** (físico) de la preparación general.
- **Sucursal principal:** con retiro y envío (envío $1.500, gratis desde $5.000), Efectivo y Transferencia habilitados.
- **Resend** configurado en el entorno, para recibir los emails.
- Tené a mano una casilla de correo propia para hacer de comprador.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| DG.1 | Formulario sin vencimiento | Abrí el Producto F para editarlo y una variante del G | No hay campo de fecha de vencimiento. El límite de descargas dice "Limita las veces que funciona el link que le mandamos al comprador…". La variante no acepta un límite de 0 | |
| DG.2 | Borrar el límite | Sacale el límite al F, guardá y volvé a abrirlo | Queda sin límite (antes se guardaba el valor viejo). Volvé a ponerle 2 | |
| DG.3 | POS: email obligatorio | En el POS, agregá el F y abrí el cobro | Aparece "Email para la descarga", que dice que falta el email, y "Confirmar" no se habilita hasta cargar un email válido | |
| DG.4 | POS: de a una unidad | Con el F en el carrito, tocá "+" o agregalo otra vez | Aviso "Es un producto digital: se vende de a una unidad". La cantidad queda en 1 | |
| DG.5 | POS: venta solo digital | Cobrá el F en efectivo con tu email | El cobro no muestra modalidad, sucursal, fecha ni dirección, sino "Venta digital…". La venta queda **Completada**. En el detalle, la entrega digital está **Disponible** y "Ebook — 0 de 2 descargas — Link enviado a …". El ticket dice "Descarga por email a …". Te llega el email con un botón "Descargar" | |
| DG.6 | Página de descarga | Abrí el link del email | La página es de la tienda y dice "Te quedan 2 descargas" con el botón "Descargar". Abrirla **no** descuenta: recargá y sigue en 2 | |
| DG.7 | Descarga contada | Tocá "Descargar" dos veces y volvé a abrir la página | Las dos veces se abre el archivo. Después la página dice "Ya usaste todas las descargas…" y no hay botón. En el panel: "2 de 2 descargas", y la entrega pasa a **Entregado** desde la primera | |
| DG.8 | Sin límite y por variante | Vendé el G (variante EPUB) con email | El email y la página dicen "G — EPUB", la página dice "Podés descargarlo las veces que quieras" y el archivo es el de la variante EPUB | |
| DG.9 | POS: pagar después | Vendé el F con "Pagar después" y email | Queda pendiente, sin email, y el panel no muestra descargas. Agregá el pago: la entrega pasa sola a **Disponible**, llega el email y el pedido se completa | |
| DG.10 | "Hacer disponible" sin cobrar | Otra venta del F con "Pagar después". En el detalle, tocá "Hacer disponible" y confirmá | Pide confirmar por estar sin cobrar. Después queda Disponible y llega el email | |
| DG.11 | Mixto en el POS | Vendé A + F con retiro programado para mañana, cobrado completo | Se ven dos entregas: retiro pendiente y digital disponible. El pedido sigue abierto por el retiro. Llega el email del F | |
| DG.12 | Cancelar revoca | Cancelá el pedido de DG.11 (devolviendo la plata) | La entrega digital queda **Revocada**. El link del email ahora dice "La tienda desactivó esta descarga" | |
| DG.13 | Devolver una línea | Vendé F + G (PDF) cobrado completo. Devolvé solo la línea del F desde el detalle | El F queda "Revocada" y su link desactivado. El G sigue con su link andando | |
| DG.14 | Devolución total sin líneas | Vendé el F y hacé una devolución por el total sin marcar líneas | Todo queda revocado | |
| DG.15 | "Revocar acceso" | En una venta disponible, tocá "Revocar acceso" | La entrega queda Revocada y el link desactivado | |
| DG.16 | Reenviar link | En la venta de DG.8, tocá "Reenviar link", cambiá el email por otro tuyo y enviá | Aviso "Le mandamos el link…". Llega al email nuevo, el pedido guarda ese email y el historial tiene una nota del cambio. En una venta revocada el botón no aparece | |
| DG.17 | Tienda: solo digital | En la tienda, en incógnito, agregá el F al carrito y tratá de subir la cantidad | No pasa de 1 ("máximo por pedido") | |
| DG.18 | Tienda: checkout solo digital | Seguí al checkout con el F | El paso 2 dice "Entrega digital…", no pide sucursal, retiro, envío ni dirección, y el total no tiene envío. Confirmá con Transferencia | |
| DG.19 | Tienda: pedido pagado | Desde el panel, registrá el pago del pedido de DG.18 | Llega el email. En la página del pedido aparece "Descargas" con el botón. Antes del pago decía "Se habilita cuando se acredite el pago" | |
| DG.20 | Tienda: mixto con envío | Carrito con A ($1.000) + F ($2.000) y elegí **envío** | Aparece la nota de que lo digital llega por email. El envío es $1.500, porque el umbral de $5.000 mira solo el A. El pedido se confirma **sin** "los precios cambiaron" | |
| DG.21 | Tienda: Mercado Pago | Comprá el F con Mercado Pago (sandbox) | Al aprobarse el pago llega el email y la página del pedido muestra el botón | |
| DG.22 | Sin conexión | Con el POS sin conexión, vendé el F dos veces en la misma venta y sin email. Reconectá | La venta sube con dos avisos: "se vendió más de una vez" y "no tiene email". En el detalle, "Sin email del comprador". Con "Reenviar link" y un email, llega | |
| DG.23 | Filtro de correo | Abrí el link del email desde Outlook o Gmail web (que revisan los links) | No se gasta ninguna descarga hasta tocar "Descargar" | |
| DG.24 | Mixto: "Revocar acceso" en la digital | En el pedido de DG.11 (antes de cancelarlo) o en otro igual, abrí el detalle | La sección de entrega muestra dos tarjetas, cada una con su estado: el retiro "Pendiente" con "Listo para retirar" y "Ya lo retiró", y la digital "Completado" con **"Revocar acceso"**. El encabezado de la sección no tiene badge de estado | |
| DG.25 | Mixto: revocar no toca el retiro | En ese pedido, tocá "Revocar acceso" en la digital y confirmá | La digital queda Revocada y su link desactivado. El retiro sigue pendiente con sus botones | |
| DG.26 | Mixto: deshacer en la entrega correcta | Como dueño, vendé A + F con retiro, cobrado. Marcá el retiro como retirado | "Deshacer retiro/entrega" aparece solo en la tarjeta del retiro; la digital solo tiene "Revocar acceso" | |
| DG.27 | Una sola entrega, como antes | Abrí una venta solo física (retiro pendiente) y una solo digital disponible | Una sola tarjeta, el estado en el encabezado y los botones en el pie, igual que antes | |

---

## Cruce POS ↔ tienda online

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| CRUCE.1 | Mismo precio en los dos canales | Impuesto 21% y "Finde 20%". Vendé el Producto A en el POS y comprálo en la tienda | **Los dos** totales dan $968, y los dos tickets muestran las mismas líneas | |
| CRUCE.2 | Mismo envío | Entrega desde la segunda sucursal en los dos canales | El mismo envío en los dos ($1.500) | |
| CRUCE.3 | Mismo mínimo | Mínimo $5.000 | Los dos canales bloquean igual con un carrito de $3.000 | |

---

## Si algo falla

Anotá:
- el número de prueba;
- qué esperabas;
- qué pasó, con una captura si podés;
- si estabas en celular o en escritorio.

Con eso alcanza para reproducirlo.
