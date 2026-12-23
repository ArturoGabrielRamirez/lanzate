# Tests de la etapa 5a, vuelta 2 (catch de apagar y de guardar días de alerta)

## Resultado

Todo pasa. Estado de la etapa: `lista para QA manual`. Sin hallazgos bloqueantes.

## Tests escritos (solo se agregaron casos; los 35 existentes no se tocaron)

Archivo: `__tests__/features/product-expiry/use-expiry-activation-toggle.test.tsx` (ahora 39 casos), bloque nuevo «turning off and saving alert days without connection»:

1. Apagar con `updateProductAction` rechazada: el switch vuelve a quedar encendido, UN solo toast `ACTION_FAILED`, una llamada a `router.refresh`, no se pide vista previa, la pantalla no cae (sin error boundary).
2. Apagar con `hasError` y mensaje (`productHasActiveBatches`): un solo toast con el motivo real (no el genérico), sin `router.refresh` (regresión: no hay doble toast), switch encendido.
3. Guardar días de alerta con la acción rechazada (se escribe 12 y se sale del campo): toast genérico, `router.refresh`, el componente no cae, switch sigue encendido.
4. Servidor apagó pero se perdió la respuesta: tras el rechazo y el refresh el switch está encendido; al re-renderizar con `initialTracksExpiry={false}` queda apagado.

Mocks: los mismos del archivo (acciones, `sonner`, `next/navigation` solo `useRouter`). Nada llega a la base.

## Corridas

Archivos corridos, por ruta exacta con `bun test`:

- `__tests__/features/product-expiry/use-expiry-activation-toggle.test.tsx`: 39 pass, 0 fail.
- `__tests__/features/products/product-expiry-toggle.test.tsx`: 5 pass, 0 fail.

- `bunx tsc --noEmit`: sin errores.
- `bunx eslint` sobre el test tocado: sin avisos.

No corrido: filtros amplios, `bun run test:db`, ningún `*.dbtest.ts` ni `*.integration.test.ts`.

## dbtests

Escritos y no corridos: ninguno.

## Hallazgos

Ninguno bloqueante. Se confirman las dos observaciones menores de la revisión de código 3 (no son de tests):
- `product-expiry-toggle.tsx:85-89`: el catch de guardar días de alerta no revierte `alertDays`.
- `product-expiry-toggle.tsx:82`: el resultado de `updateProductAction` al guardar días de alerta se ignora (un `hasError` queda silencioso).

## Prueba manual con la «Remera» real

Recordatorio: esta prueba ACTIVA el vencimiento de verdad en producción y CREA 3 lotes reales; la confirmación solo se puede hacer UNA vez, por eso el orden es obligatorio. Si algo sale mal, no toques nada más y avisá.

Ruta: `/es/stores/lo-de-mauri/products/cmwwa8ojc000whoj62uzde4l6`
Usuario: dueño de la tienda.
Datos de partida: 2 variantes en «Sucursal Principal»: SKU-4526E938 con stock 5 y SKU-DDECA312 con stock 10; 0 lotes; sin pedidos ni reservas. Anotá el stock de antes: 5 y 10.

No se pueden probar con la remera (no tiene pedidos abiertos ni hay un empleado a mano): el aviso de pedidos abiertos, el empleado con un solo permiso, la activación directa y las dos pestañas. Quedan cubiertos por tests.

### Parte 1: todo lo que NO guarda nada (hacelo primero)

