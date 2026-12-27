# Etapa 4, revisión de código 2 (ronda de correcciones tras la prueba manual)

Fecha: 2026-12-12. Resultado: **LISTO** (0 bloqueantes, 0 importantes, 4 menores). Estado de la etapa: `en tests`.

Verificación: `bunx tsc --noEmit` sin errores fuera de `__tests__/`. `bunx eslint` sobre los archivos de la ronda: solo 2 errores de `options-variants-step.tsx` (`react-hooks/immutability`, línea 510), archivo que la etapa no toca.

## Revisión por punto

1. **Primer diálogo.** Correcto. `handleOpenChange(true)` corta (`return`) sin llamar a `openDialog` si `shouldShow && !hasDraft`; el `Dialog` es controlado por `isOpen`, así que no se abre debajo. `shouldShow` exige `isReady && eligible(isFirstProduct === true) && !dismissed`. Con `isFirstProduct` falso o `undefined` (barra de la tienda, `store-admin-sidebar`) nunca entra. El borrador (`basicInfo.name` no vacío) lo salta. La marca se escribe en `handleGuideDismiss`, que es el `onDismiss` de todas las vías de cierre de `GuideDialog`. «Crear mi primer producto» cierra, y `GuideDialog` corre `onStart` (`openDialog`) en `onCloseAutoFocus` o a los 400 ms (`pendingPrimary` se anula al correr, no hay doble ejecución): no se apilan. `dismiss()` cambia `shouldShow` a falso, pero `guideOpen` local sostiene la animación de salida. Un solo borde sin cubrir y aceptable: si `name` está vacío pero el usuario ya subió imágenes o completó otros campos, el diálogo igual sale (el borrador se mide solo por el nombre; el nombre es obligatorio, así que es el mejor indicador).
2. **`autoFocus` en `GuideDialog`.** Aceptable. React enfoca el botón al montarlo y el `FocusScope` de Radix respeta el foco que ya está dentro, así que no pelea. El Esc no depende del foco (el listener de Radix está en el documento): el primer Esc cierra. Sobre la bienvenida 2A: cae en «Crear mi tienda» (antes, en el primer tabulable) y Enter la activa; es lo esperado en un diálogo de una acción, pero queda a la vista del usuario (menor 3). `onOpenAutoFocus` sería la forma canónica, pero exigiría exponerlo en `GuideDialog` y un ref al botón; `autoFocus` es más simple y funciona igual en la hoja inferior de celular (vaul). No roba foco indebidamente: el diálogo es modal y recién abierto.
3. **Panel en línea.** Bien. `CollapsibleTrigger` de Radix pone `aria-expanded` y `aria-controls`; con el contenido desmontado al cerrar, `aria-controls` apunta a un id ausente (comportamiento conocido de Radix, inocuo). `Collapsible className="contents"` con `key={step}` cierra el panel al cambiar de paso (y remonta el título; sin efecto visible). En el paso 1 de tienda el `Collapsible` envuelve `Item` + panel, y el `suffix` funciona porque el trigger lee el contexto del root. Sin tooltip propio: ahora solo `aria-label`; el `PopoverDrawer` anterior tampoco lo tenía (menor 1: se podría sumar `tooltip` al `Button`, ya lo soporta). Altura: `max-h-[40dvh]` con scroll. En el paso 3 el encabezado está fuera del scroll del cuerpo (`scroll="own"`), así que en celular horizontal o pantallas de unos 480 px de alto, título + panel + navegación dejan poco cuerpo (menor 2). Bajarlo a `30dvh` o comprobarlo en la prueba manual.
4. **Esc.** Por lectura de `use-multi-step-form-keyboard.ts`: `useHotkeys('escape', …, { enableOnFormTags: true })` escucha en el documento sin mirar el foco, así que retrocede de paso (paso > 1) o cierra (paso 1) **también con el foco en el panel o en el «?»**. Además el `Dialog` de Radix cierra con Esc (no hay `onEscapeKeyDown` en el dialog global ni en estos archivos). Esto es lo que ya pasaba en cualquier paso del formulario; la queja del usuario venía de que el popover, al ser una capa propia, absorbía el primer Esc y el hook retrocedía igual. Con el panel en línea no hay capa: Esc con el «?» abierto cierra/retrocede el formulario como en cualquier otro punto. **Aceptable, no es un error nuevo.** Si se quiere que Esc cierre solo el panel: levantar `open` del `Collapsible` a `CreateProductFormContent` (o al contexto del formulario), pasar `disabled: isSubmitting || helpOpen` al hook y `onEscapeKeyDown={(e) => { if (helpOpen) { e.preventDefault(); setHelpOpen(false) } }}` a `DialogContent`. No toca globales compartidos (el hook ya tiene `disabled`). Recomendación: dejarlo así (consistente) y decidirlo con el usuario si lo vuelve a notar.
5. **Toast.** Correcto. Sonner 2.0.7 admite `action?: Action | ReactNode`. El `Button` global `size="sm"` (variante por defecto) es el único toast con acción del repo, así que no hay otra referencia que contradecir. `toast.dismiss(toastId)` usa el id devuelto por `toast.success` (se lee al hacer clic, ya asignado). Ruta `/stores/${subdomain}/products/${id}` con el `router` de `@/i18n/navigation` (agrega el locale); la carpeta `[productId]` existe. Solo sale con `isFirstProduct && subdomain && payload.id`; si no, `toast.success` sin acción.
6. **Esquinas y globales.** `Tabs` global, `BaseSurface rounded="none"`, `Item` con `rounded="none"`, `Button`, `Badge`, `Text`, `Collapsible` de shadcn (el wrapper existente). `git diff` no muestra cambios en `features/global/` ni `features/shadcn/`. CSS propio: `max-h-[40dvh] min-w-0 overflow-y-auto pt-1`, `contents`, `flex min-w-0 flex-col gap-2` (solo layout). `Item` no se tocó, como decidió el usuario.
7. **Textos.** `es` y `en` tienen exactamente las mismas claves en `onboarding.guides` (comprobado con un script). No quedan claves huérfanas: `productModel.{title,intro,tabSimple,tabVariants,cta,helpLabel}`, `productSimple.*`, `productVariants.*`, `productCreated.viewAction`, `storeBranch.{note,helpLabel}` están usadas; `productModel.body` y las de `ProductModelCard` ya no existen. Voseo y tono correctos. El texto de `spec.md` (revisión 3, T11, §4.6) hablaba de la tarjeta: ya lo actualicé (ver abajo); lo que queda en las revisiones 1 a 3 es historia y la nota de «Lo que cambió al implementar» lo dice.
8. **Zonas de Arturo.** Ningún archivo de zona ajena: sin migraciones, permisos de empleados, `isStockTracked` ni variables de entorno. Archivos tocados en esta ronda: todos de `features/onboarding/guides/`, `features/products/` (formulario de crear, tipos, diálogo de la guía), `features/stores/components/create-store-form/steps/store-basic-info-step.tsx` (formulario de crear tienda, ya tocado en la etapa 3) y `messages/`. Sin cambios en `features/global/` ni `features/shadcn/`.

