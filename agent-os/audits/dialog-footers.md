# Pies de diálogos y hojas inferiores: análisis y plan

> **Estado: implementado** (revisado el 2026-11-25). Las cinco ramas están hechas (`dialog-footer-layout`, `-forms`, `-steps`, `-pickers-and-info` y `-default`). El QA visual de las ramas 1 a 4 no figura como cerrado en este documento.

Fecha: 2026-11-22. Rama de partida: `refactor/section-layout-and-ui-polish`.

Alcance: todo `Dialog` global (`features/global/components/dialog/`) en sus tres modos (`default`, `drawer-mobile`, `fullscreen-mobile`), el `Stepper` global y los formularios que se abren en un diálogo. Afuera, como dice `AGENTS.md`: la tienda pública (`features/storefront`, `app/[locale]/s/`). También quedan afuera los paneles que no son diálogos de acción (`SheetDrawer`, `PopoverDrawer`, `BellPopover`, el panel de Navi).

---

> **Nota (2026-11-25):** la variante `fullscreen-mobile` del `Dialog` se borró (no la usaba nadie): hoy el `Dialog` tiene solo `default` y `drawer-mobile`, y las partes de este análisis que hablan de tres modos quedan como histórico. Los diálogos nuevos de la tanda de popups usan el pie compartido: `ReasonDialog` (7 diálogos de motivo) lo pone con el `Form` global (`footer="dialog"`), y `CheckoutSuccessOverlay` es un `Dialog` con un solo botón. Las marcas "falta QA visual" de las ramas 1 a 4 siguen como estaban: este documento no tiene constancia de que se hayan cerrado. Ver [`popups-homogenization-2026-11.md`](popups-homogenization-2026-11.md).

## 1. Cómo funciona hoy

### 1.1 Las piezas

| Pieza | Qué hace hoy |
|---|---|
| `DialogFooter` (global) | En escritorio usa el pie de shadcn: `flex-col-reverse gap-2 sm:flex-row sm:justify-end` (botones a la derecha; debajo de 640 px apilados con el principal arriba). En la hoja inferior usa `DrawerFooter`: `mt-auto flex flex-col gap-2 p-4` (**apilados en el orden del código**, o sea Cancelar arriba y el principal abajo). En `fullscreen-mobile`: `flex-col`, también en el orden del código. Ninguno tiene línea arriba |
| `DialogHeader` (global) | En la hoja inferior lleva `border-b` y en escritorio no. Por eso en celular el encabezado tiene línea y el pie no |
| `useIsMobile` | Corta en **1024 px**. Todo `drawer-mobile` es hoja inferior hasta una tablet horizontal; el `flex-col-reverse` de shadcn (corta en 640) casi nunca llega a verse en esos diálogos |
| `CancelButton` | Rojo (`destructive`) con ✕. Lo usan unos 40 diálogos |
| `ConfirmDialog` | Título, descripción, `CancelButton` y el botón de confirmar (`destructive` si borra). 21 usos. Es el único pie "cerrado" |
| `StepNavigation` (dentro del `Stepper`) | `Separator` arriba. Izquierda: Atrás (outline, ←) y, desde el paso 2, Cancelar (rojo). Derecha: un Cancelar destructivo opcional y Siguiente (→) / Finalizar (✓). Siempre en fila, también en celular |
| `Form` (global) con `contentButton` | Pone un solo botón de enviar (`LoadingSubmitButton`, `size="lg"`) al final del formulario, adentro del cuerpo. No hay Cancelar ni `DialogFooter` |

### 1.2 Lo que encontré (las seis cosas que nombraste y algunas más)

**a) Diálogos simples sin Cancelar.**
- Los 11 diálogos con `Form` + `contentButton`: `transfer-stock-dialog` y los 10 del detalle de una orden (`add-payment`, `cancel-order`, `change-payment-method`, `dispatch`, `order-refund`, `panel-refund-items`, `resend-digital-link`, `return-to-store`, `undo-handover`, `void-payment-reason`). El único botón es el de enviar, grande y adentro del cuerpo.
- `contact-form-dialog` (landing, mismo caso de `Form`).
- `barcode-manual-entry-dialog`: solo "Buscar".

**b) Cancelar que no es rojo ni tiene ✕** (outline o texto suelto):
- `add-variant-dialog`, el diálogo de opción de `options-variants-step`, `bridge-content` (métodos de pago de una sucursal), `cancel-deletion-modal`, `delete-confirmation-modal` (paso del código), `store-theme-editor-dialog` (es rojo pero con ← en vez de ✕).
- `checkout-confirm-view` (caja): el botón "Editar" es un `CancelButton` rojo con ✕, pero en realidad **vuelve atrás**: es el caso contrario.

**c) Diálogos de varios pasos con botones distintos.**

| Diálogo | Atrás | Cancelar | Siguiente |
|---|---|---|---|
| `Stepper` (crear tienda, sucursal, producto; editar sucursal y producto) | outline con ←, a la izquierda | rojo, a la izquierda, desde el paso 2 | con → / ✓ al final |
| `close-cash-shift-dialog` | outline **sin** ← | solo en el primer paso | sin → |
| `delete-branch-dialog` | — | rojo en "elegir principal"; en los pasos de bloqueo solo "Cerrar" | sin → |
| `product-import-content` | outline con ← | rojo, **a la derecha** junto a Importar en un paso y **a la izquierda** en otro | sin → |
| `scan-product-content` | outline con ← / "Reintentar" | rojo, a veces a la izquierda y a veces a la derecha | sin → |
| `delete-confirmation-modal` | outline con ← | rojo en el primer paso | botones `flex-1` hechos a mano |
| `create-product-method-selection-content` / `ai-create-product-content` | — | rojo a la izquierda | a la derecha (`justify-between`) |

**d) Línea arriba del pie.** La tienen el `Stepper` (`Separator`), `media-selector-dialog` y `store-theme-editor-dialog` (a mano, con `border-t`), y la tienen "de rebote" los formularios de editar producto/sucursal por el `Stepper`. El resto no. En celular la hoja tiene línea bajo el título pero nunca sobre el pie.