1. Abrí la ruta. En la tarjeta de detalles, el switch «Controlar vencimiento» está apagado y NO aparece la fila «Días de alerta (override)».
2. Encendé el switch. Ver: se abre el asistente «Activar el control de vencimientos» (NO aparece el rechazo viejo «En alguna sucursal, el stock de este producto no coincide con sus lotes…»). No hay paso de pedidos (no hay pedidos abiertos). El switch de atrás sigue APAGADO, sin toast.
3. Ver dos tarjetas, una por variante (SKU-4526E938 y SKU-DDECA312), con «Sin lote: 5» y «Sin lote: 10». El botón «Activar y crear 2 lotes» está deshabilitado.
4. Fecha pasada: en «Fecha de vencimiento» del primer lote poné una fecha de ayer. Ver un error de fecha y el botón sigue deshabilitado. Poné la de hoy: es válida (sin error).
5. «Misma fecha para todas»: poné una fecha pasada y tocá «Aplicar a los lotes sin fecha». Ver «Esa fecha ya pasó: elegí una desde hoy.» y no se completa nada. Poné una fecha futura y aplicá: se completan solo los lotes sin fecha.
6. Código automático: con la fecha cargada, el «Código de lote» (opcional) se arma solo con el formato LOT-AAAA-MM-DD.
7. «Dividir en otro lote» en la tarjeta de SKU-DDECA312: aparece un segundo lote con las unidades que faltan. El botón pasa a «Activar y crear 3 lotes» cuando todos tienen fecha. «Quitar» elimina el lote extra; volvé a dividir.
8. «Asignadas X de Y»: en SKU-DDECA312 dejá 9 de 10. Ver «Asignadas 9 de 10», «faltan 1 unidad» y el botón deshabilitado. Volvé a 10: «completo».
9. Descartar con datos: con algo cargado tocá «Cancelar» (y también la X). Ver «¿Descartar los lotes cargados?» con «Seguir cargando» y «Descartar». «Seguir cargando»: todo sigue igual. Otra vez «Cancelar» y «Descartar»: se cierra, el switch queda APAGADO, sin toast.
10. Reabrir: encendé de nuevo. El asistente arranca de cero (sin fechas ni lotes divididos).
11. Celular (modo dispositivo de DevTools, ~390 px, o un celular real): el asistente es una hoja desde abajo, el contenido tiene scroll y el pie con los botones queda visible. Los campos de fecha se pueden usar. Cerrá con descartar si cargaste algo.
12. Sin conexión, antes de abrir: cerrá el asistente, DevTools, Network, «Offline». Encendé el switch. Ver el toast «No se pudo realizar la accion sobre el lote», el switch apagado y tocable, y la pantalla NO se rompe (sin pantalla de error).
13. Sin conexión, con el asistente cargado: con red, encendé el switch y cargá fechas válidas (cualquiera). Poné «Offline» y tocá «Activar y crear N lotes». Ver el mismo toast genérico, el asistente SIGUE abierto con todo lo cargado y el botón vuelve a habilitarse. NO vuelvas a conectar y confirmes todavía: cerrá con «Cancelar» y «Descartar» (quedan los lotes sin crear, switch apagado). Volvé a poner la red.

Apagar sin conexión no aplica todavía: el producto aún no controla vencimientos.

### Parte 2: la confirmación real (una sola vez, con red)

1. Encendé el switch. En SKU-4526E938 cargá 1 lote de 5 unidades con una fecha futura. En SKU-DDECA312 tocá «Dividir en otro lote» y cargá 2 lotes de 4 y 6 unidades con fechas futuras distintas. Ver «Asignadas 5 de 5» y «Asignadas 10 de 10», «completo».
2. Tocá «Activar y crear 3 lotes» UNA sola vez.
3. Ver: UN solo aviso de éxito «Control de vencimientos activado. Se crearon 3 lotes.»; el asistente se cierra; el switch queda ENCENDIDO y aparece la fila «Días de alerta (override)».
4. Pestaña «Lotes y Vencimientos»: están los 3 lotes con sus fechas y códigos.
5. Stock SIN cambio: SKU-4526E938 = 5 y SKU-DDECA312 = 10, en el detalle de cada variante y en la lista de productos. Recargá (F5): el switch sigue encendido.

### Parte 3: opcional, ya con lotes

1. Con red, apagá el switch. Debe rechazarse con el texto «No se puede desactivar: el producto tiene lotes con stock activo. Agotalos o ajustalos a cero desde Vencimientos antes de desactivar el control de vencimientos.» y el switch vuelve a quedar ENCENDIDO. Un solo aviso.
2. Poné «Offline» y apagá el switch. Ver el toast «No se pudo realizar la accion sobre el lote», el switch encendido y la pantalla sin romperse. Volvé a poner la red.
3. Opcional: con Offline, cambiá «Días de alerta (override)» y salí del campo: toast genérico, sin romper la pantalla (puede quedar mostrando el valor no guardado: observación menor conocida). Con red, recargá para ver el valor real.

### Cómo queda el producto y qué hacer si algo sale mal

Queda con el control de vencimiento ENCENDIDO y 3 lotes reales (5 unidades en SKU-4526E938; 4 y 6 en SKU-DDECA312), con el stock sin cambio (5 y 10). Revertirlo exige dejar los lotes en 0, así que no se apaga desde el switch. Si algo sale mal (aviso inesperado, pantalla de error, stock distinto de 5 y 10, lotes duplicados o de más): no toques nada más (no repitas la confirmación ni ajustes lotes) y avisá con una captura de la pantalla y la hora.
