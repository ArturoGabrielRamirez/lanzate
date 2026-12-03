# Auditoría: componentes nativos vs. globales (insumo de `refactor/global-components-sweep`)

Fecha: 2026-10-19 · Base: dev @ v0.103.3 · Solo lectura, sin cambios de código.

**Método y límites.** Inventario por script sobre `features/` y `app/` (excluye `features/shadcn/components/ui/`). Cada ocurrencia se clasificó por su `className`, rol y nombre de archivo; **no se leyó línea a línea**. Confirmar el caso al implementar. Los números salen del script y reemplazan los del informe anterior (que usaba un regex más angosto para colores).

> **Cierre de la rama `refactor/global-components-closeout` (2026-11-26): ver §8.12.** Los controles de formulario (§8.1), las primitivas de shadcn fuera del global (§9) y los botones de fila quedaron hechos; los demás bloques de §8 siguen pendientes.
>
> **Actualizado el 2026-11-26 sobre `dev` v0.111.5 (rama `refactor/global-components-closeout`).** Este documento es el análisis original (v0.103.3); casi todo lo que listan las secciones 1 a 6d **ya está hecho**. Cada sección lleva ahora una línea "Estado 2026-11-26". Lo que **todavía falta**, recontado contra el código, está en la **§8**. Para el detalle de qué se hizo en cada versión, ver `agent-os/refactor-log.md` §3; para las excepciones, §5 de ese archivo.

| Bloque de la auditoría | Estado 2026-11-26 |
|---|---|
| §1 Código muerto | Hecho (v0.103.4, v0.104.9) |
| §2 `<button>` | Hecho: quedan 16 `<button>` + 3 `motion.button` + 3 `div role="button"`, todos documentados como excepción (`native-buttons-c-d.md`) |
| §3 `<input>` | **Hecho** en la rama de cierre (§8.12): solo quedan las excepciones |
| §4 `<select>` / `<textarea>` | **Hecho**: 0 `<select>` y 0 `<textarea>` nativos |
| §5 Colores | **Pendiente** (la rama de tokens crea las variables, falta migrar los usos) |
| §6 Tipos en `.tsx` | **Pendiente** |
| §6b Overlays | Hecho salvo 4 cabos sueltos (§8.3) |
| §6c Formularios, estados, navegación, tipografía, i18n de formato | Estados hechos (3i); el resto **pendiente** (§8.4 a §8.8) |
| §6d `Select` de shadcn directo | **Hecho**: 13 → 0 (solo `list-pagination`, excepción) |
| §7 Sub-ramas 3a a 3e | Hechas (3a v0.103.4, 3b v0.103.5, 3c v0.104.1, 3d v0.104.7, 3e tandas hasta `native-buttons-remaining` v0.111.5) |

## 0. Resumen (de la auditoría original, v0.103.3)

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
3. **No hay tokens semánticos `success` / `warning` / `info`** en `app/globals.css` (solo `destructive` y `chart-*`). Los verdes/ámbar/rojos de estado no se pueden migrar sin crearlos primero → va en la rama de tokens, no en esta. *(2026-11-26: las variables ya existen, claro y oscuro; faltan las utilidades de color y la migración. Ver §8.7.)*
4. El `Button` global (`features/global/components/button`) ya cubre `variant="link" | "ghost" | "outline" | "destructive"` (y desde la rama `refactor/continue-ui-refactoring-1`, `"warning" | "info" | "success"`), `size="icon-xs" | "icon-sm"`, `tooltip` y `hideTextOnMobile`. Casi todos los botones "sueltos" entran sin extender el componente.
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
- **Corrección (3b):** los 6 botones `h-7 w-7` de `settings/payments/*` y `settings/pos/*` no eran tooltips informativos sino el chevron de expandir/contraer de la card. Se extrajo `ExpandToggleButton` (`features/global/components/button/expand-toggle-button.tsx`) y se adoptó en esas 6 cards. Quedan otros chevrones de expandir sin migrar (p. ej. `order-card-row`, `payment-card-row`, `product-card-row`, `legal-edit-form`).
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
| Badges armados con `<span>` | ≥8 archivos | `product-data-table`, `checkout-payment-step`, `pos-last-orders`, `order-tracking-client`, `card-brand-selector`, `branch-payment-card`, `payment-settings-card`. (`payments-branches-section` se borró el 2026-12-03 por ser código muerto; ver `agent-os/specs/2026-12-01-settings-reorganization/spec.md`.) Global tiene `badge`. |

**Estado de §6b al 2026-11-25** (el cuadro de arriba es el escaneo original; lo de las filas ya se resolvió salvo lo que dice "tienda pública"):

| Elemento | Hoy |
|----------|-----|
| `Dialog` | Sigue limpio. Además `ReasonDialog` (7 diálogos de motivo) y `ConfirmDialog` (21 usos) se apoyan en él |
| Overlays hechos a mano | Lightbox del admin → `ImageLightbox` (v0.105.8); `checkout-success-overlay` rehecho con el `Dialog` (2026-11-25); `cookie-banner` resuelto en la 3e. Queda `product-image-gallery.tsx` (tienda pública) |
| `ConfirmDialog` | 21 usos; los 9 confirms a mano y las tres confirmaciones destructivas están hechos (v0.105.6 y v0.105.7) |
| `Drawer` (ui) directo | 0 fuera de los componentes base (`ai-assistant-panel` y `entity-banner` migraron el 2026-11-25) |
| `Sheet` (ui) directo | Solo `cart-drawer` (tienda pública) y `SheetDrawer` |
| `DropDrawer` | 22 archivos. Se decidió **no** crear un wrapper ni moverlo: es un componente de la comunidad (jiaweing/DropDrawer) que vive donde lo instala el CLI de shadcn, con una nota de origen en el archivo. Los componentes de la app lo usan por `OptionSelect`, `NumberFieldUnitSelect`, `EntityBanner` y las hojas del cobro |
| `Popover` (ui) | `BellPopover`, `PopoverDrawer` y `AutocompleteField` (v0.105.10, v0.105.12 y 2026-11-25) |
| `DropdownMenu` (ui) | Solo dentro de `DropDrawer` y en la tienda pública |
| `Tooltip` | `Tooltip` global (`features/global/components/tooltip/`, 2026-11-25); el de shadcn se borró |
| Sub-ramas 3f y 3g | Cerradas |

**Cubierto en §6c:** formularios (labels/errores), toasts, tabs, paginación, estados vacíos/carga/error, navegación i18n, tipografía, z-index, imágenes y formato de fechas.

**Todavía fuera del audit:** accesibilidad real (foco, `aria-*`, contraste), consistencia de espaciado entre páginas, animaciones (Framer Motion) y responsive mobile. Requieren revisión visual en navegador, no se detectan por grep.

### Sub-ramas adicionales sugeridas
| Sub-rama | Contenido | Tamaño |
|----------|-----------|--------|
| 3f `refactor/overlays-unify` | Lightbox ×2 → `Dialog`; confirms destructivos → `ConfirmDialog`; `cart-drawer` y drawers de perfil vs regla Dialog/bottom-drawer | M |
| 3g `refactor/global-bell-and-status-select` | `BellPopover` (3 campanas) + `OptionSelect` (3 selects de orden) + popover de dirección. **Cerrada** (v0.105.10 a v0.105.12) | M |
| 3h `refactor/surfaces-badges-skeletons` | Cards/tablas/badges/skeletons ad-hoc → globales | M |

## 6c. Pase ampliado: formularios, feedback, navegación, tipografía, i18n de formato

Escaneo por patrones de uso (conteos de archivos; no se leyó cada uno). Cubre los huecos que dejó §6b.