**e) En celular, apilados o en fila.**
- Apilados (por `DrawerFooter`): todos los `DialogFooter` sin clases propias (~31), con Cancelar **arriba** del principal.
- En fila: los que pisan el pie con `flex-row justify-between` (8 archivos), `checkout-confirm-view` (`max-md:grid-cols-2`), el `Stepper`, `store-theme-editor-dialog`, `cancel-deletion-modal` y `delete-confirmation-modal` (`flex-1` a mano).
- Un solo botón a todo el ancho: los 11 de `Form`.

**f) Otras diferencias que también se ven.**
- Tamaños: `size="lg"` (los de `Form` y la caja), `size="field"` (filtros), `size="sm"` (`edit-variant-form`) y el normal en el resto.
- Rellenos a mano que vienen de antes del `DialogBody`: `px-4 pb-4` (6 pies en `delete-branch-dialog` y otros), `px-6 pb-6` (`barcode-scanner-dialog`), `px-4 md:px-0` (`filters-dialog`), `pt-2` (`ConfirmDialog`, `edit-profile-dialog`), `gap-2` repetido.
- Pies armados con un `<div>` en lugar de `DialogFooter`: `store-theme-editor-dialog`, `cancel-deletion-modal`, `delete-confirmation-modal`, `bridge-content` y los de `Form`.
- Un botón de confirmar con color a mano (`bg-blue-600`) en `cancel-deletion-modal`.
- El refactor-log (decisión del 2026-10-24, métodos de pago) dice "Cancelar sin rojo", pero `payment-method-config-dialog` usa el `CancelButton` rojo. Hay que confirmar qué vale (ver §4).

---

## 2. Convenciones propuestas

Cuatro tipos de pie. Cada diálogo cae en uno. Todos comparten las **reglas comunes** de §2.5.

### Tipo A — Confirmar
Para preguntar "¿seguro?" antes de una acción, con o sin un campo corto (motivo).
- Pie: **[Cancelar] [Acción]**. Acción `destructive` si borra/anula, `default` si no.
- Componente: `ConfirmDialog` (agregar un `children` opcional para el campo del motivo, así `void-payment-reason`, `cancel-order`, `undo-handover`, `return-to-store` y `void-store-expense` pueden usarlo o compartir su pie).

### Tipo B — Formulario de un paso
Crear o editar algo en una sola pantalla.
- Pie: **[Cancelar] [Guardar / Crear / Acción]**.
- Siempre hay Cancelar, aunque exista la ✕ de arriba: en la hoja inferior no hay ✕ y deslizar hacia abajo no es obvio.
- El botón de enviar va en el pie, no adentro del cuerpo.

### Tipo C — Varios pasos
Un flujo con pasos (con o sin indicador de pasos).
- Pie: **[Cancelar] · · · [← Atrás] [Siguiente →]**. En el último paso **[Finalizar ✓]** (o el verbo de la acción: "Importar", "Cerrar turno").
- Cancelar siempre a la izquierda, en todos los pasos (también el primero). Atrás aparece desde el paso 2 (o en el 1 si el flujo tiene una pantalla anterior, como la elección de método al crear producto).
- En celular Cancelar se muestra como ✕ solo (sin texto), así entran los tres en una fila.
- Los pasos que no tienen salida (bloqueos de `delete-branch`, "importando", "listo") usan el pie del tipo D.
- Componente: `StepNavigation` reescrito con este orden y dibujado adentro de `DialogFooter`. Los flujos hechos a mano lo usan sin el `Stepper` completo (ya se puede usar suelto).

### Tipo D — Solo mirar / resultado
Detalles, listas, ayuda, un aviso que bloquea o el final de un flujo.
- Sin pie si alcanza con la ✕ (escritorio) y deslizar (celular): detalle de evento, seguidores, atajos, compartir tienda.
- Con pie de un solo botón **[Entendido]** / **[Cerrar]** (`default`) cuando es el final de un flujo o un bloqueo que hay que leer: pasos de bloqueo de `delete-branch`, "listo" de `product-import`, "listo" de cerrar turno.

### Variante: pie con lado izquierdo (`start`)
Cualquier tipo puede poner algo a la izquierda que no es Cancelar: "Limpiar filtros", la vista previa de la imagen elegida (`media-selector-dialog`), "Eliminar opción" (diálogo de opción de variantes), "Reintentar" (escanear producto), "Ingresar código a mano". En escritorio queda a la izquierda; en celular va en su propia fila arriba de los botones.

### 2.5 Reglas comunes a todos

1. **Orden:** Cancelar / Atrás a la izquierda, la acción principal **siempre la última a la derecha**. Nunca hay dos botones principales (`default`) en un pie.
2. **Cancelar = `CancelButton`** (rojo con ✕) en todos lados. Se va el outline "Cancelar", el texto suelto y el ← en un Cancelar. *(Decisión 1 en §4.)*
3. **Atrás = outline con ←**, nunca rojo. El "Editar" de la caja pasa a ser Atrás.
4. **Línea arriba del pie** en todos los diálogos que tienen pie, de borde a borde, en escritorio y en celular (en la hoja ya hay línea bajo el título; queda simétrico). La pone `DialogFooter`, no cada diálogo. *(Decisión 2.)*
5. **En celular, en fila:** los botones del pie van en una sola fila y se reparten el ancho por igual. Con tres (tipo C) Cancelar queda como ícono y los otros dos se reparten el resto. El lado izquierdo (`start`) va en una fila propia arriba. *(Decisión 3.)*
6. **Tamaño:** el normal (`default`) en todos los pies. Excepción: la caja (POS), que usa `lg` por ser pantalla táctil de mostrador, y los filtros (`field`), que siguen la fila de controles.
7. **Sin rellenos a mano en el pie:** nada de `px-4 pb-4`, `px-6 pb-6`, `pt-2`, `gap-2`, `flex-row justify-between`. El relleno y el reparto los da `DialogFooter`; si un diálogo necesita otra cosa, se agrega una opción al componente.
8. **El pie siempre a la vista:** en diálogos largos el cuerpo hace scroll y el pie queda fijo abajo (ya se hace en los de producto con `flex max-h-[90vh] flex-col`; pasa a ser lo normal).
9. **Carga:** mientras se envía, la acción muestra `isLoading` y Cancelar/Atrás quedan deshabilitados.
10. **Lo apilado ocupa todo el ancho** (pedido el 2026-11-22). En celular nunca queda un botón angosto solo en su fila: lo que va en `start` se estira a todo el ancho. Si el pie tiene solo dos botones, el secundario va en la misma fila con `data-footer-align="start"` (a la izquierda en escritorio, mitad y mitad en celular) en lugar de `start`, como en los filtros.
11. **El contenido nunca toca la línea del pie** (pedido el 2026-11-22). Todo lo que va entre el encabezado y el pie va dentro de `DialogBody`, que en la hoja inferior y en pantalla completa deja `pb-4` antes del pie. Si el pie está adentro del cuerpo (por ejemplo dentro de su `<form>`), el cuerpo no suma relleno y el pie se separa solo (`mt-4`). En escritorio lo da el `gap-4` del diálogo. Al migrar cada diálogo: **envolver el contenido en `DialogBody`** si no lo está.
12. **Los botones del pie se alinean con el contenido de arriba** (problema visto en la revisión del 2026-11-22). Cómo lo resuelve `DialogFooter`:
    - Pie hijo directo de la hoja inferior (que no tiene relleno propio): relleno lateral como el encabezado y `DialogBody` (16 px; 24 en pantalla completa).
    - Pie anidado (en `DialogBody`, en un `<form>`, en un contenedor con relleno): con `bleed`, margen negativo y relleno iguales que se compensan (botones alineados con el contenido, línea hasta los bordes); con `bleed={false}`, **sin relleno lateral**.
    - Un diálogo con otro margen que el estándar lo declara en su `DialogContent` con `--dialog-gutter` (el de producto: `[--dialog-gutter:2.25rem] max-lg:[--dialog-gutter:0.75rem]`) y el pie hijo directo lo usa.
    - Al migrar: si el contenido de un diálogo tiene un `px-*` propio distinto del estándar, se lleva al estándar (`max-lg:px-4`, sin relleno extra en escritorio) o se declara `--dialog-gutter`.

