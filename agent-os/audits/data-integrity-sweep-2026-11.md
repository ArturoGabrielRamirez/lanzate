# Barrido de integridad de datos: stock, formularios y reglas repetidas

> **Contexto de los cambios que dieron origen a este barrido (v0.105.53 a v0.105.62), pensado para Horacio y su IA:** [`context-for-horacio-stock-refactor-2026-11.md`](./context-for-horacio-stock-refactor-2026-11.md).

Auditoría del 2026-11-01, **solo lectura de código** (más lo que ya se probó en el navegador durante la rama `refactor/product-form-stock-by-adjustment`). No se tocó código ni datos. Cada hallazgo dice si está **confirmado en el código**, **reproducido** o **sin verificar**.

## 1. Por qué se nos pasó el bug del stock

`docs/inventory-stock-write.md` (auditoría anterior) describe bien el camino del servidor: "si el usuario puso un valor nuevo al editar, va a la sucursal principal". Lo que **no** anotó es lo que el formulario *realmente manda*: para un producto simple arrancaba con el stock **total** ya cargado como si lo hubieras tipeado, así que *cada guardado* contaba como "el usuario puso un valor nuevo". El bug vivía en la **costura** entre el estado del formulario, el mapper y el servidor, y cada auditoría miró una capa por separado.

**Lección de método:** para cada ruta que escribe, hay que preguntar (1) qué manda *de verdad* la interfaz, incluyendo lo que viene precargado, y (2) qué supone el servidor de eso. Revisar una sola capa no alcanza.

## 2. Hallazgos

### 🔴 H1. Cambiar el SKU de un producto simple vuelve a juntar el stock en la sucursal principal
**Confirmado en el código, no reproducido.** El mapper del formulario (`map-form-state-to-update-input.ts`) manda la variante de un producto simple **sin `id`**, solo con el SKU. El servidor busca la variante por id y, si no, por SKU (`existingById.get(id) ?? existingBySku.get(sku)`). Si el SKU cambió, no encuentra nada: la trata como una variante **nueva** (le crea una fila con todo el stock en la sucursal principal) y **archiva la vieja** (queda con sus filas y su historial de ventas y lotes). El arreglo de la última rama protege a la variante que ya existía, pero esta ya no es "la que ya existía" para el servidor.
**Arreglo propuesto (chico):** mandar el `id` de la variante también en el producto simple (el formulario ya lo conoce desde la última rama). Más un test que cubra "editar el SKU no crea otra variante".

### 🔴 H2. Un formulario abierto puede pisar valores más nuevos (última escritura gana)
**Confirmado en el código.** Guardar el formulario completo (y el modo "una sección") manda **todo** el estado: nombre, estado, precio de cada variante, banderas. No hay ninguna comprobación de versión (`updatedAt`) en el camino de actualizar productos: solo existe en el ajuste de inventario. Hoy hay tres formas de cambiar un valor (formulario, edición directa del precio, ajuste de stock), así que si alguien abre el formulario, otra persona (o vos en otra pestaña) cambia el precio con el lápiz, y el primero guarda, **el precio viejo vuelve**. El stock ya está a salvo; el resto no.
**Arreglos posibles:** (a) mandar solo los campos que cambiaron respecto de lo que se abrió; (b) comprobar `updatedAt` del producto y de cada variante y avisar si cambió. La (a) es más simple de entender y de probar.

### 🟡 H3. La regla "este stock se cuenta" está escrita en varios lugares
**Confirmado.** Además de `isStockTracked`: `storefront/orders/data/get-available-quantity.data.ts` (con su propio helper), `storefront/utils/mapping.ts` (dos veces) y el punto de venta del cliente. Hoy dan la misma respuesta (producto **y** variante controlan), pero son copias: si la regla cambia, hay que acordarse de todas. La tienda pública es la zona de Horacio, así que lo mío sería **avisarle** que existe el helper compartido, no tocarla.

