# Popups: que todo pase por los componentes base (análisis)

> **Estado: terminado** (revisado el 2026-11-26). Los tres puntos que quedaban (renombrar cinco archivos con nombre engañoso, el visor de la galería del admin y la rama muerta de `entity-banner`) se cerraron en `refactor/cleanup-and-overlay-leftovers`: los cinco se llaman ahora `*-dialog`, el visor de `product-image-gallery` ya usaba `ImageLightbox` (el punto estaba desactualizado) y se borró la rama `actionItems`. La tienda pública, que antes esperaba al compañero, ya se hizo con sus propios `Storefront*` (ver "Actualización del 2026-11-26" abajo).

Análisis hecho el 2026-11-23 sobre la rama `refactor/section-layout-and-ui-polish`. **Categoría A implementada el 2026-11-25 en `refactor/continue-ui-refactoring-1`** (decisiones: A5 sin `BottomSheet`, con `Dialog drawer-mobile` de 70vh también en el dashboard; el anidado de drawers es automático). El resto se hizo el mismo día: ver la sección "Estado" de abajo, que es lo que vale. Continúa y corrige a [`overlays-3f.md`](overlays-3f.md) (2026-10-25), y se apoya en [`bell-and-status-select-3g.md`](bell-and-status-select-3g.md), [`dialog-footers.md`](dialog-footers.md), [`global-components.md`](global-components.md) y el historial de [`../refactor-log.md`](../refactor-log.md).

Objetivo: que ningún archivo fuera de los componentes base importe `features/shadcn/components/ui/{dialog,drawer,sheet,popover,dropdown-menu,command}`. Los únicos que pueden hacerlo son los wrappers (`Dialog`, `DropDrawer`, `PopoverDrawer`, `SheetDrawer` y los base nuevos de abajo).

Las rutas van sin el prefijo de idioma. `:sub` es el subdominio de la tienda. Los conteos salen de un script sobre los imports (sin `backup/`, `node_modules` ni `.next`); las pantallas salen de seguir quién renderiza cada componente, **no se probaron en el navegador**.

## Actualización del 2026-11-26 (tienda pública con componentes propios, PR #572)

Se revisó este documento contra el código después de mergear `feature/public-global-components` (v0.111.4). La regla "la tienda pública no se toca, espera al compañero" **ya no vale**: la tienda tiene sus `Storefront*` en `features/storefront/components/ui/` (ver [`storefront-ui-components.md`](storefront-ui-components.md)) y sus popups salen de ahí, no de los globales del admin ni de shadcn.

**Verificado con grep sobre los imports:**
- Los únicos archivos fuera de los base que importan `dialog`, `drawer`, `sheet`, `popover`, `dropdown-menu` o `command` de shadcn son los base: `Dialog`, `PopoverDrawer`, `SheetDrawer`, `AutocompleteField`, `DropDrawer` y, nuevo, **`storefront-dropdown-menu`** (la base de menús de la tienda, que envuelve el `dropdown-menu` de shadcn). `StorefrontDialog`, `StorefrontSheet` y `StorefrontDropDrawer` ya no pasan por shadcn: usan Radix y vaul directo.
- De lo que figuraba como "tienda pública, no se toca", **todo quedó resuelto**: `cart-drawer` usa `StorefrontSheet`, `storefront-account-menu` y `storefront-product-list-container` usan `StorefrontDropdownMenu` / `StorefrontDropDrawer`, `checkout-form` usa `StorefrontDialog` (con su variante de celular) y `product-image-gallery` de la tienda es `StorefrontImageGallery`, con el zoom como diálogo de verdad.
- `DropDrawer` lo importan **21** archivos (eran 22: salieron `storefront-mobile-menu` y `storefront-product-list-container`).
- El `Tooltip` de la tienda es `StorefrontTooltip`; el global sigue en `features/global/components/tooltip/`.