---

## 3. Plan de implementación (revisado para que nada se rompa)

### 3.1 Riesgos encontrados al revisar el código

Antes de reescribir el plan revisé qué podía romperse con el plan anterior. Estos son los puntos reales, cada uno con su resguardo:

| # | Riesgo | Dónde | Resguardo |
|---|---|---|---|
| R1 | Cambiar `DialogFooter` cambia **los 46 pies a la vez**, incluidos los que pisan el reparto con clases propias (`flex-row justify-between!`, `max-md:grid-cols-2`, `flex-col`). Entre una rama y otra quedarían pies a medio camino | Todos | El diseño nuevo es **opcional** (`layout="actions"`) hasta que todos los pies estén migrados. Lo de hoy queda como está mientras tanto (§3.2) |
| R2 | La tienda pública usa `DialogFooter` y `CancelButton` (`features/storefront/components/checkout-form.tsx`) y `AGENTS.md` dice que no se toca | Tienda pública | `CancelButton` tiene que dibujar exactamente lo mismo con las mismas props (un test lo fija). El pie viejo de la tienda no cambia porque el diseño nuevo es opcional. Para el cambio final de valor por defecto, ver Decisión 7 |
| R3 | El `Button` global no pone `type`: adentro de un `<form>` todo botón sin `type` **envía el formulario**. Si `ActionButton` no lo fija, "Atrás" o "Cancelar" en un formulario enviarían | Todo pie dentro de `<form>` (~25) | `ActionButton` pone siempre `type="button"`, salvo las acciones de enviar (`save`, `create`, `confirm`, `finish`) dentro de un form y sin `onClick`, que van con `type="submit"`. Test de los dos casos |
| R4 | Si Cancelar se envuelve solo en `DialogClose`, se saltea la limpieza que hacen varios diálogos al cancelar (`handleCancel` que descarta borradores, `setStep`, reset del formulario) | `payment-method-config-dialog`, `options-variants-step`, `close-cash-shift`, `delete-branch` y otros | Si se pasa `onClick`, **no** se envuelve en `DialogClose`: manda el `onClick` (que ya cierra). El cierre automático es solo para Cancelar sin `onClick` |
| R5 | La línea de borde a borde con márgenes negativos (`-mx-6`) se sale de la caja o hace scroll horizontal cuando el pie no es hijo directo del contenido (dentro de un `<form>`, de un `div` con relleno o de un `DialogContent` con `p-0`, como `media-selector-dialog`) | Pies anidados | El margen negativo solo se aplica si el pie es **hijo directo** de `DialogContent` o `DialogBody` (selector de padre directo, no `in-*` que mira cualquier ancestro). En cualquier otro lugar la línea va del ancho del pie, sin márgenes negativos. Se revisa pie por pie en el anexo |
| R6 | En celular la fila reparte el ancho entre **todos los hijos directos** del pie. Los pies que tienen texto o avisos adentro se romperían: el aviso de datos faltantes (`payment-method-config-dialog`), la vista previa (`media-selector-dialog`), los avisos de stock/seña/notas (`pos-checkout-form-content`), el `<span />` vacío y los `div` agrupadores (`options-variants-step`, `product-import`, `scan-product`) | 7 pies | Esos pies se migran moviendo lo que no es botón a `start` (o arriba del pie) **en el mismo commit** en que pasan a `layout="actions"`. El anexo los marca |
| R7 | Textos largos en una fila de celular a 360 px ("Confirmar despacho", "Importar 12 productos", "Cerrar turno") se cortan o desbordan | Tipo B y C | Los botones del pie llevan `min-w-0` y el texto se corta con `truncate` y `title`; en tipo C Cancelar es ícono. Revisión manual a 360 px de los textos más largos (lista en el anexo) |
| R8 | Ocultar Atrás en el paso 1 rompe el flujo de crear producto si se hace mal, y **duplica Cancelar** en editar producto: `product-form-content` le pasa al `Stepper` `onExitFlow = onExitFlow ?? closeDialog`, o sea que en editar "Atrás" del paso 1 hoy cierra el diálogo | Crear/editar producto | `product-form-content` le pasa al `Stepper` solo el `onExitFlow` real (el de crear, que vuelve a la elección de método), no el `closeDialog`. En editar el paso 1 queda sin Atrás y con Cancelar |
| R9 | `onDestructiveCancel` y `onCancel` del `Stepper` tienen usos distintos (crear producto usa los dos; editar sucursal solo el destructivo) | `product-form-content`, `create-product-form-content`, `edit-branch-form-content` | No se borra ninguna prop en esta tanda: `onDestructiveCancel` sigue funcionando y se dibuja como el Cancelar de la izquierda si no hay `onCancel`. Se marca como obsoleta y se borra al final, cuando no quede uso |
| R10 | Sacar `showBackOnFirstStep` del tipo rompe la compilación de los 4 consumidores | Los 4 `Stepper` | Primero se deja de leer (sin efecto) y se quita de los consumidores; el campo del tipo se borra en el mismo commit que el último uso |
| R11 | El `Form` global lo usa mucho más que los diálogos (login, registro, perfil, tienda pública) | Toda la app | La opción nueva (`onCancel`) es opcional: sin ella el `Form` dibuja lo mismo que hoy. Test de que el botón suelto no cambia |
| R12 | Cambiar "Aplicar" por "Listo" rompe tests que buscan el texto | `product-filters.test.tsx`, `analytics-filters-dialog.test.tsx`, `cash-shifts-history.test.tsx` | Se cambian la clave en `messages/es.json` y `en.json` y esos tests en el mismo commit |
| R13 | Atajos de teclado: Esc/Enter de la caja, Enter que envía en los formularios de caja y `F` de filtros, `modalDepth` de los diálogos | POS, cierre de turno, filtros | No se tocan los manejadores. Se corren `pos-page-content-shortcuts`, `order-detail-keyboard-shortcuts`, `modal-depth` y `filter-row-controls` en cada rama que los toca |
| R14 | El checkout de varios lados vive en una carpeta compartida con otras sesiones (índice de git compartido) y hay cambios sin commitear de otra sesión (`features/ai-assistant/*`, `use-is-modal-open.ts`) | Repo | No se tocan esos archivos. Commits con índice propio (`GIT_INDEX_FILE` + `update-ref`) según la memoria del proyecto |
| R15 | Hay un pie más que no estaba en el inventario: `ProductSectionFooter` (editar una sola sección del producto), hecho con `div` y `CancelButton variant="outline"` | Producto | Entra en la rama 2 |