### Formularios
| Item | Hallazgo |
|------|----------|
| `<form>` nativo sin el `Form` global | 8: `edit/invite-employee-dialog`, `edit-variant-form`, `generate-flyer-dialog`, `sale-event-form`, `storefront/checkout-form`, `store-theme-editor-dialog`, `edit-profile-dialog`. Los 2 de empleados y `sale-event-form` son los mismos que usan controles nativos (§3): se arreglan juntos en 3c. |
| `<label>` nativo | 9 archivos (los mismos más `pos-visibility-section`, `delete-branch-dialog`, `delete-store-button`, `variant-selector`, `legal-edit-form`). Reemplazo: `FieldLabel` / `Label`. |
| `useForm` directo | 7; `yupResolver` en 33 archivos. El estándar (Yup + RHF) se cumple en general. |
| Error de formulario/lista a mano | **24 archivos** con `<p className="text-destructive">` propio. 8 son *fetchers* de lista (`product-list-fetcher`, `order-list-fetcher`, `branch-list-fetcher`, `sale-event-list-fetcher`, `batch-list-fetcher`, `inventory-list-fetcher`, `activity-log-fetcher`, …): **mismo patrón repetido → un `ErrorState` global**. El resto son errores de campo → `FieldError`. |

### Feedback y estados
| Item | Hallazgo |
|------|----------|
| Toasts | **Limpio**: todo `sonner` (156 `error`, 84 `success`, 6 `info`, 3 `warning`, 1 `promise`). Sin librerías mezcladas. |
| Estado vacío | **No existe `EmptyState` global.** ~34 archivos arman su `<p>` de "sin resultados". Candidato claro a componente global (icono + título + descripción + CTA opcional). |
| Loading | `ui/skeleton` en 32 archivos, pero `animate-pulse` a mano en 19 y spinners `animate-spin` sueltos en 32. Falta un `Spinner` global y reemplazar los pulse manuales por `Skeleton`. |
| `loading.tsx` / `error.tsx` por ruta | **0 y 0** en `app/`; solo 1 `not-found.tsx`. Un error de render en cualquier página cae en la pantalla genérica de Next. Evaluar `error.tsx` en `(private)` y `stores/[subdomain]`. |
| `ui/alert` | 2 usos; 2 banners de aviso armados a mano con colores. Alinear con `Alert` + variantes `success/warning/info` (depende de los tokens de §0). |
| Tooltips | `title=` nativo en solo 4 elementos HTML (el resto de las coincidencias son props `title` de componentes). **Limpio**; `Tooltip` de `ui` y `tooltip` del `Button` global cubren el caso. |

### Navegación
| Item | Hallazgo |
|------|----------|
| `next/link` directo | ~20 archivos (`notification-bell`, `guide-item`, `mercadopago-connect-card`, `mp-reauth-alert-banner`, `pos-store-selector`, `store-access-denied`, `followers/following-drawer`, `private-profile-card`, `profile-tabs`, `user-profile-not-found`, …). El resto usa `Link` de `@/i18n/navigation`. **Verificar**: un `next/link` con ruta sin prefijo de locale puede perder el idioma. |
| `useRouter` / `usePathname` de `next/navigation` | 25 archivos (`analytics-filters`, `my-orders-paginator`, `billing-history-paginator`, `subscription-upgrade-button`, `user-avatar-menu`, `language-switcher`, `create-batch-dialog`, `correction-approval-dialog`, …). Mismo riesgo de locale; algunos son legítimos (el `language-switcher` necesita la ruta real). Auditar uno por uno antes de cambiar. |
| `<a href="/…">` interno | 0. Limpio. |
| Paginación | El componente global se usa en 10 archivos, pero hay **2 paginadores propios** (`my-orders-paginator`, `billing-history-paginator`) y `product-pagination` aparte. Candidato a absorber en el global. |
| Tabs | `ui/tabs` en 6 lugares y 0 tabs hechos a mano. **Limpio.** (`dashboard-mode-toggle` y los selectores de §2-D son los únicos "tab-likes" fuera de `Tabs`.) |
| Encabezado de página | `PageHeader` global en solo **3 de 75** `page.tsx`. Hay `<h1>`-`<h6>` nativos en 64 archivos. Falta definir si cada página debe usar `PageHeader`; hoy cada una arma el suyo. |

### Tipografía, tamaños y capas
| Item | Hallazgo |
|------|----------|
| Texto con tamaño arbitrario | 64 archivos con `text-[Npx]`: **`text-[10px]` ×60 y `text-[11px]` ×58** dominan. Indica que falta un escalón en la escala (`text-2xs`). Definir tokens en `@theme` y reemplazar. |
| `<h1>–<h6>` nativos | 64 archivos (fuera de emails/print/typography); `Title`/`Typography` global se usa en 108. Mezcla de ambos estilos. |
| `z-index` | `z-10` ×69, `z-50` ×26, `z-20` ×12, `z-30` ×4, `z-40` ×2, más `z-200` y `z-300` sueltos (POS fullscreen y otro). Definir una escala (`z-dropdown`, `z-modal`, `z-toast`) para evitar choques entre overlays. |
| `rounded-[..]` / `shadow-[..]` | 13 y 5 archivos. Menor; mapear a tokens `--radius-*`. |
| `style={{}}` inline | 72 archivos (fuera de emails/print/flyer). Muchos serán valores dinámicos legítimos (anchos, colores del tema de tienda); revisar los estáticos. |
| Iconos | **Limpio**: `lucide-react` en 389 archivos; `react-icons/si` solo en 6 para logos de marca (MercadoPago, etc.), aceptable. |

### Imágenes
`<img>` nativo en **15 archivos** vs `next/image` en 30. Legítimos probables: `avatar`, `lanzate-mark`, galerías/editor de media (blob/canvas), `mp-dynamic-qr-block` (data URL del QR), logos del landing. A revisar: `payment-collection-card`, `storefront-account-menu`, `profile-header-visual`, `preview-header`, `s/[subdomain]/profile/page.tsx`.

### Formato de fechas, números y locale
| Item | Hallazgo |
|------|----------|
| `toLocale*String()` directo | 44 archivos |
| `new Intl.NumberFormat/DateTimeFormat` directo | 16 archivos (vs `formatCurrency` global en 48) |
| `'es-AR'` / `'es-ES'` fijos | **51 archivos**. Con `next-intl` ya hay locale activo; estos formatos ignoran el idioma del usuario (ej. `ProductReviews` formatea fecha con `es-ES`). Rama propia: `refactor/locale-aware-formatting`. |

### Sub-ramas adicionales (de 6c)
| Sub-rama | Contenido | Tamaño |
|----------|-----------|--------|
| 3i `refactor/global-states` | `EmptyState`, `ErrorState` (8 fetchers), `Spinner`; reemplazar `animate-pulse` manual por `Skeleton`; `error.tsx`/`not-found.tsx` por segmento | M |
| 3j `refactor/form-leftovers` | `<form>`, `<label>` y errores de campo nativos (se solapa con 3c: hacerlos juntos si 3c no los absorbe) | S-M |
| 3k `refactor/locale-aware-formatting` | `toLocale*`, `Intl.*` directos y `es-AR/es-ES` fijos → helpers globales con locale activo | M |
| 3l `refactor/navigation-i18n` | Verificar y migrar `next/link` y `next/navigation` a `@/i18n/navigation`; absorber los 2 paginadores propios | S-M |
| (rama de tokens) | Escala `text-2xs`, escala `z-*`, radios/sombras y colores `success/warning/info` | M |

## 6d. El `Select` de shadcn usado directo (2026-11-25, sin migrar)

El §4 de arriba cuenta los `<select>` **nativos** (13, hoy 1). Este es otro hueco: el campo global es `SelectField` (`features/global/components/form/select-field.tsx`), que envuelve el `Select` de shadcn y trae etiqueta, asterisco, error, descripción, placeholder traducido, el alto y el radio de 4 px de los demás campos (`FIELD_HEIGHT_CLASSNAME`, `FIELD_RADIUS_CLASSNAME`), y funciona con el formulario global o controlado (`value` + `onChange`). Lo usan 21 archivos. Pero **14 archivos importan el `Select` de shadcn directo** y arman su propia etiqueta, ancho y estilo (más el de la tienda pública, que no se toca, y el propio `SelectField`).

Lo que sale de leer el código; no se miró en el navegador, así que "se ve distinto" es una sospecha (alto y radio propios), no un hecho. La columna "¿Migrar?" queda vacía a propósito: se completa revisando cada caso.