**Lo que sigue pendiente por esta revisión:**
1. **Visor a mano del admin.** `features/products/components/product-image-gallery.tsx` (solo lo usa `admin-detail/product-hero-card`, ya no la tienda) conserva un zoom armado con un `div role="dialog"`. Debería usar `ImageLightbox`. Se trata en [`native-buttons-c-d.md`](native-buttons-c-d.md), grupo I, porque es también donde quedan cuatro `<button>` nativos.
2. **Nombres que engañan** (sin cambios): los cinco archivos existen todavía con el nombre viejo.
3. **`entity-banner` con `actionItems`** (sin cambios): ningún archivo le pasa `actionItems` (grep), esa rama sigue siendo código muerto.
4. **Excepciones de la tienda, nuevas:** `StorefrontDialog` y `StorefrontSheet` tienen su propia lógica de celular (`useIsMobile` a 1024 px) en vez de usar el `responsive="drawer-mobile"` del `Dialog` global: es duplicación aceptada (decisión de `storefront-ui-components.md`, "duplicar"), pero hay que recordarla si cambia el comportamiento del `Dialog` global.

## Estado (2026-11-25): qué está hecho y qué ya no se toca

> Las partes de este bloque que hablan de la tienda pública están **superadas por la actualización de arriba**.

Todo se hizo en `refactor/continue-ui-refactoring-1` (sin versionar todavía) y Horacio lo fue revisando en el navegador. **Lo que dice "Hecho" no se vuelve a tocar.** Las secciones de abajo son el análisis original: las tablas A a D siguen sirviendo para saber qué archivo era cada uno.

**Verificado en el código el 2026-11-25:**
- Fuera de los componentes base y de la tienda pública, **nadie** importa `dialog`, `drawer`, `sheet`, `popover`, `dropdown-menu`, `command` ni `tooltip` de `features/shadcn/components/ui/`. Los que los importan son los base: `Dialog`, `PopoverDrawer`, `SheetDrawer`, `AutocompleteField` y `DropDrawer`. El `tooltip` de shadcn ya no existe.
- De la tienda pública (no se toca) quedan `cart-drawer` (`Sheet`), `storefront-account-menu` y `storefront-product-list-container` (`DropdownMenu`).
- `<Dialog>` sin `responsive="drawer-mobile"`: solo `image-lightbox` (visor a pantalla completa, a propósito) y `storefront/checkout-form` (tienda pública).
- `DropDrawer` lo importan 22 archivos (eran 23: salieron los 4 paneles con formulario y entraron `option-select`, `number-field-unit-select` y `entity-banner`).

| Ítem | Estado | Cómo quedó |
|---|---|---|
| A1 `checkout-single-step` ("ver datos") | Hecho | `PopoverDrawer` (con prop `side`) |
| A2 `option-select` | Hecho | `DropDrawer`, con tilde en el elegido; `menuClassName` solo en escritorio |
| A3 `number-field-unit-select` | Hecho | `DropDrawer` directo (su botón es distinto del de `OptionSelect`) |
| A4 `entity-banner` | Hecho | `DropDrawer` en celular. Ningún caller pasa `actionItems`: el menú no se ve hoy en ninguna pantalla |
| A5 panel de Navi en celular | Hecho | `Dialog responsive="drawer-mobile"` de 70vh, también en `/dashboard`. Sin `BottomSheet` |
| A6 `navi-store-selector` | Hecho | `PopoverDrawer`; el `Drawer` se anida solo (contexto en `DrawerContent`) |
| A7 `attribute-name-combobox` | Hecho | `AutocompleteField` global: popover en escritorio, hoja con el input enfocado en celular |
| B1 a B4 (fecha, notas, cliente, email digital) | Hecho | `PopoverDrawer` con título y descripción, `InputField`, `FocusFirstField`. Fila de fecha: "Hoy · día mes" |
| Hojas de modalidad, sucursal, tipo de venta y pago del cobro | Hecho (no estaba en la auditoría) | `DropDrawer` con `title` / `description` y aire lateral |
| B5 `recent-reports-dialog` | Hecho | `drawer-mobile` |
| Error "Invalid file type" al crear un producto digital | Hecho (apareció probando B4) | `fileType` acepta mayúsculas y MIME reales |
| C1, C2 | Hecho | `EditProductFormDialog` y la variante `fullscreen-mobile` borrados |
| D mover `DropDrawer` a `global/` | Decidido: **no se mueve** | Es de la comunidad y vive donde el CLI de shadcn lo instala. Se le puso una nota de origen en `dropdrawer.tsx` |
| E tienda pública y excepciones | Decidido: se deja todo | Ver "Pendiente" |
| F `Tooltip` global | Hecho | `features/global/components/tooltip/` con animación direccional, wiggle y salida; 37 archivos migrados |
| F `CheckoutSuccessOverlay` | Hecho | Rehecho con el `Dialog` global |
| F `ReasonDialog` | Hecho | `Dialog` + `Form` + textarea; lo usan 7 diálogos (ver §10) |
| §6.1 hoja sobre hoja | Resuelto | `Drawer` detecta si está dentro de otro y usa `NestedRoot` |

