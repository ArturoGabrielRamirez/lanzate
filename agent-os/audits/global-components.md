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
| Badges armados con `<span>` | ≥8 archivos | `product-data-table`, `checkout-payment-step`, `pos-last-orders`, `order-tracking-client`, `card-brand-selector`, `branch-payment-card`, `payment-settings-card`, `payments-branches-section`. Global tiene `badge`. |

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
