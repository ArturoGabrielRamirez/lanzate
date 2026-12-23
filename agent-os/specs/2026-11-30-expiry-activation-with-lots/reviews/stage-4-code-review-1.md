# Etapa 4 (asistente de lotes iniciales): revisión de código, vuelta 1

**Resultado: CON OBSERVACIONES** (1 importante: `className` reemplazables por globales; el resto, menores). La etapa queda `en revisión`.

Verificado: `bunx tsc --noEmit` sin errores fuera de `__tests__/` (preexistentes); `bunx eslint` sobre los archivos de la etapa, limpio. Tests corridos por ruta exacta: `activate-expiry-with-lots.service.test.ts` 40/40, `activation-messages.test.ts` 17/17, `utils/validate-initial-lots.test.ts` 57/57. No se corrió ningún dbtest ni integration.

## Hallazgos

### 1. importante: `className` reemplazables por componentes globales (11 de 18)

No existe un primitivo global de layout (`Stack`/`Inline`/`FormGrid`: `features/global/components/` solo tiene `layout/main-content.tsx`), así que los `div` de layout puro se aceptan (hay precedente: `delete-branch-dialog.tsx:233`, `declare-untracked-stock-dialog.tsx:104`, `order-stock-alert.tsx:26`). Lo que sí tiene global es el **aviso con caja + ícono**: `Item variant=... icon iconVariant description` (como `delete-branch-dialog.tsx:236`, sin `className`) o `ListBanner` (`features/global/components/list-banner/list-banner.tsx`: `BaseSurface` + ícono + `Text`, con `role="status"` puesto; el nombre dice «arriba de una lista», pero el componente es genérico y ya lo usa `expiry-reports-batch-banner.tsx`). El catálogo (`refactor-log.md`, fila «Un aviso corto con caja») describe el patrón `BaseSurface` + ícono a mano, y por eso el implementador lo siguió, pero esa receta obliga a `flex items-start gap-2` + clases de ícono; con `Item`/`ListBanner` no hace falta ninguna.