### 3.2 Estrategia: agregar, migrar, recién después cambiar el valor por defecto

1. **Agregar sin cambiar nada visible.** Las piezas nuevas (`ActionButton`, `layout="actions"` en `DialogFooter`, `DialogFormFooter`, el modo nuevo de `StepNavigation`, la opción `onCancel` del `Form`) se suman como opciones. Ninguna pantalla cambia hasta que se la migra a propósito.
2. **Migrar por tandas chicas.** Cada rama pasa un grupo de diálogos a `layout="actions"`. Un diálogo se migra entero en un commit (pie + lo que no es botón a `start` + íconos + rellenos + contenido dentro de `DialogBody`), así nunca queda a medias.
3. **Cambiar el valor por defecto al final**, cuando ya no quede ningún pie con el diseño viejo en la app, y borrar lo viejo.
4. **Lo que hoy funciona queda fijado con tests antes de tocarlo** (§3.3).

### 3.3 Red de seguridad en cada rama

- **Base antes de empezar:** correr los ~50 tests que tocan diálogos (lista en el anexo B) y guardar el resultado. Los que ya fallan antes (por ejemplo `expiry-components.test.tsx`, por un trabajo sin commitear de otra sesión) se anotan como previos y no se cuentan.
- Se corren con `bun run test <archivo>` uno por uno o por filtro **después de listar qué archivos agarra el filtro** (un filtro puede incluir `*.integration.test.*` que escriben en la base de producción: esos nunca).
- `bun typecheck` y `bun lint` en cada rama.
- Tests nuevos por pieza (ver cada rama) y, por cada diálogo migrado que ya tiene test, que siga pasando sin cambiar lo que comprueba (solo cambian los textos de R12).
- **QA manual** al cierre de cada rama, con los pasos exactos para cada diálogo tocado, en cuatro anchos: 360 px (hoja inferior), 1023 px (último ancho con hoja inferior), 1024 px (primer ancho con diálogo) y escritorio. Por diálogo: abrir, cancelar (y que limpie lo que limpiaba), enviar con el botón y con Enter, error del servidor, carga (botones deshabilitados), cerrar con la ✕ / deslizar / Esc, y diálogo dentro de diálogo cuando aplica.

### 3.4 Ramas

#### Rama 0 — `refactor/action-buttons` (solo agrega) — HECHA

Resultado del inventario (botones de los 46 pies): casi ningún botón principal tiene ícono hoy; los pocos que sí lo tienen ya coinciden con la tabla de §5 (`ArrowLeft` en Atrás ×5, `Trash2` en borrar ×3, `RotateCcw` en Reintentar, `X` del `CancelButton` ×45). Los textos más comunes son genéricos ("Enviar" ×16, "Confirmar" ×7): al migrar, cada diálogo elige `save` o `create` según lo que hace. Además del plan, el `Dialog` global ahora es siempre controlado por dentro y expone `close` e `inDialog` en su contexto (para que Cancelar pueda cerrarlo aunque se abra con un `DialogTrigger`); el `CancelButton` dibuja lo mismo que antes salvo `type="button"` (comprobado con un snapshot).
1. Inventario de los botones de los 46 pies (texto, ícono, variante), agrupados por acción, para confirmar la tabla de §5 con lo que ya predomina.
2. `ACTION_PRESETS` y `ActionButton`, con las reglas de R3 (`type`) y R4 (`onClick` gana, `DialogClose` solo sin `onClick`), `back`/`next` solo si hay contexto de pasos (si no lo hay y no se pasa `onClick`, error en desarrollo).
3. `CancelButton` pasa a usar `ActionButton` por dentro **sin cambiar lo que dibuja**: mismas props (`label`, `iconOnly`, `variant`, `size`, `tooltip`), mismo ícono, mismo `aria-label`. Test que lo fija (R2) antes de tocarlo.
4. Tests: cada acción con su ícono/variante, `type` dentro y fuera de un form, `onClick` vs cierre automático, carga del form.
5. Ninguna pantalla cambia. Se puede mergear sola.

#### Rama 1 — `refactor/dialog-footer-layout` (solo agrega + los componentes globales) — HECHA (falta QA visual)

Ajuste después de la primera revisión visual: "Limpiar filtros" pasa a la misma fila que "Listo" en celular, lo de `start` va a todo el ancho y `DialogBody` deja aire antes de la línea del pie (reglas 10 y 11 de §2.5). Eso último también suma 16 px entre el contenido y el pie en los diálogos todavía no migrados que usan `DialogBody` con el pie afuera (es la misma regla).