**Pendiente o fuera de esta auditoría:**
1. **Nombres que engañan** (hecho en `refactor/cleanup-and-overlay-leftovers`): `followers-drawer`, `following-drawer`, `sale-event-detail-sheet`, `cancel-deletion-modal` y `delete-confirmation-modal` eran `Dialog` y se llamaban drawer, sheet o modal; ahora son `*-dialog` (archivo, componente y tipos de props).
2. **Tienda pública** (regla del proyecto, espera al compañero): `cart-drawer` (`Sheet`), `storefront-account-menu` y `storefront-product-list-container` (`DropdownMenu`), `checkout-form` (sin `responsive`) y el visor a mano de `product-image-gallery` (compartido con el detalle de producto del admin).
3. **`entity-banner`** (hecho en `refactor/cleanup-and-overlay-leftovers`): nadie le pasaba `actionItems`; se borraron la prop, el tipo `EntityBannerActionItem`, el `DropDrawer` y la clave de i18n `openActions`.
4. **`Select` de shadcn usado directo:** no es una ventana y no se auditó aquí. Son 14 archivos (los 16 que lo importan incluyen el propio `SelectField` y la tienda pública). Lista y clasificación en `global-components.md` §6d.
5. **Excepciones que se quedan** (a propósito): `image-lightbox`, el modo pantalla completa del POS (`pos-page-content`) y el `<input type="date">` nativo del selector de edad de los términos.

## 0. Qué cambió desde 3f

| Tema | Lo que decía 3f | Hoy |
|---|---|---|
| `Dialog` y `Sheet` crudos | Nadie fuera de global los importa | Se mantiene: cero usos directos de `dialog`; `sheet` solo en `SheetDrawer` y `cart-drawer` (tienda pública) |
| `Drawer` crudo | 6 casos (contact-form, 3 campanas, address-item, entity-banner, panel de Navi) | Quedan 2: `entity-banner` y `ai-assistant-panel`. Los otros 4 ya están migrados (v0.105.8, v0.105.10, v0.105.12) |
| `DropDrawer` | "shadcn, ya adaptado", sin conteo | 23 archivos lo importan y vive en `features/shadcn/`. Es un componente de la comunidad (jiaweing/DropDrawer), no de shadcn ni propio (875 líneas, adaptado) |
| Lista "Drawers" de `refactor-log.md` (§ Drawers) | `contact-form-drawer`, `address-item`, 3 campanas pendientes | Están todas migradas: la lista está desactualizada |
| Diálogos sin `drawer-mobile` | No se midió | 76 archivos crean un `Dialog`: 72 con `drawer-mobile` y 4 sin responsive |

## 1. Inventario (dónde vive y cuántos archivos lo importan)

| Componente | Vive en | Importadores |
|---|---|---|
| `Dialog` y piezas | `global/components/dialog/dialog.tsx` | 96 (76 crean un `<Dialog>`, 17 usan solo piezas, 1 story, 2 internos) |
| `ConfirmDialog` | `global/components/dialog/confirm-dialog.tsx` | 21 |
| `DialogFormFooter` | `global/components/dialog/dialog-form-footer.tsx` | 37 |
| `FiltersDialog` | `global/components/filters-dialog/` | 12 |
| `PopoverDrawer` | `global/components/popover-drawer/` | 9 |
| `SheetDrawer` | `global/components/sheet-drawer/` | 3 |
| `BellPopover` | `global/components/bell-popover/` | 3 |
| `ImageLightbox` | `global/components/media/image-lightbox/` | 2 |
| `InlineEditField` | `global/components/inline-edit-field/` | 1 |
| `DropDrawer` | `features/shadcn/components/ui/dropdrawer.tsx` | 23 |
| shadcn `drawer` | `features/shadcn/components/ui/` | 6 (4 wrappers + 2 directos) |
| shadcn `popover` | idem | 4 (`PopoverDrawer` + 3 directos) |
| shadcn `dropdown-menu` | idem | 5 (`DropDrawer` + 4 directos) |
| shadcn `sheet` | idem | 2 (`SheetDrawer` + `cart-drawer`) |
| shadcn `command` | idem | 1 |
| shadcn `dialog` | idem | 1 (solo el `Dialog` global) |
| shadcn `tooltip` | idem | 29 |