## Tests rotos: causas confirmadas (los reescribe feature-tester)

- `product-model-card.test.tsx`: importa `product-model-card` (borrado). Se reemplaza por `product-model-dialog.test.tsx`.
- `create-product-method-selection-content.test.tsx`: los casos esperan la tarjeta, ya inexistente (el diálogo de método volvió a no tener guía). Quedan solo los de las cinco opciones.
- `create-product-dialog-header.test.tsx` (6 casos del paso 3): `ReferenceError: requestAnimationFrame is not defined`, que sale del `CollapsibleContent` de Radix en happy-dom. Es del entorno de test, no de la app; hay que definir `requestAnimationFrame` en el test o en el helper.
- `create-product-form-content.test.tsx` (3 de 5 fallan hoy): el test lee `action.onClick`, pero la acción ahora es un elemento React (`Button`); hay que renderizarla o buscar `props.onClick` y simular `toast.dismiss`.

## Hallazgos

1. **menor** `features/onboarding/guides/components/concept-help-button.tsx:24`: el «?» no tiene tooltip, solo `aria-label`. Proponer `tooltip={label}` al `Button` (ya existe la prop), si el usuario lo echa de menos.
2. **menor** `concept-help-button.tsx:35`: `max-h-[40dvh]` dentro de un encabezado que no hace scroll con el cuerpo; en pantallas de 480 px de alto o menos quita demasiado lugar. Proponer `30dvh` o confirmarlo en la prueba manual 7.
3. **menor** `guide-dialog.tsx:79`: `autoFocus` hace que Enter active la acción principal apenas se abre (incluida la bienvenida de la 2A). Aceptado; agregarlo a la prueba manual de la 2A.
4. **menor** Esc con el «?» abierto cierra/retrocede el formulario (punto 4). Sin cambio de código recomendado; opción de solución arriba.

## Preguntas para el usuario

1. ¿Querés que Esc con el «?» abierto cierre solo el panel? Opciones: (A) dejarlo como está, igual que en todo el formulario; (B) levantar el estado del panel y deshabilitar el atajo mientras esté abierto (unas 15 líneas en `CreateProductFormContent` y el encabezado, sin tocar globales). Recomendación: A.

## Documentación al día

- `tasks.md`: `Estado: en tests` en la etapa 4 y la tarea del encabezado con los nombres nuevos (`ConceptHelpToggle`/`ConceptHelpPanel`).
- `spec.md`: nota en «Lo que cambió al implementar» (reemplazos, `autoFocus`, Esc) y corregidos los textos vivos que decían tarjeta o `PopoverDrawer` (lista de archivos nuevos, componentes globales, tabla de etapas, T11).
- `agent-os/refactor-log.md`: la fila de la etapa 4 ahora describe `ProductModelDialog`, `ProductModelExplainer` y el «?» en línea.
- Ninguna nota de `agent-os/audits/` ni `docs/` cambia con esta ronda.

## Archivos tocados por el revisor

- `C:\dev\lanzate\agent-os\specs\2026-12-08-first-time-guidance\reviews\stage-4-code-review-2.md`
- `C:\dev\lanzate\agent-os\specs\2026-12-08-first-time-guidance\tasks.md`
- `C:\dev\lanzate\agent-os\specs\2026-12-08-first-time-guidance\spec.md`
- `C:\dev\lanzate\agent-os\refactor-log.md`
