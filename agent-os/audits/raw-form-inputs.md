# Campos que no usan los componentes globales

Fecha: 2026-11-21, sobre `refactor/section-layout-and-ui-polish`.

**Por qué importa:** los campos globales (`InputField`, `SelectField`, `NumberField`) comparten radio (`FIELD_RADIUS_CLASSNAME`, `rounded-[4px]`; el `Button` global también lo usa en todos sus tamaños) y alto (`FIELD_HEIGHT_CLASSNAME`, 36 px), definidos en `features/global/constants/form-field.constants.ts`. Un campo armado con `Input`, `Textarea` o `InputGroup` de shadcn directo no toma ninguno de los dos: queda en `rounded-md` y con su propio alto (el `InputGroup` de shadcn mide 40 px).

**Cómo se armó la lista:** archivos fuera de `features/global/components/form`, `features/shadcn` y la tienda pública (`features/storefront`, `app/[locale]/s/`) que importan `components/ui/input`, `components/ui/textarea` o `components/ui/input-group`, más un `grep` de `<input` nativos con clases de campo. Se miró cada uso (tipo, si es de solo lectura, si vive en un formulario de react-hook-form).

## Resumen

| Grupo | Archivos | Qué hacer |
|---|---|---|
| A. Solo importan `InputGroupButton` (no tienen campo) | 4 | Nada |
| B. Componentes globales armados con primitivas | 4 | Quedan; aplicarles radio y alto comunes donde corresponda |
| C. Fechas | 10 | `InputField type="date"` |
| D. Números | 5 | `NumberField` |
| E. Texto | 8 | `InputField` |
| F. Textareas | 8 | `InputField as="textarea"` |
| G. Casos especiales | 3 | Quedan (ver motivo) |
| H. Código sin uso | 1 | Nada (se borra con su lista) |

Algunos archivos aparecen en más de un grupo (por ejemplo, un diálogo con una fecha y un texto).

## A. Solo importan `InputGroupButton`

No hay campo: usan el botón dentro de un `InputField` (escáner de código de barras, ajustar stock, regenerar slug).

- `features/global/components/media/camera/barcode-scanner-button.tsx`
- `features/products/components/create-form/form-stock-adjust-button.tsx`
- `features/products/components/create-form/steps/basic-info-step.tsx`
- `features/stores/components/create-store-form/steps/store-basic-info-step.tsx`

## B. Componentes globales armados con primitivas

Son la pieza global en sí; no tiene sentido envolverlos en otro campo global.

| Archivo | Qué es | Qué hacer |
|---|---|---|
| `features/global/components/inline-edit-field/inline-edit-field.tsx` | Edición en línea dentro de celdas (compacta, `h-8`) | Aplicar `FIELD_RADIUS_CLASSNAME`; el alto compacto queda a propósito |
| `features/global/components/markdown-editor/markdown-editor.tsx` | Editor con vista previa | Aplicar `FIELD_RADIUS_CLASSNAME` al `Textarea` |
| `features/global/components/media/camera/barcode-manual-entry-dialog.tsx` | Carga manual de un código | Pasar a `InputField` o aplicar radio y alto |
| `features/products/components/create-form/steps/attribute-name-combobox.tsx` | Combobox (input + menú de sugerencias) | Aplicar radio y alto comunes al `InputGroup` |

## C. Fechas (`type="date"`) → `InputField type="date"`

> **Nota (2026-11-25):** `date-item` del cobro no se migra a `InputField`: es un calendario con hora, y ahora vive en un `PopoverDrawer`. El `<input type="date">` del selector de edad de los términos (`accept-terms-button`) es nativo a propósito: es una fecha de nacimiento y el calendario de la venta no sirve (solo fechas futuras, sin selector de año).

Los filtros de órdenes, historial, historial de turnos, Balance y Analíticas ya lo usan así (dentro de `FiltersDialog`).

| Archivo | Campos |
|---|---|
| `features/product-expiry/components/create-batch-dialog.tsx` | Fechas del lote |
| `features/product-expiry/components/declare-untracked-stock-dialog.tsx` | Vencimiento |
| `features/product-expiry/components/renewal-approval-dialog.tsx` | Nuevo vencimiento |
| `features/products/components/create-form/steps/options-variants-step.tsx` | Vencimiento del lote inicial (2) |
| `features/products/components/edit-form/edit-product-form-content.tsx` | Vencimiento |
| `features/sale-events/components/sale-event-form.tsx` | Inicio / fin (formulario de react-hook-form: usar `name`) |

