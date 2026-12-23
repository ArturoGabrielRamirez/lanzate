# Activar vencimientos con stock existente, cargando los lotes iniciales: requisitos

Pedido de Horacio, 2026-11-30. Decisiones de Horacio (✅). Leyenda: ✅ decidido, 💡 nota o sugerencia, ❓ abierto.

## 1. Qué hay hoy (verificado en el código y en la base real, solo lecturas)

- Activar el control de vencimientos de un producto con stock y sin lotes **se rechaza**. Caso real: la «Remera» de la tienda `lo-de-mauri` (`cmwwa8ojc000whoj62uzde4l6`) tiene 2 variantes en «Sucursal Principal» con stock 5 y 10, y 0 lotes. El error es `errors.productExpiry.productHasUntrackedStock`.
- El bloqueo sale de `hasUndeclaredStockData` (`features/product-expiry/data/has-undeclared-stock.data.ts`), que usa `getStockLotGapsData`: por variante y sucursal compara el stock con la suma de los lotes con cantidad > 0. Lo llaman:
  - `updateFullProductData` (`features/products/data/update-full-product.data.ts`, ~línea 98): camino común del toggle del detalle, del botón «Activar» de la pestaña Lotes y del formulario de edición;
  - `enableExpiryTrackingService`: la fila «Activar» de Vencimientos (`expiry-untracked-row.tsx`).
- El motivo original (el primer lote pisaba el stock) **ya no existe**: desde A10 (`sales-full-audit-2026-10-28.md`) los lotes mueven el stock por diferencia (`applyBatchStockDeltaData`). Hoy el bloqueo solo busca que cada unidad tenga fecha de vencimiento (M9). M9 ya hizo que la venta tome lotes buenos → stock sin lote → vencidos.
- Existe `DeclareUntrackedStockDialog` («Cargar como lote») y `declareUntrackedStockService`: crean un lote con las unidades sin lote **sin mover el stock**, de a uno y **solo si el producto ya controla vencimientos**. Por eso, con el bloqueo, un producto como la remera no tiene salida.
- Los toggles del detalle y de la pestaña Lotes mostraban siempre `loadError` en vez del motivo real. **Ya corregido** (cambio sin commitear en `product-expiry-toggle.tsx` y `product-admin-detail-tabs.tsx`, con `translateMessageKey`).
- Desactivar el control con lotes activos se rechaza (`PRODUCT_HAS_ACTIVE_BATCHES`): por eso un «deshacer» posterior a crear los lotes no es viable, y el diseño tiene que ser atómico.
- El formulario de edición (`options-variants-step.tsx`) muestra una sección «Lote inicial» al editar, pero `map-form-state-to-update-input.ts` no manda `initialBatch` (solo se usa al crear, `create-full-product.data.ts`). A confirmar en la etapa 0.
- La remera, hoy, no tiene pedidos ni reservas. En producción no hay stock negativo ni stock en sucursales cerradas.

## 2. Problema

Un negocio con stock cargado no puede empezar a controlar vencimientos sin antes llevar el stock a cero y recargarlo a mano como lotes. El sistema debería permitir activar y, en el mismo acto, **declarar cada unidad existente como lote con su fecha**, sin perder unidades y sin dejar nunca el producto a medias.

## 3. Decisiones