## 2. A. Archivos que importan shadcn directo (HECHO, 2026-11-25)

Nota: `entity-banner` (A4) no tiene ningún caller con `actionItems`: el "⋯" de celular no se ve hoy en ninguna pantalla, contra lo que decía la columna "Dónde verlo". A5 se resolvió sin `BottomSheet`.

| # | Archivo | Dónde verlo | Actual | Cambiar por | Por qué |
|---|---|---|---|---|---|
| A1 | `sales/components/checkout-form/steps/checkout-single-step.tsx` | `/new-sale`: cobro de un solo paso, link "ver datos" junto a un método con datos de cobro | `Popover` crudo (y un `DropDrawer` en el mismo archivo) | `PopoverDrawer` | Panel de 288 px que en celular se corta |
| A2 | `global/components/option-select/option-select.tsx` | Filtros de `/stores/:sub/history`, `/analytics`, `/analytics/balance`, `/operations/cash-registers`, `/operations/cash-shifts`, `/operations/employees`, `/operations/branches`, `/orders`, `/products`, `/products/promotions`, `/products/expiry`, `/products/expiry/reports` | `DropdownMenu` crudo | `DropDrawer` | Selector base de 12 pantallas; en celular abre un menú flotante, no una hoja inferior. Es el cambio de más alcance (ver §6) |
| A3 | `global/components/form/number-field-unit-select.tsx` | Selector de unidad en Nuevo producto → Opciones y variantes (`/stores/:sub/products`), editar variante (`/stores/:sub/products/:id/variants/:id`), Nueva sucursal → recargo (`/stores/:sub/operations/branches`) | `DropdownMenu` crudo | `OptionSelect` (que pasa a `DropDrawer`) | Que haya un solo selector base |
| A4 | `global/components/entity-banner/entity-banner.tsx` | Solo en celular, botón "⋯" del banner de `/profile`, `/stores/:sub/*` y `/u/:username` | `Drawer` crudo con lista de botones | `DropDrawer` | Es un menú de acciones. 3f lo dejaba porque ya es global; el objetivo nuevo es que no importe shadcn |
| A5 | `ai-assistant/.../ai-assistant-panel.tsx` | Cualquier pantalla privada: botón flotante de Navi en celular (`/dashboard` lo abre a pantalla completa) | `Drawer` crudo | Base nuevo `BottomSheet` | Altura propia y escritorio hecho a mano: no encaja en ningún wrapper. 3f lo dejaba para la mascota única de Navi |
| A6 | `ai-assistant/.../navi-store-selector.tsx` | Panel de Navi (y tarjeta de `/dashboard`), selector de tienda | `Popover` crudo | `PopoverDrawer` | Selector anclado. En celular quedaría una hoja sobre otra (§6) |
| A7 | `products/.../steps/attribute-name-combobox.tsx` | Nuevo producto (`/stores/:sub/products`) → Opciones y variantes → nombre del atributo | `Popover` + `Command` crudos | Base nuevo `AutocompleteField` | Autocompletado anclado al input: no puede ser diálogo, pero tiene que vivir en un componente base |

## 3. B. Usan el wrapper equivocado (HECHO, 2026-11-25)

B1 a B4 pasaron a `PopoverDrawer` con título y descripción (`PopoverDrawer` suma `description`), campos globales (`InputField`, también `as="textarea"`) y foco automático en el primer campo (`FocusFirstField`). B1: sin fecha elegida la fila muestra "Hoy · día mes" (el pedido se crea hoy; el valor sigue vacío). El selector de edad de los términos (`accept-terms-button`) es un `<input type="date">` nativo de fecha de nacimiento: no se reutiliza porque el calendario de la venta solo admite fechas futuras y no tiene selector de año. B5 usa `drawer-mobile`. Aparte: el error "Invalid file type" al crear un producto digital era la validación de `fileType` (solo minúsculas y `/`) frente al placeholder "PDF, ZIP, MP3": ahora acepta mayúsculas y MIME reales.

