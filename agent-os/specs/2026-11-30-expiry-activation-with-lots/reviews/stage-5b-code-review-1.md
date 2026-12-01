# Etapa 5b: revisión de código, vuelta 1

## Resultado

LISTO. Sin bloqueantes ni importantes. La 5b pasa a `en tests`.

Comprobaciones: `bunx tsc --noEmit` sin errores fuera de `__tests__/`; `bunx eslint` de los 6 archivos de código: solo 2 errores `react-hooks` en `options-variants-step.tsx` (265 y 280, "variable antes de declararse"), en código que esta etapa no tocó. Sin tests de DB.

## Verificación

1. Crear producto no cambia: `expiryPendingActivation = isEditing && !basicInfo.tracksExpiry` es falso siempre que `isEditing` es falso; las 6 condiciones nuevas quedan con el valor anterior.
2. Fila de Vencimientos: `directPermission: 'can_manage_stock'` y `activateDirect` conserva la acción de antes, así que quien solo tiene `can_manage_stock` sigue activando (el hook usa `canDeclareLots`). Error por `showError` del hook con `messageValues`.
3. Pestaña Lotes: `can_update_products` con `canActivateDirect`; `subdomain` llega por `ProductAdminDetailContent` -> tabs -> `BatchTabEnableState`. Los tres puntos de entrada usan el hook de la 5a.
4. Enlace del aviso: `/${locale}/stores/${subdomain}/products/${productId}?tab=batches` con las constantes `PRODUCT_DETAIL_TAB_PARAM`/`PRODUCT_DETAIL_TABS.BATCHES`; `locale` y `subdomain` salen de `useParams` (ya existían en el paso), la pestaña lee `tab` con nuqs. Se muestra solo con `productId`. Misma forma que el enlace de variantes de `:1101`.
5. Guardado de edición: no cambió el armado de `updateInput` ni el envío; `basicInfo.tracksExpiry` no se modifica con el switch (el servidor lo sigue ignorando como "defensa en profundidad"). `showBatchSection` en falso solo evita crear un lote que el servidor no aceptaría. Con el switch encendido sin controlar, `simpleBatchValid`/`allBatched` dejan avanzar sin lote, que es lo que corresponde porque no se guarda nada.
6. UI: `BaseSurface variant="warning" padding="sm"` y `Text tone="warning"` globales, como pide 6.3. Textos es/en en `optionsVariants`, junto a `expiryManageLink`. Imports con `@/`.

## Hallazgos

- Menor, `options-variants-step.tsx:1461,1473-1474`: con el switch encendido en un producto sin controlar, el stock sigue bloqueado y con tooltip `stockExpiryManagedTooltip` (usan `tracksExpiry`), aunque nada del switch se guarda. Propuesta: usar `tracksExpiry && !expiryPendingActivation` ahí y en `:1462`, `:1478`, `:965`. No bloquea.
- Menor, `options-variants-step.tsx:2149-2162`: `className` de layout (`flex flex-col gap-1 min-w-0`) y del `Link` nativo; mismo patrón que los enlaces vecinos del archivo. Si hay un global de enlace, usarlo.
- Menor: el aviso aparece también con variantes (reemplaza al `expiryVariantsNotice`), que es lo esperado; sin hallazgo.

## Para el tester

Actualizar `__tests__/features/product-expiry/expiry-list.test.tsx:432-470` y `product-expiry-toggle.test.tsx`; cubrir `BatchTabEnableState` (con y sin stock sin lote), el aviso y su enlace (edición sin controlar vs. creación vs. producto ya controlando), y que «Agregar lote» no aparezca sin `basicInfo.tracksExpiry`.

## Preguntas

Ninguna.

## Archivos tocados (documentación)

- `tasks.md` (Estado de la 5b: `en tests`)
- `spec.md` (Lo que cambió al implementar, Etapa 5b)
- `reviews/stage-5b-code-review-1.md`
