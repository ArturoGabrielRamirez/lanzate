# Auditoría: componentes nativos vs. globales (insumo de `refactor/global-components-sweep`)

Fecha: 2026-10-19 · Base: dev @ v0.103.3 · Solo lectura, sin cambios de código.

**Método y límites.** Inventario por script sobre `features/` y `app/` (excluye `features/shadcn/components/ui/`). Cada ocurrencia se clasificó por su `className`, rol y nombre de archivo; **no se leyó línea a línea**. Confirmar el caso al implementar. Los números salen del script y reemplazan los del informe anterior (que usaba un regex más angosto para colores).

## 0. Resumen

| Tipo | Ocurrencias | Archivos | Migrar | Excepción legítima | Código muerto |
|------|------------|----------|--------|--------------------|---------------|
| `<button>` | 111 | ~63 | ~75 | ~24 | 12 |
| `<input>` | 42 | 25 | ~20 | ~16 | 3 |
| `<select>` | 13 | 12 | 13 | 0 | 0 |
| `<textarea>` | 3 | 3 | 3 | 0 | 0 |
| Colores de paleta/hex en `.tsx` | — | 121 (93 fuera de emails/print/flyer) | ver §5 | 28 archivos | — |

**Hallazgos que condicionan el plan:**
1. `features/shadcn/components/{bottom-menu,discover-button,dynamic-toolbar}.tsx` **no se importan desde ningún lado** (bottom-menu y discover-button solo entre sí). Son restos de template: borrar (−12 buttons, −3 inputs, −7 colores).
2. **No existe primitiva `Checkbox`** en `features/shadcn/components/ui/`. Los 6 `<input type="checkbox">` no tienen reemplazo hasta crearla (o usar `SwitchField` si el diseño lo permite).
3. **No hay tokens semánticos `success` / `warning` / `info`** en `app/globals.css` (solo `destructive` y `chart-*`). Los verdes/ámbar/rojos de estado no se pueden migrar sin crearlos primero → va en la rama de tokens, no en esta.
4. El `Button` global (`features/global/components/button`) ya cubre `variant="link" | "ghost" | "outline" | "destructive"`, `size="icon-xs" | "icon-sm"`, `tooltip` y `hideTextOnMobile`. Casi todos los botones "sueltos" entran sin extender el componente.
5. Existen `InputField`, `NumberField`, `SelectField`, `SwitchField` (RHF) en `features/global/components/form/` y `Input`, `Textarea`, `Select`, `Collapsible`, `Tabs`, `Field`, `InputGroup` en `shadcn/ui`.

## 1. Código muerto (borrar)

| Archivo | Evidencia |
|---------|-----------|
| `features/shadcn/components/bottom-menu.tsx` | Solo referenciado por `discover-button.tsx` |
| `features/shadcn/components/discover-button.tsx` | Solo referenciado por `bottom-menu.tsx` |
| `features/shadcn/components/dynamic-toolbar.tsx` | Sin importadores |

`wheel-picker` (`shadcn/components/wheel-picker*`) **sí se usa** (`schedule-edit-dialog.tsx`): se queda.

## 2. `<button>` — clasificación

### A. Icono solo / acción chica → `Button variant="ghost" size="icon-xs|icon-sm"` (≈22)
- Trigger de tooltip informativo, patrón idéntico `flex h-7 w-7 … text-muted-foreground hover:bg-muted` en 6 cards de settings: `settings/payments/{minimums-taxes,payment-settings,shipping-settings}-card.tsx`, `settings/pos/{pos-checkout,pos-display,pos-permissions}-card.tsx`. **Candidato a extraer un `InfoTooltipButton` global** (una sola pieza en vez de 6 copias).
- Cerrar / acciones de Navi: `panel-header-content.tsx:38`, `navi-chat-card.tsx:340`, `navi-bubble.tsx:47`, `navi-store-selector.tsx`.
- `order-refund-dialog.tsx:101`, `payment-card-row.tsx:233`, `schedule-card.tsx:129`, `storefront-home.tsx:112` (carrito, tiene TODO), `post-checkout-banner.tsx:57`.
- Stepper `+/−` dentro de `form/number-field.tsx:184` (ya es un componente global: migrar adentro).

