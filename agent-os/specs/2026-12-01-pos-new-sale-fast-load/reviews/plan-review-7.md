# Revisión del plan, vuelta 7 (acotada a las etapas 9a y 9b y a «Cambios por revisión 8»)

**Resultado:** CON OBSERVACIONES. Sin bloqueantes ni importantes. El bloqueante de la vuelta 6 está resuelto de verdad. Los siete hallazgos que siguen son menores y no frenan la aprobación; se pasan al implementador como notas de la etapa.

## Estado de los hallazgos de plan-review-6
| Hallazgo | Estado |
|---|---|
| 1 bloqueante: el re-precio de `handleCheckout` deshacía la reconciliación | Resuelto: hook `use-reconcile-payment-rows.ts`, con efecto idempotente que depende también de `values.payments` (spec 4.7 punto 4) |
| 2 importante: clave «tienda nueva : sucursal vieja» | Resuelto: la clave exige `storeData` ready, misma tienda y la sucursal dentro de `storeData.branches` |
| 3 importante: `loading` sin pedido en vuelo trabado | Resuelto: `requestIfMissing`; `inFlightRef` se limpia en cada respuesta |
| 4 menor: acciones sin llamadores y comentario viejo | Resuelto: comentario en la tarea de 9a, limpieza anotada en la sección 12 |
| 5 importante: D20 contra Q11 (i) | Resuelto: Q16 decidida por Horacio |
| 6 menor: edad de ajustes y número | Resuelto: `ensureFresh` pide los tres datos cuando lanza un pedido |
| 7 menor: `useRef(Date.now())` y `branchId` sin uso | Resuelto |
| 8 importante: lo delicado sin test | Resuelto: el hook se prueba con el `PosCheckoutProvider` real junto con `useDepositPrefill` |

**Simulación del bloqueante con el código real** (`handleCheckout` abre con una fila CASH, el re-precio escribe las filas capturadas y la lista precargada dice que CASH está apagado): el diálogo monta y reconcilia a otro medio; llega el `.then` del re-precio y escribe `[CASH]`; `setValues` reemplaza arrays, `rows` cambia y el efecto corre otra vez y vuelve a corregir; con las filas ya ofrecidas devuelve `null` y termina. No hay lazo. No hay pelea con `useDepositPrefill`: la reconciliación nunca toca montos, solo el medio, y es idempotente. El caso residual D24 (lista nueva y cambio de total en el mismo render pierden la re-propuesta de la seña de ese cambio) es aceptable y está documentado.

## Verificaciones
- **Sección `paymentMethods` de `getPosStoreDataAction` (D25):** respeta las reglas de la etapa 1 (`POS_STORE_SECTION_KEYS` no cambia; el arranque nunca pide la parte nueva; `Promise.allSettled` por parte); el Yup con `.when('sections', …)` se probó con la versión instalada (sin `sections` no exige `branchId`, con `['paymentMethods']` sí); mismo control de acceso `can_create_orders`; la sucursal se verifica contra la tienda y no archivada antes de leer. Los cinco fixtures de la sección 5 son exactamente los que se rompen.
- **`refreshCheckoutData`:** no pisa `branches` ni `shiftSeed` y no pone el turno en `pending`.
- **D26 (`ensureFresh` en `handleCheckout`):** confirmado con Grep que `openDialog` solo se llama en `pos-page-content.tsx:276` y en `onOpenChange(true)` del diálogo, que no tiene botón disparador; el botón y el atajo `C` pasan por `handleCheckout`. **D27:** `Button` esparce `...props` al DOM, así que `onPointerEnter` y `onFocus` llegan.
- **Clave tienda:sucursal y `usePosSelectionSync`:** en el arranque no hay clave hasta que el sync elige sucursal; con la tienda nueva `ready` y la sucursal vieja, la clave es `null` hasta que el sync elige la buena.
- **Partición:** 9a = 7 archivos (2 nuevos y 5 tocados); 9b = 15 (7 nuevos y 8 tocados); 12 a 12,5 días en total. La 9a se puede mergear sola sin peligro. Dependencias y orden de merge coherentes.
- **Zonas ajenas:** ninguna. Q14, Q15 y Q16 aplicadas.
- **Si el pedido único falla entero:** los ajustes y el número del arranque se conservan. **Si la tienda cambia mientras vuela:** se descarta por `storeDataRef`, `requestRef` y marcas de sección.

## Hallazgos (todos menores)
1. **Contrato de `reloadSections`** (`pos-startup-context.tsx:171-193`): hoy sale con `return` sin valor en tres guardas y no distingue `hasError` de un rechazo. La tarea de `tasks.md` debe decir que las guardas descartan solo `commitStoreData` y no el valor devuelto, para que `refreshCheckoutData` distinga `offline` de `error`.
2. **Re-render de más en cada precarga:** `reloadSections` marca con `sectionSeqRef` todas las secciones pedidas, incluida `paymentMethods` (cuyo `apply` no escribe), y con `withCheckoutData=false` igual commitea un objeto nuevo. Propuesta: marcar solo `checkoutSettings` y `nextSaleNumber`, y con `withCheckoutData=false` devolver `prev` (misma referencia).
3. **Respuesta tardía de otra clave (A→B→A):** puede publicarse con `requestId` vigente y dejar la clave B en `loading`. Propuesta: el paso 5 de `load` también descarta si la clave de esa respuesta (`inFlightRef.key`) no es la vigente en `keyRef`.
4. **Texto contradictorio sobre la tienda en `error`** (spec 4.7 y 8.1): con la tienda en `error` nunca hay clave. Borrar esas dos frases y dejar solo «parte del arranque que falló».
5. **Desviación de la letra del requisito 14** («leyendo `paymentsRef`»): el plan lo reemplaza por la dependencia de `values.payments` (D22). Cumple el objetivo mejor que el ref. **Hay que contárselo a Horacio de pasada; no es una pregunta de producto.**
6. **Parpadeo de la fila al abrir:** entre el montaje y el `.then` del re-precio la fila puede verse con CASH, luego con el medio nuevo, de nuevo con CASH y por último con el medio correcto (cosmético, un par de cuadros). Anotarlo en la prueba manual 9 como «puede parpadear una vez; no es un error».
7. **Nombres y tests:** el spec 4.7 dice `PosPageContentBody`, pero `handleCheckout` y el footer viven en `PosPageContentInner` (el proveedor está arriba de los dos, así que funciona); y `reloadSections` hoy pasa `{ storeId, sections }`: agregar la clave `branchId` solo cuando esté definida, para no romper aserciones estrictas de los tests existentes.

## Preguntas para el usuario
Ninguna de producto.
