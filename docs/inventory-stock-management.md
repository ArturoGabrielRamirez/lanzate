# Manejo de stock e inventario — mapa de casos de uso

> Documento de punto de partida, no de auditoría. El objetivo es enumerar y narrar, en lenguaje humano, **todos los casos de uso que hoy existen** en la app alrededor de stock/inventario, y **todos los que no existen pero tendría sentido tener** en una aplicación de gestión de tienda real. Cada caso listado acá es candidato a su propio documento de auditoría (al estilo [branch-delete.md](./branch-delete.md)/[store-delete.md](./store-delete.md)), con hallazgos numerados y verificación línea por línea. Acá todavía no se audita en profundidad — se levanta el mapa para después recorrerlo caso por caso.

## Modelo de datos, en una frase

`Product` → `ProductVariant` (SKU real) → `VariantInventory` (cantidad por sucursal) + `InventoryMovement` (bitácora de deltas) + `InventoryReservation` (apartado temporal mientras una orden está en curso) + `ProductBatch` (lotes con vencimiento, opcionalmente por variante) → `BatchAdjustment` (mermas/ajustes sobre un lote). Todo lo que tiene cantidad física vive partido por sucursal (`branchId`) — no existe un "stock total de la tienda" como concepto propio, siempre es la suma de sus sucursales.

---

## Parte 1 — Lo que existe hoy

### A. Alta de stock

> Auditoría completa de este bloque: [inventory-stock-write.md](./inventory-stock-write.md). Encontró un permiso bypasseable vía el asistente de IA (cambia stock con `can_update_products` en vez de `can_manage_stock`) y confirmó que la resolución de "sucursal principal" para el stock inicial no filtra sucursales archivadas en los tres puntos de alta (crear, editar, IA) — no solo en los dos ya señalados en `branch-delete.md`.

**Al crear un producto.** Cuando se da de alta un producto con una o más variantes, la app crea una fila de `VariantInventory` por cada combinación variante × sucursal, arrancando en la cantidad que el formulario pida (`features/products/data/create-full-product.data.ts`). No se genera ningún movimiento auditado (`InventoryMovement`) por esto — es "nacimiento" de stock, no un movimiento con historia previa. Lo mismo pasa al editar un producto y agregarle variantes nuevas (`update-full-product.data.ts`), al duplicar un producto (`duplicate-full-product.data.ts`), y al crear un producto vía el asistente de IA (`create-product-from-ai.data.ts`).

**Ajuste manual directo.** Existe una acción explícita para que un empleado con permiso `can_manage_stock` (o el dueño) escriba a mano la cantidad de stock de una variante en una sucursal (`update-inventory.action.ts`). Importante: no es un "sumá 10 unidades", es un **valor absoluto** — vos escribís "la cantidad real es 47" y el sistema pisa lo que había. Queda un registro en el log de actividad (para saber *quién* lo cambió y *cuándo*), pero no genera ningún `InventoryMovement` — el tipo `MANUAL_ADJUSTMENT` existe en el esquema de la base pero hoy no lo usa nadie.

### B. Venta — tres formas distintas de descontar stock

> Auditoría completa de este bloque: [inventory-sale-deduction.md](./inventory-sale-deduction.md). Encontró que la reserva por seña en el POS no toma ningún lock de base de datos (condición de carrera real, a diferencia del storefront que sí lockea), que calcula disponibilidad sin restar reservas activas de otros canales, y que ningún tipo de fulfillment (pickup/digital/delivery) tiene hoy una forma real de resolver un preorder cuando llega el stock — el de delivery incluso permite completar la entrega sin que el sistema descuente una sola unidad.

No hay un solo camino de "venta descuenta stock". Hay tres, y cada uno se comporta distinto:

1. **Venta de mostrador (POS) pagada en el momento.** Se valida que haya stock disponible, se descuenta `VariantInventory` y recién ahí se registra el `InventoryMovement` (tipo venta) — todo en el instante en que el pago queda confirmado, no cuando se arma el carrito. Si el producto tiene seguimiento de vencimiento (`tracksExpiry`), además se intenta descontar de los lotes más próximos a vencer primero (FEFO — "first expires, first out"). Si los lotes no alcanzan para cubrir lo vendido, la venta **no se bloquea**: sigue adelante, y solo queda un aviso en los logs del servidor. Es una decisión deliberada (está comentada así en el propio código), pero tiene una consecuencia real: el número de "stock general" y la suma de los lotes pueden empezar a no coincidir.