Notas de lo hecho: `ConfirmDialog` suma `confirmAction` (`"delete"` muestra la papelera; se usa en los 8 que borran o descartan) y `children` para un campo; `StepNavigation` en modo nuevo conserva sus textos ("Anterior", "Continuar"); en la hoja inferior, si el pie va justo después del encabezado (sin cuerpo) no dibuja su línea, porque el encabezado ya tiene una; en los filtros se corrigió el relleno entre 768 y 1023 px (usaba `md:` y la hoja llega hasta 1024). `DialogFormFooter` y el modo nuevo de `StepNavigation` todavía no los usa ninguna pantalla: entran en las ramas 2 y 3.
1. `DialogFooter` con `layout="actions"` (por defecto sigue el de hoy), `start` y `separator`, con las reglas de R5, R6 y R7.
2. `DialogFormFooter` (tipo B).
3. `StepNavigation` con el orden nuevo como opción (`layout="actions"`), Atrás oculto en el paso 1 salvo `onExitFlow`, `onDestructiveCancel` como respaldo de `onCancel` (R9). El `Stepper` pasa la opción y saca su `Separator` solo cuando se usa el modo nuevo.
4. Migrados en esta rama, porque son globales y se prueban juntos: `ConfirmDialog` (21 pantallas, mismo contenido, solo cambian la línea y la fila en celular), `FiltersDialog` (con "Listo", R12) y `CancelButton` con `iconOnlyOnMobile`.
5. Tests: los tres modos (`default`, `drawer-mobile`, `fullscreen-mobile`) con y sin `start`, línea con pie hijo directo y anidado, `StepNavigation` en paso 1 / intermedio / último con y sin `onExitFlow`.
6. QA: las 21 pantallas de `ConfirmDialog` y los filtros de cada lista.

#### Rama 2 — `refactor/dialog-footer-forms` (tipos A y B) — HECHA (falta QA visual)

**Problema encontrado en la revisión visual (2026-11-22) y su arreglo.** En editar variante y en métodos de pago de una sucursal los botones del pie quedaban más adentro que los campos. Causa: esos pies tienen `bleed={false}` (están dentro de un contenedor con relleno y scroll), y el pie igual sumaba su propio relleno lateral (`p-4` en la hoja) encima del del contenedor. Arreglo: regla 12 de §2.5 (con `bleed={false}` el pie no suma relleno lateral; los demás casos se compensan). Revisando todos los pies migrados salieron cuatro desalineados más por un margen propio del contenido: `ProductSectionFooter` (producto usa `px-3` dentro del contenido → `--dialog-gutter` en los 3 `DialogContent` de producto), y la config de un método de pago, la edición de horario y el editor de tema (contenido con `px-6` / `px-4` propio → margen estándar, `max-lg:px-4`). Los demás están dentro de `DialogBody` o al lado de él y ya alineaban.

Notas de lo hecho:
- Todos los pies de la rama, incluidos los 12 de `Form` (`footer="dialog"`) y `ProductSectionFooter`, pasaron a `DialogFormFooter` o `DialogFooter layout="actions"`. Cada Cancelar conserva su `onClick` de antes (así no se pierde ninguna limpieza) y cada envío conserva su `type="submit"` o su `onClick` y sus condiciones de deshabilitado.
- La línea del pie llega a los bordes aunque el pie esté dentro de un `<form>`; `bleed={false}` en los dos pies que están dentro de un contenedor con scroll y relleno propio (`edit-variant-form`, `bridge-content`).
- Pies de tres botones con una acción roja secundaria (Rechazar / Retirar reporte en vencimientos): la acción roja va en `start` (izquierda en escritorio, fila propia a todo el ancho en celular).
- `generate-flyer-dialog`: Cancelar (solo ícono en celular) + Descargar + Compartir en una fila.
- `transfer-stock-dialog`: antes de elegir variante no había pie; ahora muestra el mismo pie con Transferir deshabilitado.
- `DialogFormFooter` suma `submitForm` (formulario de afuera, eventos y editor de tema), `submitClassName` (color de marca del reembolso de Mercado Pago) y `bleed`.
- Se van: el Cancelar outline (`add-variant`, `bridge-content`, `ProductSectionFooter`), el ← en el Cancelar del editor de tema, el `bg-blue-600` de `cancel-deletion-modal`, los `size="sm"` de `edit-variant-form`, y los `pt-2` / `gap-2` del pie.
Migra a `layout="actions"` (o a `DialogFormFooter`) los pies del grupo B del anexo A, con los arreglos de §1.2 a, b y f, más `ProductSectionFooter` (R15) y la opción `onCancel` del `Form` para los 12 diálogos con `contentButton` (R11). Atención a los marcados con R6 en el anexo.

#### Rama 3 — `refactor/dialog-footer-steps` (tipo C) — HECHA (falta QA visual)

Notas de lo hecho:
- Los 4 `Stepper` (producto, crear tienda, crear sucursal, editar sucursal) usan `navigationLayout="actions"`. En tienda y sucursal "Atrás" del paso 1 cerraba el diálogo: ahora es Cancelar (en todos los pasos) y el paso 1 no muestra Atrás. En producto el `Stepper` recibe solo el `onExitFlow` real (R8): al crear, Atrás del paso 1 vuelve a la elección de método; al editar no hay Atrás en el paso 1. Cancelar descarta al crear y cierra al editar.
- En tienda y sucursal el contenido no tiene relleno (`p-0`) y el contenedor solo ponía relleno abajo desde `xl`: pasa a `lg` para que el pie no quede pegado al borde entre 1024 y 1279 px.
- Cerrar turno, borrar sucursal, borrar cuenta, elegir método / crear con IA / escanear producto e importar productos siguen la convención con `ActionButton` (en cerrar turno los botones de avanzar siguen siendo `type="submit"`, Enter avanza). Cancelar aparece en todos los pasos con salida; los finales y los bloqueos tienen un solo botón (Cerrar / Listo).
- Borrar sucursal, elegir método, IA, escanear e importar no tenían relleno lateral en la hoja inferior (sin `DialogBody`): ahora lo tienen; borrar sucursal además pierde el `px-4` a mano (en escritorio su contenido quedaba en 40 px).
- Caja, confirmación del cobro: "Editar" pasa de Cancelar rojo a Atrás (outline, ←, sigue con `Esc`). Su pie (relleno y reparto) se migra en la rama 4 junto con el resto de la caja.
- `CancelButton` declara `iconOnlyOnMobile`.
Los 5 `Stepper` pasan al modo nuevo (con el arreglo de R8 en `product-form-content`) y los flujos hechos a mano del grupo C del anexo pasan a `StepNavigation` suelto. `checkout-confirm-view`: "Editar" → Atrás, mismos atajos (R13), sigue en `lg`.