| # | Archivo | Dónde verlo | Actual | Cambiar por | Por qué |
|---|---|---|---|---|---|
| B1 | `sales/.../item-suffixes/date-item.tsx` | `/new-sale`, diálogo de cobro, fila de fecha y hora | `DropDrawer` | `PopoverDrawer` | Es un panel con calendario, no un menú. Tiene atajos de teclado (`h` enfoca la hora) para revisar |
| B2 | `sales/.../item-suffixes/notes-item.tsx` | `/new-sale`, fila de notas | `DropDrawer` | `PopoverDrawer` | Panel con textarea |
| B3 | `sales/.../item-suffixes/customer-item.tsx` | `/new-sale`, fila de cliente | `DropDrawer` | `PopoverDrawer` | Panel con input |
| B4 | `sales/.../item-suffixes/digital-email-item.tsx` | `/new-sale`, fila de email de entrega digital | `DropDrawer` | `PopoverDrawer` | Panel con input |
| B5 | `product-expiry/components/recent-reports-dialog.tsx` | `/stores/:sub/products/expiry`, botón de reportes recientes | `Dialog` sin `responsive` | `Dialog responsive="drawer-mobile"` | Lista con scroll; único diálogo de negocio que en celular sigue centrado |

## 4. C. Código muerto (HECHO, 2026-11-25)

| # | Archivo | Qué hacer | Por qué |
|---|---|---|---|
| C1 | `products/components/edit-form/edit-product-form-dialog.tsx` (+ su línea en `edit-form/index.ts` y el tipo `EditProductFormDialogProps`) | Borrar | Nadie lo renderiza; el diálogo de edición real es `edit-product-form.tsx` |
| C2 | `global/components/dialog/dialog.tsx` y `global/types/dialog.types.ts` | Quitar la variante `fullscreen-mobile` | Cero consumidores; deja unas 7 ramas muertas |

## 5. D. Mover `DropDrawer` a la base (DECIDIDO: no se mueve; ver Estado)

Mover `features/shadcn/components/ui/dropdrawer.tsx` a `global/components/drop-drawer/` y actualizar el import en los 23 archivos (solo el import, sin cambio de comportamiento):

| Archivo | Dónde verlo |
|---|---|
| `layout/components/user-avatar-menu.tsx` | Menú del avatar, barra superior de cualquier pantalla privada |
| `products/components/product-card-row.tsx` | `/stores/:sub/products`, "⋯" de cada producto |
| `products/.../admin-detail/variant-card-row.tsx` | `/stores/:sub/products/:id`, "⋯" de cada variante |
| `product-expiry/components/batch-row-actions.tsx`, `expiry-tracked-section.tsx` | `/stores/:sub/products/expiry` |
| `profile/components/profile-header-toolbar.tsx` | `/profile` |
| `sale-events/components/sale-event-card-row.tsx` | `/stores/:sub/products/promotions` |
| `sales/components/order-card-row.tsx` | `/stores/:sub/orders` |
| `sales/components/pos-branch-selector.tsx`, `pos-store-selector.tsx` | `/new-sale` |
| `sales/.../item-suffixes/*.tsx` (7 archivos: branch, modality, payment, date, notes, customer, digital-email) y `steps/checkout-single-step.tsx` | `/new-sale` |
| `stores/components/branch-card-row.tsx` | `/stores/:sub/operations/branches` |
| `stores/components/store-card.tsx` | `/stores` |
| `stores/components/store-header-toolbar.tsx` | `/stores/:sub/*` |
| `storefront/.../storefront-mobile-menu.tsx`, `storefront-product-list-container.tsx` | Tienda pública: solo cambia el import |

## 6. Riesgos y decisiones