2. **Venta de mostrador con seña/reserva (`checkoutMode='RESERVED'`).** Acá no se toca `VariantInventory` todavía — se crea una `InventoryReservation` que "aparta" esa cantidad (técnicamente: el stock disponible pasa a calcularse como cantidad total menos reservas activas). El descuento real de `VariantInventory` recién pasa cuando el pago de esa orden llega a estado terminal (se termina de pagar la seña). Un detalle no menor: este camino **nunca** llama al descuento por lotes (FEFO) — ni acá ni en el storefront. Así que para cualquier producto con `tracksExpiry` vendido con seña o desde la tienda online, los lotes individuales simplemente no se mueven nunca, aunque el stock general sí baje correctamente.

3. **Venta desde la tienda online (storefront).** Siempre arranca como pedido sin pagar + reserva, igual que el caso anterior — nunca descuenta stock general al momento de comprar, solo cuando el pago se confirma. El comprador puede elegir sucursal de entrega/retiro, y el selector de sucursal descarta automáticamente las que no tienen stock suficiente para ese carrito puntual.

Hay un cuarto modo, **preorder** (venta de algo que todavía no hay en stock): el pago se captura sin tocar inventario en absoluto, y el pedido queda "esperando stock". No encontramos ningún mecanismo automático que, cuando ese stock finalmente llega, vuelva a buscar esos pedidos en espera y los resuelva — hoy parece depender de una acción manual no identificada, o de algo todavía no construido.

**Anti-sobreventa.** Los tres caminos de venta usan bloqueos a nivel de base de datos (`SELECT ... FOR UPDATE`) antes de leer y escribir cantidad, y ordenan los IDs de las variantes involucradas antes de bloquear, específicamente para que dos ventas simultáneas sobre los mismos productos no se traben entre sí en un deadlock. Este punto está bien cubierto: vender de más por una condición de carrera no debería poder pasar hoy.

### C. Cancelación y reembolso — devolver stock

> Auditoría completa de este bloque: [inventory-cancel-refund.md](./inventory-cancel-refund.md). Encontró que se puede reponer el mismo stock más de una vez con operatoria normal (sin concurrencia): reembolsos parciales repetidos, cada uno marcado "repone items", multiplican la reposición; y reembolsar y luego cancelar la misma orden repone dos veces porque la idempotencia está separada por tipo de movimiento. También confirmó que ni cancelar ni reembolsar chequean los permisos dedicados (`can_update_orders`/`can_process_refunds`) que existen exactamente para esto — cualquier empleado con acceso a la tienda puede hacer ambas cosas hoy.

Cuando se cancela una orden, dos cosas pasan: se liberan las reservas de inventario que tuviera activas, y —si así se configuró al cancelar— se repone la cantidad vendida a `VariantInventory`, generando esta vez sí un `InventoryMovement` de reposición. Un reembolso (que no es lo mismo que cancelar — se puede reembolsar sin cancelar la orden) puede disparar la misma reposición, con su propio tipo de movimiento para distinguir "se canceló" de "se devolvió plata". Ambos caminos respetan si el producto tiene seguimiento de inventario activado, y permiten reponer solo algunos ítems de la orden o todos.

Lo que **no** hacen ninguno de los dos: devolver la unidad a un lote específico. El stock general sube, pero si esa unidad salió originalmente de un lote con fecha de vencimiento cercana, esa trazabilidad se pierde — la unidad que "vuelve" queda indistinguible de stock sin fecha.

### D. Sin stock disponible

> Auditoría completa de este bloque: [inventory-availability.md](./inventory-availability.md). El hallazgo más importante no estaba en el radar: la página de Settings → Alertas tiene un toggle completo y funcional de "avisarme por mail cuando el stock esté bajo" (con email de destino y umbral personalizado), que se guarda correctamente en la base — pero ningún proceso en todo el repo lo lee jamás para enviar nada. Mismo problema para los otros 4 tipos de alerta de esa misma página. También confirmó con certeza que el catálogo/listado de productos no tiene ningún concepto de inventario (ni el dato se selecciona), y que el carrito no valida cantidad contra disponibilidad real (solo contra un tope fijo de 99).