- ✅ **Activación atómica.** Los lotes iniciales y el cambio `tracksExpiry = true` se guardan **en una sola transacción**. Si algo falla, o se cierra el asistente, no se persiste nada. No hay estado intermedio ni «desactivar» como red de seguridad.
- ✅ **Obligatorio.** La activación no se confirma hasta cargar **todos** los lotes: por cada variante × sucursal con desfase, los lotes cargados suman **exactamente** su stock. El stock **no cambia** (los lotes se crean sin sumar stock).
- ✅ **Se puede dividir.** El stock de una variante × sucursal puede repartirse en varios lotes con distinta fecha, siempre que sumen el stock exacto.
- ✅ **Permisos:** la acción exige **`can_update_products` y `can_manage_stock`** a la vez. Más el chequeo de dueño con eliminación pendiente, igual que `declareUntrackedStockAction`.
- ✅ **Fechas pasadas: bloqueadas.** Un lote inicial no puede tener fecha de vencimiento anterior a hoy (hoy mismo vale; día de Argentina, como `isBatchExpired`). Se valida en el asistente y en el servidor. Consecuencia: unidades ya vencidas físicamente se sacan antes con un ajuste manual de stock (que sigue permitido antes de activar).
- ✅ **Aviso de pedidos antes de las tarjetas.** Si el producto tiene pedidos abiertos, el asistente empieza con un paso de **aviso**; solo al aceptarlo se ven las tarjetas para cargar lotes. Sin pedidos abiertos, se salta el aviso.
  - ✅ «Pedido abierto» = `lifecycleStatus = OPEN` con ítems de variantes de este producto, en cualquier estado de pago. **Los presupuestos (`QUOTE`) no cuentan** ni se muestran.
  - ✅ El aviso muestra: cantidad de pedidos abiertos, unidades reservadas hoy (reservas `ACTIVE` no vencidas, mismo criterio que la venta) y hasta 5 pedidos con **número y estado**. **Sin datos de clientes ni importes.**
  - ✅ Explica que: los pedidos no se tocan ni se cancelan; las reservas siguen vigentes y quedan cubiertas (el lote se crea por todo el stock); al cobrarse descontarán de los lotes nuevos por FIFO; el stock no cambia; **y (quinto punto, P2) que los pedidos ya cobrados que se cancelen o reembolsen después devuelven sus unidades como stock sin lote, que se puede cargar como lote desde Vencimientos.**
  - ✅ Botones: «Cancelar» / «Entendido, continuar». La aceptación es solo de pantalla: el servidor no la exige.
- ✅ **Sin desfase, sin asistente.** Si el producto no tiene stock sin lote, se activa directo como hoy (sin aviso de pedidos, porque no se crean lotes).
- ✅ **Puntos de entrada.** El asistente (y la activación directa) se usa desde: el toggle del detalle del producto, el botón «Activar» de la pestaña Lotes y la fila «Activar» de Vencimientos.
- ✅ **Formulario de edición, opción A.** El formulario de edición **no** abre el asistente. Si se prende el switch de vencimientos y el producto tiene stock sin lote, muestra un aviso con enlace al detalle del producto («Activá el control desde el detalle del producto para cargar los lotes iniciales»), y el switch no se guarda hasta que el producto esté activado de verdad.
- ✅ **El guard del servidor se mantiene.** `updateFullProductData` y `enableExpiryTrackingService` siguen rechazando la activación con desfase (defensa en profundidad). Solo se ajusta el texto de `productHasUntrackedStock` (es/en) para que apunte al nuevo camino en vez de decir «ajustá a cero». Los comentarios viejos (reescritura absoluta del stock) se corrigen.
- ✅ **Si el stock cambia mientras el asistente está abierto** (una venta, por ejemplo), el servidor lo detecta bajo lock y rechaza con `STOCK_LOT_GAP_CHANGED`; el asistente recarga los desfases, conserva las fechas que sigan aplicando y avisa.
- ✅ **Autoverificación.** Dentro de la misma transacción, después de crear los lotes, se recalculan los desfases; si queda alguno, se revierte todo.
- ✅ **Tests.** Se escriben: validación pura, esquema, componente del asistente (incluido el paso de aviso) y `*.dbtest.ts` (éxito sin mover stock, rollback total, venta concurrente, doble envío, sucursal cerrada, variante archivada, producto borrado, tienda ajena, resumen de pedidos abiertos). **Los `*.dbtest.ts` se escriben pero no se corren** salvo que Horacio lo pida.
- ✅ **Pipeline.** Se hace con el flujo `feature-pipeline` (plan → revisión → etapas con revisión de código y tests).
- ✅ **P1 (2026-11-30). Ventana de `tracksExpiry` en ventas:** se documenta como limitación conocida (la misma ventana de milisegundos que tiene el toggle de hoy) y no se toca `features/sales`. Cerrarla queda como ítem aparte.
- ✅ **P2 (2026-11-30). Quinto punto del aviso de pedidos:** el aviso suma un quinto punto: los pedidos ya cobrados que se cancelen o reembolsen después devuelven sus unidades como stock sin lote, que se puede cargar como lote desde Vencimientos. El aviso queda con cinco puntos (los cuatro de arriba más este).
- ✅ **P3 (2026-11-30). Formulario de edición, ampliación de la opción A:** el aviso con enlace al detalle sale siempre que el switch esté encendido y el producto no controle hoy (no solo con stock sin lote), y en edición se ocultan «Lote inicial» y «Agregar lote» mientras el producto no controle. Sin `hasStockWithoutLots` ni cableado nuevo.
- ✅ **P4 (2026-11-30). Cantidad a cubrir (D-2 del spec):** el asistente pide solo `stock − lotes existentes` de cada variante × sucursal, no el stock entero. Para un producto sin lotes es idéntico a «suman exactamente su stock».
- 💡 El estándar (`agent-os/standards/feature-pipeline.md`, sección 4) dice que existe una base de pruebas local desde 2026-11-10, y `agent-os/test-database.md` dice lo contrario. El coordinador se lo plantea a Horacio en el punto de control del plan.
- 💡 El checkout compartido está hoy en la rama `refactor/some-fixes`. El coordinador pregunta en qué rama van los commits antes de commitear.

