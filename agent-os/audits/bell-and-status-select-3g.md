# 3g: campanas de notificación, popover de dirección y selects de filtro: análisis

> **Estado: terminado** (revisado el 2026-11-25). Las tres ramas están hechas: `bell-popover` (v0.105.10), `option-select` (v0.105.11) y `address-popover-drawer` (v0.105.12). Después, `OptionSelect` pasó a `DropDrawer` (tanda de popups, 2026-11-25).

Análisis hecho el 2026-10-26 sobre `dev` v0.105.8. No incluye la tienda pública.

> **Estado (2026-11-24): implementado** en tres ramas (ver sección 6). El texto de las secciones 1 a 5 es el análisis original y se deja como estaba.

## 1. Las tres campanas

| Campana | Dónde se usa | Qué muestra | Cómo cambia entre escritorio y celular |
|---|---|---|---|
| `global/components/notification-bell/notification-bell.tsx` (208 líneas) | Cabecera del perfil público de usuario (`user-profile-header`) | Solicitudes de seguimiento, con avatar y botones de acción | Dibuja **las dos versiones** a la vez (`hidden md:block` y `block md:hidden`): hay dos botones en la página y uno está oculto |
| `notifications/components/account-notification-bell.tsx` (180 líneas) | Cabecera de la parte privada (`private-header-nav`) | Notificaciones de la cuenta, con "marcar todas como leídas" y "ver todas" | Igual: dibuja las dos con CSS |
| `stores/components/store-notifier-button.tsx` (277 líneas) | Barra superior de la tienda (`store-header-toolbar`) | Alertas de vencimiento, órdenes abiertas y actividad reciente | Usa `useIsMobile()` y dibuja **una sola**, en otro árbol de componentes |

Lo que se repite en las tres:
- **El botón de la campana.** El ícono con el contador es `BellIcon` en la global y `BellWithBadge` en `notifications/`: son el mismo código copiado.
- **La carcasa.** Popover de ancho 80 con el título en escritorio, y `Drawer` con título y botón "Cerrar" en celular.
- **El estado de abierto/cerrado, el texto para lectores de pantalla** ("N notificaciones") y el color del botón (`default` si hay algo sin leer, `ghost` si no; la global usa siempre `ghost`).
- **La fila de notificación.** `NotificationRow` (cuenta) y `EventRow` (tienda) son casi iguales: punto de no leído, mensaje, fecha. Solo difiere que la de tienda pone el mensaje en negrita si no está leída y la de cuenta no, y que la de cuenta muestra el nombre de la tienda.

Lo que es propio de cada una y se queda en su lugar: el contenido del panel (qué muestra y qué hace cada acción).

Dos problemas de paso:
- Las dos campanas que dibujan ambas versiones con CSS tienen **dos botones con el mismo texto de accesibilidad** en la página.
- Las fechas de las dos filas están fijas en `es-AR` (`toLocaleDateString('es-AR', ...)`). Eso es del tema de formato por idioma (3k), no de esta rama.

## 2. El popover de dirección (`checkout-form/item-suffixes/address-item.tsx`)

Misma idea (popover en escritorio, `Drawer` en celular, con `useIsMobile`), pero con dos particularidades que no tienen las campanas:
- El popover **no usa portal**: se dibuja dentro del `Dialog` de la caja para que la tecla Tab no se salga del foco del diálogo.
- Maneja el foco a mano: enfoca el primer campo al abrir, no devuelve el foco al cerrar, y se abre solo al montar y con la tecla `D`.

Es la parte más delicada del POS. Lo que comparte con las campanas es solo el cambio popover/drawer.

## 3. Selects de filtro de órdenes

`order-lifecycle-status-select.tsx`, `order-payment-status-select.tsx` y `order-channel-select.tsx` (164 líneas en total) son el mismo componente con otra lista de opciones: un botón `outline` con el valor actual y una flecha, y un menú con las opciones. Solo los usa `order-filters.tsx`. Las props `open` y `onOpenChange` existen en los tres, pero nadie las usa.

## 4. Propuesta

