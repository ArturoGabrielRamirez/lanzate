# Botones nativos restantes: grupos C y D (rama 3e, tandas 2 en adelante)

Análisis hecho el 2026-10-22 sobre `dev` v0.104.8. Excluye la tienda pública (`features/storefront`, `app/[locale]/s/...`), que se va a rediseñar aparte.

> **Reevaluado el 2026-11-25 sobre v0.111.0, contra el código y no contra el documento anterior.** La sección 0 es la única que describe el estado de hoy. Las secciones 1 a 5 son el análisis original (v0.104.8) y se dejan como historia: no las uses para saber qué falta.

## 0. Estado actual (2026-11-25, v0.111.0)

### 0.1 Cómo se contó (para repetirlo)

```bash
# <button nativo y motion.button en JSX, sin contar tests ni comentarios
rg -n "<button|motion\.button|<m\.button" features app --glob "*.tsx"
# elementos con role="button" que no son un <button>
rg -n 'role="button"' features app --glob "*.tsx"
```

| Conteo | Elementos | Archivos |
|---|---|---|
| `<button` + `motion.button` en JSX (sin tests ni comentarios) | 50 | 33 |
| Primitivos globales que **deben** ser nativos (`SelectableChip`, `ToggleGroup`) | 2 | 2 |
| Tienda pública (`features/storefront`), fuera de alcance | 12 | 8 |
| Compartidos con la tienda pública (grupo H) | 5 | 2 |
| **Dentro de alcance** | **31** | **21** |

La versión anterior de este documento decía "unas 26 líneas en unos 18 archivos": estaba corta. El grep original buscaba solo `<button` y no veía los 3 `motion.button`; además hubo botones nuevos (`mp-transfer-candidates-list`, el disparador de `expiry-tracked-section`, los 3 del `markdown-editor`).

### 0.2 Hecho (verificado en el código el 2026-11-25)