| Archivo | Qué es | ¿Migrar? |
|---|---|---|
| `landing/components/contact-form.tsx` | Categoría del contacto, con `Controller` del formulario a mano | |
| `landing/components/support-reply-form.tsx` | Categoría (opcional) de la respuesta de soporte, igual | |
| `stores/components/settings/pos/pos-checkout-card.tsx` (2) | Modo de cobro y modalidad por defecto: un select por fila de ajuste | |
| `stores/components/settings/pos/pos-display-card.tsx` | Notas del pedido en el POS | |
| `stores/components/settings/pos/pos-permissions-card.tsx` | Requisito de cliente | |
| `stores/components/delete-branch-dialog.tsx` (2) | Nueva sucursal principal y destino del stock | |
| `products/components/create-form/add-variant-dialog.tsx` | Valor de cada opción al agregar una variante | |
| `products/components/create-form/initial-stock-branch-field.tsx` | Sucursal del stock inicial | |
| `products/components/create-form/steps/options-variants-step.tsx` (2) | Sucursal del lote inicial | |
| `products/components/inventory/transfer-option-field.tsx` | Variante o sucursal al transferir stock | |
| `sales/components/checkout-form/steps/checkout-single-step.tsx` (2) | Medio de pago por línea del cobro (uno deshabilitado) | |
| `sales/components/checkout-form/item-suffixes/payment-item.tsx` | Medio de pago por fila del multi-pago | |
| `notifications/components/notifications-page-container.tsx` | Filtro de categoría de la página de notificaciones | |
| `global/components/pagination/list-pagination.tsx` | Tamaño de página (compacto, dentro de la paginación): probable excepción | |

**Para decidir al migrar:**
- Cuáles son campos de formulario (casi seguro `SelectField`: contacto, ajustes del POS, diálogos, producto) y cuáles son controles chicos dentro de una fila o una paginación (puede que `SelectField` no les sirva tal cual: el cobro y la paginación).
- Si `SelectField` no alcanza (opciones con ícono o descripción, tamaño compacto), ampliarlo en vez de saltárselo.
- Excepción conocida: `storefront-product-list-container` (tienda pública, no se toca).

## 7. Propuesta de recorte de la rama 3

| Sub-rama | Contenido | Tamaño |
|----------|-----------|--------|
| 3a `refactor/remove-dead-shadcn-components` | Borrar los 3 archivos muertos | XS |
| 3b `refactor/global-ui-primitives` | Crear `Checkbox`; extraer `ExpandToggleButton`; decidir `ToggleGroup`/`SelectableChip` | S |
| 3c `refactor/native-form-controls` | `<input>`/`<select>`/`<textarea>`/checkbox → globales (empleados, sale-events, legal, expiry, checkout, alerts, filtros) | M-L |
| 3d `refactor/native-buttons-a-b` | Grupos A y B (iconos y links) | M |
| 3e `refactor/native-buttons-c-d` | Grupos C y D (cookie-banner, forms legales, Navi, acordeón guide, toggles) | M-L |

Orden: 3a → 3b → 3c (+3j) → 3d → 3e → 3f → 3g → 3h; 3i–3l y la rama de tokens son independientes y pueden intercalarse. 3k y 3l tocan comportamiento (idioma/ruta): probar en es y en antes de mergear.
Después, `feature/eslint-conventions` fija las reglas (con la lista de excepciones del grupo E y §3) para que no se reacumule.

## 8. Lo que falta (recuento del 2026-11-26, `dev` v0.111.5)

**Cómo se contó.** `rg` sobre `features/` y `app/` (`*.tsx`), **sin** la tienda pública (`features/storefront`, `app/[locale]/s/`, que usa sus propios `Storefront*`), sin `features/shadcn/components/ui/` y sin `backup/`. Son conteos de archivos, no de líneas, y **no se leyó cada caso**: lo marcado "a revisar" puede resultar excepción legítima. Las auditorías cruzadas son `native-buttons-c-d`, `popups-homogenization-2026-11`, `global-states-3i`, `skeletons`, `not-found-and-errors`, `dialog-footers`, `raw-form-inputs`, `locale-formatting` y `media-unification`.

### 8.1 Controles de formulario
| Qué | Dónde | Acción |
|---|---|---|
| `<select>` nativo (1) | `product-expiry/create-batch-dialog.tsx:206` | `SelectField` |
| `<input>` nativo (3) | `auth/ResendConfirmationForm.tsx:47` (email), `sales/.../item-suffixes/date-item.tsx:153` (`type="time"`), `auth/claimable-order-card.tsx:25` (checkbox → `Checkbox`) | `InputField` / `Checkbox` |
| `Select` de shadcn directo (**13** fuera de `global`; la primera versión de este recuento decía 5 porque solo buscaba imports con comillas simples) | Los 5 de antes más `add-variant-dialog`, `transfer-option-field`, `initial-stock-branch-field`, `options-variants-step`, `delete-branch-dialog`, `pos-checkout-card`, `pos-permissions-card`, `pos-display-card` (el §6d original tenía razón) | `SelectField`, `OptionSelect` o ampliar el global. Ver §9 |
| `ui/input` / `ui/textarea` / `ui/label` / `ui/switch` / `ui/checkbox` / `ui/radio-group` directos | `input` 18 archivos, `label` 17, `textarea` 7, **`switch` 19 (≈40 usos)**, `checkbox` 3, `radio-group` 2 | Ver §9: faltan en el global un `Switch` y un `Checkbox` controlados y una etiqueta suelta |
| `<label>` nativo (4) | `options-variants-step`, `delete-store-button`, `delete-branch-dialog`, `pos-visibility-section` | `FieldLabel` / `Label` |
| `<form>` nativo (18 sin contar `Form.tsx` ni `Dialog`) | 9 diálogos de cajas (`cash-registers`), `sale-event-form`, `generate-flyer-dialog`, `edit-profile-dialog`, `invite/edit-employee-dialog`, `edit-variant-form`, `store-theme-editor-dialog`, `accept-terms-button` | **A revisar:** ver si ya usan el `Form` global por dentro. Es la 3j |
| Errores de campo a mano (`<p className="text-destructive">`, 14 archivos) | sin lista | `FieldError`; en listas, `ErrorState` (ya existe) |

### 8.2 Botones
Terminado (ver `native-buttons-c-d.md`). Quedan dos tareas anotadas en el `refactor-log`: la **portada de `/profile`** igual a la de las tiendas (cámara en `profile-header-toolbar.tsx`, borrar `onEditCover` del `EntityBanner`) y la **cantidad del carrito del POS** (`pos-cart-items`: evaluar un stepper global).

### 8.3 Overlays: cabos sueltos
| Qué | Acción |
|---|---|
| `product-image-gallery.tsx` (admin) con visor a mano | Cambiarlo por `ImageLightbox` |
| Renombrar a `*-dialog`: `followers-drawer`, `following-drawer`, `sale-event-detail-sheet`, `cancel-deletion-modal`, `delete-confirmation-modal` | Opcional (el nombre engaña, no el comportamiento) |
| Rama `actionItems` de `entity-banner.tsx` (sin callers) | Decidir: borrar |
| Landing vieja: `page.legacy.tsx`, `hero-section.tsx`, `hero-section-client.tsx`, `hero-section.types.ts`, `hero-section.svg`, `contact-form-dialog.tsx` | Borrar (código sin uso) |

### 8.4 Superficies, tablas, skeletons y badges (3h)
| Qué | Hoy | Acción |
|---|---|---|
| `<table>` a mano | 9 archivos; 4 son impresión o markdown (`cash-shift-receipt`, `order-receipt`, `order-refund-receipt`, `markdown-renderer`: excepción) | A revisar los otros 5: `mp-recent-payments-table`, `cash-shift-detail`, `expiry-report-card-row`, `expiry-tracked-section`, `options-variants-step` → `IndustrialTable*` o `data-table` |
| `Card` de shadcn fuera de `global` | 5: `user-profile-not-found`, `profile-tabs`, `private-profile-card`, `subscription-status-card`, `plan-card` | `BaseCard` / `IndustrialCard` |
| `animate-pulse` a mano | 7; `badge` y `search-field` son el pulso intencional | A revisar: `chat-message-list`, `batch-tab-content`, `payment-item`, `camera-view`, `barcode-scanner-view` → `Skeleton` / `Spinner` |
| Badges armados con `<span>` | No recontado (eran ≥8 archivos en la auditoría) | Recontar al arrancar y migrar a `Badge` |
| Avisos "sin resultados" a mano en `pos-search-results.tsx` | 2 | `EmptyState` |