### B. Texto tipo link → `Button variant="link"` (o `ghost` + `size="xs"`) (≈14)
`edit-employee-dialog.tsx:129`, `invite-employee-dialog.tsx:151`, `navi-mismatch-banner.tsx:18,25`, `chat-thread-view.tsx:39`, `navi-bubble.tsx:77`, `surcharge-field.tsx:38`, `advanced-payment-section.tsx:36`, `pos-visibility-section.tsx:48`, `pos-last-orders.tsx:152`, `checkout-single-step.tsx:439`, `post-payment-banner.tsx:77`, `expiry-warning-chip.tsx:46`, `branch-activity-timeline-bar.tsx:19`.

### C. Botones de acción reales (con texto, formularios) → `Button` / `CancelButton` / `LoadingSubmitButton` (≈20)
- `cookie-banner.tsx` ×6 (aceptar / rechazar / configurar).
- `legal-edit-form.tsx` ×3 y `store-legal-edit-form.tsx` ×4 (toolbar de edición + guardar).
- `expiry-tracked-section.tsx` ×4 (+ `batch-table.tsx:120`), `sale-events-table.tsx:60`.
- `checkout-order-step.tsx` ×2, `checkout-single-step.tsx:637,654`, `checkout-fulfillment-step.tsx:89`.
- `profile-stats.tsx` ×2, `options-variants-step.tsx:1646`, `schedule-edit-dialog.tsx:237`.
- `navi-chat-card.tsx` (143, 155, 186, 350), `navi-bubble.tsx` (62, 85), `ai-assistant-panel.tsx:207`, `chat-message-list.tsx:48`, `conversation-list-view.tsx:47`.

### D. Controles seleccionables (radio/tab/acordeón disfrazados) — decidir por patrón (≈14)
| Archivo | Qué es | Reemplazo sugerido |
|---------|--------|--------------------|
| `guide-item.tsx`, `guide-section.tsx` | Acordeón | `Collapsible` (ya existe en `ui/`) |
| `dashboard-mode-toggle.tsx` | Toggle de 2 modos | `Tabs` o un `ToggleGroup` global |
| `storefront-language-switcher.tsx`, `storefront-account-menu.tsx` | Trigger de menú | `DropdownMenuTrigger asChild` + `Button` |
| `variant-selector.tsx:50`, `card-brand-selector.tsx:36`, `selectable-tile.tsx` ×2, `generic-step-indicator.tsx:66`, `pos-checkout-footer.tsx:73` | Chips/tiles de selección única o múltiple | Crear `ToggleGroup`/`SelectableChip` global **o** documentar como excepción |
| `product-admin-image-grid.tsx` ×3, `product-image-gallery.tsx` ×4 | Galería: flechas y miniaturas | Flechas → `Button icon`; miniatura se queda (excepción) |

### E. Excepciones legítimas (dejar, con comentario `eslint-disable` explicado cuando exista la regla) (≈8)
`entity-banner.tsx` ×4 (superficies clickeables que cubren todo el banner), `bottom-nav-bar.tsx:102` y `bottom-nav-item.tsx` ×2 (ya son el componente global de navegación), `print-page-shell.tsx` ×2 (impresión), `stores-list-keyboard-shortcuts-provider.tsx:28` (trigger oculto `aria-hidden`).

## 3. `<input>` — clasificación

| Grupo | Dónde | Reemplazo |
|-------|-------|-----------|
| Texto / email / número (≈10) | `edit-employee-dialog` (159, 174, 187), `invite-employee-dialog:119`, `sale-event-form:170,248`, `ResendConfirmationForm:47`, `customer-item:65`, `expiry-tracked-section:141`, `options-variants-step:1657` | `InputField` (si hay RHF) o `ui/Input` |
| Fecha / hora (5) | `activity-log-filters` ×2, `analytics-filters` ×2, `date-item:152` | `ui/Input type="date"` por ahora; evaluar `Calendar` + `Popover` (ya en `ui/`) |
| Checkbox (6) | `edit/invite-employee-dialog`, `sale-event-form` ×2, `claimable-order-card`, `storefront-claimable-order-card` | **Crear `Checkbox` primero** |
| Búsqueda (1 vivo) | `bottom-nav-search.tsx:51` | `ui/Input` / `InputGroup` |
| Range (4) | `canvas-editor-view` ×2, `crop-view`, `background-remover-view` | Excepción (editor de imagen); opcional `Slider` |
| File / hidden / sr-only / color (≈12) | `media-upload-zone`, `edit-store-images-button`, `store-header-visual` ×2, `pos-page-content:450`, `variant-selector` ×2 (hidden), `store-theme-color-field` | Excepciones legítimas |

