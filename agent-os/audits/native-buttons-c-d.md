# Botones nativos restantes: grupos C y D (rama 3e, tandas 2 en adelante)

Análisis hecho el 2026-10-22 sobre `dev` v0.104.8. **No hay código cambiado**: es el insumo para las tandas siguientes de la 3e. Excluye la tienda pública (`features/storefront`, `app/[locale]/s/...`), que se va a rediseñar aparte.

> **Actualizado el 2026-11-24 sobre v0.110.1.** El análisis de abajo es el original (v0.104.8) y se deja como historia. Casi todas las tandas ya se hicieron: el estado actual de cada punto está en la sección 0. Las secciones 1 a 3 describen el punto de partida, no el estado de hoy.

> **Revisado el 2026-11-26 sobre v0.111.4**, después de mergear `feature/public-global-components` (PR #572, la tienda pública con sus propios `Storefront*`). Se volvió a contar contra el código y cambia el grupo H (ver sección 0.1). La sección 0 de abajo es el estado del 2026-11-24 y se corrige donde la 0.1 lo dice.

## Estado final (2026-11-26): terminado

Rama `refactor/native-buttons-remaining`. **Todos los `<button>` nativos que quedan están documentados** (16 `<button>` y 3 `motion.button` —el de `step-indicator` y los dos de `options-variants-step`—, en 14 archivos; más 3 `div role="button"` con comentario). Se hizo: tandas 1 a 4, grupo J (el `Button` de shadcn directo) y grupo K (`role="button"`), y se borró el código sin uso (barra inferior vieja entera y `pos-checkout-dialog`). El detalle de lo que queda y por qué está en la sección "Tanda 4" y en la sección 5 de `refactor-log.md`. **Pendientes fuera de esta rama:** la portada de `/profile` y borrar la landing vieja. Las secciones de abajo conservan el análisis por fecha: donde dicen "pendiente", mirá esta nota primero.

**Lista cerrada de `<button>` nativos** (grep de control, ver el PR): `selectable-chip`, `toggle-group`, `storefront-button` (primitivas); `generic-step-indicator`, `step-indicator` (indicadores de paso); `locked-edit-pencil`, `stores-list-keyboard-shortcuts-provider` (disparadores ocultos); `product-image-gallery` (×2), `product-admin-image-grid` (×2), `selectable-tile`, `entity-banner` (avatar, ×2) (la imagen es el botón); `options-variants-step` (×2, `motion.button` que se desliza con un `layoutId`); `print-page-shell` (×2) y `app/global-error.tsx` (sin tema).

**Grep de control** (desde la raíz; no debe devolver nada. Si devuelve algo, hay un `<button>` nuevo que migrar a `Button` o sumar a la lista cerrada con su comentario de motivo):

```bash
grep -rnE "<button\b|<motion\.button" features app --include=*.tsx \
  | grep -vE ":[0-9]+:\s*(\*|//|/\*)" \
  | grep -vE "(selectable-chip|toggle-group|storefront-button|generic-step-indicator|step-indicator|locked-edit-pencil|stores-list-keyboard-shortcuts-provider|product-image-gallery|product-admin-image-grid|selectable-tile|entity-banner|options-variants-step|print-page-shell|global-error)\.tsx"
```

## 0.1 Revisión del 2026-11-26 (tras la tienda pública con componentes propios)

**Qué cambió para esta auditoría:**

- La tienda ya no importa ningún componente del admin ni de shadcn: usa `features/storefront/components/ui/` (`StorefrontButton`, `StorefrontDialog`, etc.). Por eso el grupo H ("lo comparte la tienda pública") **deja de existir**:
  - `variant-selector.tsx` y `ProductVariantSection` **se borraron** (nadie los importaba; la tienda usa `StorefrontVariantSelector`).
  - `product-image-gallery.tsx` (×4 `<button>`) **ya es solo del admin**: la tienda tiene `StorefrontImageGallery`. Lo único que lo usa es `admin-detail/product-hero-card.tsx`. Pasa de "fuera de alcance" a **pendiente (grupo I, abajo)**.
- Hay un `<button>` nativo que es legítimo y nuevo en la lista: el de `storefront-button.tsx`. Es la primitiva de la tienda (equivale al `Button` global), igual que `selectable-chip`, `toggle-group`, `selectable-tile` y `generic-step-indicator`.
- La tienda pública ya no tiene `<button>` nativos fuera de `ui/` (comprobación 4 de `storefront-ui-components.md`). El conteo de abajo no la excluye porque ya no hace falta.

**Conteo actual (grep de `<button` en `features/` y `app/`, sin comentarios):** 35 líneas en 23 archivos.

| Tipo | Líneas | Archivos |
|---|---|---|
| Primitivas que son el botón (`selectable-chip`, `toggle-group`, `selectable-tile` ×2, `generic-step-indicator`, `storefront-button`) | 6 | 5 |
| Excepciones legítimas (grupo G: `entity-banner` ×4, `bottom-nav-bar`, `bottom-nav-item` ×2, `print-page-shell` ×2, `ai-assistant-panel`, `stores-list-keyboard-shortcuts-provider`, `locked-edit-pencil`, `branch-activity-timeline-bar`, `notification-list-row`, `global-error`, `dropdrawer`, `product-admin-image-grid` hero y miniaturas) | 18 | 12 |
| Pendientes de migrar (ver abajo) | 11 | 6 |

**Se verificó contra el código que lo marcado como "Hecho" sigue hecho:** `cookie-banner`, `navi-chat-card`, `batch-table`, `options-variants-step`, `store-legal-edit-form`, `legal-edit-form`, `guide-item`, `guide-section`, `schedule-edit-dialog`, `checkout-single-step` y `sale-event-card-row` no tienen `<button>`; existen `NumberStepper`, `ImageLightbox`, `MarkdownEditor`, `NotificationListRow` y `NaviStoreSelector`.

**Correcciones a la sección 0:** `dropdrawer.tsx:301` es ahora `:334`; el botón flotante de `ai-assistant-panel` es `:226` (no `:207`); `conversation-list-view` es `:48` y `chat-message-list` `:50` (correcto).

### Criterio general para todas las tandas: lo mínimo de CSS a mano

Migrar a `Button` **no es** pasarle las mismas clases del `<button>` viejo en `className`: eso deja el estilo repartido y cada pantalla se ve distinta. Orden de decisión para cada botón:

1. **Usar variante y tamaño que ya existen** (`ghost`, `link`, `xs`, `icon-xs`...) y las props del `Button` (`startIcon`, `endIcon`, `tooltip`, `badge`). Si el botón encaja, `className` queda vacío.
2. **Si el patrón se repite** (3 o más lugares, o va a repetirse), crear una variante o un tamaño global en vez de repetir clases. Ejemplo de la tanda 1: `variant="row"` + `size="row"` para filas anchas clickeables.
3. **`className` solo para layout propio del componente** (`w-full`, `justify-between`, márgenes) o algo estrictamente particular. Nunca para color, borde, radio, tamaño de letra ni relleno que ya define el `Button`.
4. **Colores y radios: los del sistema.** Si el diseño viejo tenía un radio o un color propio (`rounded-xl`, `bg-muted/50`, `text-foreground/80`), se pierde a propósito y se anota en el commit como cambio de aspecto. Los íconos o textos con color propio son el único caso para `!`.
5. **El contenido interno** (qué va dentro del botón) lo arma el componente, con piezas globales cuando existan: por ejemplo la etiqueta "Activa/Cerrada" ahora es un `Badge`, no un `span` con clases.

Antes de cerrar cada tanda: `git diff` de los archivos tocados buscando `className` con `bg-`, `border-`, `text-[`, `rounded-`, `px-`/`py-` en un `Button`, y justificar o quitar cada uno.

### Pendientes reales (lo que se va a hacer)

| Grupo | Archivo | Qué es | Propuesta |
|---|---|---|---|
| E (hecho) | `conversation-list-view.tsx:48` | Fila de conversación (fecha + badge + texto, en columna) | `Button variant="row" size="row"` sin `className`; el `outline` global pinta borde y texto naranja, no sirve para filas neutras. Variante y tamaño `row` nuevos (`shadcn/button.tsx`, más `active:scale-100` y `text-foreground` en `global/button.tsx`). La etiqueta pasó a `Badge` |
| E (hecho) | `chat-message-list.tsx:50` | Chips de sugerencia de pregunta (una línea de texto) | `Button variant="row" size="row"`, sin `className` |
| E (hecho) | `mp-transfer-candidates-list.tsx:58` | Fila de candidato a transferencia (monto, mail, hora) | `Button variant="row" size="row"`; el reparto monto/hora lo hace un `span` interno |
| A (hecho) | `expiry-tracked-section.tsx:227` | Disparador "Avisar N días" (campana + días + lápiz al pasar el mouse) | `Button size="xs"` con `startIcon`/`endIcon` y `tooltip`; `secondary` si el umbral es propio del producto y `ghost` si es el de por defecto (sin `!` ni colores a mano) |
| D (hecho) | `markdown-editor.tsx:59, 88, 151` | Tres botones del índice de secciones (h2, h3 y la vista previa) | `Button size="xs"` con `className="w-full justify-start"` (o `justify-between` en el h2); la sección abierta es `secondary` y el resto `ghost`; el título completo va en `tooltip` |
| I (hecho; las miniaturas quedan como excepción) | `product-image-gallery.tsx:151, 161, 181, 230` | Flechas, miniaturas y cerrar el zoom. El zoom era un `div` hecho a mano con `role="dialog"` | El zoom pasa a `ImageLightbox` (ya muestra la imagen sin recorte, así que no hizo falta cuidar eso); las flechas son `Button size="icon-sm" rounded` y salen de la imagen clickeable (antes eran botones dentro de un `role="button"`). Las miniaturas siguen como `<button>` con comentario |

**Grupo I: galería de imágenes del admin.** Ahora que la tienda tiene la suya, esta es solo del detalle de producto del admin. El zoom a mano duplica lo que ya hace `ImageLightbox` (foco atrapado, Escape, bloqueo de scroll; la tienda ya lo ganó en `StorefrontImageGallery`). Propuesta: reemplazar el `div` del zoom por `ImageLightbox` (se va un botón y el `handleKeyDown` de Escape), las flechas pasan a `Button` de ícono con la clase circular `bg-black/50`, y las miniaturas quedan como excepción comentada (igual que en `product-admin-image-grid`). Revisar antes cómo recibe las imágenes `ImageLightbox` (recorte con `getCropStyle`: el zoom muestra la imagen sin recortar).

### Excepciones que solo necesitan un comentario (grupo G, hecho)

Ninguna de estas tiene todavía el comentario de una línea con el motivo (se comprobó con grep): `bottom-nav-item`, `bottom-nav-bar`, `print-page-shell`, `stores-list-keyboard-shortcuts-provider`, `branch-activity-timeline-bar`, `entity-banner` (los comentarios que tiene describen el diseño, no el motivo), `product-admin-image-grid` (miniaturas), `notification-list-row`, `locked-edit-pencil`, `dropdrawer` (back del submenú), `global-error` (reemplaza el layout raíz: sin estilos ni providers a propósito), `ai-assistant-panel` (animaciones de la mascota). Las primitivas (`selectable-chip` y compañía) tampoco lo llevan: basta una línea tipo "este es el botón de la primitiva".

### Plan de tandas (reemplaza a las tandas viejas)

| Tanda | Qué | Riesgo |
|---|---|---|
| 1 (hecha) | Grupo E: las 3 filas + `variant`/`size` `row` globales | Bajo; cambio de aspecto: radio de 4 px (antes 8 a 12 px), relleno y color de texto unificados |
| 2 (hecha) | `expiry-tracked-section:227` y el índice de `markdown-editor` (3) | Bajo. Cambio de aspecto: el texto de las secciones del índice pasa a `text-foreground` (antes apagado) y la abierta se marca con el tinte primario |
| 3 (hecha) | Grupo I: galería del admin con `ImageLightbox` | Medio. Cambio de aspecto: las flechas pasan de negro translúcido a `Button` primario. Test nuevo `product-image-gallery.test.tsx` |
| 4 (hecha) | Revisar cada excepción: comentarios de motivo en las que quedan y migrar o borrar las que no se justifican (ver tabla arriba) | Medio: tocó `dropdrawer` (22 archivos lo usan) y el botón flotante de Navi |
| 5 (hecha) | Cierre: fila en `refactor-log.md`, catálogo (`row`, sin `Button` de shadcn directo, menos CSS a mano) y grep de control con la lista cerrada | Nulo |
| J (hecha) | `Button` de shadcn directo (8 archivos) y `buttonVariants` sobre links (3) pasan al `Button` global | Bajo; cambia el `outline` a primario y el radio a 4 px |
| K (hecha) | `role="button"`: imágenes de las galerías y `step-indicator` a `<button>`; `schedule-card` y `media-upload-zone` con comentario; puntitos de la landing vieja descartados | Bajo |
| Borrado | Barra inferior vieja entera, `pos-checkout-dialog` y la prop `onHourClick` | Medio (muchos archivos, sin consumidores) |

### Tanda 4: las excepciones se revisaron una por una (2026-11-26)

Se discutió cada excepción del grupo G. Resultado:

| Archivo | Decisión |
|---|---|
| `selectable-chip`, `toggle-group`, `storefront-button` | Excepción: son la primitiva (el botón nativo que usa el resto) |
| `stores-list-keyboard-shortcuts-provider`, `locked-edit-pencil` | Excepción: disparador oculto, sin interfaz |
| `global-error` | Excepción: reemplaza el layout raíz, sin providers ni estilos |
| `product-admin-image-grid` (hero y miniaturas), miniaturas de `product-image-gallery` | Excepción: la imagen entera es el objetivo del clic |
| `entity-banner`, avatar (×2) | Excepción: superficie transparente sobre la foto |
| `selectable-tile` (elegir) | Excepción: imagen que se elige a sí misma |
| `print-page-shell` (×2) | Excepción: página blanco y negro fuera del tema |
| `generic-step-indicator` | Excepción aclarada: el `<button>` es el elemento donde se renderiza el `Item` global (`asChild`); el aspecto es del `Item` |
| `ai-assistant-panel` (botón flotante de Navi) | **Migrado** a `Button variant="outline" rounded` (solo posición, tamaño 64 px y fondo opaco por `className`). También se corrigió un comentario que citaba `bottom-nav-bar.tsx` |
| `notification-list-row` | **Migrado** a `Button size="row"` (`secondary` si no está leída, `ghost` si sí) |
| `selectable-tile` (borrar) | **Migrado** a `Button variant="destructive" size="icon-xs" rounded` |
| `dropdrawer` (volver del submenú) | **Migrado** a `Button variant="ghost" size="icon-sm" rounded`, y ahora tiene `aria-label` (antes no tenía) |
| `entity-banner` (portada, ×2) | **Migrado** a un solo `Button size="field" hideTextOnMobile` con la cámara: en celular queda el ícono de 36×36 y en escritorio ícono y texto al pasar el mouse. Pasa del negro translúcido al botón primario |
| `branch-activity-timeline-bar` | **Cambiado a `div`**: eran 5 botones que hacían lo mismo (`setExpanded(true)`) y el botón de expandir está al lado. Se borró la prop `onHourClick` |
| `bottom-nav-bar`, `bottom-nav-item` (×3) | **Código sin uso.** La barra inferior vieja ya no la importa nadie (la reemplazó `FloatingNavBar`); su borrado figura como "Pendiente" en `refactor-log.md` (sección "Lo que viene"). Se resuelve borrándolos, no con un comentario |

**Pendiente que apareció al revisar en pantalla (2026-11-26): el botón de editar portada de `/profile` no es igual al de las tiendas.** En `/stores/:sub/*` la cámara es un `Button variant="default" size="icon"` con tooltip dentro de la barra de acciones del encabezado (`store-header-toolbar.tsx`), y `store-header-visual.tsx` **no** le pasa `onEditCover` al `EntityBanner`. En `/profile`, en cambio, `profile-header-visual.tsx` pasa `onEditCover` al `EntityBanner` y el botón sale encima de la portada (el que se migró en la tanda 4, un `Button size="field"` con ícono y texto al pasar el mouse). Lo pedido: que `/profile` tenga la misma interfaz, ubicación y comportamiento que las tiendas, es decir, la cámara en `profile-header-toolbar.tsx`. Para hacerlo cuando termine la rama: (1) sumar el botón de cámara a `ProfileHeaderToolbar` (necesita recibir `onEditCover`), (2) dejar de pasar `onEditCover` al banner en `profile-header-visual.tsx`, (3) como ningún otro lugar usa `onEditCover` del `EntityBanner` (`/u/:username` solo pasa `onEditAvatar`), borrar esa prop y su botón de `entity-banner.tsx`, y (4) mirar `/profile` en celular, donde la barra de acciones es un menú. No se hizo todavía.

### Segunda búsqueda (2026-11-26): lo que no es un `<button>` literal pero cumple el mismo papel

Se volvió a buscar en todo el repo (sin `node_modules`, `.next`, `backup` ni tests). **Los `<button>` nativos son exactamente los 18 documentados**, sin ninguno suelto. Pero aparecieron dos familias parecidas que esta auditoría no cubría:

**Grupo J: `Button` de shadcn usado directo, sin pasar por el global** (no lleva el radio de 4 px ni `tooltip`, `isLoading`, `startIcon`...):

| Archivo | Qué usa |
|---|---|
| `auth/components/claimed-orders-banner.tsx` (2), `EmailConfirmedHandler.tsx` (1), `PasswordResetHandler.tsx` (1) | `Button` de shadcn |
| `products/components/inventory/transfer-stock-dialog.tsx` (1) | `Button` de shadcn |
| `profile/components/danger-zone-container.tsx` (1), `deletion-countdown.tsx` (2) | `Button` de shadcn |
| `sales/components/checkout-form/payment-collection-card.tsx` (2), `sales/components/pos-checkout-dialog.tsx` (4) | `Button` de shadcn |
| `marketplace/components/mercadopago-connect-card.tsx:175`, `sales/components/order-detail/mp-chargeback-alert.tsx:36`, `stores/components/create-branch-form/payment-method-config-dialog.tsx:163` | `buttonVariants(...)` aplicado a un `<a>` o `Link` en vez de `<Button asChild>` |

**Hecho (grupo J):** los 7 archivos con `Button` de shadcn importan ahora el global, y los tres `buttonVariants` pasaron a `<Button asChild>`. `pos-checkout-dialog.tsx` (4 usos) era **código sin uso** (ya figuraba como tal en `dialog-footers.md`): se borró junto con `PosCheckoutDialogProps`. `calendar.tsx` es shadcn por dentro y queda. Cambios de aspecto: los `outline` pasan del gris de shadcn al borde y texto primarios del `Button` global (transferir stock, ver pedidos reclamados, compartir por WhatsApp, cuenta de Mercado Pago); "cancelar eliminación" de la cuenta pasa a `variant="destructive"` (antes un `outline` con clases rojas a mano); el botón de cerrar del aviso de pedidos reclamados pasa a `icon-sm`; y todos toman el radio de 4 px.

**Grupo K: `div` o `Badge` con `role="button"`** (no son `<button>` pero hacen de botón):

| Archivo | Qué es | Propuesta |
|---|---|---|
| `global/components/stepper/step-indicator.tsx:121` | Indicador de paso por defecto del `Stepper` global (`motion.div`). **Ningún formulario lo muestra**: los 4 (producto, sucursal nueva, tienda nueva y editar sucursal) pasan su propio indicador. Tenía `role="button"` y `tabIndex` pero no manejaba Enter ni Espacio | **Hecho:** `motion.button type="button"` con `disabled` y un anillo de foco en `stepper.css`; excepción comentada (círculo animado) |
| `landing/components/hero-section-client.tsx:154` | Puntitos del carrusel de la landing **vieja** (un `Badge` clickeable) | **Código sin uso, no se migra.** Solo lo importa `hero-section.tsx`, y ese solo `page.legacy.tsx`, que no es una ruta (la landing real es `IndustrialLanding` en `page.tsx`). `refactor-status-report.md` y `refactor-log.md` ya la dan por candidata a borrarse junto con `contact-form-dialog` |
| `products/components/product-image-gallery.tsx:120` y `storefront/components/storefront-image-gallery.tsx:118` | La imagen principal clickeable (abre el zoom) | **Hecho:** el admin usa un `<button>` nativo con comentario de excepción; la tienda un `StorefrontButton variant="bare"` (la regla de la tienda no permite `<button>` fuera de `ui/`). En la tienda las flechas dejaron de estar dentro de la imagen, como ya en el admin, y se fue el `stopPropagation`. Sin el `onKeyDown` a mano: Enter y Espacio los resuelve el `<button>` |
| `stores/components/create-branch-form/schedule-card.tsx:69` | Tarjeta entera clickeable con botones dentro (no puede ser `<button>` anidado) | Excepción con comentario en el archivo (hecho) |
| `global/components/media/gallery/media-upload-zone.tsx:61` | Zona para arrastrar y soltar archivos | Excepción con comentario en el archivo (hecho): zona de arrastrar y soltar alrededor de un input oculto |

**Aparecieron al final** (el grep del `<button` literal no los veía): `options-variants-step.tsx:1130 y 1161`, dos `motion.button` que son las etiquetas "con variantes" y "tipo" que se deslizan con un `layoutId` compartido con las tarjetas. Excepción comentada: hace falta `motion.button` para esa animación.

No cuentan: `edit-store-images-button.tsx:53` y `create-store-button-gate.tsx:66` (un `span` que solo envuelve al disparador real) ni el `div` con `cursor-text` de `options-variants-step.tsx:1785` (da foco al input de etiquetas).

**Conteo después de la tanda 4:** 18 `<button>` nativos en 14 archivos (eran 35 en 23 al empezar la rama). De esos, 3 son del código sin uso de la barra inferior, 3 son primitivas y el resto son las excepciones de la tabla.

**Cambios de aspecto de la tanda 4:** botón flotante de Navi con borde y texto primarios; notificaciones sin leer con el tinte `secondary`; borrar de la galería de fotos con el estilo `destructive` sobre fondo opaco; "volver" de los menús sin la sombra al pasar el mouse; botón de portada primario.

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

**Obsoleto desde el 2026-11-26** (ver 0.1): `variant-selector.tsx` se borró y `product-image-gallery.tsx` (×4) ya es solo del admin; pasa al grupo I.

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