El bloqueo real está en el servidor, no en la pantalla: tanto el POS como el storefront validan disponibilidad antes de confirmar una venta, y si no hay suficiente, la operación se rechaza con un error explícito. Si un producto tiene desactivado el seguimiento de inventario (`trackInventory=false`), para el sistema es "stock infinito" — literalmente se calcula con un número grande fijo, no con lógica de "ilimitado" real, pero el efecto práctico es el mismo.

En la tienda online, el botón de compra se deshabilita y muestra un aviso de "sin stock" cuando la disponibilidad consultada es cero. Hay una decisión de UX consciente ahí: si esa consulta de disponibilidad falla por un problema de red, el frontend prefiere **no bloquear** al comprador (asume que hay stock) antes que mostrarle un error de la nada — como la validación real sigue estando del lado del servidor al momento de pagar, no genera riesgo de sobreventa, solo la posibilidad de que alguien intente comprar algo agotado y recién se entere al pagar.

Lo que no existe: ningún estado visual de "agotado" a nivel de la grilla/listado general de productos de la tienda. El producto sigue apareciendo en el catálogo igual que uno con stock; la señal de "no hay" solo aparece cuando entrás al detalle de ese producto y esa sucursal puntual.

**Umbral de stock bajo.** Cada fila de `VariantInventory` tiene un umbral configurable (`lowStockThreshold`) que hoy solo se usa para pintar un estado visual (sano/bajo/agotado) en el panel del dueño — nadie se entera de un stock bajo si no entra a mirar. No hay ningún aviso proactivo (mail, notificación) cuando un producto cruza ese umbral.

### E. Transferencia de stock entre sucursales (uso diario)

> Auditoría completa de este bloque: [inventory-branch-transfer.md](./inventory-branch-transfer.md). Encontró una condición de carrera real (sin ningún lock de base de datos, dos transferencias simultáneas pueden dejar una sucursal con stock negativo) y confirmó que el botón de transferir nunca está gateado por `can_manage_stock` en la UI, a diferencia del campo de edición manual de stock. También corrige una memoria desactualizada: la unificación de los 3 diálogos de transferencia que estaba "pendiente" ya está implementada — hoy es un solo componente (`TransferStockDialog`) usado por los 5 entry points vivos.

Existe una función para mover cantidad de una variante de una sucursal a otra, usada desde varios lugares de la UI (el detalle de producto, la fila de un producto en el listado, las tarjetas de sucursal, el toolbar de la tienda) — un solo componente de diálogo compartido, no tres duplicados como se pensaba antes.

Un punto importante para auditar: esta transferencia "del día a día" mueve el número de `VariantInventory`, pero **no** mueve los lotes (`ProductBatch`) asociados a esa variante. Si transferís 10 unidades de un producto con seguimiento de vencimiento de la Sucursal A a la B, el número general dice que ahora están en B, pero los lotes con su fecha de vencimiento siguen figurando en A. Es, probablemente, el camino más común en producción hacia que el stock general y los lotes dejen de coincidir.

### F. Cierre (archivado) de una sucursal

> Auditoría de este bloque desde el ángulo de stock/inventario: [inventory-branch-archive.md](./inventory-branch-archive.md). El ciclo de vida completo de la sucursal (permisos, concurrencia, sucursal principal) ya estaba auditado en [branch-delete.md](./branch-delete.md) — este documento nuevo reverifica contra el código actual todo lo que esa auditoría tocaba de stock y agrega lo que no era su lente: dos IDOR nuevos en las actions que alimentan el diálogo de archivado (devuelven stock real y actividad de ventas de cualquier sucursal a cualquier usuario logueado, sin chequear que sea su tienda), y que el `discard` de stock puede resolver en silencio un reclamo a proveedor todavía en disputa (`holdStatus: 'PENDING_CREDIT'`) sin pasar por el flujo de aprobación que existe exactamente para eso.

Cuando se archiva una sucursal (nunca se borra físicamente — queda marcada como archivada para siempre, sin forma de reabrirla), el sistema exige una decisión explícita si esa sucursal tiene stock: **transferir** todo lo que tenga a otra sucursal elegida, o **descartar** ese stock. Si se transfiere, tanto el stock general como los lotes de esa sucursal se mueven al destino (sumando sobre lo que ya tuviera). Si se descarta, el stock general se borra y los lotes quedan en cero (pero no se borran, para no perder el historial de ese lote). Todo esto corre con bloqueos de base de datos para que no se pise con otra operación simultánea sobre la misma sucursal.