## 4. `<select>` y `<textarea>`

**`<select>` (13)** → `SelectField` (RHF) o `ui/Select`:
`edit-employee-dialog:113`, `invite-employee-dialog:135`, `sale-event-form:188,222`, `legal-edit-form:105`, `create-batch-dialog:159`, `report-batch-dialog:145`, `edit-product-form-content:221`, `checkout-fulfillment-step:132`, `checkout-payment-step:205`, `pos-checkout-dialog:145`, `alert-settings-content:269,325`.

**`<textarea>` (3)** → `ui/Textarea`: `legal-edit-form:184`, `notes-item:67`, `store-legal-edit-form:141`.

Riesgo: los que hoy usan `register()` de RHF necesitan `Controller` / `SelectField`; cambia la altura (`h-9`) y el padding. Verificar en pantalla.

## 5. Colores hardcodeados (insumo para la rama de tokens, **no** para esta)

- 121 archivos `.tsx` con clases de paleta (`bg-red-500`, `text-amber-700`…) o `#hex`. **28 son legítimos** (emails, `print/`, flyer/OG/Satori, iconos) ≈190 hits.
- Los 93 restantes. Mayores: `deletion-countdown` (18), `options-variants-step` (14), `schedule-edit-dialog` (12), `order-refund-dialog` (12), `stock-availability-card` (8), `pos-header-indicators` (6), `balance-bar` (6), `navi-overlays` (6; mascota, probablemente legítimo).
- Prerrequisito: definir `--success`, `--warning`, `--info` (+ `-foreground`, claro/oscuro) en `app/globals.css`. Sin eso, el reemplazo solo cambia de lugar el hardcode.
- Nota: `agent-os/standards/frontend/css.md` todavía muestra `bg-gray-100` / `bg-blue-500` como ejemplo "Correcto" (líneas ~20-30): contradice la regla de paleta. Actualizar junto con los tokens.

## 6. Types dentro de `.tsx` (rama 4)

52 archivos. Por feature: `global` 12, `shadcn` 7 (props de primitivas generadas: probable excepción), `stores` 6, `storefront` 6, `products` 6, `billing` 4, `profile` 3, `layout` 3, resto 1 c/u.

## 6b. Overlays: diálogos, drawers, popovers, dropdowns (escaneo agregado)

El primer pase solo miraba `button/input/select/textarea`. Este escaneo cubre superposiciones. Es de **patrones de uso**, no de lectura de cada componente.