| archivo:línea | className | ¿reemplazable? | con qué / justificación |
|---|---|---|---|
| `expiry-activation-wizard.tsx:55` | `flex flex-col gap-4 pb-2` | No (se acepta) | `DialogBody` en escritorio es `display: contents` (`dialog.tsx:217`): hace falta un contenedor para el `gap`. Sin primitivo global; mismo patrón que `declare-untracked-stock-dialog.tsx:104` |
| `expiry-activation-wizard.tsx:71` | `flex items-start gap-2` (en `BaseSurface variant="info"`) | **Sí** | `<Item variant="info" rounded="md" padding="sm" icon={<Info />} iconVariant="info" role="status" description={t('gapChangedNotice')} />` (o `ListBanner variant="info" message=...`) |
| `expiry-activation-wizard.tsx:72` | `mt-0.5 size-4 shrink-0 text-info-text` (ícono) | **Sí** | Lo resuelve `Item` (`iconVariant="info"`) o `ListBanner` (ícono propio) |
| `expiry-activation-wizard.tsx:79` | `grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_auto]` | No (se acepta) | Campo + botón alineado al borde del campo; no hay `FormGrid` ni fila de campos global. Es layout del formulario |
| `expiry-activation-blocked-step.tsx:20` (contenedor) | `flex flex-col gap-2` | **Sí** | Devolver un fragmento: ya está dentro del contenedor `gap-4` del asistente (`wizard.tsx:55`) |
| `expiry-activation-blocked-step.tsx:22-23` (aviso `tooManyGaps`) | `flex items-start gap-2` y `mt-0.5 size-4 shrink-0 text-warning-text` | **Sí** | `<Item variant="warning" rounded="md" padding="sm" icon={<AlertTriangle />} iconVariant="warning" role="status" description={t('tooManyGaps')} />` |
| `expiry-activation-blocked-step.tsx:36, 38, 39` (un aviso por desfase) | `flex items-start gap-2`, ícono `mt-0.5 size-4 shrink-0 text-warning-text`, `flex flex-col gap-1` | **Sí** | `Item variant="warning"` con `label={describeGapTarget(gap)}` y `description={...causa + blockedAdjustStock}`. Ojo: el `label` de `Item` es `truncate w-[90%]` (`item-variants.ts:itemLabelVariants`); si `describeGapTarget` puede ser largo (variante con varios atributos + sucursal), poner el destino al principio de `description` en vez de en `label`, o usar `descriptionClassName="whitespace-normal overflow-visible"` (documentado en el catálogo) |
| `expiry-activation-orders-step.tsx:27` | `flex flex-col gap-3` (en `BaseSurface`) | **Sí (parcial)** | Reestructurar: el encabezado (cantidad de pedidos + unidades reservadas) pasa a `Item variant="warning"` con `label={ordersDescription}` y `description={ordersReserved}`; las filas y los cinco puntos quedan fuera de la caja, como `Text` sueltos, espaciados por el `gap-4` del contenedor del asistente |
| `expiry-activation-orders-step.tsx:28-29` | `flex items-start gap-2` y ícono `mt-0.5 size-4 shrink-0 text-warning-text` | **Sí** | Lo resuelve el `Item` del encabezado |
| `expiry-activation-orders-step.tsx:41` | `flex flex-col gap-1.5` (lista de filas) | No (se acepta) | Lista corta de dos elementos por fila; sin primitivo. Si el implementador prefiere, cada fila puede ser un `Item size="sm"` con `label="#0012"` y `suffix={<StatusBadge/>}`, pero agrega un borde por pedido y es peor visualmente: se acepta el `flex` |
| `expiry-activation-orders-step.tsx:43` | `flex items-center gap-2` (fila `#0012` + badge) | No (se acepta) | Mismo motivo |
| `expiry-activation-orders-step.tsx:59` | `flex list-disc flex-col gap-1 pl-5` (`Text as="ul"`) | No (se acepta) | No hay lista global en el admin (`StorefrontList` es solo de la tienda pública); mismo patrón en `order-stock-alert.tsx:26`, `offline-sale-alert.tsx:56` |
| `expiry-activation-gap-card.tsx:57` | `flex flex-col gap-4` (en `BaseCardContent`) | No (se acepta) | `BaseCardContent` no tiene opción de `gap`; `BaseCard columnGap` solo separa encabezado y contenido |
| `expiry-activation-gap-card.tsx:59` | `grid grid-cols-1 items-end gap-3 sm:grid-cols-[7rem_1fr_1fr_auto]` | No (se acepta) | Columnas de la fila de un lote (cantidad angosta, fecha, código, quitar); sin equivalente global |

Resumen: 18 `className`, 11 reemplazables (todos son el aviso con caja + ícono y su contenedor), 7 aceptados con justificación. Lo que tiene que cambiar el implementador: usar `Item` (o `ListBanner`) en los cuatro avisos (`gapChangedNotice`, `tooManyGaps`, uno por `blockingGap`, encabezado de pedidos) y quitar el contenedor `flex` del `blocked-step`. Los textos pasan de `Text tone="warning"` a la descripción del `Item` (color apagado del global): es lo mismo que ya hace `delete-branch-dialog.tsx`.

Complemento para el coordinador (no es del implementador): la receta del catálogo «Un aviso corto con caja» lleva a escribir esos `className`; conviene que `refactor-log.md` mencione que `Item`/`ListBanner` ya resuelven ese aviso sin `className`. No lo toqué (no es de esta etapa).

### 2. menor: el asistente conserva el estado de la vez anterior hasta que se abre de nuevo

`use-expiry-activation-form.ts:69-83`: el reinicio al abrir corre en un `useEffect` sobre `open`, o sea **después** del primer render con `open = true`: por un cuadro se pueden ver las tarjetas y los datos de la apertura anterior (por ejemplo, tras descartar). Además, `preview` cambia en el padre solo se toma al abrir (queda en `latestPreview`). Propuesta: el hook de la 5a monta el asistente con un `key` distinto en cada `start()` (o renderiza `{preview && <Wizard key={n} />}`). **Ya lo dejé escrito** en spec 6.2 y en `tasks.md` 5a. No requiere cambio en esta etapa; el tester puede cubrir «reabrir reinicia» con `rerender` y `open` en falso y verdadero.

