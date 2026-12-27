# 3f: superficies que se abren encima (diálogos, drawers, lightbox): análisis

> **Estado: terminado** (revisado el 2026-11-25). Las tres ramas están hechas: `confirm-dialog-adoption` (v0.105.6), `confirm-before-destructive` (v0.105.7) e `image-lightbox` (v0.105.8, con el formulario de contacto). Lo que faltaba (`entity-banner`, el panel de Navi y el overlay de cobro) se hizo en la tanda de popups del 2026-11-25. Solo queda el visor de `product-image-gallery`, compartido con la tienda pública.

Análisis hecho el 2026-10-25 sobre `dev` v0.105.5. **No hay código cambiado.** No incluye la tienda pública (`features/storefront`, `app/[locale]/s/`), que queda para el compañero.

## Estado (2026-11-25): completa

Todo lo de esta auditoría quedó hecho, salvo lo que depende de la tienda pública. El texto de abajo es el análisis original y se deja como estaba. Lo que vino después (popups, tooltip, diálogos de motivo) está en [`popups-homogenization-2026-11.md`](popups-homogenization-2026-11.md).

| Sección | Estado | Dónde |
|---|---|---|
| 1. Diálogos de confirmación a mano → `ConfirmDialog` | Hecho (v0.105.6). `product-identity-card.tsx` ya no existe. Quedan a propósito `delete-branch-dialog`, `delete-store-button`, `delete-confirmation-modal`, `cancel-order-dialog` y los 4 diálogos de `options-variants-step` | `refactor-log.md` |
| 1. (mejora futura) `ConfirmDialog` con "escribí el nombre para confirmar" | No se hizo: siguen siendo dos casos | |
| 2. `contact-form-drawer` | Hecho (v0.105.8): ahora es `contact-form-dialog` (`Dialog`) | |
| 2. Las tres campanas y `address-item` | Hecho (v0.105.10 y v0.105.12): `BellPopover` y `PopoverDrawer` | `bell-and-status-select-3g.md` |
| 2. `entity-banner` | Hecho (2026-11-25): `DropDrawer` en celular (nadie le pasa `actionItems`) | popups §Estado A4 |
| 2. Panel de Navi en celular | Hecho (2026-11-25): `Dialog drawer-mobile` de 70vh. La mascota única de Navi sigue aparte | popups §Estado A5 |
| 3. Lightbox | Hecho en el panel de administración (v0.105.8, `ImageLightbox`). **Pendiente:** `product-image-gallery.tsx` (compartido con la tienda pública) sigue con su visor a mano | `refactor-status-report.md` §3 |
| 4. `checkout-success-overlay` | Rehecho (2026-11-25) con el `Dialog` global: ya no es excepción | popups §Estado |
| 4. Modo pantalla completa del POS | Sigue como excepción (no es un overlay) | |
| 4. `cookie-banner` | Hecho en la 3e | |
| 5. Confirmar antes de desconectar MercadoPago, borrar imagen de la galería y borrar tema | Hecho (v0.105.7) | |
| 5. Carrito y líneas de pago sin confirmación | Se deja a propósito | |

## 0. Qué hay de global

| Componente | Para qué |
|---|---|
| `Dialog` (`features/global/components/dialog/dialog.tsx`) | Diálogo. Con `responsive="drawer-mobile"` es diálogo en escritorio y hoja inferior en celular. Es el patrón de la app |
| `ConfirmDialog` (mismo directorio) | Confirmar una acción: título, descripción, Cancelar y Confirmar (`variant="destructive"` para borrar), con estado de carga. Hoy lo usan 6 pantallas (empleados e invitaciones, pagos y entrega de una orden, horarios y la caja) |
| `SheetDrawer` | Panel lateral en escritorio, hoja inferior en celular. Lo usa `pos-last-orders-drawer` |
| `DropDrawer` (shadcn, ya adaptado) | Menú desplegable en escritorio, hoja inferior en celular |