### 8.5 Navegación con idioma (3l)
| Qué | Hoy | Acción |
|---|---|---|
| `next/link` directo | 11: `mp-reauth-alert-banner`, `guide-item`, `mercadopago-connect-card`, `pos-store-selector`, `following-drawer`, `followers-drawer`, `private-profile-card`, `profile-tabs`, `user-profile-not-found`, `notification-bell`, `store-access-denied` | `Link` de `@/i18n/navigation` (verificar que la ruta no pierda el idioma) |
| `useRouter` / `usePathname` / `redirect` de `next/navigation` | 39 archivos | Auditar uno por uno; `language-switcher` y similares son legítimos |
| Paginadores propios | `my-orders-paginator`, `billing-history-paginator`, `product-pagination` | Absorber en el `ListPagination` global |
| `PageHeader` en las páginas | 1 de 86 `page.tsx`; `<h1>`–`<h6>` nativos en 56 archivos | Definir primero si cada página debe usar `PageHeader` |

### 8.6 Fechas, números e idioma (3k)
Análisis hecho en `locale-formatting.md`, **sin código**. Hoy: `'es-AR'`/`'es-ES'` fijos en 28 `.tsx` (40 archivos contando `.ts`), `toLocale*String` en 31, `new Intl.NumberFormat/DateTimeFormat` en 9. Falta `resolveDisplayTimeZone()` y los helpers. **Decisiones abiertas** (Arturo y Horacio): zona fija (Buenos Aires) o la de cada persona, y si la cookie `tz` cuenta como funcional en el cartel de cookies. Probar en `es` y `en`.

### 8.7 Tokens y escalas
| Qué | Hoy | Acción |
|---|---|---|
| `--success` / `--warning` / `--info` | **Existen** en `globals.css` (claro y oscuro, con `-foreground` y `-text`), pero **casi nadie las usa**: solo el stepper global (`step-indicator`, `step-connector`) y las primitivas del floating-toolbar. `Button` (variantes `success`/`warning`/`info`) y `Badge` siguen con clases de paleta (`green-500`, `yellow-500`, `blue-500`). No hay utilidades de color (`bg-success`, `border-success`): solo `text-*-text`. Esto cambia lo que decía el §0 (hallazgo 3) | Decidir si se mapean a `--color-success` etc. en `@theme` |
| Colores de paleta/hex en `.tsx` | 90 archivos (fuera de emails, impresión y flyer), 84 sin contar la tienda. Mayores: `deletion-countdown` (18), `options-variants-step` (14), `schedule-edit-dialog` (13), `cancel-order-dialog` (9), `pos-header-indicators`, `balance-bar`, `stock-availability-card` (6 c/u) | Migrar a los tokens. `navi-overlays` (mascota) probablemente excepción |
| Escalón de texto | `--text-2xs` (11 px) ya existe y se usa en 4 archivos; siguen `text-[10px]`/`text-[11px]` en 53 archivos (126 usos). El de 10 px no tiene token | Decidir si 10 px entra a la escala; reemplazar |
| Escala de `z-index` | No hay. Hoy: `z-10` ×63, `z-50` ×15, `z-20` ×9, y sueltos `z-[300]` ×4, `z-[150]`, `z-200`, `z-[43]`, `z-[44]`, `z-[45]` | Definir `z-dropdown` / `z-modal` / `z-toast` y reemplazar los sueltos |
| `rounded-[..]` / `shadow-[..]` | No recontado | Mapear a `--radius-*` / `--shadow-*` |
| `agent-os/standards/frontend/css.md` | Líneas 23, 25 y 77 siguen con `bg-gray-100` / `bg-blue-500` como ejemplo "Correcto" | Corregir junto con los tokens |

### 8.8 Tipos, imágenes y estilos en línea
| Qué | Hoy | Acción |
|---|---|---|
| `interface` / `type` dentro de `.tsx` | ~42 archivos por regex (incluye `Props`, que es válido: el número real es menor). ESLint ya avisa de interfaces exportadas que no son `Props` | Medir con `bun lint` y mover a `types/` (`refactor/design-tokens-and-types`, rama 4 del plan) |
| `<img>` nativo | 16 archivos (legítimos probables: avatar, QR, blob/canvas, logos) | Revisar `payment-collection-card`, `profile-header-visual`, `preview-header` |
| `style={{}}` en línea | No recontado | Revisar los estáticos |

### 8.9 Media (rama 5) y deuda anotada
- `refactor/media-industrial-audit`: auditar los componentes de medios contra el estilo industrial (`media-unification.md`, `refactor-log.md` §6). **Pendiente.**
- `media-unification.md` §7: el diálogo de recorte del banner no muestra qué franja se ve. **A estudiar.**
- `get-nearest-expiry-batch.action.ts` usa Prisma directo: pasarlo a `data` y `service`.
- ~42 tests viejos que fallan en `dev` (`fix/stale-tests`).
- `refactor-log.md` dice "Última actualización: v0.111.4" y `dev` está en v0.111.5: se corrige al cerrar la rama.

### 8.10 Cierre
`feature/eslint-conventions` (reglas para que los nativos no se vuelvan a acumular) sigue diferida con el compañero senior. Hoy `eslint.config.mjs` solo prohíbe imports relativos y avisa de interfaces fuera de `types/`: **nada impide** un `<button>`, `<input>` o `<select>` nativo nuevo.

### 8.11 Orden sugerido para esta rama
1. Cabos sueltos baratos: §8.1 (1 `<select>`, 3 `<input>`, 4 `<label>`), §8.3 (borrar landing vieja, `actionItems`, visor de `ProductImageGallery`).
2. §8.4 (`Card`, `<table>`, `animate-pulse`, badges, `EmptyState` del POS).
3. §8.1 `Select` directo (5) y campos crudos (grupos C a F de `raw-form-inputs`).
4. §8.7 tokens (con decisión previa de utilidades `bg-success` y de los 10 px), luego colores y `z-index`.
5. §8.5 navegación e §8.6 fechas: tocan idioma y rutas, y 8.6 espera decisiones de Arturo y Horacio.
6. §8.8 tipos, §8.9 media y, al final, §8.10.

## 9. Análisis de controles de formulario (2026-11-26, antes de la rama `refactor/native-form-controls-sweep`)

Búsqueda de `<select>`, `<input>`, `<label>` y primitivas de shadcn usadas sin pasar por el global. Sin la tienda pública. **Se corrigió un error de método del §8.1:** los imports con comillas dobles no se contaban; los números de arriba ya son los buenos.

### 9.1 Nativos que quedan
| Archivo | Qué es | Veredicto |
|---|---|---|
| `product-expiry/create-batch-dialog.tsx:206` | `<select>` de variante con `<option>`, estado con `useState`, estilo propio (`rounded-md`) | Migrar a `SelectField` controlado (el mismo diálogo ya usa `SelectField` para la sucursal) |
| `auth/ResendConfirmationForm.tsx:47` | `<input type="email">` suelto, `h-10 rounded-md` | Migrar a `InputField` controlado (los otros formularios de `auth` ya lo usan con `className="bg-input"`) |
| `auth/claimable-order-card.tsx:25` | `<input type="checkbox">` controlado por props, posición absoluta | Migrar a `Checkbox` (el de shadcn). Además tiene textos fijos ("Seleccionar pedido", "Pedido", "producto/productos") y `'es-AR'` |
| `sales/.../item-suffixes/date-item.tsx:153` | `<input type="time">` dentro del popover del calendario, con ref y `onKeyDown` propios | A decidir: `InputField type="time"` no expone `ref` ni `onKeyDown`. Candidato a excepción comentada |
| `products/.../options-variants-step.tsx:1814` y `<label>:1786` | Campo de etiquetas (chips + `<input>` sin borde dentro de una caja) | Excepción (patrón *tag input*, no hay global). El `<label>` sí pasa a `Label` o a texto con `aria`; el botón de quitar usa `aria-label` fijo en español ("Eliminar …") |
| `stores/.../delete-store-button.tsx:118` y `delete-branch-dialog.tsx:312` | `<label>` + `Input` de "escribí el nombre para confirmar" (mismo patrón ×2) | Migrar a `InputField` controlado. El patrón está en 2 archivos (no en 3: `delete-confirmation-modal` pide motivo, contraseña y código, no el nombre), así que no justifica un diálogo global |
| `stores/.../pos-visibility-section.tsx:68–104` | 4 `<label>` envolviendo un `<Switch>` | Pide un `Switch` controlado global (ver 9.3) |
| `employees/edit-employee-dialog.tsx:122`, `invite-employee-dialog.tsx:135` | `<fieldset>` + `<legend>` con `CheckboxField`, más `<h4>` | Bien semánticamente. `field.tsx` ya exporta `FieldSet` / `FieldLegend`; cambio menor |
| Excepciones que se quedan | `file` (`import-pick-step`, `media-upload-zone`, `store-header-visual` ×2, `edit-store-images-button`), `range` (`crop-view`, `canvas-editor-view` ×2, `background-remover-view`), `color` (`store-theme-color-field`), `pos-page-content:572` (`sr-only`), `number-stepper` (interno del componente global) | Documentadas en §3; sumar el comentario `eslint-disable` cuando exista la regla |