### 3. menor: «Ajustá el stock» no resuelve tres de las cinco causas (decisión: se acepta, con pregunta)

`blocked-step.tsx` agrega `blockedAdjustStock` a todas las causas, como pide el spec 6.1 y el plan. Pero `adjustInventoryService` (`features/products/services/adjust-inventory.service.ts`) rechaza `VARIANT_ARCHIVED` y `STOCK_NOT_TRACKED`, y `adjustInventoryData` toma `lockOpenBranchForStockData` (sucursal cerrada → `BRANCH_NOT_FOUND`). O sea: para `BRANCH_CLOSED`, `VARIANT_ARCHIVED` e `INVENTORY_NOT_TRACKED` el remate manda a una acción que falla. El texto de `INVENTORY_NOT_TRACKED` también dice «ajustá el stock». Se acepta como pide el spec porque en producción hay 0 casos (etapa 0: variantes sin control con stock, 0; stock negativo, 0; lotes > stock, 0) y no es un callejón nuevo (el guard de hoy los cuenta igual). Queda anotado en spec y en la pregunta 1.

### 4. menor: texto «desde Vencimientos» frente al nombre actual «Lotes»

`ordersPoint5` (es: «podés cargarlo como lote desde Vencimientos», en: «from Expiry») usa el nombre viejo de la sección; el sidebar y el título de la página dicen «Lotes» / «Batches» (`messages/es.json` 2680, 2778, 8176; `refactor-log.md` fila «Vencimientos pasa a llamarse Lotes»). Es el texto que decidió Horacio (P2), pero el nombre ya cambió. Propuesta: «desde Lotes» / «from Batches». Pregunta 2.

### 5. menor: accesibilidad y detalles de UX

- `expiry-activation-gap-card.tsx:~32-37`: el contador «Asignadas X de Y · faltan N unidades» cambia al tipear pero no se anuncia (sin `aria-live`). Propuesta: `aria-live="polite"` en ese `Text` (acepta atributos) o `role="status"`.
- Los avisos usan `role="status"` (bien) pero un `role="status"` por cada `blockingGap` puede ser ruidoso con muchos; aceptable.
- Las etiquetas «Unidades», «Fecha de vencimiento», «Código de lote» y el botón «Quitar» se repiten idénticos en cada fila y tarjeta, sin contexto de la variante para un lector de pantalla. Propuesta (opcional): sumar el destino al `aria-label` del botón «Quitar».
- `wizard.tsx:80-92`: «Misma fecha para todas» con una fecha pasada deja el botón deshabilitado sin decir por qué (el campo tiene `min` pero no mensaje). Menor.
- Bien: foco y cierre por Esc los maneja `Dialog`; `ActionButton action="confirm"` con texto «Activar y crear N lotes»; el botón y los campos se deshabilitan mientras envía.

### 6. menor: pruebas pendientes para el tester

- `__tests__/features/product-expiry/activate-expiry-with-lots.service.test.ts:~492`: el nombre del test dice «message not pinned: today a generic ACTION_FAILED», ya desactualizado. Ahora el error es `INITIAL_LOTS_TOO_MANY_PER_GAP` (`BatchStockError` con `{ max: 50 }`): pasarlo a `toBe(...)` y comprobar `messageValues`.
- `__tests__/features/product-expiry/utils/validate-initial-lots.test.ts` no tiene un caso `TOO_MANY_LOTS` (ni 50 lotes en el límite ok, ni 51 → error con `max`).
- Test de componente del asistente según `tasks.md` etapa 4, y test del util `auto-batch-code` y de `expiry-activation-drafts` (puro: `buildActivationDrafts` con y sin `previous`, `draftsHaveData`).
- El diálogo «Cargar como lote» no tiene test propio (no existe `declare-untracked-stock-dialog*` en `__tests__`); el cambio es mecánico (ver punto 7).

## Lo que se verificó sin hallazgos