Los `Dialog`, `Drawer` y `Sheet` de shadcn solo los toca el propio código global. Nadie fuera de `features/global` importa el `Dialog` ni el `Sheet` crudos, salvo los 6 casos de `Drawer` de la sección 2.

## 1. Diálogos de confirmación armados a mano (el hallazgo grande)

Hay 9 diálogos que son **idénticos a `ConfirmDialog`** (título, descripción, `CancelButton`, botón destructivo con carga), escritos a mano con `Dialog`, `DialogHeader`, `DialogFooter`:

| Archivo | Diálogo |
|---|---|
| `products/components/product-card-row.tsx` | Borrar producto; duplicar producto |
| `products/components/admin-detail/variant-card-row.tsx` | Borrar variante o producto |
| `products/components/admin-detail/product-identity-card.tsx` | Borrar producto |
| `products/components/admin-detail/variant-detail-actions-card.tsx` | Borrar variante; borrar producto |
| `stores/components/store-header-toolbar.tsx` | Borrar producto; borrar variante |

Las diferencias con `ConfirmDialog` son menores: botones `size="sm"` en vez del tamaño normal, y algunos no usan `responsive="drawer-mobile"` (en celular se ven como diálogo centrado en lugar de hoja inferior). Se reemplazan sin pérdida; el tamaño de los botones y la hoja inferior pasan a ser los de la app.

**No se tocan, por ser distintos de verdad:**
- `delete-branch-dialog.tsx` (409 líneas): varios pasos (elegir sucursal principal nueva, qué hacer con el stock, escribir el nombre).
- `delete-store-button.tsx`: pide escribir el nombre de la tienda.
- `profile/components/delete-confirmation-modal.tsx`: motivo, contraseña y código OTP.
- `cancel-order-dialog.tsx`: pide un motivo.
- `options-variants-step.tsx` (4 diálogos): son elecciones y editores del asistente de producto, no confirmaciones.

Posible mejora futura (no ahora): un `ConfirmDialog` con "escribí el nombre para confirmar" cubriría `delete-store-button` y el último paso de `delete-branch-dialog`. Son solo dos casos, así que no lo hago hasta que aparezca un tercero.

## 2. Drawers crudos de shadcn

| Archivo | Qué es | Propuesta |
|---|---|---|
| `landing/components/contact-form-drawer.tsx` (50 líneas) | Formulario de contacto de la página de inicio, un `Drawer` también en escritorio. Tiene un botón `✕` hecho a mano con texto | `Dialog responsive="drawer-mobile"`; el cierre lo da el diálogo |
| `notifications/components/account-notification-bell.tsx`, `stores/components/store-notifier-button.tsx`, `global/components/notification-bell/notification-bell.tsx` | Campana: popover en escritorio y drawer en celular, **copiado tres veces** | Un solo `BellPopover` (ver 3g, no en esta rama) |
| `sales/components/checkout-form/item-suffixes/address-item.tsx` | Popover en escritorio y drawer en celular, para editar la dirección | Mismo patrón que las campanas: un componente "popover o drawer según pantalla" |
| `global/components/entity-banner/entity-banner.tsx` | Acciones del banner: botones en escritorio y un `Drawer` de acciones en celular | Se deja: ya es un componente global, y el drawer es una lista de acciones, no un diálogo |
| `ai-assistant/components/ai-assistant-panel/ai-assistant-panel.tsx` | Panel flotante de Navi: tarjeta en escritorio, `Drawer` en celular | **Excepción** en escritorio (no es modal). En celular puede pasar al `Dialog` global, pero conviene hacerlo junto con la mascota única de Navi |

## 3. Visor de imagen ampliada (lightbox)

Hay 2 copias casi iguales de la imagen a pantalla completa con fondo negro, cerrar con la X y clic afuera:
- `products/components/admin-detail/product-admin-image-grid.tsx` (panel de administración).
- `products/components/product-image-gallery.tsx`, que **también usa la tienda pública** (`app/[locale]/s/.../products/[slug]/page.tsx`), así que no se toca.

