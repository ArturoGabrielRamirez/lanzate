# Tests de la etapa 5a (hook común y toggle del detalle), vuelta 1

## Resultado

Todo pasa. Estado de la etapa: `lista para QA manual`. Sin hallazgos bloqueantes. Una observación menor (abajo).

## Tests escritos

| Archivo | Casos |
|---|---|
| `__tests__/features/products/product-expiry-toggle.test.tsx` (arreglado, único existente cambiado) | 5 (3 del toggle ajustados + 2 de `BatchTabEnableState` sin cambios). Ahora mockea `@/features/product-expiry/actions` (con `mockBarrelExports`), `next/navigation` (solo `useRouter`) y pasa `subdomain`. Expectativas nuevas: rechazo `productHasUntrackedStock` reintenta una vez (2 vistas previas, 2 llamadas a `updateProductAction`, 1 toast); mensaje vacío da `ACTION_FAILED` (no `loadError`); el switch se enciende después del `await` (`waitFor`). |
| `__tests__/features/product-expiry/use-expiry-activation-toggle.test.tsx` (nuevo) | 35: matriz de permisos del toggle (dueño / ambos / solo `can_update_products` / solo `can_manage_stock` / ninguno) x (sin desfases / desfases declarables / bloqueantes y `tooManyGaps` / ya controla); `tooManyGaps` con listas vacías NO activa directo (4 perfiles); el switch no se enciende a mano; cancelar lo deja apagado; confirmar enciende una vez con un solo toast y un solo refresh; rechazo del servidor dentro del asistente; cada intento pide vista previa nueva y el asistente arranca vacío; switch deshabilitado y segundo clic ignorado mientras carga; reintento una sola vez (con desfases nuevos abre el asistente, sin bucle); apagar va directo a `updateProductAction` y con error muestra el motivo real y vuelve a encender; sin conexión (vista previa rechazada, activación directa rechazada, confirmación del asistente rechazada): toast genérico, `router.refresh()`, switch apagado, no se cae a un error boundary, se puede reintentar. |
| `__tests__/features/product-expiry/use-expiry-activation.test.tsx` (nuevo) | 31 con un componente de prueba que usa el hook: orden de decisión (`tooManyGaps` antes de «sin desfases», bloqueantes antes de `alreadyTracking`, `alreadyTracking` solo refresca); `directPermission` en las dos variantes (`can_update_products` y `can_manage_stock`, activa y rechaza); errores de la vista previa (mensaje real, genérico, sin payload); reintento (una vez, sin bucle, éxito en el reintento, otros errores no reintentan); guardas de `start()` (con `isPending` y con el asistente abierto no hace nada ni pierde lo escrito); key nueva y vista previa nueva en cada apertura; el hook no repite toast, refresh ni `onActivated` al abrir el asistente; sin conexión (vista previa, activación directa y reintento rechazados; después de fallar vuelve a andar). |
| `__tests__/features/product-expiry/expiry-activation-wizard.test.tsx` (solo se agregaron casos) | +4: `activateExpiryWithLotsAction` rechazada → toast genérico, asistente abierto con lo cargado, sin `onActivated` ni refresh; `isPending` vuelve a false (campos y botones habilitados); se puede reintentar y la segunda vez cierra con toast, refresh y `onActivated`; recarga de la vista previa rechazada tras `STOCK_LOT_GAP_CHANGED` → toast genérico. Los 70 existentes siguen iguales. |

Cubre el try/catch nuevo de `use-expiry-activation-form.ts` (`confirm`) y el de `use-expiry-activation.ts` (`start`).

## Corridas (solo por ruta exacta, solo archivos con todo mockeado)

Archivos corridos con `bun test <archivo>`:

- `__tests__/features/products/product-expiry-toggle.test.tsx`: 5 pass, 0 fail (antes: 3 de 5 fallaban).
- `__tests__/features/product-expiry/use-expiry-activation-toggle.test.tsx`: 35 pass, 0 fail.
- `__tests__/features/product-expiry/use-expiry-activation.test.tsx`: 31 pass, 0 fail.
- `__tests__/features/product-expiry/expiry-activation-wizard.test.tsx`: 74 pass, 0 fail.

Total: 145 tests de unidad, todos pasan. También corrieron juntos en un solo proceso y pasaron.

- `bunx tsc --noEmit`: sin errores (desapareció el de `product-expiry-toggle.test.tsx(49)`).
- `bunx eslint` sobre los 4 archivos de test: sin avisos.

No se corrió: `bun run test` con filtros, `bun run test:db`, ningún `*.dbtest.ts` ni `*.integration.test.ts`. `TEST_DATABASE_URL` no está definida.

## dbtests