**Interfaz.** Sin `<button>`, `<input>`, `<p>`, `<select>`, `<table>` ni `<textarea>` nativos (grep en los cuatro componentes). `Dialog responsive="drawer-mobile"` (`wizard.tsx:47`). `ConfirmDialog` dentro de `DialogContent` (`wizard.tsx:141-151`, Vaul anidado). Botones: `CancelButton`/`ActionButton` (`close`, `next`, `back`, `confirm` con `label` e `isLoading`) y `Button` para «Misma fecha», «Dividir» y «Quitar» (`icon-xs` con `aria-label` y `tooltip`). `StatusBadge` + `ORDER_PAYMENT_STATUS_TONE` (con `ORDER_STATUS_FALLBACK_TONE`) importados de `features/sales/constants/order-status-tone.constants.ts`, que no se modificó (`git status features/sales`: limpio). Estados de pago de `orders.paymentStatus` (existen las cinco claves de `OrderPaymentStatus` en es y en). Sin clientes ni importes. Cinco puntos del aviso presentes (`ORDERS_POINT_KEYS`, es y en). Todo el texto sale de `next-intl`; solo hay `#` y `·` literales.

**Textos es/en.** 47 claves `store.productExpiry.activation.*` en cada idioma, mismas claves, ICU válido (plurales con `#`, `{assigned}/{total}`, `{stock}/{lots}`, `{count}`). `noPermission` **no** existe (es de la 5a). Las claves fuera del spec (`blockedDescription`, `ordersIntro`, `complete`, `lotsIncomplete`, `exceeded`, `discardKeep`, `gapsClearedNotice`, `stepOrders`, `stepLots`) se usan todas; ninguna clave usada falta; ninguna sin usar (comprobado clave por clave con grep contra los cuatro componentes y el hook; `blockedCause.*` por clave dinámica, las cinco existen). El mensaje de «Ajustar stock» no dice «Igualar a los lotes» (`blockedAdjustStock`, `initialLotsGapNotDeclarable`). `errors.productExpiry.initialLotsTooManyPerGap` con `{max}` en ambos.

**Lógica del hook** (`use-expiry-activation-form.ts`, `expiry-activation-drafts.ts`):
- Confirmar solo si `validateInitialLots(preview.gaps, lots, preview.today).ok` (misma función que el servidor; `today` lo manda el servidor, día de Argentina); doble clic: `canConfirm` incluye `!isPending` y el servidor serializa con `PRODUCT_ALREADY_TRACKING_EXPIRY`, que además cierra y refresca.
- Cerrar mientras envía: `requestOpenChange` ignora el cierre con `isPending`; Cancelar queda deshabilitado en el paso de lotes.
- Dividir pre-llena con `expected − assigned`; con todo asignado (o pasado) crea el lote con cantidad vacía: aceptado (no hay con qué pre-llenar; no se puede confirmar hasta completar) y anotado en el spec. Quitar nunca deja menos de uno (botón oculto con un solo lote y chequeo en `removeLot`). «Misma fecha para todas» copia solo a los lotes sin fecha y actualiza el código automático. Contador «Asignadas X de Y» y estado por tarjeta con `isComplete` (validación de esa tarjeta sola).
- Descartar: `hasData` (más de un lote, fecha, código tipeado o cantidad distinta) abre `ConfirmDialog`; sin datos cierra directo; en modo aviso nunca pide confirmación.
- Errores: `translateMessageKey` con `messageValues` (cubre `SUM_MISMATCH` y `TOO_MANY_LOTS`). `STOCK_LOT_GAP_CHANGED`: recarga con `getExpiryActivationPreviewAction`, conserva lotes si la suma sigue coincidiendo (si no, deja el primero con la cantidad nueva), muestra el aviso; si la recarga ya no trae desfases ni bloqueos, avisa y cierra (desvío anotado en el spec).
- Éxito: toast, `onActivated?.()`, cierre y `router.refresh()`. **El spec 6.2 y `tasks.md` 5a no decían que el éxito lo hace el asistente** (decía «Al terminar bien: toast.success, router.refresh()» para el hook): agregado en los dos.
- Fuga de estado entre aperturas: hay reinicio al abrir (hallazgo 2, menor). Los IDs de lotes salen de un contador de módulo; solo son claves de React, no hay desajuste de hidratación.

**Desvío «sin `useForm`/`Form` global»: aceptable.** La lista de lotes por tarjeta es dinámica, se valida entera con una función pura compartida con el servidor, los campos globales (`NumberField` en modo controlado con `controlledOnChange`, `InputField` con `value`/`onChange` y `errorMessage`) lo soportan, y no hay envío de formulario. `useForm` solo duplicaría el estado. Anotado en spec («Lo que cambió al implementar», etapa 4) y en `tasks.md`.