| Pieza nueva | Dónde | Para qué |
|---|---|---|
| `PopoverDrawer` | `features/global/components/popover-drawer/` | Popover anclado en escritorio y hoja inferior en celular (con `useIsMobile`, un solo árbol). Recibe el disparador, el título, `open`/`onOpenChange`, el contenido y `contentClassName`. Opción `portal={false}` y paso de `onOpenAutoFocus` para el caso de dirección |
| `BellPopover` | `features/global/components/bell-popover/` | Campana lista: botón con ícono y contador, texto de accesibilidad, título, botón "Cerrar" en celular; se apoya en `PopoverDrawer`. Recibe `count`, `title`, `labels` y el contenido del panel |
| `NotificationListRow` | `features/global/components/bell-popover/` | Fila común: punto de no leído, mensaje, fecha y texto extra opcional |
| `OptionSelect` | `features/global/components/option-select/` | Botón con valor actual y menú de opciones. Recibe `value`, `onChange`, `options` y `className` |

Los tres selects de órdenes pasan a usar `OptionSelect`; sus listas de opciones van a una constante y se borran los tres archivos.

Resultado: de unas 800 líneas repetidas en campanas y selects quedan 4 componentes chicos, y las tres campanas dibujan un solo botón.

## 5. Preguntas para decidir

1. **Orden y tamaño.** Propongo dos ramas: (a) `PopoverDrawer` + `BellPopover` + fila común para las tres campanas, y (b) `OptionSelect` para los tres selects. El popover de dirección iría después en una tercera, aparte, porque toca el POS. ¿Va así?
2. **Color del botón.** La campana de cuenta y la de tienda se ponen `default` (naranja) cuando hay algo sin leer, y la del perfil público siempre `ghost`. Al unificarlas, ¿todas se tiñen cuando hay algo sin leer?
3. **Negrita en no leídas.** ¿La fila común usa la versión de la tienda (mensaje en negrita si no está leído)?
4. **Nombre del select.** El plan original lo llamaba `StatusSelect`, pero uno de los tres es de canal, no de estado. Propongo `OptionSelect`. ¿Te parece bien?
5. **Dirección.** ¿Probamos `PopoverDrawer` con `portal={false}` en el popover de dirección, o preferís dejarlo como excepción y no tocar el POS?

## 6. Resultado

| Rama | Versión | Qué se hizo |
|---|---|---|
| `refactor/bell-popover` | v0.105.10 | `PopoverDrawer`, `BellPopover` y `NotificationListRow`. Las tres campanas dibujan un solo botón. Se borra `BellWithBadge` |
| `refactor/option-select` | v0.105.11 | `OptionSelect`. Los tres selects de filtro de órdenes lo usan, con opciones en `order-filter-options.constants.ts`. Se borran los tres archivos y las props `open` / `onOpenChange` sin uso |
| `refactor/address-popover-drawer` | v0.105.12 | El popover de dirección de la caja usa `PopoverDrawer` con `portal={false}` y manejo del foco al abrir y cerrar |

Respuestas a las preguntas de la sección 5, tal como quedaron en el código:

1. **Orden y tamaño:** tres ramas, con la de dirección aparte.
2. **Color del botón:** las tres campanas se ponen `default` si hay algo sin leer y `ghost` si no (también la del perfil público).
3. **Negrita:** la fila común pone el mensaje en negrita si no está leído.
4. **Nombre:** `OptionSelect`.
5. **Dirección:** se migró a `PopoverDrawer` con `portal={false}`; no quedó como excepción.

Lo que no se hizo, a propósito:
- La campana del perfil público (`notification-bell.tsx`) usa `BellPopover` pero **no** `NotificationListRow`: sus filas no son notificaciones con fecha, sino solicitudes con avatar y botones de acción.
- Las fechas de `account-notification-bell.tsx` y `store-notifier-button.tsx` siguen fijas en `es-AR`. Es del tema de formato por idioma (3k, ver `locale-formatting.md`).

### Después de la 3g (2026-11-25, tanda de popups)

- `OptionSelect` ya no usa un `DropdownMenu` crudo: usa `DropDrawer`, así que en celular es una hoja inferior (con tilde en la opción elegida), y se anida solo cuando está dentro de `FiltersDialog`.
- `PopoverDrawer` suma las props `side` y `description`, y el `Drawer` que usa se anida solo cuando se abre desde otro drawer (era lo que dejaba el selector de tienda de Navi sin verse en celular).
- `navi-store-selector` ya usa `PopoverDrawer`.
- Análisis completo: [`popups-homogenization-2026-11.md`](popups-homogenization-2026-11.md).