Sin `<textarea>` nativo, `<datalist>`, `type="radio"` ni `contentEditable`. Tampoco hay `<select>`/`<input>`/`<label>` con `createElement` o `motion.*`.

### 9.2 Lo que el campo global todavía no cubre
- **`InputField` en modo controlado no asocia la etiqueta con el campo:** sin `name`, el `FieldLabel` no lleva `htmlFor` y el input no tiene `id` (líneas 133 y 157 de `input-field.tsx`). Migrar los diálogos de vencimientos o de borrado a ese modo dejaría etiquetas sin asociar: **hay que arreglarlo antes** (un `useId`) y de paso cubre `SearchField` y los que ya lo usan.
- **No hay `Switch` ni `Checkbox` controlados.** `SwitchField` y `CheckboxField` exigen un `FormProvider` (usan `useFormContext`). Por eso 19 archivos (≈40 usos) usan el `Switch` de shadcn con su `<Label>` o `<label>` a mano, y `sale-event-product-target-row` / `refund-items-picker` arman `<Label><Checkbox/></Label>`.
- **`SelectField` no tiene tamaño compacto, `id`, `aria-label` ni etiqueta a la izquierda.** Las filas de ajustes (POS ×4, `w-44`) y el cobro (`checkout-single-step`, `payment-item`) usan el `Select` crudo con `rounded-md` / `rounded-lg` / `bg-input` propios, que contradicen `FIELD_RADIUS_CLASSNAME`.
- **No hay `RadioGroup` global** (2 usos, uno de ellos las tarjetas de método de creación de producto).
- **El asterisco de obligatorio está en `text-red-500`** en `input-field`, `select-field` y `number-field`: un color de paleta dentro de los componentes globales. Debería usar `text-destructive`.

### 9.3 `Select` de shadcn directo (13 archivos)
| Archivo | Uso | Camino |
|---|---|---|
| `notifications-page-container` | Filtro de categoría, `h-8 w-36 rounded-[4px] text-xs` | `OptionSelect` (es un filtro, y ya existe) |
| `landing/contact-form`, `support-reply-form` | Categoría con `Controller` a mano y `bg-card/75` | `SelectField` (con `className` para el fondo) |
| `add-variant-dialog`, `initial-stock-branch-field`, `delete-branch-dialog` ×2, `options-variants-step` ×2 | Etiqueta + `Select` de formulario | `SelectField` |
| `transfer-option-field` | Etiqueta mono en mayúsculas, con opciones con detalle | Ampliar `SelectField` (descripción en la opción) o dejar como componente propio de la transferencia |
| `pos-checkout-card` ×2, `pos-display-card`, `pos-permissions-card` | Una fila de ajuste con el select a la derecha (`w-44`) | `OptionSelect` o un `SelectField` con `inline` |
| `checkout-single-step` ×2, `payment-item` | Medio de pago por línea del cobro, uno deshabilitado | Decidir si el cobro va con `SelectField` compacto |
| `global/pagination/list-pagination` | Tamaño de página, dentro del global | Excepción probable |

### 9.4 Campos de shadcn con su etiqueta a mano (`Input` + `Label`)
Mismo patrón (`<div className="flex flex-col gap-1.5"><Label/><Input/></div>`) en: `create-batch-dialog`, `report-batch-dialog`, `renewal-approval-dialog`, `declare-untracked-stock-dialog`, `edit-profile-dialog` (con `<form>` propio), `delete-confirmation-modal`, `cancel-deletion-modal`, `stock-adjust-form`, `edit-product-form-content` (lote en línea), `sale-event-form` (`Field` + `Input` para la fecha de inicio), `email-field`, `alert-settings-content` ×2, `store-fulfillment-step` ×2, `inventory-step` ×2, `inventory-list-container` (buscador → `SearchField`), `share-store-dialog` (link de solo lectura sin etiqueta ni nombre accesible; `InputField readOnly hideLabel` lo cubre: candidato, no excepción). `Textarea`: `report-batch-dialog`, `edit-profile-dialog`, `delete-confirmation-modal`, `cancel-deletion-modal`, `advanced-payment-section`, `ai-create-product-content`; `chat-input` de Navi es excepción.

### 9.5 Otros hallazgos
- `Badge` de shadcn directo en `options-variants-step`; `Card` en 7 archivos; `Collapsible` en 8 (patrón del catálogo, válido); `RadioGroup` en 2; `Alert` en 2 (`post-payment-banner`, `plan-limit-overage-banner`).
- `radix`/`cmdk`/`vaul` directo: solo `@radix-ui/react-slot` en `access/gate.tsx` (aceptable). `sonner` se importa directo en ~70 archivos para `toast`: es el uso normal, no hace falta wrapper.
- Tests que tocan archivos de la lista: `delete-store-button.test.ts`, `danger-page.test.ts`, `delete-branch-dialog-cash-blockers.test.tsx`, `expiry-components.test.tsx`, `config-dialog-components.test.ts`. No hay e2e.
- `options-variants-step.tsx` (2.2 mil líneas) concentra 6 hallazgos: nativos, `Select`, `Switch`, `RadioGroup`, `Badge` y `InputGroup`.

### 9.6 Revisión del 2026-11-26 (alcance "núcleo + global" y todo lo que no pasa por el global)
- **Switch sin nombre accesible:** de ≈38 `<Switch>` fuera del global, solo 1 lleva `aria-label` o `id` con etiqueta; el resto va en el `suffix` de un `Item` con el texto al lado pero sin asociarlo (conteo con regex, aproximado). El `Switch` global nuevo tiene que **exigir** la etiqueta.
- **Filas de ajuste con `Item suffix`:** 6 selects (POS ×4 en `Item`) y todos los switches de `settings/*` comparten el patrón "texto a la izquierda, control a la derecha". Para el select va `OptionSelect`; para el switch, `SwitchField` controlado con `hideLabel`.
- **`SelectField` no deja darle estilo al trigger** (su `className` va al `Field`, no al trigger): `contact-form` y `support-reply-form` pasan `bg-card/75` al trigger. Hace falta `triggerClassName`.
- **`transfer-option-field.tsx`** usa `h-11 rounded-xl border-2` con hover, sombra y anillo propios: está fuera del estilo industrial. Hay que alinearlo, no solo cambiar el componente.
- **Primitivas de shadcn fuera del global que no son de formulario:** `Card` (7 archivos → `BaseCard`/`IndustrialCard`), `Alert` (2 → `Item variant="warning"` o un `Alert` global), `Tabs` (2 fuera, 3 dentro del global), `Badge` (1 → `Badge` global), `Calendar` (1, `date-item`), `Chart` (4, analytics), `RadioGroup` (2, con `Item asChild`), `Collapsible` (8) y `Skeleton` (41). Con el catálogo del `refactor-log` quedan **permitidos** `Skeleton`, `Collapsible`, `DropDrawer`, `Calendar` y `Chart`.

