# Código duplicado de la 3e (antes "tanda 5"): análisis

> **Estado: terminado** (revisado el 2026-11-25). Las tres duplicaciones están resueltas: el selector de tienda de Navi (3t, v0.105.2), el editor de markdown de las páginas legales (3u, v0.105.5) y la fila de notificación (`NotificationListRow`, 3g, v0.105.10).

Análisis hecho el 2026-10-24 sobre `dev` v0.105.1. **No hay código cambiado.** Son tres duplicaciones que no se resuelven con "cambiar un botón por otro", sino sacando la parte común. Por eso se analizan antes de tocar nada.

## 1. Editor de markdown de las páginas legales

### Dónde está
- `features/legal/components/legal-edit-form.tsx` (263 líneas): `/es/legal`, edita los documentos de la plataforma.
- `features/stores/components/settings/legal/store-legal-edit-form.tsx` (253 líneas): `/es/stores/<tienda>/settings/legal`.

### Qué comparten
Lo que hacen es casi idéntico:
- Agrupar los títulos `##` con sus `###` para armar el índice (`parseHeadings` y un `reduce`).
- `jumpToHeading`: llevar el cursor y el scroll del cuadro de texto a un título. Usa un truco (medir el `scrollHeight` con el texto cortado) y está copiado línea por línea.
- El cuadro de texto con el índice a un lado, el contador de caracteres y el botón de vista previa.
- El diálogo de vista previa con su índice.

### Qué cambia entre las dos
| | Plataforma | Tienda |
|---|---|---|
| Selector de tipo de documento | Sí (términos, privacidad, cookies) | No |
| Guía de markdown | No | Sí (botón y panel) |
| Altura | Fija al alto de la pantalla | Ocupa el espacio que sobra |
| Textos | `legal.editForm` y `nav` | `store.settings.legal` |
| Acción de publicar | `publishLegalContentAction` | `updateStoreLegalContentAction` |

### Propuesta
Sacar la parte común a `features/global/components/markdown-editor/`:
- **Un hook `useMarkdownOutline(content, textareaRef)`** con el agrupado de títulos y `jumpToHeading`. Es lo más delicado y lo que más conviene tener una sola vez.
- **Un componente `MarkdownEditor`** con el índice, el cuadro de texto, el pie con el contador y la vista previa. Recibe los textos por props (o un espacio para el selector, la guía y los botones propios de cada pantalla).
- Cada formulario conserva su acción de publicar, su encabezado y lo que lo hace distinto.

Se estima unas 170 líneas menos. Riesgo **medio**: es refactor de lógica (el truco del scroll, el diálogo de vista previa). Hay tests en `features/legal/__tests__/` que habría que revisar.

## 2. Selector de tienda de Navi

### Dónde está
- `features/ai-assistant/components/ai-assistant-panel/navi-store-selector.tsx` (59 líneas): el menú de tiendas del panel de Navi. **Ya existe como componente.**
- `features/ai-assistant/components/lanzatito-chat-card/navi-chat-card.tsx` (372 líneas): repite el mismo menú inline, con un `<button>` nativo para el disparador y para cada tienda. Además tiene la pantalla de bienvenida con la lista de tiendas (`renderStorePicker`), que existe solo ahí.

### Propuesta
- **El menú del encabezado:** que `navi-chat-card` use el `NaviStoreSelector` que ya existe, y borrar la copia. Las tiendas de la lista pasan de `<button>` a `Button`.
- **La pantalla de bienvenida:** extraerla como `NaviStorePicker` en su propio archivo, con los `<button>` de cada tienda como `Button variant="outline"`.
- **Textos:** pasan a i18n, que además cierra una deuda anotada. Hoy están fijos en español: "¿Con cuál tienda querés hablar?", "Podés cambiar en cualquier momento…", "Empleado" y "(empleado)".

Riesgo **bajo**. Es la más fácil de las tres y la que más se nota (cierra textos fijos).

## 3. Fila de notificación

### Dónde está
- `features/notifications/components/notification-item-row.tsx`: la versión correcta, hecha con `Item` y el estilo global. La usa la página de notificaciones.
- `account-notification-bell.tsx` (`NotificationRow`) y `store-notifier-button.tsx` (`EventRow`): dos copias a mano con `<button>` nativo, casi idénticas entre sí.
- `features/global/components/notification-bell/notification-bell.tsx` tiene una cuarta fila, `NotificationItemRow`, con otro tipo de dato.

### Qué cambia
Las filas de los popovers son más compactas, muestran la fecha corta (`es-AR`, día y mes) en lugar de la relativa, y la de tienda no muestra el nombre de la tienda.

### Propuesta y advertencia
Hacer que las copias de los popovers usen `NotificationItemRow`, con una opción `compact`. **Pero esto se cruza con la 3g** (`BellPopover` y `StatusSelect`), que va a rehacer los popovers de las campanitas. Hacerlo antes duplicaría el trabajo.

**Recomendación: hacerla dentro de la 3g**, no como rama aparte. La fecha fija en `es-AR` se corrige después en la 3k.

## 4. Orden y ramas propuestas

| Rama | Contenido | Riesgo |
|---|---|---|
| `refactor/navi-store-selector-shared` | Punto 2: selector compartido, `NaviStorePicker`, textos a i18n | Bajo |
| `refactor/markdown-editor-shared` | Punto 1: `useMarkdownOutline` y `MarkdownEditor` | Medio |
| Dentro de la 3g | Punto 3: fila de notificación | Medio |

Empezar por la de Navi (la más simple y con más efecto visible), seguir con el editor de markdown, y dejar las notificaciones para la 3g.

## 5. Decisiones

| # | Tema | Propuesta |
|---|---|---|
| 1 | Orden | Navi, luego markdown, y notificaciones dentro de la 3g |
| 2 | Ubicación del editor | `features/global/components/markdown-editor/` (lo usan dos features) |
| 3 | La guía de markdown | Queda de la pantalla de tienda, como parte que se inserta en el editor (no se obliga a la de plataforma) |
| 4 | Textos de Navi | Se pasan a i18n en la misma rama |
