# Etapa 4: revisión de código, vuelta 1

Resultado: **LISTO** (0 bloqueantes, 0 importantes, 4 menores). Estado de la etapa: `en tests`.

Verificación: `bunx tsc --noEmit` sin errores en `features/products`, `features/onboarding` ni `messages`. `bunx eslint` sobre los archivos de la etapa: solo 4 errores `react-hooks/immutability` en `options-variants-step.tsx` (archivo que la etapa no tocó, preexistentes).

## Puntos críticos

1. **D2 confirmado.** `git status` no muestra cambios en `store-header-toolbar`, `getStoreLayoutDataAction`, `options-variants-step.tsx` ni `duplicate-name-notice.tsx`.
2. **D3 correcto.** La acción «Ver producto» sale solo con `isFirstProduct && subdomain && payload.id`; si falta uno, el toast va sin acción. La ruta `/stores/{subdomain}/products/{id}` existe (`app/[locale]/(private)/stores/[subdomain]/products/[productId]`) y se navega con `useRouter` de `@/i18n/navigation` (le pone el locale). Las dependencias nuevas del `useCallback` (`isFirstProduct`, `subdomain`, `router`) evitan un cierre obsoleto; el `eslint-disable` preexistente queda y no oculta nada nuevo. El valor se captura al apretar «Crear», así que el cambio posterior del conteo no afecta al toast.
3. **Tarjeta B.** Visible con `useFirstTimeGuide({ guideId: productModelDialog, eligible: isFirstProduct })` (sin `overlay`, no compite por turno). Solo existe en la fase `method`, nunca sobre un formulario a medio completar. «Continuar» llama a `dismiss()` solo si la tarjeta se veía. Cancelar no marca (reabre y vuelve a salir, consistente con «cierre = lo vio» del plan). Abierta por defecto como pide el plan; si empuja demasiado en móvil queda como punto de la prueba manual 7.
4. **`isFirstProduct`.** `AddProductButtonGate` pasa `currentProductCount === 0`. En el estado vacío, un filtro sin resultados no cuenta como 0 productos: esa rama usa `hasActiveFilters` antes (la guarda `!hasActiveFilters` dentro de la otra rama es redundante pero inocua). En el detalle, `countStoreProductsData` cuenta `deletedAt: null` e incluye archivados y borradores, así que un producto borrado no suma y uno archivado sí. Una tienda vieja con un solo producto lo ve una vez en un navegador sin marca: aceptado en §4.6 (descartable, sin acción). El `count` corre después de `getProductAdminInfoAction`, que ya autoriza y trae `storeId`; sin `storeId` da `false`. No hay filtración entre tiendas.
5. **«?» del paso 3.** `ConceptHelpButton variant="productVariants"` solo con `step === 3`, dentro del encabezado, sin tooltip propio (el primer Esc cierra el popover). `portal={false}` para dentro del diálogo.
6. **Rótulos.** `products.create.dialogHeader.3` «¿Cómo lo vendés?» y `stepIndicator.optionsVariants.label` «Cómo lo vendés» (es y en en paralelo). `product-admin-variants-list` también se usa en el detalle de variante (las otras variantes): el título «Variantes (lo que se vende)» sigue siendo cierto ahí; se dejó sin condicionar y se anotó en el spec. `product-card-row` conserva `variantsTitle`.
7. **Textos.** es y en paralelos, voseo, una frase de apoyo por elemento del diagrama, esquinas rectas, sin `t.rich` ni Markdown. Todas las claves nuevas se usan (`concept.productVariants.*`, `productModel.title/body/helpLabel`, `productCreated.title/message/viewAction`, `variantsSellTitle`); no hay claves huérfanas nuevas.
8. **Accesibilidad y componentes.** `Collapsible` + `Button ghost` (receta del refactor-log), `ChevronDown` con `aria-hidden`, el "?" con `aria-label`. Sin `<button>` ni badge a mano; solo un `<ul>/<li>` en el diagrama.
9. **Zonas compartidas con Arturo (avisarle):** `product-list-container.tsx`, `add-product-button-gate.tsx`, `product-admin-detail-content.tsx`, `product-admin-detail-page-fetcher.tsx`, `product-admin-variants-list.tsx`, `create-form/*` (5 archivos), `types/components.ts`, `types/create-product-form.types.ts` y `constants/messages.ts` (todos productos / detalle). Ninguna acción de servidor ni migración tocada. El fetcher suma un `count` por visita al detalle.
10. **Legal.** Las marcas `guide-product-model-dialog` y `guide-product-created-callout` usan el mismo almacenamiento ya anotado en la fila del 12/12/2026 de `agent-os/legal/06`; no hace falta fila nueva.

## Hallazgos

1. **menor** — `features/global/multi-step-form/components/generic-step-indicator.tsx:92`: la etiqueta «Cómo lo vendés» (14 caracteres) se corta con puntos suspensivos entre 640 y 768 px (`max-w-[60px]`); «Opciones» entraba. Propuesta: aceptarlo (en móvil solo íconos, desde `md` entra) o acortar a «Venta» si molesta en la prueba manual. No cambiar el componente global por esto.
2. **menor** — `concept-explainer.tsx` / `guides.types.ts:70`: `size` sigue sin efecto. Se puede quitar en la etapa 5 junto con sus usos (`size="full"` y `"compact"`); no es urgente.
3. **menor** — `product-list-container.tsx:173`: `!hasActiveFilters &&` es redundante en esa rama. Se puede dejar `_total === 0`.
4. **menor** — `product-admin-variants-list.tsx:36`: el título nuevo también aparece en el detalle de variante. Aceptado; solo para que el tester lo sepa.

## Preguntas para el usuario

Ninguna.

## Documentación actualizada

- `tasks.md`: casillas verificadas, `Estado: en tests`.
- `spec.md`: bloque «Etapa 4» en «Lo que cambió al implementar».
- `agent-os/refactor-log.md`: fila de la etapa 4.
- `agent-os/legal/06`: sin cambios (ya cubierto).

## Archivos tocados por esta revisión

`agent-os/specs/2026-12-08-first-time-guidance/tasks.md`, `spec.md`, `reviews/stage-4-code-review-1.md`, `agent-os/refactor-log.md`.