1. **Hoja sobre hoja (A2, A3, A6): resuelto el 2026-11-25 con el anidado automático de `Drawer`.** Análisis original: el `Dialog` y el `DropDrawer` usan `Drawer` en celular, y el `DropDrawer` no usa la versión anidada de vaul. Los filtros (`FiltersDialog`) son un drawer en celular, así que un `DropDrawer` adentro abriría una hoja sobre otra. Hoy ya pasa con los `DropDrawer` del diálogo de cobro en `/new-sale`. Antes de tocar `OptionSelect`, probarlo en celular y, si hace falta, darle soporte `nested` al `DropDrawer`.
2. **Tienda pública (no se toca, regla del proyecto):** `cart-drawer` (`Sheet`, `/s/:sub`), `storefront-account-menu` y `storefront-product-list-container` (`DropdownMenu`), `checkout-form` (`Dialog` sin responsive, `/s/:sub/checkout`) y `product-image-gallery` (visor a mano compartido con `/stores/:sub/products/:id`; ver 3f §3).
3. **Excepciones de 3f:** el modo pantalla completa del POS y `cookie-banner` (ya resuelto en la 3e). `checkout-success-overlay` dejó de ser excepción: se rehízo con el `Dialog` global.

## 7. Opcionales (no sacan nada de shadcn) — HECHO `ReasonDialog` y `Tooltip`; PENDIENTE los renombres

- **`ReasonDialog` base.** Ocho diálogos repiten título, descripción, campo de motivo y pie (`UndoHandover`, `ReturnToStore`, `VoidPaymentReason` y `ResendDigitalLink` en `/stores/:sub/orders/:orderId`; `CancelSupplierPayment` en `/operations/cash-registers`; `VoidStoreExpense` en `/analytics/balance`; `VoidCashMovement` en la lista de movimientos de caja; `CloseReportButton` dentro de los diálogos de reportes de vencimientos). Se deduce por tamaño y estructura; solo se leyó `undo-handover` completo. 3f ya proponía algo parecido para "escribí el nombre para confirmar" y lo dejó para cuando haya un tercer caso.
- **`Tooltip` base.** 29 archivos importan el `tooltip` de shadcn directo. No es una ventana, pero para el objetivo de "nada sale de shadcn" hace falta un `Tooltip` global.
- **Nombres que engañan** (hecho en `refactor/cleanup-and-overlay-leftovers`): ahora `followers-dialog`, `following-dialog`, `sale-event-detail-dialog`, `cancel-deletion-dialog` y `delete-confirmation-dialog`.

## 8. Ramas propuestas (histórico: al final se hizo todo en `refactor/continue-ui-refactoring-1`)

| Rama | Contenido | Riesgo |
|---|---|---|
| `chore/popups-dead-code` | C1, C2 | Bajo |
| `refactor/drop-drawer-to-global` | Sección 5 | Bajo (solo imports) |
| `refactor/popups-wrong-wrapper` | B1 a B5 y A1 | Bajo a medio (B1 por los atajos) |
| `refactor/popups-base-components` | `BottomSheet` y `AutocompleteField`, y su uso en A5 y A7 | Medio |
| `refactor/option-select-drop-drawer` | A2, A3, A6, A4 (con prueba de hoja sobre hoja) | Medio a alto |
| Opcional | `ReasonDialog`, `Tooltip` base, renombres | Bajo |

Al mergear cada rama, sumar su fila al historial de `refactor-log.md` y corregir la lista "Drawers" de ese archivo (§ Drawers), que sigue nombrando como pendientes archivos que ya se migraron.

## 9. Segunda tanda (2026-11-25)

- **C hecha:** `EditProductFormDialog` borrado (con su línea de `index.ts` y su tipo) y variante `fullscreen-mobile` fuera del `Dialog`, de `DialogResponsiveVariant` y de las stories.
- **E:** se deja todo como está (tienda pública y excepciones).
- **Tooltip base:** `features/global/components/tooltip/tooltip.tsx` (misma API que el de shadcn, que se borró). Los 37 archivos que lo importaban (incluido uno de la tienda pública, solo el import) apuntan al nuevo. Animación en `app/globals.css` (`.tooltip-content`): entra desde el lado del disparador con un pequeño wiggle, sale con fade y deslizamiento, y con `prefers-reduced-motion: reduce` solo hace fade. Radio 4 px.
- **`CheckoutSuccessOverlay`:** rehecho con el `Dialog` global (`drawer-mobile`): check con animación, número y total grandes, botón "Listo" y barra que muestra lo que falta para el cierre automático (2 s). Enter y Space siguen cerrándolo.
- **`ReasonDialog`:** al momento de escribir esto estaba sin tocar (después se creó, ver §10). Dónde se usan los diálogos candidatos (para revisarlos en el navegador antes de decidir):

