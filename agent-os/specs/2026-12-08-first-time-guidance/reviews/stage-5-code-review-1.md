# Etapa 5: revisión de código, vuelta 1

Resultado: CON OBSERVACIONES (la etapa queda `en revisión`).

Verificado: `bunx tsc --noEmit` sin errores fuera de `__tests__/`; `bunx eslint` limpio sobre los archivos tocados; paridad de claves `es`/`en` bajo `onboarding.guides` (72 claves, sin diferencias); claves `products.ui.noProductsFirst*` en ambos idiomas; sin claves huérfanas (`onboarding.intro` ya no existe, `firstStore` vive en `store.firstStore` y se usa).

## Hallazgos

1. **Importante.** `features/stores/components/first-product-callout.tsx` y `features/products/actions/create-product.action.ts:115-118`. La tarjeta no se va sola al crear el primer producto desde ella. La acción revalida solo `/products` (layout) y `/dashboard/...`; la página activa es `/operations` (home), que no entra en esa revalidación. `create-product-form-content.tsx` no hace `router.refresh()`. El criterio de terminado dice "desaparece sola (sin recargar a mano)". Al volver a Operaciones por navegación sí se re-renderiza (la página es dinámica, `staleTimes.dynamic` = 0), pero mientras la persona sigue en la misma pantalla, la tarjeta se queda. Propuesta: en `FirstProductCallout`, hacer `router.refresh()` al terminar de crear. Hay que ver si `CreateProductForm` pasa `onCreated` (hoy solo existe en `CreateProductFormContent`) y, si no lo pasa, pasarlo por el diálogo; o sumar `revalidatePath('/[locale]/(private)/stores/[subdomain]/operations', 'page')` en la acción (como ya hace `transfer-inventory.action.ts:68`). Lo segundo toca una acción de producto compartida: preferir lo primero, o consultar.
2. **Menor.** Se quitó la prop `size` de `ConceptExplainer` (`guides.types.ts`, `concept-explainer.tsx`, `concept-help-button.tsx`, `product-model-explainer.tsx`). No estaba en la etapa 5 de `tasks.md`; el cambio es razonable (las dos variantes dibujaban igual), pero ahora hay unos 30 errores de tipos nuevos en `__tests__/features/onboarding/guides/concept-explainer.test.tsx` y otros tests que pasan `size`. Ya está anotado en `spec.md` ("Lo que cambió al implementar"). Que `feature-tester` quite `size` de esos tests; no suma errores si los deja arreglados.
3. **Menor.** `product-list-container.tsx:162,166` repite el ternario por `isStoreWithoutProducts`; legible, sin acción. Nota: `hasActiveFilters` cubre búsqueda, estado y orden, y la descripción de "sin resultados" sigue usando `search || status`; coherente.

## Puntos pedidos

- **G4 fuera de `BranchSetupChecklist`:** coherente con spec §4.7 y T7. El checklist (servidor, por sucursal, con descarte propio) no menciona productos y no se tocó; la tarjeta va aparte, a todo el ancho, entre `StaleShiftsHomeCard` y la fila principal. El texto cuenta como propio de la tienda, no de una sucursal.
- **Globales y reglas:** `Item` sin modificar (usa `rounded="none"` e `iconRounded="none"`), `Button size="xs"`, sin CSS propio salvo `mb-4`; `isFirstProduct` pasado; solo dueño (la página redirige a empleados); `product-data-table` conserva `products.ui.noProducts`. Sin permisos ni escritura nuevos, sin cambios legales (`agent-os/legal/06` no necesita fila: no hay datos, marcas ni emails nuevos).
- **Sin descarte ni marca:** correcto. Con `productCount > 0` devuelve `null`.

## Documentación al día

- `tasks.md`: casillas verificadas; `Estado` sigue `en revisión` (hallazgo 1).
- `spec.md`: dos líneas en "Lo que cambió al implementar" (prop `size`, texto de la tarjeta).
- `agent-os/refactor-log.md`: fila de la etapa 5.
- `agent-os/audits/*.md` y `docs/*.md`: nada que actualizar.

## Preguntas para el usuario

Ninguna.

## Archivos tocados por el revisor

`agent-os/specs/2026-12-08-first-time-guidance/spec.md`, `agent-os/refactor-log.md`, este informe.