### 9.7 Regla de la rama: CSS propio al mínimo (pedido de Arturo, 2026-11-26)
En toda migración se usa el componente global con sus opciones (`variant`, `size`, `hideLabel`, `description`, `startIcon`, etc.). Un `className` solo vale para layout (`w-full`, posición, ancho de una columna). **No** se pasan color, fondo, borde, radio, alto ni tamaño de letra: si falta algo, se agrega una opción al global. Se aceptan excepciones solo si son estrictamente necesarias y quedan anotadas en `refactor-log.md` §5.

Puntos de partida (revisar uno por uno, sin asumir): 11 archivos pasan `className` a `InputField`/`SelectField`/`NumberField` (`LoginForm`, `ChangePasswordForm`, `EmailChangeForm`, `PasswordResetForm`, `SetupPasswordForm`, `support-reply-form`, `edit-variant-form`, `options-variants-step`, `store-contact-step`, `store-basic-info-step`, `alert-settings-content`), con fondos como `bg-input` o `dark:bg-input! bg-card/75`; y 6 archivos pasan `className` a `Input`/`Textarea`/`SelectTrigger`/`Switch` de shadcn. Si el fondo de los formularios de auth y de la landing es una decisión de diseño real, va como variante del campo (por ejemplo `variant="surface"`), no repetido en cada uso.

### 9.8 Fase 4 definitiva (qué entra, 2026-11-26)
Además de lo del §9.4, la fase 4 (`Input`, `Textarea` y `Label` de shadcn a mano) incluye:
- **Inputs numéricos de shadcn (`<Input type="number">`) → `NumberField`** (6 inputs en 3 archivos): `inventory-step` (tarifa de envío y mínimo de envío gratis) y `store-fulfillment-step` (los mismos dos campos en el alta de tienda), como importes **sin** botones − y +; y `alert-settings-content` (2 campos de días), con `showStepper`. Con la etiqueta oculta (`hideLabel`: el texto ya está a la izquierda) y `className` solo para el ancho. Se ve hoy más redondeado (`rounded-md` frente a los 4 px de los campos globales) y con las flechas nativas del navegador.
- Todo lo del §9.4 (diálogos de vencimientos y de perfil, `stock-adjust-form`, `edit-product-form-content`, `sale-event-form`, `email-field`, buscador de `inventory-list-container` → `SearchField`, `share-store-dialog` → `InputField readOnly hideLabel`, textareas → `InputField as="textarea"`).
- `options-variants-step` al final, con su propio commit.
- Regla de CSS propio al mínimo (§9.7) en cada archivo.

### 8.12 Estado al cierre de la rama `refactor/global-components-closeout` (2026-11-26)

**Hecho en la rama** (detalle por fase en `agent-os/refactor-log.md` §3, fila de la rama):

| Bloque | Resultado |
|---|---|
| §8.1 `<select>`, `<input>`, `<label>` nativos | 0 `<select>` y 0 `<textarea>`; los `<input>` que quedan son `file`, `range`, `color`, el de `number-stepper`, el `sr-only` del POS y el campo de etiquetas (excepciones, `refactor-log.md` §5) |
| §8.1 `Select` de shadcn directo | 13 archivos → `OptionSelect` / `SelectField` |
| §8.1 `ui/input`, `ui/textarea`, `ui/label` | de más de 40 archivos a 2 excepciones (`chat-input` de Navi y el selector de color) |
| §9.2 huecos del global | `InputField` controlado asocia la etiqueta; `SwitchField` y `CheckboxField` sin formulario; `SelectField` con tamaño, error, carga y variante; asterisco con `text-destructive` |
| `Switch` de shadcn (≈38 usos) y `Checkbox` | a `SwitchField` / `CheckboxField`, con nombre accesible. Nuevo `Switch` global industrial (`variant="rounded"` devuelve la píldora) |
| §8.4 `Card` de shadcn (parte de 3h) | 6 archivos → `BaseCard`; `Alert` → `Item`; `Badge` y `Tabs` globales |
| §8.2 botones de fila | `icon-xs` en todas las filas de lista; `ViewDetailsButton` y `ExpandToggleButton` dimensionan su ícono por el `Button` |
| Fuera del plan | toggle pedidos / arrepentimientos en la fila de filtros; prefijo `$` en los importes de envío; radio de 4 px en el menú de los selects |

**Lo que sigue pendiente** (recontado el 2026-11-26):

| Bloque | Qué queda |
|---|---|
| §8.1 `<form>` y errores de campo | **Hecho en parte** (§8.14): 9 de los 18 `<form>` pasaron al `Form` global y 9 se quedan como excepción; los 22 avisos en rojo y los de paleta se resolvieron en §8.15 (cajas a `BaseSurface`, texto a `Text` con `tone`) |
| §8.4 superficies | 5 `<table>` a mano, `animate-pulse` en 5 archivos, badges armados con `<span>`, avisos "sin resultados" del POS |
| §8.5 navegación con idioma (3l) | 11 `next/link` directos, 12 archivos con `router.push/replace/back` de `next/navigation`, 11 con `usePathname`, 14 `redirect`, 3 paginadores propios (los 22 que solo hacen `router.refresh()` son legítimos) |
| §8.6 fechas, números e idioma (3k) | todo: solo hay análisis; faltan decisiones de Arturo y Horacio |
| §8.7 tokens | utilidades `bg-success` y compañía, `text-[10px]` y `text-[11px]` (126 usos), escala de z-index, ~85 archivos con colores de paleta, `css.md` con ejemplos viejos |
| §8.8 tipos, imágenes y estilos en línea | ~42 `.tsx` con tipos, 16 `<img>`, `style` en línea |
| §8.9 media y deuda | `media-industrial-audit`, recorte del banner, `get-nearest-expiry-batch`, tests viejos |
| §8.10 reglas de ESLint | `feature/eslint-conventions`, con el senior: nada impide un `<button>`, `<input>` o `<select>` nativo nuevo |

**Cómo comprobar que no se reacumule** (hasta que exista la regla de ESLint): `rg "<(select|textarea)\b" features app -g '*.tsx'` debe dar solo `shadcn/components/ui/`, y `rg "shadcn/components/ui/(input|textarea|label|select|switch|checkbox|card|alert|tabs|badge)['\"]" features app` solo debe dar archivos de `features/global/`, `features/shadcn/`, la tienda pública y las excepciones de `refactor-log.md` §5.

### 8.13 Rama `refactor/cleanup-and-overlay-leftovers` (2026-11-26)

Cierra de §8.2, §8.3 y de la decisión sobre títulos de §8.5:

| Ítem | Resultado |
|---|---|
| §8.3 landing vieja | Borrada, con `features-grid`, sus SVG y el `HeroText` global (nadie más lo usaba) |
| §8.3 `actionItems` de `entity-banner` | Borrada la rama, el tipo, el `DropDrawer` y la clave de i18n |
| §8.3 renombres a `*-dialog` | Hechos los cinco |
| §8.3 visor de `ProductImageGallery` | **Ya usaba `ImageLightbox`**: el pendiente estaba desactualizado, no hizo falta código |
| §8.2 portada de `/profile` | La cámara está en la barra de acciones. `onEditCover` del `EntityBanner` se queda (`/u/:username` lo usa) |
| §8.2 carrito del POS | `NumberStepper readOnly`; la animación de odómetro pasó al stepper para todos los que lo usan |
| §8.5 `PageHeader` | Era de un solo uso (el encabezado móvil de 6 pantallas de detalle): su marcado pasó a `StoreDetailPageHeader` y se borró el global |
| §8.5 `<h1>` nativos | `Title` suma el tamaño `display`; 16 `<h1>` pasan a `Title`. Quedan los de impresión, markdown, chat y `global-error` (sin tema) |

Con esto, en la tabla de pendientes de §8.12 salen §8.2 y §8.3 y de §8.5 la fila de `PageHeader` y `<h1>`.

### 8.14 Formularios restantes: revisión de la rama `refactor/form-leftovers` (2026-11-26)

**Conclusión: 9 de los 18 `<form>` nativos pasan al `Form` global y 9 se quedan como excepción.** Se leyó cada uno (hooks, envío y pie) antes de tocar nada. Todos ya usaban las piezas globales (`FormProvider` con `InputField`, `SelectField`, `NumberField`, `CheckboxField` y `DialogFormFooter`) y armaban el envío ellos mismos. La primera lectura de esta revisión los dejó a todos como excepción porque migrarlos cambia lo que se ve (aviso de carga, orden de los avisos, regla del botón). **Esa premisa estaba mal:** esas diferencias son justamente lo que se quiere normalizar, siempre que quede igual en todos los formularios. Lo que sí impide migrar es que el flujo no sea "una acción de servidor con respuesta".