Las dos están hechas a mano con `fixed inset-0`, y comparten lo malo: **no se cierran con Escape, no atrapan el foco y el fondo sigue haciendo scroll**. Un `ImageLightbox` global apoyado en el `Dialog` resuelve eso. Propuesta: crearlo, usarlo en `product-admin-image-grid` y dejar `product-image-gallery` para cuando el compañero termine el estilo de la tienda (después es una línea cambiarlo).

## 4. Superficies propias que se dejan (excepciones)

| Archivo | Por qué |
|---|---|
| `sales/components/checkout-success-overlay.tsx` | Celebración a pantalla completa que se cierra sola, con Enter, espacio o clic. Ya bloquea los atajos y enfoca el contenedor. No es un diálogo |
| `sales/components/pos-page-content.tsx` (modo pantalla completa, `fixed inset-0 z-200`) | No es un overlay: es el modo "caja a pantalla completa" de la propia pantalla |
| `global/components/cookie-banner/cookie-banner.tsx` | Ya resuelto en la 3e (tanda 2) |

## 5. Acciones destructivas que no preguntan nada

Esto no es de estilo sino de seguridad del usuario. Se borran o desconectan directo, sin confirmar:

| Dónde | Qué pasa | Gravedad |
|---|---|---|
| `marketplace/components/mercadopago-connect-card.tsx` | **Desconectar MercadoPago** con un solo clic | Alta: corta los cobros de la tienda |
| `global/components/media/media-selector-dialog.tsx` (vía `selectable-tile`) | Borrar una imagen de la galería: el archivo se elimina | Media: es permanente y puede estar usada en productos |
| `stores/components/settings/appearance/store-themes-manager.tsx` | Borrar un tema de la tienda | Media |
| `stores/components/create-branch-form/steps/payment-methods-step.tsx` | Quitar un método de pago propio (el tacho) | Baja: es un borrador del formulario hasta guardar |
| `sales/components/pos-cart-items.tsx`, `checkout-form/item-suffixes/payment-item.tsx` | Quitar un producto del carrito o una línea de pago | Baja: se vuelve a agregar en un segundo. **No** conviene confirmar, frenaría la caja |

Los de gravedad baja se dejan como están. Los tres primeros conviene que pasen por `ConfirmDialog`.

## 6. Ramas propuestas

| Rama | Contenido | Riesgo |
|---|---|---|
| `refactor/confirm-dialog-adoption` | Los 9 diálogos de la sección 1 a `ConfirmDialog` | Bajo (es mover; cambia el tamaño de los botones y en celular pasan a hoja inferior) |
| `fix/confirm-before-destructive` | `ConfirmDialog` antes de desconectar MercadoPago, borrar imagen de la galería y borrar tema | Bajo, pero **cambia el comportamiento** (un clic más). Rama de `fix` |
| `refactor/image-lightbox` | `ImageLightbox` global sobre `Dialog` (con Escape, foco y bloqueo de scroll) y su uso en `product-admin-image-grid` | Medio |
| `refactor/contact-form-dialog` | `contact-form-drawer` al `Dialog` global | Bajo (se puede juntar con la de `ImageLightbox`) |
| 3g (existente) | `BellPopover` para las tres campanas y el popover de `address-item` | Medio |
| Con la mascota única de Navi | El drawer móvil de Navi al `Dialog` global | Medio |

## 7. Preguntas para decidir

1. **Orden:** ¿arrancamos por `refactor/confirm-dialog-adoption` (la más mecánica) y seguimos con `fix/confirm-before-destructive`?
2. **Confirmar antes de desconectar MercadoPago:** ¿un `ConfirmDialog` simple con un texto de advertencia ("Dejarás de cobrar con MercadoPago hasta que lo vuelvas a conectar"), o querés que pida escribir algo?
3. **Borrar imagen de la galería:** ¿confirmación simple, o solo cuando la imagen se está usando? (lo segundo exige consultar dónde se usa y no lo recomiendo ahora).
4. **Lightbox:** ¿lo dejo solo para el panel de administración, y la tienda pública queda para el compañero?
5. **Carrito y líneas de pago:** ¿confirmás que no llevan confirmación?