No hacen falta en esta etapa (no toca transacciones, bloqueos ni restricciones). Escritos y no corridos: ninguno.

## Hallazgos

Ninguno bloqueante.

Observación menor (no es de esta etapa, ya existía, no tiene test): `features/products/components/admin-detail/product-expiry-toggle.tsx:56-67` (apagar) y `:70-76` (guardar días de alerta) corren `updateProductAction` dentro de `startTransition(async ...)` sin `try/catch`. Sin conexión, esa acción rechazada sube al error boundary igual que pasaba con encender antes del arreglo. Apagar sin conexión puede romper la pantalla del detalle. La sección 8 del spec no lo pide para apagar; se anota por si se quiere el mismo tratamiento (toast genérico, switch de vuelta a encendido).

## Prueba manual (Horacio)

### ATENCIÓN: leer antes de tocar nada

La base de desarrollo ES la de producción. Esta prueba activa el vencimiento DE VERDAD y CREA LOTES reales. Desactivar después exige dejar los lotes en 0. Por eso:

- Usá un producto de prueba, creado a propósito, en una tienda de prueba (no en `lo-de-mauri`).
- No toques la «Remera» real, salvo el paso opcional marcado al final, y avisando del impacto.

### Preparar el producto de prueba (sin tocar productos reales)

1. Con la cuenta del dueño de la tienda de prueba, entrá a `/{locale}/admin/products` (o la ruta de productos de esa tienda) y creá el producto «TEST vencimiento» con 2 variantes (por ejemplo «Chica» y «Grande»). No lo marques como controlado por vencimiento.
2. Asegurate de que las variantes controlen stock y cargá stock en una sucursal: Chica 5 y Grande 10 (ajuste de stock desde el detalle de cada variante). Anotá los números: son los de «antes».
3. Creá además un producto «TEST sin stock» (una variante, stock 0 o sin controlar stock) para el caso (a).
4. Opcional para el caso (a2): un producto con stock ya cubierto por lotes se arma con un producto de prueba ya controlado, cuyos lotes suman el stock; si no tenés uno, sáltalo (los tests lo cubren).

### (a) Activación directa (producto sin stock, o con stock cubierto por lotes)

Ruta: detalle de «TEST sin stock». Usuario: dueño.

1. En la tarjeta de detalles, encendé «Controlar vencimiento».
2. Ver: NO se abre el asistente. Aparece el toast «Seguimiento de vencimientos activado.», el switch queda encendido y aparece la fila «Días de alerta (override)».
3. Recargá la página (F5): el switch sigue encendido.
4. Apagalo (sin lotes, tiene que dejar): switch apagado, sin error.

### (b) Producto con stock sin lotes (el caso principal)

Ruta: detalle de «TEST vencimiento». Usuario: dueño.

1. Encendé «Controlar vencimiento». Ver: el switch NO se enciende todavía; se abre el asistente con una tarjeta por variante y sucursal (Chica · sucursal: «Sin lote: 5», Grande: «Sin lote: 10»), cada una con «Asignadas 5 de 5» / «10 de 10» esperando la fecha. El botón de confirmar (Activar y crear 2 lotes) está deshabilitado.
2. Fecha pasada: en el primer lote escribí o elegí una fecha de ayer. Ver: mensaje de error y el botón sigue deshabilitado. Probá también hoy: es válida.
3. «Misma fecha para todos»: elegí una fecha futura y tocá «Aplicar». Ver: se completan solo los lotes sin fecha y el código se arma solo (LOT-AAAA-MM-DD).
4. Dividir: en la tarjeta de Grande tocá «Dividir». Ver: aparece un segundo lote con las unidades que faltan. Poné 4 en el primero y 6 en el segundo, con fechas distintas. «Asignadas 10 de 10», «completo». Probá dejar 9 y ver «faltan 1 unidad» con el botón deshabilitado, y volver a 10.
5. Quitar: con más de un lote aparece «Quitar»; probalo y volvé a dividir.
6. Descartar con datos: con algo cargado tocá «Cancelar» (y también la X). Ver: pide confirmación «descartar». Elegí «Seguir cargando»: todo sigue como estaba. Volvé a «Cancelar» → «Descartar»: se cierra, el switch queda APAGADO y no hay toast ni cambios.
7. Volvé a encender: el asistente arranca de cero (sin fechas ni lotes divididos).
8. Cargá todo bien (4 lotes en total, p. ej. Chica 1 lote, Grande 2 lotes → 3 lotes; el botón dice el número real) y tocá «Activar y crear N lotes». Ver: un solo toast «Control de vencimientos activado. Se crearon N lotes.», se cierra el asistente, el switch queda ENCENDIDO y aparece «Días de alerta».
9. Pestaña «Lotes y Vencimientos»: están los N lotes con sus fechas y códigos.
10. Stock SIN cambio: Chica 5 y Grande 10 (los mismos números de «antes»), en el detalle de cada variante y en la lista de productos.
11. Doble clic en el botón de confirmar (probalo en una segunda corrida con otro producto): se crea una sola vez.