#### Rama 4 — `refactor/dialog-footer-pickers-and-info` (tipo D y `start`) — HECHA (falta QA visual)

Notas de lo hecho:
- Escáner de código: pasa a la estructura estándar (sin `p-0` ni `px-6` a mano); el pie solo tiene [← Atrás] cuando hay a dónde volver.
- Selector de imágenes (perfil): la vista previa va en `start`; [Cancelar] [✓ Usar] a la derecha. Es un diálogo sin relleno propio (`p-0`, cada parte con `px-6`): declara `[--dialog-bleed:0px] [--dialog-gutter:1.5rem]` y el pie se alinea por las variables (nueva `--dialog-bleed`: sin margen negativo y con el relleno inferior que el contenido no tiene).
- Selector de imagen de la tienda: contenido en `DialogBody` y [Cancelar] [Continuar →].
- Variantes: "Eliminar opción" en `start` (rojo con papelera), [Cancelar] [✓ Guardar]; lotes por variante con [✓ Listo].
- Caja: los dos pies (formulario de cobro y confirmación) con el pie compartido, `size="lg"` y los atajos `Esc` / `↵`. La caja declara `[--dialog-bleed:0px] [--dialog-gutter:0.75rem] md:[--dialog-gutter:1.5rem]` (igual que su contenido). Los avisos de stock, mínimo, seña y notas salen del pie y van justo arriba. En escritorio los botones pasan a la derecha (antes ocupaban todo el ancho en dos columnas). `pos-checkout-dialog` no se usa en ningún lado (código muerto), igual tiene el pie estándar.
- Seguidores y seguidos: el "Cerrar" suelto del cuerpo pasa a un pie de solo mirar ([✓ Cerrar]) y el contenido a `DialogBody`.
- Revisados sin cambios: detalle de evento ("Generar flyer" es una acción del contenido), cerrar turno ajeno (solo un spinner antes de delegar en cerrar turno), atajos, compartir tienda, reportes recientes, cámara, editor de imagen, visor y vista previa del editor de textos.
- **Arreglo de algo que vino de la rama 0:** `ActionButton` pisaba el `endIcon` que le pasaban con el del preset, y el Cancelar de la caja había perdido su pista "Esc". Ahora respeta un `endIcon` propio (test de regresión).
- Fuera de la tienda pública ya no queda ningún `DialogFooter` con el diseño viejo.
Grupo D del anexo: selectores de imagen, diálogo de opción de variantes, escáner de código, avisos de la caja fuera del pie, y revisión de los diálogos sin pie.

#### Rama 5 — `refactor/dialog-footer-default` (limpieza final) — HECHA

Notas de lo hecho:
- Comprobación: fuera de la tienda pública no queda ningún `DialogFooter` con el diseño viejo, ni con `className` de reparto o relleno (los únicos `className` son los que `DialogFormFooter` y `StepNavigation` pasan de largo).
- `DialogFooter` usa el pie compartido por defecto; se borraron las 46 apariciones de `layout="actions"`. `layout="legacy"` queda solo en la confirmación del checkout de la tienda pública (Decisión 7: una línea, la tienda se ve igual).
- `Stepper` / `StepNavigation`: queda solo el pie nuevo. Se borraron la navegación vieja, `navigationLayout`, `showBackOnFirstStep`, `exitFlowTooltip`, `destructiveCancelButtonText`, `onDestructiveCancel` del `Stepper` y la regla `.step-navigation` del CSS. El `onDestructiveCancel` del formulario de producto sigue existiendo (es su API) y se traduce a `onCancel`.
- Quedan sin usar las claves `global.stepNavigation.exitTooltip`, `backTooltip`, `nextTooltip` y `finish` de los mensajes; no se borraron (no molestan y podrían servir).
1. Comprobación automática: un `grep` que no encuentre ningún `<DialogFooter` sin `layout="actions"` en la app (fuera de la tienda pública), ni `className` de reparto o relleno en un `DialogFooter`, ni pies hechos con `div` en los archivos del anexo.
2. Pasar `layout="actions"` a valor por defecto y borrar la opción (o, según la Decisión 7, dejar el viejo solo para la tienda).
3. Borrar `showBackOnFirstStep` (R10) y `onDestructiveCancel` si ya no tienen uso (R9).
4. Fila "Pie de un diálogo" en el catálogo de `refactor-log.md` y una fila por rama en el historial.

### Anexo A — Cada pie, su tipo, su rama y su riesgo

`R6` = tiene cosas que no son botones adentro del pie (mover a `start` en el mismo commit). `form` = el pie está dentro de un `<form>` (cuidar `type`, R3). `limpia` = Cancelar hace algo más que cerrar (R4).