**Qué cambia en los 9 migrados** (igual en todos): aviso de carga mientras se envía y después el de éxito o error (`toast.promise`), el mensaje del servidor traducido cuando lo hay, y el botón de guardar deshabilitado mientras hay errores. Cada uno lleva su test de comportamiento, escrito primero sobre el código viejo y repetido después sin tocarlo.

| Migrado | Detalle |
|---|---|
| `pay-supplier-payment-dialog`, `supplier-payment-form-dialog`, `correct-count-dialog`, `cash-register-form-dialog` | Cajas. Los tres últimos eligen la acción dentro de `formAction`. |
| `invite-employee-dialog`, `edit-employee-dialog` | Empleados. La invitación usa `resetOnSuccess`. |
| `edit-variant-form` | Suma la opción `footerBleed` al `Form` (el pie dentro de un contenedor con su propio padding). |
| `edit-profile-dialog` | Pasa de `useState` a `useForm`; el límite de la biografía es un esquema local. Un texto en blanco se sigue enviando como `undefined`. |
| `register-cash-between-shifts-dialog` | La verificación contra el efectivo disponible va dentro de `formAction` y devuelve el mismo mensaje de error (el campo ya topea el importe, así que es una red de seguridad). |

| Se queda | Por qué no encaja con el `Form` |
|---|---|
| `open-cash-shift-dialog`, `cash-movement-dialog` | Cola sin conexión del POS: cuando no hay red guardan la operación en la cola en lugar de llamar a la acción. |
| `close-cash-shift-dialog` | Asistente de varios pasos (lista, retiro, conteo, resultado); el envío es solo el último. |
| `store-expense-dialog` | El comprobante se sube aparte, y el diálogo no se puede cerrar mientras sube o envía: depende del estado de envío, que el `Form` no expone. |
| `cash-settings-panel` | No es un diálogo: el botón Guardar vive en la cabecera de una tarjeta y aparece solo con cambios; tras guardar, la respuesta pasa a ser la nueva base del formulario. |
| `accept-terms-button` | No tiene aviso de éxito (navega, a veces a otro dominio con `window.location.assign`), y su botón es grande, con ancho propio y su propia regla para habilitarse. |
| `store-theme-editor-dialog` | El pie queda fijo fuera de la zona con scroll (`submitForm` con id) y devuelve el resultado a la pantalla (`onSuccess(payload)`). |
| `generate-flyer-dialog` | No guarda nada en el servidor: pide la imagen a una ruta de la API y la muestra; su "formulario" solo actualiza la vista previa. |
| `sale-event-form` | Formulario de página entera, recibe `onSubmit` del padre y pide confirmación previa si el descuento es del 100 %. |

**Los 22 avisos en rojo escritos a mano tampoco son errores de formulario**, salvo seis. La primera lectura contó 14 con un grep de `<p className="text-destructive">`; al recontar con uno más amplio (también `<div>` con caja o con ícono) aparecieron 8 más: dos en `open-cash-shift-dialog`, uno en `add-variant-dialog`, dos en `options-variants-step`, uno en `stock-adjust-form` y las cajas armadas a mano de `ai-create-product-content` y `scan-product-content`. Quedan fuera del conteo los `<span className="text-destructive">` que solo colorean un número o un título (`stock-adjust-form`, `resolve-batch-hold-dialog`, `cash-shift-detail`, `danger-zone-container`, `pos-search-results`, `pos-offline-*`). Clasificación:

| Tipo | Archivos | Veredicto |
|---|---|---|
| Pista de campo o de acción, en texto suelto (6) | `sale-event-form` (productos), `sale-event-product-target-row` (variantes), `address-item` (dirección obligatoria), `add-variant-dialog` (variante duplicada), `options-variants-step` (la opción reemplaza variantes), `stock-adjust-form` (error del ajuste) | Se quedan: no hay un componente global de error suelto, y el de los campos solo sirve dentro de ellos |
| Aviso con ícono o caja (8) | `mp-reauth-alert-banner`, `mp-chargeback-alert`, `delete-confirmation-dialog` (advertencia), `order-refund-dialog` (falla del reembolso), `schedule-edit-dialog` (horario inválido; la caja ya es `BaseSurface`, solo el `<p>` es nativo), `ai-create-product-content` y `scan-product-content` (error de la IA y de la cámara, la misma caja armada a mano), `options-variants-step` (precio obligatorio, con ícono y sin caja) | Candidatos a `Item variant="destructive"` con `role="alert"`; cambia el aspecto, hay que revisar en pantalla |
| Estado de un panel o de una lista (5) | `conversation-read-view` y `conversation-list-view` (Navi), `mp-dynamic-qr-block` (con su propio reintento), `open-cash-shift-dialog` (sucursales y cajas que no cargaron, cada una con su reintento) | Candidatos a `ErrorState`; cambia el aspecto |
| No es un error de formulario (3) | `stock-availability-card` ("sin stock"), `pos-checkout-form-content` (faltante en la sucursal de retiro), `payment-method-config-dialog` (faltante de datos, con `data-testid` que usa un test) | Se quedan |

**Resuelto en §8.15 (2026-11-27):** las pistas de campo pasan a `Text tone="destructive"`; las cajas con ícono (y 6 más que no estaban contadas: cinco ámbar del flujo de cancelar y reembolsar y la roja de la cuenta regresiva del borrado) pasan a `BaseSurface variant` con `role`; de los 5 paneles, los de Navi y el QR ya eran `Text` y los dos de `open-cash-shift-dialog` pasan a `BaseSurface destructive` con su botón de reintentar. No se creó un `Notice` ni se usó `Item`: el repo ya tenía ese patrón.


### 8.15 Texto y avisos: rama `refactor/text-and-notices` (2026-11-27)

**Conclusión: de los 440 `<p>` nativos quedan 6 en la app (más 29 de tickets y 1 de `global-error`), y `Text` pasa de 118 usos en 41 archivos a 604 en 241.** Se amplió `Text` para que sirva a lo que la gente escribía a mano, se migró todo lo que se podía con las mismas clases finales, y lo que queda afuera está listado abajo con su motivo. Se apiló sobre `refactor/form-leftovers` y salió en el PR #577 (v0.111.9), junto con las tres ramas anteriores.

**Cómo se verificó.** (1) Un script con el árbol de TypeScript compara, por cada `<p>`, `<span>` o `Text`, las clases finales de `Typography` antes y después, y solo toca los que dan **exactamente** el mismo conjunto (0 inseguros en todas las pasadas; los cambios de color a un `tone` y el `tabular-nums` que sobra con `mono` son las únicas diferencias permitidas). (2) En el navegador, un iframe por página captura los estilos calculados de todos los textos (tamaño, peso, fuente, color, alineación, interlineado, margen, recorte) con el código de antes y el de después, y se comparan texto por texto: más de 4.700 textos en 48 páginas sin diferencias en las fases 1 a 3, y las diferencias de las fases 4 a 6 eran todas las esperadas. (3) `tsc`, eslint y la suite (siempre los mismos 9 fallos de componentes que ya había; el resto son de integración con base de datos y cambian entre corridas).

| Fase | Commit | Qué |
|---|---|---|
| 1 | `87f6fce1b` | `Text` suma `tone`, `leading`, `mono`, `truncate`, `clamp`, `flush` y los tamaños `caption`, `eyebrow`, `eyebrow-sm`; **deja de forzar `font-normal` y `text-left`** (hereda peso y alineación del contenedor). Los 8 `Text sm` que dependían del peso normal llevan `weight="normal"` |
| 2 | `3b792e072` | 90 `Text` existentes cambian `className` por props |
| 3 | `a6fbcdb1b` | 214 `<p>` (apagados `text-sm` / `text-xs` y rojos) |
| 3b | `237abeb7e`, `82ae20dc6` | `tone="inherit"`, `tone="foreground"` y `size="inherit"`; 112 `<p>` más (casi todos tooltips, que toman el color de su contenedor) |
| 4 | `a93b04151` | Etiquetas `eyebrow`, `2xs` y `mono`: 7 `<p>` y 24 `<span>` |
| 4b | `f1940c03b`, `823f902e5` | `tabular`; 41 `<span>` con `font-mono` y 15 `Text` con `tabular-nums` |
| 5 | `8af945e87` | Landing, páginas públicas y legales: 35 `<p>` y 10 `<span>` |
| 6 | `459092078`, `24f98f6c8` | Avisos: cajas a `BaseSurface`, `<p>` de paleta a `tone` |
| 6b | `54a41e9bc` | Arreglo de un test (`pos-page-content-shortcuts` mockeaba `sonner` sin `promise`, desde la migración de `pay-supplier-payment-dialog`) |

