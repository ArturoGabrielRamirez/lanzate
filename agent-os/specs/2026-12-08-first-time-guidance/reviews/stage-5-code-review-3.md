# Etapa 5, revisión de código, vuelta 3 (2026-12-13)

Revisa las correcciones de `stage-5-manual-1.md`. Veredicto: **LISTO** (0 bloqueantes, 0 importantes, 4 menores). Estado de la etapa: `en tests`.

`bunx tsc --noEmit`: único error nuevo, `__tests__/features/stores/create-store-steps-guidance.test.tsx` (líneas 113-114) lee `fields.branchSetupHint`, que se quitó a propósito; ese archivo también prueba el panel en línea. Es de la etapa de tests (mismo trato que la `size` de la revisión 1). ESLint sobre los archivos tocados: sin hallazgos nuevos (los errores que salen son de archivos ajenos: `payment-method-badge`, `store-admin-sidebar`, `get-store-public-data`).

## Los 5 puntos

1. **Diálogo anidado.** Correcto. `StoreBranchHelpDialog` usa el `Dialog` global con `nested` (solo lo usa el `Drawer` de móvil; en escritorio el `Dialog` de Radix apila capas solo: foco atrapado en la capa de arriba, Esc y clic afuera cierran solo esa). El formulario de crear tienda no usa `useMultiStepFormKeyboard` (solo crear producto y crear sucursal), así que Esc no retrocede de paso. Disparador `Button ghost icon-xs` con `aria-label`; el pie con `DialogClose` («Entendido»). Texto fusionado del paso 1: un solo `Item variant="warning"` con la nota (`storeBranch.note` en es y en) y el «?» en el `suffix`; no queda alerta extra.
2. **Paso 4.** `branchSetupHint` se quitó del paso y de es/en; queda `StoreStepHint fulfillment` (info) arriba y el aviso de bloqueados (warning) abajo. Sin duplicado.
3. **Botón de la tarjeta.** `<Button startIcon={<Package />}>` sin `className` ni `size`/`variant`. Cumple.
4. **Aviso de pagos.** Cumple lo pedido (aviso de pagos a todo ancho bajo la tarjeta de primer producto; tarjetas de configuración en la fila de siempre). Con `part="payment"` no se dibuja el grupo descartable (no hay nada que descartar); con `setup` el grupo sigue calculando `dismissKeys` solo con lo que dibuja.
5. **Toast.** Con sonner 2.0.7 una acción React se dibuja sin envoltorio ni `actionButton` (`classNames.actionButton` no aplica), y el toast ya es `display:flex`, así que `ml-auto` en el `Button` es la forma directa. No hay componente global que sirva (`ListBanner` es un aviso fijo de lista, no un toast). Aceptado.

## Hallazgos menores

- **M1. Doble llamada a `getBranchesSetupStatusAction` en Operaciones.** Cada `<BranchSetupChecklist>` (`part="payment"` y `part="setup"`) llama a la acción: dos veces `requireAuth`, `getOwnedStoreByIdData` y `getBranchesSetupStatusData` por carga. Ni la acción ni los datos usan `cache()`. Cambio sugerido: envolver la lectura (por ejemplo `getBranchesSetupStatusData`, o una función con `React.cache` por `storeId`) para que la segunda llamada de la misma petición no vaya a la base; o llamar una vez en la página y pasar los datos a las dos partes.
- **M2. Clave huérfana.** `store.create.form.steps.basicInfo.description` («Solo el nombre de la tienda es obligatorio…») ya no se muestra (la del `StepIndicator` es otra clave, `steps` de otro bloque). Y la prop `text` de `StoreStepHint` (`"hint" | "description"`) quedó sin uso con `"description"`. Quitar la clave en es/en y la prop (volver a un solo texto).
- **M3. `classNames.content: "mr-4"` en el toast** es redundante con el `gap` de sonner (6 px) solo si se quiere el margen mínimo; está bien para el pedido (espacio entre texto y botón). Sin cambio obligatorio.
- **M4. Tests desactualizados** (etapa de tests): `create-store-steps-guidance.test.tsx` (panel en línea, `aria-expanded`, `branchSetupHint`, comentario de cabecera) y cubrir el diálogo anidado, `part` y el toast.

## Documentación actualizada

- `tasks.md`: `Estado` de la etapa 5 en `en tests`.
- `spec.md`: bloque de «Lo que cambió al implementar» para estas correcciones.
- `agent-os/refactor-log.md`: fila nueva (diálogo anidado reemplaza el «?» en línea del paso 1, `part`, botón y toast) con la anotación de que lo dicho del «?» en línea en las filas de las etapas 3 y 4 vale solo para el paso 3 de crear producto.
- No hay notas en `audits/` ni `docs/` que cambien. Lo legal: no aplica.