| Archivo | Tipo | Rama | Notas |
|---|---|---|---|
| `global/components/dialog/confirm-dialog.tsx` | A | 1 | 21 pantallas |
| `global/components/filters-dialog/filters-dialog.tsx` | D+start | 1 | "Listo", R12; saca `px-4 md:px-0` |
| `cash-registers/.../cash-register-form-dialog.tsx` | B | 2 | form |
| `cash-registers/.../correct-count-dialog.tsx` | B | 2 | form |
| `cash-registers/.../register-cash-between-shifts-dialog.tsx` | B | 2 | form |
| `cash-registers/balance/store-expense-dialog.tsx` | B | 2 | form |
| `cash-registers/balance/void-store-expense-dialog.tsx` | A | 2 | motivo |
| `cash-registers/pos/cash-movement-dialog.tsx` | B | 2 | form |
| `cash-registers/pos/open-cash-shift-dialog.tsx` | B | 2 | form, botones de reintento en el cuerpo (no tocar) |
| `cash-registers/supplier-payments/cancel-supplier-payment-dialog.tsx` | A | 2 | motivo |
| `cash-registers/supplier-payments/pay-supplier-payment-dialog.tsx` | B | 2 | form |
| `cash-registers/supplier-payments/supplier-payment-form-dialog.tsx` | B | 2 | form |
| `cash-registers/void-cash-movement-dialog.tsx` | A | 2 | motivo |
| `employees/edit-employee-dialog.tsx`, `invite-employee-dialog.tsx` | B | 2 | form, tienen test |
| `global/media/camera/barcode-manual-entry-dialog.tsx` | B | 2 | agregar Cancelar |
| `product-expiry/close-report-button.tsx` | A | 2 | acción roja o no según modo |
| `product-expiry/correction-approval-dialog.tsx`, `renewal-approval-dialog.tsx`, `view-adjustment-dialog.tsx` | B | 2 | |
| `product-expiry/create-batch-dialog.tsx`, `declare-untracked-stock-dialog.tsx`, `reconcile-stock-dialog.tsx`, `report-batch-dialog.tsx`, `resolve-batch-hold-dialog.tsx` | B | 2 | form; `report-batch` tiene test |
| `products/create-form/add-variant-dialog.tsx` | B | 2 | Cancelar outline → rojo; tiene test |
| `products/shared/product-section-footer.tsx` | B | 2 | `div` → `DialogFooter`, Cancelar outline → rojo |
| `products/variant-form/edit-variant-form.tsx` | B | 2 | saca `size="sm"`; form |
| `sale-events/create-sale-event-dialog.tsx`, `edit-sale-event-dialog.tsx` | B | 2 | form |
| `sale-events/generate-flyer-dialog.tsx` | B | 2 | 3 botones (Cancelar, Descargar, Compartir): revisar a 360 px |
| `stores/create-branch-form/payment-method-config-dialog.tsx` | B | 2 | **R6** (aviso de datos faltantes → `start`), limpia |
| `stores/create-branch-form/schedule-edit-dialog.tsx` | B | 2 | |
| `stores/delete-store-button.tsx` | A | 2 | |
| `stores/edit-branch-payment-methods/bridge-content.tsx` | B | 2 | `div` → pie, Cancelar outline → rojo |
| `stores/settings/appearance/store-theme-editor-dialog.tsx` | B | 2 | `div` → pie, ← → ✕; botón submit con `form=` externo (mantener) |
| `user-profile/edit-profile-dialog.tsx` | B | 2 | form, saca `pt-2` |
| `profile/cancel-deletion-modal.tsx` | A | 2 | `div` → pie, saca `bg-blue-600` |
| Los 12 de `Form` + `contentButton` (10 de la orden, `transfer-stock-dialog`, `contact-form`) | B | 2 | opción `onCancel` del `Form`; `transfer-stock` tiene `Stepper` propio (revisar); tests de la orden |
| `stores/components/create-*-form-content.tsx`, `edit-branch-form-content.tsx`, `products/shared/product-form-content.tsx` | C | 3 | R8, R9, R10 |
| `cash-registers/pos/close-cash-shift-dialog.tsx` | C | 3 | form, Enter envía, tiene test |
| `stores/delete-branch-dialog.tsx` | C+D | 3 | 6 pies, saca `px-4 pb-4`; tiene test |
| `product-import/product-import-content.tsx` | C+D | 3 | **R6** (`div` agrupador) |
| `products/create-form/scan-product-content.tsx` | C | 3 | **R6**, "Reintentar" → `start` |
| `products/create-form/create-product-method-selection-content.tsx`, `ai-create-product-content.tsx` | C | 3 | mismo flujo que crear producto |
| `profile/delete-confirmation-modal.tsx` | C | 3 | `div` → pie |
| `sales/checkout-form/checkout-confirm-view.tsx` | C | 3 | "Editar" → Atrás; atajos Esc/↵; `lg` |
| `sales/pos-checkout-dialog.tsx` | B | 4 | revisar con la caja |
| `sales/checkout-form/pos-checkout-form-content.tsx` | B | 4 | **R6** (avisos → arriba del pie), `lg` |
| `global/media/media-selector-dialog.tsx` | B+start | 4 | **R6** (vista previa → `start`), `p-0` en el contenido (R5) |
| `stores/store-media-picker-dialog.tsx` | B+start | 4 | |
| `products/create-form/steps/options-variants-step.tsx` (2 pies) | B+start / D | 4 | **R6** (`<span />` y `div`), "Eliminar opción" → `start` |
| `global/media/camera/barcode-scanner-dialog.tsx` | D | 4 | saca `px-6 pb-6` |
| Sin pie: `sale-event-detail-sheet`, `followers-drawer`, `following-drawer`, `keyboard-shortcuts-help`, `share-store-dialog`, `recent-reports-dialog`, `close-foreign-cash-shift-dialog`, `edit-branch-payment-methods-dialog`, `image-lightbox`, `camera-dialog`, `image-editor-dialog` | D | 4 | solo revisar que no tengan botones de cerrar sueltos |
| Tienda pública: `storefront/components/checkout-form.tsx` | — | — | No se toca (R2) |

### Anexo B — Tests a correr como base y en cada rama

`ai-assistant/panel`, `analytics/analytics-filters-dialog`, `cash-registers/*` (`cash-registers-screen`, `cash-shift-detail`, `cash-shifts-history`, `close-foreign-cash-shift-dialog`, `offline-cash-shift-components`, `pos-cash-movements`, `pos-cash-shift-components`, `pos-close-cash-shift-dialog`, `stale-shifts-home-card`, `store-expense-components`, `supplier-payment-components`, `supplier-payment-surfaces`), `employees/*-dialog-*` e `invite-employee-button-gate`, `global/components/filter-row-controls`, `global/components/media-manager-dialogs`, `global/components/form/*`, `global/components/button/*`, `global/modal-depth`, `product-expiry/*` (`batch-row-actions`, `expiry-components` — falla previa conocida, `expiry-reports-ui`, `report-batch-dialog`), `products/components/*` (`variant-card-row`, `add-variant-dialog`, `edit-product-loading-skeleton`, `product-card-row`, `product-filters`, `product-form-content-ids`), `sales/components/*` (`order-detail-payments-cash`, `order-detail-refund-cash-source`, `pos-last-orders-drawer`, `pos-last-orders-shift`), `sales/order-detail-keyboard-shortcuts`, `sales/pos-cash-shift-branch-and-scan`, `sales/pos-page-content-sale-event`, `sales/pos-page-content-shortcuts`, `stores/components/delete-branch-dialog-cash-blockers`, `stores/components`, `stores/opening-hours-ux-*`. Antes de correr un filtro, listar qué archivos agarra y sacar cualquier `*.integration.test.*`.