### 🟡 H4. Solo 6 de las 14 rutas que escriben stock dejan un movimiento de inventario
**Confirmado.** Dejan movimiento: venta, devolución/cancelación, transferencia, descarte de sucursal, traslado al archivar sucursal (a través de un helper) y el ajuste nuevo. **No** dejan: la acción vieja que *pisa* la cantidad (`updateInventoryAction`, la usa Navi), el alta de lotes, la aprobación de reportes de lote y la resolución de retenciones (esas tres tienen su propia historia en lotes, pero no en `InventoryMovement`), y las cargas iniciales. Si en algún momento se quiere una pantalla de "historial de stock", hoy saldría incompleta. **Decisión de producto:** ¿`InventoryMovement` es el libro completo de stock o solo de algunos casos?

### ⚪ H5. Cargar el stock inicial desde el formulario pide solo `can_update_products`
**Confirmado.** La primera carga (variante nueva o sin filas) pasa por el guardado del producto, que exige `can_update_products` y no `can_manage_stock`. Un empleado que puede editar productos pero no manejar stock puede igual cargar un stock inicial. Es una decisión: ¿la primera carga es "crear producto" o "manejar stock"?

### ⚪ H6. El camino "stock explícito por sucursal" es código muerto que además borra filas
**Confirmado** (ya anotado en `docs/inventory-stock-write.md` §7). Nadie manda `input.inventory`, pero si alguien lo hiciera, `set-explicit` borra todas las filas de la variante y las recrea. Conviene borrarlo o ponerle la misma protección.

## 3. Lo que se verificó y está bien
- Archivar una sucursal trasladando su stock **sí** deja los movimientos de transferencia.
- Duplicar un producto arranca todas las cantidades en 0.
- Navi **rechaza** cambiar el stock si el producto lo tiene en varias sucursales (en vez de adivinar cuál pisar).
- La venta y la devolución dejan movimiento; la tienda pública aplica la misma regla de "producto y variante".
- Un producto con vencimientos rechaza ajustes directos de stock en el servidor.

## 4. Lo que **no** se revisó (y debería)
Este barrido cubrió stock y formularios de producto. Faltan, con el mismo método de preguntar "qué manda de verdad la interfaz":
- **Caja (POS):** el flujo completo de cobro, descuentos, y qué pasa si se abre una venta y el stock cambia en el medio.
- **Tienda online:** creación de pedidos, reservas de stock, pago y qué lee del producto al comprar.
- **Sucursales:** archivar con lotes pendientes, sucursal principal que cambia, empleados por sucursal.
- **Permisos:** botones y acciones que se ven sin permiso (la auditoría de `branch-plan.md` lo dejó pendiente).
- **Otros formularios que reemplazan listas enteras al guardar:** horarios de apertura, métodos de pago, imágenes y atributos del producto (se borran y recrean con ids nuevos en cada guardado).

## 5. Guardia propuesta: "guardar sin cambios no cambia nada"
La prueba que habría atrapado el bug original es la más simple: **abrir un producto, guardarlo sin tocar nada, y comprobar que la base quedó idéntica** (filas de stock, ids de variantes, precios). Se puede escribir como prueba de base de datos (`*.dbtest.ts`) para productos simples, con variantes, con stock en dos sucursales y con vencimientos. Es el mejor candidato para correr en cada cambio de formularios. Necesita la base de pruebas aparte (`agent-os/test-database.md`), que todavía no está armada.

## 6. Orden sugerido
1. H1 (id de la variante en el producto simple): chico, cierra el hueco que quedó.
2. H2 (formularios que pisan valores nuevos): mandar solo lo que cambió.
3. La prueba de "guardar sin cambios no cambia nada" (requiere la base de pruebas).
4. Auditar con el mismo método caja, tienda online y sucursales.
5. Decidir H4 y H5 (producto), y avisar a Horacio por H3.