| Elemento | Estado | Detalle |
|----------|--------|---------|
| `Dialog` | Limpio | 0 imports directos de `ui/dialog` fuera de `global/components/dialog`; todo pasa por el `Dialog` global (~83 archivos con Dialog/Sheet/Drawer/DropDrawer). |
| Overlays hechos a mano | 4 casos | `product-image-gallery.tsx:215` y `product-admin-image-grid.tsx:137` (lightbox con `fixed inset-0` + `role="dialog"`), `checkout-success-overlay.tsx:36`, `cookie-banner.tsx:147`. Los lightbox deberían usar el `Dialog` global (foco, ESC, scroll lock). Success overlay y cookie banner: evaluar. |
| `ConfirmDialog` global | Poco adoptado | 6 usos. Siguen armando su propio confirm destructivo: `delete-branch-dialog`, `delete-store-button`, `profile/delete-confirmation-modal`, `cancel-order-dialog` y otros (13 archivos con `Dialog` + `variant="destructive"`). Algunos son legítimos (piden tipear el nombre); revisar uno por uno. |
| `Drawer` (ui) directo | 8 archivos | `ai-assistant-panel`, `notification-bell`, `account-notification-bell`, `store-notifier-button`, `contact-form-drawer`, `address-item`, `followers-drawer`, `following-drawer`. No hay wrapper global. Regla de memoria (`feedback_design_patterns`): drawers laterales → Dialog en desktop / bottom drawer en mobile. Verificar cuáles la cumplen. |
| `Sheet` (ui) directo | 1 | `storefront/cart-drawer.tsx`: único Sheet; probable inconsistencia con la regla anterior. |
| `DropDrawer` (ui) | 13 | Es el componente responsive de la app (dropdown en desktop, drawer en mobile). Se usa sobre todo en checkout/POS y card-rows. **Es estándar de facto**, no infiltrado; falta un wrapper global si se quiere documentar. |
| `Popover` (ui) | 7 | Campanas (3 copias de la misma idea: `notification-bell`, `account-notification-bell`, `store-notifier-button`), selectores de Navi, `address-item`, `checkout-single-step`. **Candidato a unificar las 3 campanas** en un `BellPopover` global. |
| `DropdownMenu` (ui) | 8 | `*-row-actions`, selects de estado de orden (`order-*-select`), menú de cuenta storefront, filtros. Los 3 `order-*-select` repiten el mismo patrón: candidato a un `StatusSelect` global. |
| `window.confirm/alert/prompt` | 0 | Limpio. |
| `@radix-ui/*` directo | 5 archivos | `access/gate`, `base-surface`, `item`, `typography` (`Slot`, aceptable) y `address-item` (revisar). |
| `Card` (ui) fuera de global | 13 archivos | Revisar contra `BaseCard`/`IndustrialCard`. |
| Tablas `<table>` a mano | 4 | `mp-recent-payments-table`, `expiry-tracked-section`, `options-variants-step`, `product-data-table`; global tiene `industrial-table` y `data-table`. |
| `animate-pulse` a mano | 19 archivos | Skeletons ad-hoc; hay `ui/skeleton`. |
| Badges armados con `<span>` | ≥8 archivos | `product-data-table`, `checkout-payment-step`, `pos-last-orders`, `order-tracking-client`, `card-brand-selector`, `branch-payment-card`, `payment-settings-card`, `payments-branches-section`. Global tiene `badge`. |

**Qué NO detecta este audit todavía:** formularios completos (layout, labels, errores — solo controles sueltos), toasts, tabs (6 usos de `ui/tabs`, no revisados), paginación, estados vacíos y de carga, y consistencia de espaciado/tipografía. Cada uno es otro pase.

### Sub-ramas adicionales sugeridas
| Sub-rama | Contenido | Tamaño |
|----------|-----------|--------|
| 3f `refactor/overlays-unify` | Lightbox ×2 → `Dialog`; confirms destructivos → `ConfirmDialog`; `cart-drawer` y drawers de perfil vs regla Dialog/bottom-drawer | M |
| 3g `refactor/global-bell-and-status-select` | `BellPopover` (3 campanas) + `StatusSelect` (3 selects de orden) | M |
| 3h `refactor/surfaces-badges-skeletons` | Cards/tablas/badges/skeletons ad-hoc → globales | M |

## 7. Propuesta de recorte de la rama 3

| Sub-rama | Contenido | Tamaño |
|----------|-----------|--------|
| 3a `refactor/remove-dead-shadcn-components` | Borrar los 3 archivos muertos | XS |
| 3b `refactor/global-ui-primitives` | Crear `Checkbox`; extraer `InfoTooltipButton`; decidir `ToggleGroup`/`SelectableChip` | S |
| 3c `refactor/native-form-controls` | `<input>`/`<select>`/`<textarea>`/checkbox → globales (empleados, sale-events, legal, expiry, checkout, alerts, filtros) | M-L |
| 3d `refactor/native-buttons-a-b` | Grupos A y B (iconos y links) | M |
| 3e `refactor/native-buttons-c-d` | Grupos C y D (cookie-banner, forms legales, Navi, acordeón guide, toggles) | M-L |

Orden: 3a → 3b → 3c → 3d → 3e → 3f → 3g → 3h (las tres últimas salen del §6b). Cada una con preview de Vercel y revisión visual antes de pasar a la siguiente.
Después, `feature/eslint-conventions` fija las reglas (con la lista de excepciones del grupo E y §3) para que no se reacumule.