**Cambios menores de la etapa.**
- (a) Tope de 50 lotes: `validateInitialLots` ahora devuelve `TOO_MANY_LOTS` (después de los chequeos por lote y antes de la suma, dentro del bucle por desfase); el servicio lo traduce a `BatchStockError` con `{ max }` y borra su conteo propio. Orden del resto sin cambios; se quitó el import de la constante del servicio. `variantBranchKey` sigue usándose en el servicio (tsc limpio). 40/40 tests del servicio y 17/17 de mensajes en verde (la entrada `TOO_MANY_LOTS` en `activation-messages.test.ts` es coherente con el mapa `satisfies Record<...>`).
- (b) Texto de `initialLotsGapNotDeclarable`: ahora incluye «la variante no controla stock»; no dice «Igualar a los lotes». Correcto.
- (c) `auto-batch-code.ts`: `autoBatchCodeFromDate` es idéntico a la función local original (`dateStr ? 'LOT-' + dateStr : ''`); `declare-untracked-stock-dialog.tsx` solo cambia los dos usos del nombre (`git diff`: sin cambio de comportamiento).

**Convenciones.** Imports con `@/`; archivos en kebab-case; tipos en `types/` e índice; `'use client'` en los componentes y el hook; sin Prisma en componentes, hook ni utils; de `features/sales` solo se importa la constante de tono (componente) y `variantBranchKey` (util puro, ya usado por el resto de `product-expiry`); sin colores a mano. Calidad: no se duplicó lógica (reusa `describeGapTarget`, `computeDeclarableAmount`, `validateInitialLots`, `variantBranchKey`).

**Documentación.** `tasks.md`: las 8 casillas de la etapa verificadas y marcadas; `Estado: en revisión` (no cambia por haber un importante); corregida la línea del hook (decía `useForm`) y agregada la tarea de 5a sobre quién hace el éxito. `spec.md`: 6.1 (desvío de `useForm`), 6.2 (éxito del asistente, `key` por apertura) y sección «Lo que cambió al implementar» → «Etapa 4» (siete diferencias). `refactor-log.md`: **no se agrega fila**: esta etapa no es una rama de refactor (la regla es «al mergear una rama de refactor») y los componentes del asistente son de la feature, no globales ni reemplazan a ninguno. Se evaluó listarlos en el catálogo y no corresponde. Búsqueda en `agent-os/audits/*.md` y `docs/*.md` de notas que esta etapa cierre: ninguna (el cierre de documentación es la etapa 6).

## Preguntas para el usuario

1. **Remate de los avisos bloqueantes.** Para sucursal cerrada, variante archivada y variante sin control de stock, «Ajustá el stock» no funciona (el ajuste se rechaza en esos tres casos). Opciones: (a) dejarlo como está (en producción hay 0 casos; es lo que pide el spec); (b) texto por causa: sucursal cerrada → «Reabrí la sucursal…», archivada → «Restaurá la variante…», sin control de stock → «Volvé a activar el control de stock de la variante…», y «Ajustar stock» solo para stock ≤ 0 y lotes > stock. **Recomendación: (a) ahora, (b) si aparece un caso real**; no frena la etapa.
2. **Nombre de la sección en el aviso de pedidos.** «Desde Vencimientos» (texto decidido en P2) frente a «Lotes» (el nombre actual en el menú). Opciones: (a) dejar «Vencimientos»; (b) «Lotes» / «Batches». **Recomendación: (b)**, para que coincida con el menú.

## Archivos tocados

- `agent-os/specs/2026-11-30-expiry-activation-with-lots/spec.md` (6.1, 6.2, «Lo que cambió al implementar» → etapa 4)
- `agent-os/specs/2026-11-30-expiry-activation-with-lots/tasks.md` (línea del hook de la etapa 4; tarea nueva en 5a)
- `agent-os/specs/2026-11-30-expiry-activation-with-lots/reviews/stage-4-code-review-1.md` (este informe)
- Código de la app: no se tocó.