## D. Números → `NumberField`

| Archivo | Campos |
|---|---|
| `features/sales/components/pos-checkout-dialog.tsx` | Monto |
| `features/products/components/admin-detail/stock-adjust-form.tsx` | Unidades (`inputMode="numeric"`); la nota va al grupo E |
| `features/stores/components/create-branch-form/steps/inventory-step.tsx` | Cantidades (react-hook-form) |
| `features/stores/components/create-store-form/steps/store-fulfillment-step.tsx` | Costos / montos de envío (react-hook-form) |
| `features/stores/components/settings/alerts/alert-settings-content.tsx` | Umbrales (2) |

## E. Texto → `InputField`

| Archivo | Campos |
|---|---|
| `features/product-expiry/components/create-batch-dialog.tsx` | Código de lote |
| `features/product-expiry/components/declare-untracked-stock-dialog.tsx` | Código de lote |
| `features/product-expiry/components/report-batch-dialog.tsx` | Código / dato del reporte |
| `features/products/components/edit-form/edit-product-form-content.tsx` | Código de lote |
| `features/products/components/create-form/steps/options-variants-step.tsx` | Código del lote inicial (2) |
| `features/profile/components/delete-confirmation-modal.tsx` | Contraseña y texto de confirmación |
| `features/stores/components/delete-branch-dialog.tsx` | Texto de confirmación |
| `features/stores/components/delete-store-button.tsx` | Texto de confirmación |
| `features/stores/components/settings/alerts/email-field.tsx` | Email de alertas |
| `features/user-profile/components/edit-profile-dialog.tsx` | Nombre visible y ubicación |
| `features/products/components/admin-detail/stock-adjust-form.tsx` | Nota del ajuste |
| `features/auth/components/ResendConfirmationForm.tsx` | Email: es un `<input>` **nativo** con clases a mano (`h-10`); además de la regla de radio y alto, rompe la de no usar controles nativos |

## F. Textareas → `InputField as="textarea"`

| Archivo | Campo |
|---|---|
| `features/product-expiry/components/close-report-button.tsx` | Motivo del cierre |
| `features/product-expiry/components/report-batch-dialog.tsx` | Descripción del reporte |
| `features/products/components/create-form/ai-create-product-content.tsx` | Pedido a la IA |
| `features/profile/components/cancel-deletion-modal.tsx` | Motivo |
| `features/profile/components/delete-confirmation-modal.tsx` | Motivo |
| `features/sales/components/checkout-form/item-suffixes/notes-item.tsx` | Nota de un ítem del POS |
| `features/stores/components/create-branch-form/advanced-payment-section.tsx` | Instrucciones de pago |
| `features/user-profile/components/edit-profile-dialog.tsx` | Biografía |

## G. Casos especiales (quedan como están)

| Archivo | Motivo |
|---|---|
| `features/ai-assistant/components/ai-assistant-panel/chat-input.tsx` | El cuadro del chat de Navi crece mientras se escribe y envía con Enter; no es un campo de formulario |
| `features/stores/components/share-store-dialog.tsx` | Link de solo lectura para copiar; podría pasar a `InputField readOnly` si se quiere el mismo aspecto, sin cambio de comportamiento |
| `features/products/components/create-form/steps/options-variants-step.tsx` (línea ~1774) | Campo de etiquetas (chips + texto) armado con un `div` `min-h-10`: no es un `Input`, pero mide 40 px y tiene `rounded-md`. Habría que darle `min-h-9` y el radio común |

## H. Código sin uso

- `features/products/components/inventory/inventory-list-container.tsx`: parte de `InventoryListFetcher/Container/Row`, que no está conectado a ninguna ruta.

## Otras alturas que no son campos

Encontradas al unificar las barras de filtros a 36 px; quedan para decidir:

- `ToggleGroup` (estado de los reportes de vencimiento): mide ~38 px con su bandeja; es un control segmentado, no un botón.
- `FilterButtons` (facturación del perfil): botones `size="sm"` (28 px) en una fila sin otros controles.
- Las filas de "filtros activos" debajo de cada barra (chips de 24-32 px): son resumen, no controles de la fila principal.