## 4. Requisitos

1. Una función pura valida (desfases esperados, lotes enviados): cada desfase tiene ≥ 1 lote; los lotes de cada desfase suman exactamente su stock; no hay lotes para combinaciones sin desfase; cantidades enteras ≥ 1; fechas válidas y no anteriores a hoy.
2. Una consulta de **vista previa** devuelve: los desfases del producto (con etiqueta de variante y nombre de sucursal) y el resumen de pedidos abiertos (cantidad, unidades reservadas, hasta 5 pedidos con número y estado). Solo lectura.
3. Un servicio de **activación atómica**, dentro de una transacción, con los locks en el orden estándar del proyecto (sucursales → producto → variantes → filas de stock, ordenadas): relee producto y variantes bajo lock (rechaza si el producto está borrado o ya controla vencimientos, para que un doble clic no duplique lotes); recalcula los desfases con el stock bloqueado y los compara con lo que vio el usuario (`STOCK_LOT_GAP_CHANGED`); valida con la función pura; verifica que las sucursales sigan abiertas; crea los lotes con un `createMany` **sin mover stock**; pone `tracksExpiry = true`; y se autoverifica (sin desfases al final).
4. Una **acción de servidor** con `actionWrapper`: autenticación, acceso a la tienda por subdominio con los dos permisos, chequeo de dueño con eliminación pendiente, validación con Yup, `revalidatePath` de productos y vencimientos, `revalidateStorefront` y registro de actividad al estilo de `updateProductAction`.
5. Un **asistente** con los componentes globales del proyecto (según `agent-os/refactor-log.md`), con dos pasos (aviso de pedidos si corresponde → tarjetas de lotes), una tarjeta por variante × sucursal, dividir en varios lotes, contador «asignadas X de Y», código de lote automático `LOT-AAAA-MM-DD`, «misma fecha para todas», confirmar deshabilitado hasta que todo sume, pedir confirmación para descartar si se cerró con datos cargados, y errores con el mensaje real (`translateMessageKey`).
6. Un hook común que consulta la vista previa y decide entre activar directo o abrir el asistente, usado por los tres puntos de entrada.
7. El aviso del formulario de edición (opción A) con enlace al detalle del producto.
8. Todos los textos en `messages/es.json` y `messages/en.json`.
9. Sin migraciones, sin cambios en el esquema de Prisma, sin tocar versiones de Prisma.
10. Documentación al día: notas en A10 y M9 de `agent-os/audits/sales-full-audit-2026-10-28.md`, comentarios corregidos y una fila en `agent-os/refactor-log.md`.

## 5. Preguntas abiertas
Ninguna.

## 6. Fuera de alcance
- Cambiar la regla de desactivación (`PRODUCT_HAS_ACTIVE_BATCHES`).
- Permitir activar con desfase por el camino genérico (`updateFullProductData`) sin pasar por los lotes.
- Meter el asistente dentro del formulario de edición.
- Mostrar presupuestos (`QUOTE`) en el aviso, o datos de clientes e importes.
- Corregir fechas de lotes ya creados (usa el flujo de reporte y ajuste existente).
- Cualquier cambio de Prisma o de sus versiones.

## 7. Zonas compartidas con Arturo que probablemente toca (el plan tiene que confirmarlo y listarlas)
- Todo `features/product-expiry/` y `features/products/` (no es POS ni tienda pública).
- La regla de stock (`isStockTracked`): se **usa**, no se cambia.
- Permisos de empleados: se usan `can_update_products` y `can_manage_stock`, no se cambian.
- Sin migraciones ni variables de entorno nuevas.