| Sección | Qué proponía | Verificación | Versión |
|---|---|---|---|
| C | Borrar `storefront-home` y los 4 archivos del checkout de varios pasos | Ninguno de los 5 existe. Queda `features/sales/__tests__/checkout-payment-step-pos-config.test.ts`, que solo importa tipos. `ALL_CHECKOUT_MODES` y `CHECKOUT_MODE_ICONS` siguen en uso (`checkout-single-step`, `pos-checkout-form-content`, etc.) | v0.104.9 |
| A | Botones simples a `Button` (cookie-banner ×5, 2 íconos de `navi-chat-card`, "ver datos", nombre de campaña, historial de lotes, X de variantes, guía markdown) | 0 `<button` en `cookie-banner`, `navi-chat-card`, `checkout-single-step`, `batch-table`, `store-legal-edit-form`, `sale-event-card-row`. La X de variantes ya no existe en `options-variants-step`; ahí quedan otros 2 `motion.button` (0.4 #7) | v0.104.10 |
| B | `ToggleGroup` QR/Transferencia, `SelectableChip tone="warning"` para los días, `Checkbox` del cookie-banner | `checkout-single-step` usa `ToggleGroup`; `schedule-edit-dialog` usa `SelectableChip` con `tone={inConflict ? "warning" : "default"}`; `cookie-banner` usa `Checkbox` | v0.104.11 |
| D | Acordeón de la guía a `Collapsible` | `guide-item` y `guide-section` usan `Collapsible`, 0 `<button` | v0.104.13 |
| D | Índice del markdown compartido | `MarkdownEditor` + `useMarkdownOutline`, usados por `legal-edit-form` y `store-legal-edit-form` (0 `<button` en ambos). **Pero el `markdown-editor` tiene 3 `<button` propios: ver 0.3 #5** | v0.105.5 |
| D | Un solo selector de tienda de Navi | `NaviStoreSelector` lo usa `navi-chat-card` | v0.105.2 |
| D | Fila de notificación | `NotificationListRow` (`global/components/bell-popover`) | v0.105.10 |
| F | `NumberStepper` de los días de aviso | Existe en `features/global/components/number-stepper` y lo usan `expiry-tracked-section`, `refund-items-picker` y `reservation-deadlines-card`. **El disparador "Avisar N días" de `expiry-tracked-section` sigue nativo: ver 0.3 #4** | v0.104.14 |
| F | `profile-stats` con `IndustrialCard interactive` | `ProfileStatCard` | v0.104.14 |
| F | Lightbox de la imagen del producto | `ImageLightbox` global, usado por `product-admin-image-grid` y `store-expense-list` | v0.105.8 |
| 5 | Las 6 decisiones | Aplicadas | — |

### 0.3 Pendiente: hay que cambiar código

| # | Archivo:línea | Qué es | Propuesta | Origen |
|---|---|---|---|---|
| 1 | `ai-assistant/components/ai-assistant-panel/chat-message-list.tsx:50` | Sugerencias de pregunta del chat de Navi (fila de ancho completo) | `Button variant="outline"` con `w-full justify-start h-auto` | Grupo E (original) |
| 2 | `ai-assistant/components/ai-assistant-panel/panel-views/conversation-list-view.tsx:48` | Fila de conversación | Igual que el 1 | Grupo E (original) |
| 3 | `marketplace/components/mp-transfer-candidates-list.tsx:58` | Fila de candidato a transferencia de Mercado Pago | Igual que el 1 | Agregado el 2026-11-24 |
| 4 | `product-expiry/components/expiry-tracked-section.tsx:227` | Disparador "Avisar N días" (los steppers ya migraron) | `Button variant="ghost" size="xs"`, conservando `text-primary` cuando `isOverridden` | Agregado el 2026-11-24 |
| 5 | `global/components/markdown-editor/markdown-editor.tsx:59, 88, 151` | Botones del índice de secciones (h2, h3) y del índice de la vista previa. Quedaron al extraer el componente | Decidir: `Button variant="ghost"` (hay que cuidar el estilo de lista compacta) o excepción comentada | Agregado el 2026-11-24 |
| 6 | `global/components/bottom-nav/bottom-nav-search.tsx:61` | `motion.button` con la X que cierra el buscador | `Button variant="ghost" size="icon-xs"`. El fundido de entrada lo da el montaje condicional (`isExpanded`); si se quiere conservar, se envuelve en un `motion.span` | **Nuevo en esta revisión** |

### 0.4 Pendiente: hay que decidir

| # | Archivo:línea | Qué es | Opciones | Origen |
|---|---|---|---|---|
| 7 | `products/components/create-form/steps/options-variants-step.tsx:1130, 1161` | Dos `motion.button` que envuelven un `Badge` (tipo y clase del producto). Comparten `layoutId` para que la tarjeta elegida "vuele" al badge | Excepción comentada (el `layoutId` necesita un elemento `motion`), o `motion.create(Button)` si `Button` acepta ref | **Nuevo en esta revisión** |
| 8 | `shadcn/components/ui/dropdrawer.tsx:334` | Botón "volver" del submenú (código de shadcn; antes figuraba como `:301`) | `Button variant="ghost" size="icon-xs"`, o dejarlo por ser de shadcn y comentarlo | Original |
| 9 | `products/components/admin-detail/product-admin-image-grid.tsx:69, 93` | `:69` imagen principal que abre el `ImageLightbox`; `:93` miniaturas | Las dos son superficies de imagen: excepción comentada (igual que `entity-banner`) | Original (grupo F) |

### 0.5 Excepciones legítimas (se dejan, pero hay que comentarlas)

Ninguna de estas tiene hoy un comentario que explique por qué es nativa, salvo `global-error`. Verificado el 2026-11-25.

| Archivo:línea | Motivo | Comentario hoy |
|---|---|---|
| `global/components/entity-banner/entity-banner.tsx:213, 222, 284, 293` (×4) | Superficies clickeables que cubren el avatar o la portada | No (los comentarios que hay solo dicen "Desktop" o "Mobile") |
| `global/components/bottom-nav/bottom-nav-bar.tsx:104` | Botón de Navi: parte del componente global de navegación | No |
| `global/components/bottom-nav/bottom-nav-item.tsx:65, 73` | Ítems de la barra inferior: componente global de navegación | No |
| `sales/components/print/print-page-shell.tsx:23, 30` | Página de impresión en blanco y negro, fuera del tema | No |
| `stores/components/stores-list-keyboard-shortcuts-provider.tsx:28` | Disparador oculto (`aria-hidden`) del atajo de teclado | No |
| `products/components/admin-detail/locked-edit-pencil.tsx:65` (antes `:66`) | Disparador oculto (`hidden`, `aria-hidden`) | No |
| `stores/components/branch-activity-timeline-bar.tsx:19` | 24 celdas, una por hora: control de selección tipo gráfico | No |
| `global/components/media/gallery/selectable-tile.tsx:21, 49` | Decidido en la tanda 1 (tile de imagen y botón de borrar superpuesto) | No |
| `global/multi-step-form/components/generic-step-indicator.tsx:66` | Decidido en la tanda 1 | No |
| `ai-assistant/components/ai-assistant-panel/ai-assistant-panel.tsx:226` (antes `:207`) | Botón flotante de Navi con animaciones propias de la mascota | No (el comentario de arriba dice dónde se muestra, no por qué es nativo) |
| `global/components/bell-popover/notification-list-row.tsx:9` | Es el componente global de la fila de notificación | No |
| `app/global-error.tsx:27` | Fuera del tema: se renderiza sin proveedores ni estilos globales | **Sí**: el comentario de cabecera dice "Kept plain and bilingual on purpose" |

### 0.6 Hallazgos de esta revisión que no estaban en la auditoría

| Qué | Dónde | Dónde quedó en este documento |
|---|---|---|
| 3 `motion.button` que el grep original no veía | `bottom-nav-search.tsx:61`, `options-variants-step.tsx:1130, 1161` | 0.3 #6 y 0.4 #7 |
| `role="button"` sobre elementos que no son `<button>` (otro patrón, el mismo problema de fondo) | Ver 0.7 | 0.7 |
| Tres líneas que se habían movido: `dropdrawer` (`:301` a `:334`), `locked-edit-pencil` (`:66` a `:65`), `ai-assistant-panel` (`:207` a `:226`) | — | Corregidas arriba |
| El conteo "26 líneas en 18 archivos" era menor al real: son 31 en 21 | — | 0.1 |

### 0.7 `role="button"` en elementos que no son `<button>`

No son `<button>` nativos, pero reproducen el mismo patrón. No se tocan en esta rama; quedan registrados para no perderlos.

| Archivo:línea | Qué es | Criterio |
|---|---|---|
| `global/components/media/gallery/media-upload-zone.tsx:61` | `div` de zona de arrastre que abre el selector de archivos | Excepción razonable (zona de drop con input oculto); comentar |
| `global/components/stepper/step-indicator.tsx:121` | `motion.div` del paso, clickeable | Revisar: `motion.create(Button)` o excepción comentada |
| `stores/components/create-branch-form/schedule-card.tsx:69` | `div` de tarjeta de horario | **Excepción ya documentada** en el comentario del archivo (evita `<button>` anidados con la papelera) |
| `landing/components/hero-section-client.tsx:154` | `Badge` con `role="button"` como punto del carrusel | Es la portada pública: va con el rediseño de la tienda y la landing |
| `products/components/product-image-gallery.tsx:124` | `div` de la galería | Grupo H |

### 0.8 Fuera de alcance (no se tocan hasta el rediseño de la tienda)

- **Grupo H** (compartido con la tienda): `products/components/variant-selector.tsx:50` (×1), `products/components/product-image-gallery.tsx:151, 161, 181, 230` (×4) y `:124` (`role="button"`).
- **Tienda pública** (`features/storefront/components`, 12 elementos en 8 archivos): `legal-content-dialog` (1), `post-checkout-banner` (1), `storefront-account-menu` (1), `storefront-claimed-orders-banner` (1), `storefront-facet-option` (3), `storefront-language-switcher` (1), `storefront-mobile-menu` (1), `storefront-variant-selector` (3).

### 0.9 Primitivos globales (correctos, no se tocan)

`selectable-chip.tsx:13` y `toggle-group.tsx:29` son el `<button>` de esos componentes. `button.tsx` y `action-button.tsx` solo lo nombran en comentarios.

### 0.10 Resumen de lo que falta

| Tipo | Puntos | Elementos |
|---|---|---|
| Cambio de código (0.3) | 6 | 8 |
| Decisión (0.4) | 3 | 5 |
| Solo comentario (0.5, sin `global-error`) | 11 archivos | 17 |
| Excepción ya comentada (`global-error`) | 1 | 1 |
| **Total dentro de alcance** | | **31** |
| Fuera de alcance (0.8) | | 17 (5 del grupo H y 12 de la tienda) |

---

## 1. Dónde estamos (al 2026-10-22)

La auditoría original contaba unos 111 `<button>` nativos. Después de la 3a a la 3d y de la tanda 1 de la 3e (`SelectableChip` y `ToggleGroup`), quedan **67 ocurrencias en 35 archivos** (fuera de storefront y de los componentes globales de botón). Leyendo cada una, no son un solo problema: son siete patrones distintos, y solo uno es "reemplazar por `Button`".

## 2. Clasificación

### A. Se reemplaza por `Button` global sin cambiar cómo se ve (≈16)

| Archivo | Qué es | Reemplazo |
|---|---|---|
| `cookie-banner.tsx` (×5) | Cerrar (X), "Preferencias" (con `aria-expanded`), "Aceptar" (primary), "Cancelar" y "Guardar" | `Button` (`ghost icon-xs`, `outline`, `default`) |
| `navi-chat-card.tsx` (×2 de ícono) | Reiniciar conversación y cerrar chat | `Button ghost icon-xs` (mismo cambio que ya se hizo en el panel) |
| `checkout-single-step.tsx:439` | "ver datos" (link dentro de un Popover) | `Button variant="link"` |
| `sale-events-table.tsx:60` | Nombre de la campaña como link en la tabla | `Button variant="link"` |
| `batch-table.tsx:120` | "Mostrar historial" con chevron | `Button variant="ghost" size="xs"` |
| `checkout-order-step.tsx:124` | "Datos del cliente" desplegable | `Button variant="ghost"` |
| `options-variants-step.tsx:1656` | X para quitar un valor dentro de un chip | `Button ghost icon-xs` |
| `store-legal-edit-form.tsx:157` | "Guía markdown" con chevron | `Button` con estado activo |

### B. Ya tienen un componente global que les sirve (≈6)

| Archivo | Qué es | Componente |
|---|---|---|
| `checkout-single-step.tsx:637, 654` | Selector QR / Transferencia (bandeja `bg-muted` con dos botones) | `ToggleGroup size="sm"` (es exactamente ese patrón) |
| `schedule-edit-dialog.tsx:237` | Días de la semana, multi-selección, con estado "en conflicto" (amarillo) | `SelectableChip`; hace falta decidir cómo se expresa el conflicto (un `tone="warning"` o una clase propia) |
| `cookie-banner.tsx:29` | Casilla propia con estado bloqueado (cookies necesarias) | `Checkbox` / `CheckboxField` (ya existen en `ui/` y en `global/form`); verificar el estado deshabilitado |

### C. Código sin uso (hallazgo posterior al primer análisis)

Revisando quién importa cada archivo de la lista, cinco no los importa nadie, así que **nunca se muestran en la app**:

| Archivo | Qué era |
|---|---|
| `checkout-order-step.tsx` | Tarjetas de modo de venta (Cobrar ahora, Reservar, Presupuesto…) |
| `checkout-fulfillment-step.tsx` | Tarjetas Retiro / Envío del checkout de varios pasos |
| `checkout-payment-step.tsx` | Paso de pago. Solo lo nombra un comentario y un test que usa únicamente tipos |
| `pos-checkout-step-indicator.tsx` | Indicador de pasos del checkout de varios pasos |
| `storefront-home.tsx` | Portada de tienda de ejemplo, con el carrito en TODO |

El POS usa solo `checkout-single-step.tsx`. Con esto **desaparece la necesidad de una `SelectableCard`**: sus dos únicos consumidores eran los pasos de orden y de entrega. Propuesta: borrar los cinco archivos (y los tipos que queden huérfanos), revisando antes `ALL_CHECKOUT_MODES`, `CHECKOUT_MODE_ICONS` y el test `checkout-payment-step-pos-config.test.ts`, que sí tienen otros usos.

### D. Se resuelve eliminando duplicación, no con un botón

| Duplicación | Dónde | Propuesta |
|---|---|---|
| **Índice de títulos del markdown** | `legal/legal-edit-form.tsx` (263 líneas) y `stores/.../store-legal-edit-form.tsx` (257): misma lógica (`jumpToHeading`, abrir sección, vista previa), unas 114 líneas distintas | Extraer `MarkdownOutline` en `features/global` y que las dos formas lo usen. Absorbe 6 botones nativos |
| **Selector de tienda de Navi** | `navi-chat-card.tsx` (trigger + lista + pantalla de bienvenida) y `navi-store-selector.tsx` | Un solo `NaviStoreSelector`. Absorbe 4 botones |
| **Fila de notificación** | `account-notification-bell.tsx:36` y `store-notifier-button.tsx:95` repiten el botón de fila | Verificar si `notification-item-row.tsx` ya lo cubre y reutilizarlo |
| **Acordeón** | `guide/guide-item.tsx`, `guide/guide-section.tsx` | `Collapsible` (ya está en `ui/`) |

### E. Filas clickeables de ancho completo (≈4)

`conversation-list-view.tsx:47` (fila de conversación), `chat-message-list.tsx:48` (sugerencias de pregunta), y las listas de tiendas de Navi (si no se unifican en el punto anterior). Son botones con texto alineado a la izquierda. Propuesta: `Button variant="outline"` con `className="w-full justify-start h-auto"`. No justifican una primitiva nueva.

### F. Para otra rama o decisión

| Archivo | Motivo |
|---|---|
| `product-admin-image-grid.tsx` (×3) | Zoom, miniaturas y cierre sobre la imagen (botón circular `bg-black/50`). Es el lightbox: va con la 3f (overlays). Las miniaturas quedan como excepción |
| `expiry-tracked-section.tsx:210, 232, 249` | Pequeño stepper `−/+` de "días de aviso" dentro de una celda: copia a mano del `NumberField`. Necesita decidir si se crea un `NumberStepper` global o se adapta el `NumberField` |
| `profile-stats.tsx` (×2) | Envoltorio clickeable alrededor de una tarjeta de estadística (página pública `/u/usuario`). `IndustrialCard` ya tiene `interactive`, pensado justo para esto: no hace falta tocar `BaseCard` |
| `branch-activity-timeline-bar.tsx` | 24 celdas, una por hora. Es un control de selección tipo gráfico, no un botón |

### G. Excepciones legítimas (se dejan, con un comentario que explique el motivo)

- `entity-banner.tsx` ×4: superficies clickeables que cubren todo el banner.
- `bottom-nav-bar.tsx`, `bottom-nav-item.tsx` ×3: ya son el componente global de navegación.
- `print-page-shell.tsx` ×2: página de impresión en blanco y negro, fuera del tema.
- `stores-list-keyboard-shortcuts-provider.tsx`: disparador oculto (`aria-hidden`).
- `selectable-tile.tsx` ×2 y `generic-step-indicator.tsx`: decidido en la tanda 1.
- `ai-assistant-panel.tsx:207`: el botón flotante de Navi tiene animaciones propias de la mascota.

### H. Fuera de alcance (los comparte la tienda pública)

- `variant-selector.tsx`: lo usa `storefront/product-add-to-cart-section`.
- `product-image-gallery.tsx` (×4): lo usa `app/[locale]/s/[subdomain]/products/[slug]`.

Retomarlos cuando llegue el estilo nuevo de tu compañero.

## 3. Propuesta de tandas

| Tanda | Alcance | Archivos | Riesgo |
|---|---|---|---|
| 0 | Borrar el código sin uso (sección C) | 5 + tipos | Bajo, pero verificar constantes y el test |
| 2 | Grupo A: sustitución mecánica por `Button`. Incluye el cookie-banner, que ya pasa por i18n | ~9 | Bajo |
| 3 | Grupo B: `ToggleGroup` para QR/Transferencia, `SelectableChip` para los días y el `Checkbox` del cookie-banner | 3 | Bajo-medio (el estado de conflicto y el bloqueado) |
| 5 | Duplicaciones: `MarkdownOutline`, selector de tienda de Navi, fila de notificación | ~6 | Medio-alto: refactor, no solo reemplazo |
| 6 | Acordeón de la guía a `Collapsible` | 2 | Bajo |
| 7 | Stepper de vencimientos, `BaseCard` interactivo | 2 | A decidir |

Orden sugerido: 0, 2, 3, 6, 5, 7 (la tanda 4 original desaparece). Cada tanda en su rama y su PR.

**Estado (2026-11-25):** las tandas 0, 2, 3, 5, 6 y 7 están hechas (v0.104.9 a v0.105.10). **Lo que queda ya no es solo el grupo E y los comentarios:** son 6 puntos de código, 3 de decisión y 11 archivos para comentar. Ver 0.3, 0.4, 0.5 y 0.10. El análisis de arriba describe el punto de partida de v0.104.8.

## 4. Cosas que ya aparecieron en el análisis

- El `Button` global fuerza `text-foreground` en `ghost`: los íconos con color propio necesitan el modificador `!`.
- Hay textos fijos en español en el cookie-banner, el chat de Navi y otros; se pasan a i18n en la misma tanda cuando se tocan.
- `navi-chat-card.tsx` quedó con los íconos que ya se migraron en el panel (`panel-header-content.tsx`): es la misma copia, en dos lugares.

## 5. Decisiones (cerradas el 2026-10-22)

| # | Tema | Resultado |
|---|---|---|
| 1 | `SelectableCard` | No se crea, sus usos eran código sin uso |
| 2 | Estado "en conflicto" de los días | `tone="warning"` en `SelectableChip` |
| 3 | Stepper de vencimientos | `NumberStepper` global, con el número en blanco más fuerte que el resto |
| 4 | Código sin uso | Se borran `storefront-home.tsx` y los cuatro del checkout |
| 5 | Tarjetas de estadística del perfil | `IndustrialCard interactive`; evaluar si la tira `target` queda bien o se omite |
| 6 | Criterio de tarjetas | `IndustrialCard` para lo primario de la pantalla, `BaseCard` para lo secundario |
