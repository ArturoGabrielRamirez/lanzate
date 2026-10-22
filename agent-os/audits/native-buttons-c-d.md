# Botones nativos restantes: grupos C y D (rama 3e, tandas 2 en adelante)

Análisis hecho el 2026-10-22 sobre `dev` v0.104.8. **No hay código cambiado**: es el insumo para las tandas siguientes de la 3e. Excluye la tienda pública (`features/storefront`, `app/[locale]/s/...`), que se va a rediseñar aparte.

## 1. Dónde estamos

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

## 4. Cosas que ya aparecieron en el análisis

- El `Button` global fuerza `text-foreground` en `ghost`: los íconos con color propio necesitan el modificador `!`.
- Hay textos fijos en español en el cookie-banner, el chat de Navi y otros; se pasan a i18n en la misma tanda cuando se tocan.
- `navi-chat-card.tsx` quedó con los íconos que ya se migraron en el panel (`panel-header-content.tsx`): es la misma copia, en dos lugares.

## 5. Decisiones

| # | Tema | Estado |
|---|---|---|
| 1 | `SelectableCard` | **Resuelta:** no se crea, sus usos eran código sin uso |
| 2 | Estado "en conflicto" de los días de un horario | Abierta: `tone="warning"` en `SelectableChip` (recomendado) o clase propia |
| 3 | Stepper de vencimientos | Abierta: `NumberStepper` global (recomendado) o modo compacto del campo numérico |
| 4 | Código sin uso (`storefront-home.tsx` y los pasos del checkout) | **`storefront-home.tsx`: borrar (confirmado).** Los cuatro del checkout: falta confirmar |
| 5 | Tarjetas de estadística del perfil | Abierta: `IndustrialCard interactive` (recomendado) o dejarlas |

Diagrama visual de cada caso (dónde verlo, hoy y propuesto): artefacto compartido en la sesión del 2026-10-22.
