# Botones nativos restantes: grupos C y D (rama 3e, tandas 2 en adelante)

Análisis hecho el 2026-10-22 sobre `dev` v0.104.8. **No hay código cambiado**: es el insumo para las tandas siguientes de la 3e. Excluye la tienda pública (`features/storefront`, `app/[locale]/s/...`), que se va a rediseñar aparte.

> **Actualizado el 2026-11-24 sobre v0.110.1.** El análisis de abajo es el original (v0.104.8) y se deja como historia. Casi todas las tandas ya se hicieron: el estado actual de cada punto está en la sección 0. Las secciones 1 a 3 describen el punto de partida, no el estado de hoy.

## 0. Estado actual (2026-11-24)

### Hecho

| Sección | Qué proponía | Resultado | Versión |
|---|---|---|---|
| C | Borrar `storefront-home` y los 4 archivos del checkout de varios pasos | Los 5 archivos ya no existen. `ALL_CHECKOUT_MODES` y `CHECKOUT_MODE_ICONS` quedaron porque `checkout-single-step` los usa | v0.104.9 |
| A | Botones simples a `Button` (cookie-banner ×5, 2 íconos de `navi-chat-card`, "ver datos", nombre de campaña, historial de lotes, X de variantes, guía markdown) | Ninguno de esos archivos tiene `<button>` nativo. El nombre de campaña vive en `sale-events/components/sale-event-card-row.tsx` (el `sale-events-table.tsx` original ya no existe) | v0.104.10 |
| B | `ToggleGroup` para QR/Transferencia, `SelectableChip` con `tone="warning"` para los días, `Checkbox` en el cookie-banner | Hecho | v0.104.11 |
| D | Acordeón de la guía a `Collapsible` | Hecho (`guide-item` y `guide-section`) | v0.104.13 |
| D | `MarkdownOutline` compartido | Hecho con otro nombre: `MarkdownEditor` y el hook `useMarkdownOutline` (`features/global`). Los dos formularios legales pasaron de ~260 a 92 líneas | v0.105.5 |
| D | Un solo selector de tienda de Navi | Hecho: `NaviStoreSelector` lo usan el panel y `navi-chat-card` | v0.105.2 |
| D | Fila de notificación | Hecho como `NotificationListRow` (`global/components/bell-popover`), no con `notification-item-row.tsx` | v0.105.10 |
| F | `NumberStepper` para los días de aviso | Hecho (`features/global/components/number-stepper`) | v0.104.14 |
| F | `profile-stats` con `IndustrialCard interactive` | Hecho a través de `ProfileStatCard` | v0.104.14 |
| F | Lightbox de la imagen del producto | Hecho: `ImageLightbox` global. `product-admin-image-grid` pasó de 3 a 2 `<button>` | v0.105.8 |
| 5 | Las 6 decisiones | Todas aplicadas | — |

### Pendiente

| Qué | Dónde | Propuesta |
|---|---|---|
| **Grupo E** (filas clickeables de ancho completo) | `conversation-list-view.tsx:48` y `chat-message-list.tsx:50` siguen con `<button>` nativo. Las listas de tiendas de Navi ya no cuentan (se unificaron) | `Button variant="outline"` con `w-full justify-start h-auto`, como decía el punto E |
| **Comentarios de las excepciones** (sección G) | Casi ninguna tiene el comentario que explica el motivo: `bottom-nav-item`, `print-page-shell`, `stores-list-keyboard-shortcuts-provider`, `branch-activity-timeline-bar`, `entity-banner` (los comentarios que tiene no dicen por qué), `product-admin-image-grid` (miniaturas) | Sumar un comentario de una línea en cada uno |

### Botones nativos que no estaban en la auditoría original

| Archivo | Qué es | Propuesta |
|---|---|---|
| `markdown-editor.tsx` (×3) | Botones del índice de secciones, quedaron al extraer el componente | Decidir: `Button ghost` o excepción comentada |
| `expiry-tracked-section.tsx:227` | Disparador "Avisar N días" (los steppers ya migraron, este no) | `Button variant="ghost" size="xs"` |
| `mp-transfer-candidates-list.tsx:58` | Fila de candidato a transferencia de Mercado Pago | Mismo criterio que el grupo E |
| `notification-list-row.tsx:9` | Botón de la fila, ahora dentro del componente global | Excepción: es el componente global de la fila (comentar) |
| `dropdrawer.tsx:301` | Botón "volver" del submenú (shadcn) | `Button ghost icon-xs` o dejar, es código de shadcn |
| `global-error.tsx:27` | Botón de la página de error global | Excepción probable (fuera del tema); verificar |
| `locked-edit-pencil.tsx:66` | Disparador oculto (`aria-hidden`) | Excepción legítima, igual que el de atajos de teclado |

### Sin cambios (grupo H)

`variant-selector.tsx` y `product-image-gallery.tsx` (×4) los comparte la tienda pública. Se retoman con el estilo nuevo.

El conteo ya no es "67 en 35 archivos": quedan unas 26 líneas en unos 18 archivos (fuera de storefront), y la mayoría son excepciones legítimas.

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

**Estado (2026-11-24):** las tandas 0, 2, 3, 5, 6 y 7 están hechas (v0.104.9 a v0.105.10, ver sección 0). Lo único que queda es el grupo E y los comentarios de las excepciones.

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