Un matiz detectado: la pregunta de "¿esta sucursal tiene stock?" que dispara la obligación de elegir transferir/descartar hoy solo mira el número general (`VariantInventory`), nunca mira si hay lotes con cantidad positiva. Así que, en teoría, se puede archivar una sucursal que tiene lotes vigentes sin que el sistema pida ninguna resolución para ellos — quedan huérfanos, apuntando a una sucursal que ya no existe en ningún selector, pero generando alertas de vencimiento. (Este caso puntual ya está documentado como hallazgo pendiente en [branch-delete.md](./branch-delete.md), #86 — se referencia acá porque es exactamente el tipo de caso que esta auditoría de inventario debería revisar en profundidad.)

El dueño recibe un email automático avisando que la sucursal se archivó, y si el stock se transfirió o se descartó — sin importar si fue el propio dueño o un empleado con permiso quien lo hizo.

### G. Cierre de una tienda completa

> Auditoría de este bloque desde el ángulo de stock/inventario: [inventory-store-close.md](./inventory-store-close.md). El ciclo de vida completo (permisos, race conditions, MercadoPago, emails) ya estaba auditado en [store-delete.md](./store-delete.md) — este documento nuevo reverifica contra el código actual todo lo que esa auditoría tocaba de stock (sin regresiones) y confirma, línea por línea, que "queda huérfano a propósito, inofensivo" es literalmente cierto: `archiveStoreBranchesData` no toca `VariantInventory`/`ProductBatch` en absoluto, a diferencia del archivado de una sola sucursal (bloque F). El hallazgo más importante: un lote con `holdStatus: 'PENDING_CREDIT'` (reclamo a proveedor en curso) o un `BatchAdjustment` todavía sin aprobar queda **congelado para siempre sin ninguna forma de resolverlo** apenas la tienda se cierra — ni el dueño ni nadie puede volver a acceder a esa pantalla, porque el helper de acceso resuelve por el `subdomain` original, que el cierre ya renombró. También confirma, a pedido explícito, que el diálogo de cierre de tienda **no** tiene el mismo patrón de IDOR que el bloque F — simplemente porque no expone ningún dato de stock al cliente.

**Manual (el dueño decide cerrar todo)** o **forzado (un proceso automático cierra tiendas abandonadas luego de un tiempo sin actividad)**: en ambos casos, todas las sucursales activas de esa tienda se archivan en bloque. A diferencia de archivar una sola sucursal, acá **no se pide ninguna decisión de transferir/descartar** — tiene sentido porque no queda ninguna otra sucursal de la misma tienda a la que transferir algo, y la tienda entera deja de estar operativa. El stock que hubiera queda huérfano a propósito, aceptado como inofensivo porque ya no hay ningún flujo vivo que lo necesite.

Lo que no existe hoy: ninguna visibilidad, ni siquiera interna, de cuánto stock (en unidades o en valor) queda abandonado cada vez que esto pasa. No hay reporte, métrica ni panel que lo muestre — ni para el dueño de esa tienda, ni para el equipo de la plataforma.

### H. Lotes y vencimiento (batches)

> Auditoría completa de este bloque: [inventory-batches-expiry.md](./inventory-batches-expiry.md). Encontró que `resolveBatchHoldService` nunca valida que el lote esté realmente en disputa (`PENDING_CREDIT`) antes de reducirle la cantidad — una puerta lateral que evita todo el flujo de reporte/aprobación, sin motivo ni registro. También que la resincronización "stock general = suma de lotes" de las 4 operaciones de este bloque no toma ningún lock, pudiendo pisar el decremento de una venta concurrente y hacer que el stock general "suba" después de una venta real. Y que, pese a que el código documenta "aprueba el dueño o un admin", el modelo de permisos no tiene ningún nivel admin — solo el dueño puede aprobar ajustes o resolver holds, nunca un empleado, sin importar los permisos que tenga.

Para productos con seguimiento de vencimiento activado, existe una capa aparte de "lotes": cada lote tiene cantidad, fecha de recepción, fecha de vencimiento y un código opcional. Al cargar un lote nuevo, el sistema **recalcula** (no suma) la cantidad general de esa variante+sucursal como la suma de todos los lotes activos — esto importa porque si activás el seguimiento de vencimiento sobre un producto que ya tenía stock sin lotes, el primer lote que cargues puede *pisar* ese número viejo en vez de sumarse a él.

Sobre un lote existe un flujo de ajuste en dos pasos: un empleado reporta un problema (pérdida total, carga por error, un reclamo al proveedor, o que el lote se renueva), y el dueño o un admin aprueba ese reporte, recién ahí se ejecuta el efecto real:
- **Pérdida total** o **carga errónea**: el lote se pone en cero y el stock general se resincroniza. La diferencia entre ambos es solo contable — la carga errónea no genera impacto financiero porque, a los fines del negocio, esa mercadería nunca existió.
- **Reclamo a proveedor**: no descuenta nada todavía, solo marca el lote como "retenido en disputa" hasta que se resuelva el reclamo.
- **Renovación**: el lote viejo se cierra en cero y se crea uno nuevo (mismo producto/variante/sucursal, nueva fecha de vencimiento), enlazado al original para trazabilidad.

Ninguno de estos ajustes de lote genera un `InventoryMovement` — son invisibles para cualquier auditoría que mire esa bitácora en particular.

No existe ningún aviso automático (mail, cron) de "este lote vence en X días" — el contador de alertas de vencimiento es algo que el dueño tiene que ir a mirar al dashboard, nunca algo que le llegue a él.

### I. Combos / bundles

> Auditoría completa de este bloque: [inventory-bundles.md](./inventory-bundles.md). La pregunta original ("¿vender un combo baja stock de cada componente, tiene stock propio, o no controla disponibilidad?") resultó no tener respuesta porque la premisa no se cumple: **un combo no se puede vender hoy, en ningún canal.**

Existe un modelo de "combo" (`ProductBundle`), compuesto por varios productos/variantes con una cantidad cada uno y un precio propio para el combo, con un CRUD completo y bien implementado (crear, editar, borrar, listar, con los permisos y validaciones de ownership correctos). Pero ahí termina: no hay ninguna página del dashboard que lo muestre, ninguna ruta de la tienda online que lo liste, y ninguna forma de agregarlo a una venta de mostrador o a un carrito. Más de fondo todavía: el modelo de datos de las órdenes (`OrderItem`) ni siquiera tiene un campo para referenciar un combo — solo productos y variantes sueltas. No es un flujo que funcione mal, es una mitad de feature que nunca se terminó de construir (ni la página de catálogo, ni la decisión de cómo se representaría esa venta). El soporte de promociones por combo está en el mismo estado: el modelo lo permite, pero el formulario de crear promociones oculta esa opción a propósito.

---

## Parte 2 — Lo que no existe pero estaría bueno tener

Pensando en lo que se espera de una aplicación de gestión de tienda "seria" (no solo un catálogo con un número de cantidad):

### Trazabilidad y auditoría
- **Bitácora completa de movimientos.** Hoy `InventoryMovement` solo registra ventas, cancelaciones y reembolsos. Los ajustes manuales, toda la operatoria de lotes, y las transferencias/descartes al cerrar una sucursal no dejan ningún rastro ahí — para un dueño que pregunta "¿por qué este número cambió?", hoy la respuesta depende de mirar el log de actividad genérico (si existe) en vez de un historial de inventario dedicado.
- **Conciliación entre stock general y lotes.** No hay ningún proceso (ni manual ni automático) que detecte cuándo `VariantInventory` y la suma de sus lotes dejaron de coincidir, y varios flujos del día a día lo rompen (ventas con seña, storefront, transferencias normales entre sucursales). Un reporte de "productos con inventario y lotes desincronizados" sería el punto de partida lógico antes de intentar arreglar cada causa.
- **Reporte de stock huérfano.** Cuando se cierra una tienda o se archiva una sucursal, sería valioso poder ver —aunque sea para el equipo interno de la plataforma— cuánto valor de stock quedó abandonado, agregado a través de todas las tiendas.

### Alertas proactivas
- **Aviso de stock bajo.** Que cruzar el `lowStockThreshold` dispare algo (mail, notificación in-app) al dueño, en vez de depender de que entre a mirar el dashboard.
- **Aviso de vencimiento próximo.** Mismo caso para lotes: hoy existe el dato (`expiryAlertDaysOverride`) pero ningún proceso que lo empuje de forma proactiva.
- **Resolución automática de preorders.** Cuando llega stock nuevo de un producto que tenía pedidos "esperando stock", que el sistema los detecte y los avance solo, en vez de depender de una acción manual.

### Reposición y compras
- **Órdenes de compra / reposición a proveedor.** No existe ningún concepto de "pedido a proveedor" — la única forma de que entre stock nuevo es el ajuste manual o la carga de un lote. Una app de gestión de stock más completa suele tener un flujo de "quiero reponer esto, se lo pedí a tal proveedor, todavía no llegó" como estado intermedio.
- **Reposición sugerida automática.** A partir del umbral de stock bajo y del historial de ventas, sugerir cuánto conviene reponer.

### Conteo físico y precisión
- **Conteo cíclico / auditoría de inventario físico.** Un flujo de "contamos físicamente y ajustamos las diferencias contra el sistema" (muy estándar en retail), distinto del ajuste manual actual que es "pisar un número" sin comparar contra nada.
- **Costeo de inventario.** Hoy `cost` existe por variante, pero no hay ningún reporte de valorización total de stock (cantidad × costo) por sucursal o por tienda — útil para saber cuánto capital hay inmovilizado en inventario.

### Transferencias y multi-sucursal
- **Transferencias "conscientes" de lotes.** Que mover stock entre sucursales también mueva los lotes correspondientes (hoy solo pasa en el archivado de sucursal, no en la transferencia normal).
- **Solicitudes de transferencia con aprobación.** Hoy cualquier persona con permiso mueve stock directo; en cadenas con varias sucursales suele existir un flujo de "pedir" stock a otra sucursal que el destino aprueba o rechaza, en vez de un movimiento unilateral.
- **Permisos de empleado por sucursal.** Hoy un empleado con `can_manage_stock` puede tocar el inventario de cualquier sucursal de la tienda — no existe el concepto de "este cajero solo puede operar en el local X" (gap ya anotado en [nice-to-haves.md](./nice-to-haves.md)).

### Combos y variantes
- **Confirmar o construir el descuento de stock por combo** (ver Parte 1, sección I) — hoy es un signo de pregunta, no una decisión tomada.
- **Reservar/bloquear stock de componentes al vender un combo**, igual que se hace con variantes sueltas.

### Reportes de negocio
- **Rotación de inventario / productos sin movimiento.** Qué variantes no se vendieron en los últimos N días, útil para decisiones de descuento o descontinuación.
- **Historial de inventario por sucursal archivada, aislado del total.** Hoy el histórico de una sucursal cerrada se mezcla en los números generales de la tienda sin poder desagregarse (gap ya anotado en [branch-delete.md](./branch-delete.md), Observaciones).

---

## Cómo seguir

La idea es tomar cada bloque de la Parte 1 (A a I) como una unidad de auditoría independiente — igual que ya se hizo con el ciclo de vida de cuenta/tienda/sucursal — y verificar línea por línea si el comportamiento real coincide con lo narrado acá, con hallazgos numerados y severidad (🔴/🟡/⚪) donde corresponda. Los puntos de la Parte 2 son candidatos a specs nuevas, no auditorías — ahí la pregunta no es "¿está bien implementado?" sino "¿vale la pena construirlo, y en qué orden?".

**Progreso de la serie:**
- ✅ Bloque A (alta de stock + ajuste manual) → [inventory-stock-write.md](./inventory-stock-write.md)
- ✅ Bloque B (venta — los 3 canales + preorder) → [inventory-sale-deduction.md](./inventory-sale-deduction.md)
- ✅ Bloque C (cancelación/reembolso) → [inventory-cancel-refund.md](./inventory-cancel-refund.md)
- ✅ Bloque D (sin stock / umbral bajo) → [inventory-availability.md](./inventory-availability.md)
- ✅ Bloque E (transferencia entre sucursales, día a día) → [inventory-branch-transfer.md](./inventory-branch-transfer.md)
- ✅ Bloque F (cierre de sucursal, ángulo stock) → [inventory-branch-archive.md](./inventory-branch-archive.md) — ciclo de vida completo ya cubierto en [branch-delete.md](./branch-delete.md)
- ✅ Bloque G (cierre de tienda, ángulo stock) → [inventory-store-close.md](./inventory-store-close.md) — ciclo de vida completo ya cubierto en [store-delete.md](./store-delete.md)
- ✅ Bloque H (lotes y vencimiento) → [inventory-batches-expiry.md](./inventory-batches-expiry.md)
- ✅ Bloque I (combos/bundles) → [inventory-bundles.md](./inventory-bundles.md) — conclusión: no vendible hoy en ningún canal, no un bug de inventario

**Serie completa.** Los 9 bloques de la Parte 1 (A-I) ya tienen su documento de auditoría propio desde el ángulo de stock/inventario.