---

## 4. Decisiones (tomadas el 2026-11-22)

1. **Cancelar rojo con ✕ en todos los pies.** La excepción del log del 2026-10-24 ("Cancelar sin rojo") no es un pie de diálogo: es el Cancelar en línea de "agregar un método propio" dentro del paso Pagos (`payment-methods-step.tsx`, `CancelButton variant="ghost" size="sm"`). Se queda como está. Regla general: el Cancelar de un **pie** es rojo; un Cancelar **en línea** dentro del cuerpo (cerrar una fila que se está editando) puede ser `ghost`.
2. **Línea arriba del pie siempre.**
3. **En celular, en fila.** Se prueba así. Tope: un pie tiene como mucho **3 botones**; con 3, Cancelar es solo ícono. Si un diálogo necesita más, lo que sobra va al lado izquierdo (`start`, fila propia en celular) o a un menú "Más". Si en la prueba no convence, el cambio a apilados es una sola línea en `DialogFooter`.
4. **Filtros: "Limpiar filtros" + "Listo", sin Cancelar.** Los filtros se aplican mientras se tocan (el "Aplicar" de hoy solo cierra) y "Limpiar" ya borra y cierra. Un "Cancelar" mentiría: no hay nada que deshacer. Para que no haya que adivinar cómo se cierra, los **dos** botones cierran y el de la derecha pasa de "Aplicar" a **"Listo"** con ✓, que dice exactamente lo que pasa. Queda: `start` = [Limpiar filtros] (outline, ícono de borrar), derecha = [✓ Listo].

### Otras reglas pedidas

5. **Atrás solo si hay a dónde volver.** En el paso 1 el botón Atrás **no se muestra** (hoy todos los `Stepper` pasan `showBackOnFirstStep: true` y queda deshabilitado). Única excepción: si el flujo tiene una pantalla anterior real (crear producto: el paso 1 vuelve a la elección de método, `onExitFlow`), ahí sí se ve y funciona. Se quita la opción `showBackOnFirstStep`; la decide el componente según exista `onExitFlow`.
6. **Todos los botones de acción con ícono, y siempre el mismo ícono para la misma acción** (ver §5).
7. **El pie del diálogo de confirmación del checkout de la tienda pública** (decidido el 2026-11-22): lleva `layout="legacy"` (una línea en `features/storefront/components/checkout-form.tsx`), así la tienda se ve igual y el resto de la app usa el pie compartido por defecto.

---

## 5. Botones de acción globales

### Por qué
Hoy cada diálogo arma sus botones con `Button` + un ícono elegido a mano (o sin ícono): el mismo "Atrás" aparece con `ArrowLeft` y `mr-2`, con `startIcon`, o sin flecha; "Siguiente" con y sin `→`; "Guardar" con `Check`, `Save` o nada. La idea de un botón único por acción es buena, con un cuidado: **no** un solo componente gigante con 20 props, sino tres capas.

### Capa 1 — Un mapa de acciones (`ACTION_PRESETS`)
Un archivo (`features/global/constants/action-presets.ts`) con una entrada por acción: ícono, variante, lado del ícono y clave de traducción por defecto.

| Acción | Ícono | Variante | Texto por defecto |
|---|---|---|---|
| `cancel` | `X` | `destructive` | Cancelar |
| `back` | `ArrowLeft` (inicio) | `outline` | Atrás |
| `next` | `ArrowRight` (final) | `default` | Siguiente |
| `finish` | `Check` (final) | `default` | Finalizar |
| `save` | `Check` | `default` | Guardar |
| `create` | `Plus` | `default` | Crear |
| `confirm` | `Check` | `default` | Confirmar |
| `delete` | `Trash2` | `destructive` | Eliminar |
| `close` | `X` | `outline` | Cerrar |
| `done` | `Check` | `default` | Listo |
| `clear` | `Eraser` (o `FilterX` en filtros) | `outline` | Limpiar |
| `retry` | `RotateCcw` | `outline` | Reintentar |

Es la única fuente de verdad: cambiar un ícono es cambiar una línea. El texto se puede pisar ("Importar 12 productos", "Cerrar turno") sin perder el ícono.

### Capa 2 — Un componente con la acción como prop
`<ActionButton action="save" />` lee el mapa y dibuja el `Button` global (`startIcon`/`endIcon`, `isLoading`, `hideTextOnMobile`, `tooltip`, todo lo que ya tiene). `CancelButton` pasa a ser un atajo de `<ActionButton action="cancel" />` (se mantiene el nombre, ya tiene 40 usos). Se pueden sumar atajos con nombre (`BackButton`, `NextButton`) solo si se usan mucho; con el mapa no hacen falta.

**"Que se le aplique la acción sola"**: el botón sabe dónde está y hace lo obvio si no le pasás `onClick`:
- `cancel` / `close` / `done` dentro de un `Dialog` → cierra el diálogo (envuelve en `DialogClose`).
- `save` / `create` / `confirm` / `finish` dentro de un `<form>` → `type="submit"` y muestra la carga del formulario (`formState.isSubmitting`, como `LoadingSubmitButton`).
- `back` / `next` dentro de un flujo de pasos → llaman al paso anterior/siguiente del contexto del `Stepper`.
Si le pasás `onClick`, gana el tuyo.

### Capa 3 — Pies ya armados
Lo que más escala es que la mayoría de los diálogos **no elijan botones**:
- `ConfirmDialog` (tipo A): ya existe.
- `DialogFormFooter` (tipo B): `<DialogFormFooter submit="save" />` → [Cancelar] [✓ Guardar], cierra solo, envía el form solo. Es lo que también usa `Form` cuando está en un diálogo.
- `StepNavigation` (tipo C): ya existe, pasa a usar `ActionButton`.
- Tipo D: `<DialogFooter><ActionButton action="done" /></DialogFooter>`.

Así un diálogo nuevo escribe una línea para el pie y no puede salir distinto. La regla de ESLint diferida (`feature/eslint-conventions`) podría después marcar un `<Button>` con `X`/`ArrowLeft` adentro de un `DialogFooter`.