| Diálogo | Archivo | Dónde se ve |
|---|---|---|
| `UndoHandoverDialog` | `sales/components/order-detail/undo-handover-dialog.tsx` | `/stores/:sub/orders/:orderId`: botón de deshacer entrega en un pedido ya entregado (no digital), solo owner/admin y dentro de las 48 h |
| `ReturnToStoreDialog` | `sales/components/order-detail/return-to-store-dialog.tsx` | Mismo detalle de pedido: botón "volver a tienda" cuando el envío está `IN_TRANSIT` |
| `VoidPaymentReasonDialog` | `sales/components/order-detail/void-payment-reason-dialog.tsx` | Mismo detalle de pedido: anular un pago cobrado (pedido no cancelado ni completado); este diálogo aparece cuando el turno de caja del pago ya está cerrado |
| `ResendDigitalLinkDialog` | `sales/components/order-detail/resend-digital-link-dialog.tsx` | Mismo detalle de pedido, panel de descargas digitales: botón "Reenviar" (pedido con descargas liberadas) |
| `CancelSupplierPaymentDialog` | `cash-registers/components/supplier-payments/cancel-supplier-payment-dialog.tsx` | `/stores/:sub/operations/cash-registers`: tabla de pagos a proveedores, acción cancelar |
| `VoidStoreExpenseDialog` | `cash-registers/components/balance/void-store-expense-dialog.tsx` | `/stores/:sub/analytics/balance`: lista de gastos de la tienda, acción anular |
| `VoidCashMovementDialog` | `cash-registers/components/void-cash-movement-dialog.tsx` | Lista de movimientos de caja con `canVoid`: panel del turno en el POS (`/new-sale`) y paso de checklist al cerrar el turno. En el detalle de turno del admin la lista no permite anular |
| `CloseReportButton` | `product-expiry/components/close-report-button.tsx` | Dentro de los diálogos de reportes de lotes de `/stores/:sub/products/expiry` (aprobar/rechazar corrección o renovación, ver reporte y editar reporte: "Rechazar" y "Retirar reporte") |

Las rutas y condiciones salen de leer el código, no se probaron en el navegador.

## 10. Diálogos de motivo (2026-11-25)

Decisión intermedia (después se creó el `ReasonDialog`, ver la actualización de abajo): no crearlo todavía. Los 7 diálogos de motivo usan `Dialog` + `Form` global (`footer="dialog"`), que ya maneja el envío, el toast de cargando/éxito/error y el pie. Los 4 que lo armaban a mano (`CancelSupplierPaymentDialog`, `VoidStoreExpenseDialog`, `VoidCashMovementDialog` y `CloseReportButton`) pasaron al `Form`; los 3 de órdenes (`UndoHandover`, `ReturnToStore`, `VoidPaymentReason`) ya lo usaban. `ResendDigitalLink` ya usaba `Form` (pide un email, no un motivo). Las respuestas "lista vieja" (ya anulado, no existe...) de `VoidStoreExpense` y `VoidCashMovement` cierran y recargan dentro del `formAction`. Con `Form`, el botón de confirmar queda desactivado mientras un campo tiene error (los tests esperan a que el error desaparezca). Si más adelante molestan las ~15 líneas repetidas (cabecera, cuerpo y campo), el paso siguiente sería un `ReasonDialog` armado con `Dialog` + `Form` + `InputField`.

### Actualización: `ReasonDialog` creado

Después de pasar los 4 al `Form`, Horacio pidió el `ReasonDialog`. Está en `features/global/components/dialog/reason-dialog.tsx` (props en `dialog.types.ts`): `Dialog` + `Form` global + un `InputField` de tipo textarea, con `title`, `icon`, `description`, `children` (aviso sobre el campo), `required`, `maxLength`, `schema` opcional, `destructive`, `successMessage`, `onSubmit(reason)` y `onSuccess`. Lo usan los 7: `UndoHandover`, `ReturnToStore` (motivo opcional), `VoidPaymentReason` (con el aviso del turno cerrado en `children`), `CancelSupplierPayment`, `VoidStoreExpense`, `VoidCashMovement` y `CloseReportButton`. `ResendDigitalLink` queda con `Dialog` + `Form` porque pide un email, no un motivo (tampoco está hecho a mano). Test: `__tests__/features/global/components/reason-dialog.test.tsx`.