**Opciones de `Text` (todas aditivas).** `size`: `lg`, `base`, `sm`, `xs` (14 px apagado), `caption` (12 px apagado), `2xs` (11 px), `eyebrow`, `eyebrow-sm`, `inherit` (sin clases de tamaño ni margen). `tone`: `default`, `inherit`, `foreground`, `muted`, `primary`, `destructive`, `success`, `warning`, `info`. Además `leading`, `mono`, `tabular`, `truncate`, `clamp`, `flush`, `weight` y `align`. `Typography` usado directo (unos 12 sitios, `Title` entre ellos) conserva sus defaults.

**Cambios de aspecto a propósito.**
| Cambio | Dónde |
|---|---|
| Tres `Text` dentro de un contenedor `text-center` ahora se centran (antes salían a la izquierda por el `text-left` forzado) | estado vacío de medios de pago (`branch-payment-methods-section`, hoy sin usar) y los dos textos de "cuenta eliminada" del perfil público |
| `text-[10px]` pasa a `2xs` (11 px, con su interlineado) | panel de cookies, "Clic para abrir en nueva pestaña" de Navi, fechas de listas (turnos, movimientos, POS, vencimientos, líneas de tiempo), variación de analíticas, nota de la guía |
| Texto primario al 70 u 80 % pasa a `tone="primary"` (100 %) | "Index" y "Legal" del pie de la landing, índice legal, marca "✦ NAVI" de la guía |
| Versión legal de 12 a 11 px | `legal-page-shell` |
| Avisos: fondo del `destructive` un poco más intenso (10 y 5 % a 15 %), borde más suave (40 % a 30 %), y los de 12 px de padding pasan a 8 px | cajas migradas a `BaseSurface` |
| Colores de paleta (`amber`, `yellow`, `blue`, `green`, `red`, `orange`) pasan a los tokens `warning`, `info`, `success`, `destructive` | 21 `<p>`, 6 cajas y el contador de cuota de Navi |

**Lo que queda afuera, y por qué.**
| Qué | Por qué |
|---|---|
| `plan-card` (precio, `text-2xl`), `checkout-success-overlay` (total, `text-3xl`), `user-profile-not-found` ("404", `text-4xl`) | Cifras de pantalla con un estilo propio cada una; no justifican un tamaño nuevo en `Text` |
| `signup/confirmation` y `reset-password/confirmation` (descripción, `text-base`) | `Text` no tiene un tamaño plano de 16 px: `size="base"` agrega `leading-7` y un margen de 24 px |
| `media-item` (error de imagen, `text-[10px] text-white`, `line-clamp-2`) | Texto blanco sobre el overlay de la imagen |
| Tickets de impresión (`order-receipt`, `order-refund-receipt`, `cash-shift-receipt`; 29 `<p>`) | Papel blanco con `text-black` y medidas fijas (10, 11 y 12 px) |
| `app/global-error.tsx` | Estilos en línea a propósito: reemplaza el layout raíz cuando falla |
| Plantillas de email | Usan el `Text` de `@react-email/components` (estilos en línea; el correo no carga la hoja de estilos) |
| `FloatingToolbar` (`primitives/text`) | Copia del registry de Lanzate UI con su propia escala y tokens; ver §5 del `refactor-log` |
| Tienda pública | `StorefrontText` |
| ~20 `<span>` con `font-mono` o `text-[10px]`/`text-[11px]` | Chips con fondo o borde (`badge-overflow-list`, `schedule-card`, `system-section`, etiqueta de `hero-mockup`), los de opacidad (barra de atajos, `shortcut-hint`, fechas de `expiry-report-card-row`), `shadcn/ui/chart` y `dropdrawer`, `pos-sale-number`, los botones de `navi-bubble`, y dos encabezados mono con primario al 80 % (`dashboard/section-header`, `notifications-page-container`) |
| `<dd>` y `<td>` con `tabular-nums` (≈20: cierre de caja, panel de caja) | No son texto suelto sino celdas de tabla |
| `Notice` (componente nuevo) | No hizo falta: el repo ya usaba `BaseSurface variant role` en la importación, el diálogo de medios de pago y `schedule-edit-dialog` |
| `ErrorState` | Se reserva para fallos de un panel entero; los dos reintentos de `open-cash-shift-dialog` son una línea y usan `BaseSurface` |

**Lo que no se pudo ver en pantalla (probar a mano).** Se respalda con la comparación de clases y los tests, pero no se vio renderizado:
- Páginas legales: el índice y la versión (`legal-page-shell`) y el renderer de markdown; hace falta un documento publicado.
- Nota "próximamente" de la guía (solo en secciones marcadas), tarjeta de producto en el chat de Navi, importación con columnas ignoradas, panel de cookies abierto.
- Login y signup con la sesión cerrada (con sesión iniciada redirigen al panel); `profile/account` devolvía 404 en el entorno local.
- Avisos: reconexión de Mercado Pago (tienda con conexión vencida), contracargo, reembolso por Mercado Pago, cancelar una orden con pago de Mercado Pago, mercadería entregada o seña, error de la IA y de la cámara, cuenta regresiva del borrado, avisos del POS sin conexión, y la advertencia de solapamiento del horario.
- Tema claro de todos los avisos (la vista comparativa solo se pudo hacer en oscuro).

**Para tener en cuenta al usar `Text`.**
- Un `mt-*` en `className` **no pisa** el margen de 24 px de `size="base"` (queda el de `Typography`); usar `flush` o `size="inherit"`.
- `Text` **hereda** peso y alineación; para que un `sm` se vea normal hay que pasar `weight="normal"`.
- `tabular` no hace falta con `mono` (una fuente monoespaciada ya tiene los dígitos del mismo ancho).
- Un `<p>` sin color propio hereda el del contenedor: migrarlo con `tone="inherit"` (y `size="inherit"` si tampoco tiene tamaño), no con el `Text` pelado, que fuerza `text-foreground`.

**Comprobaciones (grep).**
- `<p>` nativos fuera de tickets, `global-error`, tienda, emails y FloatingToolbar: deben ser los 6 de arriba. Un script con el árbol de TypeScript los cuenta mejor que un `rg` (hay `<p>` dentro de comentarios).
- `rg 'tabular-nums' features app -g '*.tsx'` fuera de tickets: solo los `<dd>` y `<td>`, y los `Text` ya no deberían llevarlo en `className`.
- `rg 'text-(amber|yellow|blue|green|orange)-' features app -g '*.tsx'`: lo que quede es de chips, banderas de estado o tokens de color propios, no de avisos.

**Pendiente y hallazgos de paso.**
- Falta la regla de ESLint que impida `<p>` nuevos (va con la rama de convenciones de ESLint).
- `features/stores/components/branch-payment-methods-section.tsx` no lo importa nadie: código muerto, candidato a borrar.
- Falta la traducción `orders.detail.timeline.events.FULFILLMENT_AVAILABLE` en `es` (45 errores de consola en el detalle de una orden).
- `__tests__/features/cash-registers/pos-cash-movements.test.tsx` ("Anular") y `edit-profile-dialog.test.tsx` son inestables cerca del límite de 30 s; fallan también con el código anterior.
- Las líneas de tiempo (`product-timeline-full`, `timeline-full`) usan `leading-tight`, que `Text` no tiene como opción (solo `snug` y `relaxed`).
- Los `<dd>` y `<td>` con `tabular-nums` quedan como están; si se quiere, una opción para celdas numéricas es otra decisión.