### (c) Con pedidos abiertos del producto

Hace falta un pedido abierto con ese producto (creado desde el POS, en la tienda de prueba). Antes de encender:

1. Creá un pedido abierto (sin cerrar ni pagar del todo) con «TEST vencimiento».
2. Encendé el switch: aparece PRIMERO el aviso con los cinco puntos, el número del pedido (#00NN) y su estado de pago, sin nombre del cliente ni importes. Si hay más de 5, dice «y N pedidos más».
3. «Cancelar»: se cierra sin pasar a las tarjetas, sin pedir confirmación, switch apagado.
4. Volvé a encender → «Entendido, continuar»: aparecen las tarjetas; «Atrás» vuelve al aviso.
5. Si no tenés un caso a mano, saltalo (lo cubren los tests del asistente).

### (d) Empleado con un solo permiso

Hace falta una cuenta de empleado en la tienda de prueba. Producto con stock sin lotes.

1. Empleado con solo «editar productos» (`can_update_products`): encender el switch en un producto CON stock sin lotes → toast «No tenés permiso para activar el control de vencimientos de este producto. Si tiene stock sin lote, hacen falta los permisos de editar productos y de gestionar stock.» No se abre el asistente y el switch queda apagado. En «TEST sin stock» sí debe activar directo.
2. Empleado con solo «gestionar stock» (`can_manage_stock`): mismo mensaje en ambos productos (no puede activar directo desde el detalle).
3. Empleado con ambos permisos: igual que el dueño.
4. Si hay un producto con stock negativo, sucursal cerrada o variante archivada con stock (desfase bloqueante), cualquier empleado ve el aviso sin tarjetas (solo variante, sucursal y causa) y un único botón «Cerrar». Si no hay uno a mano, saltalo.

### (e) Sin conexión (modo avión del navegador)

1. Abrí el detalle de «TEST vencimiento» (apagado) y poné el navegador sin red (DevTools, pestaña Network, «Offline»).
2. Encendé el switch. Ver: toast genérico «No se pudo realizar la accion sobre el lote» (el texto genérico de error de vencimientos), la pantalla NO se rompe (no aparece la pantalla de error), el switch queda apagado y vuelve a poder tocarse.
3. Con red de nuevo, encendelo: se abre el asistente (o activa directo, según el producto). Cargá todo, poné Offline otra vez y confirmá. Ver: toast genérico, el asistente SIGUE abierto con todo lo cargado y el botón vuelve a habilitarse.
4. Volvé a conectar y confirmá de nuevo: se crea una sola vez (verificalo en la pestaña de lotes: sin duplicados).
5. Opcional, solo para mirar (observación del informe): con el producto ya encendido, ponelo Offline y apagá el switch. Puede romper la pantalla; avisame qué ves.

### (f) Celular

1. Abrí el detalle en un celular real o con el modo dispositivo de DevTools (ancho ~390 px).
2. Encendé el switch en «TEST vencimiento». Ver: el asistente se muestra como hoja desde abajo; si hay muchas tarjetas, el contenido tiene scroll y el pie con los botones queda visible. Los campos de fecha se pueden usar con el teclado/selector del celular.
3. Probá descartar y confirmar igual que en (b).

### (g) Dos pestañas

1. Abrí «TEST vencimiento» (apagado) en dos pestañas. En la primera encendé y confirmá el asistente.
2. En la segunda encendé el switch: la pantalla se refresca y el switch queda encendido (sin crear lotes de nuevo, sin error rojo).

### Al final: qué verificar

- Stock de cada variante idéntico al de antes (Chica 5, Grande 10).
- Lotes creados: los N lotes con las fechas que cargaste, y su suma igual al stock de cada variante.
- Switch encendido y la fila de días de alerta visible, también después de recargar.
- Ningún producto real tocado.

### Limpieza

Desactivar vencimiento exige dejar los lotes en 0 (ajustá cada lote a cero o pedí que se haga en conjunto). Si no querés complicarte, dejá los productos «TEST» como están y archivalos; no los borres con pedidos asociados.

### Opcional (no recomendado): la «Remera» real de `lo-de-mauri`

Es el caso del plan original (2 variantes, stock 5 y 10 en Sucursal Principal). Hacerlo ACTIVA el vencimiento de ese producto en producción y CREA lotes reales; revertirlo exige poner los lotes en 0. Solo si Horacio lo decide expresamente. Pasos: igual que (b), verificando al final que el stock sigue en 5 y 10.
