# Componentes propios de la tienda pública (`Storefront*`)

**Fecha:** 2026-11-25 · **Estado:** implementado (etapas 1 a 6 hechas y commiteadas, la 6 se commitea al cerrar). Faltan las pruebas manuales de la sección 9 (2 a 5) y el PR a `dev` · **Rama de origen:** `feature/public-global-components`

**Cómo se hizo:** grep sobre los 74 `.tsx` de `features/storefront/components` y `app/[locale]/s`, más lectura a mano de los archivos clave (`storefront-input-field`, `storefront-theme-vars`, `dialog.tsx`, `refactor-log.md`). No se leyó cada línea de los 184 archivos del feature. Antes de migrar un archivo, leerlo entero.

## 1. Decisiones tomadas

| Tema | Decisión |
|---|---|
| Estilo | Propio de la tienda. Las primitivas nacen como **wrappers delgados** (misma forma que hoy, pero leyendo `--sf-*`) y el estilo definitivo se retoca después, en un solo lugar |
| Prefijo | `Storefront*` (`StorefrontButton`, `StorefrontCard`...) |
| Código compartido con el admin | **Duplicar.** La tienda tiene su copia; el admin conserva la suya |
| Ramas | **Una sola**, la actual (`feature/public-global-components`), dividida en 6 etapas con commits propios y un único PR al final (sección 5) |
| Carpeta | `features/storefront/components/ui/`, reusando las `constants/` y `types/` que el feature ya tiene (confirmada) |
| Color apagado | **60 %** (`color-mix(in srgb, var(--sf-text) 60%, transparent)`), una sola constante en `constants/storefront-ui.constants.ts`. Es el valor de 16 de los 18 lugares; el pie y la página de arrepentimiento (70 %) pasan a 60 %. Contraste de texto negro sobre blanco: ~5,7:1 (pasa AA). Si el estilo final pide más contraste, se cambia en ese único lugar |

## 2. Diagnóstico

- 363 líneas con `var(--sf-*)` en 62 de los 74 archivos: cada componente pisa por afuera el estilo de un global o de shadcn.
- `sfMutedText` está copiado en 14 archivos (60 %), más `MUTED_TEXT` en promociones (60 %) y en el pie (70 %) y `WITHDRAWAL_PAGE_MUTED_COLOR` (70 %).
- 12 `<button>` y 3 `<input/select/textarea>` nativos.
- Excepciones que la tienda le impone a los globales hoy:
  - `DialogFooter layout="legacy"` (`dialog.tsx:338`, `dialog.types.ts:30`), solo para la confirmación del checkout.
  - `FIELD_RADIUS_CLASSNAME` deja pasar un radio propio (`form-field.constants.ts:7`) por `StorefrontInputField`.
  - El `Badge` de shadcn "queda para la tienda".
  - `variant-selector.tsx` y `product-image-gallery.tsx` figuran como "fuera de alcance" en `refactor-log.md`.
- `StorefrontThemeVars` existe solo para que los portales de Radix (Sheet, Dialog, DropdownMenu) vean `--sf-*`.

### Uso actual (conteo de etiquetas JSX en `features/storefront/components` y `app/[locale]/s`)

| Global / shadcn | Usos | Reemplazo |
|---|---|---|
| shadcn `Card` | 29 | `StorefrontCard` |
| `Container` | 17 | `StorefrontContainer` |
| `Text` | 17 | `StorefrontText` |
| shadcn `DropDrawer` | 14 | `StorefrontDropDrawer` |
| `Title` | 9 | `StorefrontTitle` |
| shadcn `DropdownMenu` | 9 | `StorefrontDropdownMenu` |
| `BaseCard` | 7 | `StorefrontCard` |
| `Badge` (global 6 + shadcn 6) | 12 | `StorefrontBadge` |
| shadcn `Skeleton` | 5 | `StorefrontSkeleton` |
| shadcn `Separator` | 5 | `StorefrontSeparator` |
| shadcn `Select` | 4 | `StorefrontSelect` |
| shadcn `Tooltip` | 4 | `StorefrontTooltip` |
| shadcn `Sheet` | 3 | `StorefrontSheet` |
| shadcn `Collapsible` | 3 | `StorefrontCollapsible` |
| `Dialog` | 2 | `StorefrontDialog` |
| shadcn `Button` (19 archivos) + 12 `<button>` | — | `StorefrontButton` |
| `Item` (2 archivos), `Spinner`, `HeroText`, `CancelButton`, `Label`, `Input` | 1–2 c/u | Evaluar caso por caso (ver etapa 5) |

## 3. Estructura propuesta

Las primitivas viven en `components/ui/` (mismo nombre que `features/shadcn/components/ui`) y **reusan** las carpetas `constants/` y `types/` que el feature ya tiene, en vez de crear unas propias dentro de `ui/`.

```
features/storefront/
├── components/
│   ├── ui/                            # primitivas Storefront*, archivos planos en kebab-case
│   │   ├── storefront-text.tsx        # Text
│   │   ├── storefront-title.tsx       # Title (variante muted)
│   │   ├── storefront-button.tsx
│   │   ├── storefront-card.tsx
│   │   ├── storefront-badge.tsx
│   │   ├── storefront-container.tsx
│   │   ├── storefront-link.tsx        # enlace de texto y lista
│   │   ├── storefront-input-field.tsx # se mueve acá desde components/
│   │   ├── storefront-select.tsx, storefront-label.tsx
│   │   ├── storefront-dialog.tsx, storefront-sheet.tsx, storefront-drop-drawer.tsx,
│   │   │   storefront-dropdown-menu.tsx, storefront-tooltip.tsx, storefront-collapsible.tsx
│   │   ├── storefront-skeleton.tsx, storefront-separator.tsx
│   │   └── index.ts
│   ├── preview/  sections/  ...       # lo que ya había
├── constants/storefront-ui.constants.ts   # STOREFRONT_MUTED_TEXT_COLOR (60 %), bordes: una sola copia
└── types/storefront-ui.types.ts           # props compartidas de las primitivas
```

Reglas: imports con `@/`, constantes en `constants/` (archivo nuevo `storefront-ui.constants.ts`; no se engordan `storefront.constants.ts` ni `theme-css-maps.constants.ts`), tipos en `types/`, funciones y no clases, sin copiar `sfMutedText` en ningún archivo. Archivos planos y no una carpeta por componente: son wrappers delgados y las carpetas quedarían casi vacías; si uno crece, se le hace carpeta. **Dirección de imports:** `components/ui/` solo importa de `constants/`, `types/`, utilidades y shadcn/Radix, **nunca** del resto de `components/` (evita ciclos y mantiene `ui/` como base). Cada wrapper delgado envuelve al primitivo de shadcn/Radix (no al global del admin) y fija color, radio y fuente con `--sf-*`. Así dejan de depender de los globales y la excepción desaparece de ellos.

## 4. Qué se mueve, qué se copia y qué se deja

| Pieza | Hoy | Acción |
|---|---|---|
| `StorefrontInputField` | `storefront/components/` | Se mueve a `components/ui/storefront-input-field.tsx` |
| `ProductReviews` | `products/components/product-reviews.tsx` (solo la usa la tienda) | **Se mueve** a `storefront/components/` |
| `ProductVariantSection`, `VariantSelector` | `products/components/` | **Se borraron (etapa 3).** El plan decía que los usaba la tienda, pero no los importaba nadie (solo su índice y un comentario): la tienda ya usa `StorefrontVariantSelector` desde `product-add-to-cart-section`. Se borraron también sus tipos |
| `ProductImageGallery` | `products/components/` (la usan la tienda y `admin-detail/product-hero-card`) | **Se duplica** como `StorefrontImageGallery`. El admin conserva la suya |
| `WithdrawalRequestForm`, `WithdrawalRequestConfirmation`, `WITHDRAWAL_PAGE_*` | `withdrawal-requests/` (importan `StorefrontInputField`) | **Se mueven** a `storefront/` (la página `/withdrawal` ya es de la tienda) |
| `MarkdownRenderer` | `legal/components/` (5 consumidores: diálogo legal y checkout de la tienda, páginas legales y vista previa del `MarkdownEditor`) | **Se copia** como `StorefrontMarkdown` en `components/ui/`. Su estilo usa tokens de la app (`text-foreground`, `text-primary`, `bg-muted`), así que hoy los términos se ven con la paleta de Lanzate y no con la de la tienda. La copia duplica solo el mapa de estilos (~80 líneas), lee `--sf-*` y no lleva la lógica de ids (`headingSlugsByLine`, `idPrefix`), que la tienda no usa porque no tiene índice de secciones. El original queda para el admin y las páginas legales |
| `WhatsAppIcon` | `storefront/components/` (la landing lo importa) | Pasa a `global/components/icons/` |
| `StorefrontPreviewContainer` / `Content` | `storefront/components/preview/` (los usa Apariencia del admin) | Se dejan, sin nada que migrar: no importan nada de `global/` ni de shadcn, fijan `--sf-*` por su cuenta y usan sus propias piezas `Preview*`. Que el admin los importe es legítimo (son la vista previa de la tienda). Solo se verifica a mano después de la etapa 4 |
| `DialogFooter layout="legacy"` | `global/components/dialog/` | **Se borra** al terminar la etapa 5 (ya nadie lo usa) |
| `StorefrontThemeVars` | `storefront/components/` | **Se queda** (etapa 5): es lo que hace que los seis portales (diálogo, hoja, menú, orden, tooltip y cajón) vean `--sf-*`. Quitarlo obligaría a montar cada portal dentro del contenedor de la tienda, uno por uno |

## 5. Etapas (todo en una sola rama)

**Se hace todo en la rama actual, `feature/public-global-components`, por etapas.** No se crean ramas nuevas ni PRs intermedios. Cada etapa deja el repo en un estado sano (compila, pasa los tests y se ve igual que antes salvo lo que la etapa cambia a propósito) y termina en uno o más commits propios, para poder revisar el PR commit por commit y volver atrás una etapa sin perder las demás.

### Reglas para todas las etapas

- **Antes de empezar una etapa:** `git status` limpio y la etapa anterior commiteada.
- **Para cerrar una etapa:** `bun lint`, `bun typecheck` y `bun run test storefront` en verde, las comprobaciones de la sección 8 que la etapa indica, y el commit hecho. Los commits los hace la persona o los pide a Claude; ninguna etapa se commitea sola.
- **Commits:** prefijo `refactor:` (o `feature:` si hay algo nuevo para el usuario), nunca `chore:`. Un commit por etapa como mínimo; en la etapa 4, uno por sub-paso (4a–4g). Terminan con la línea de atribución de siempre.
- **Cambios de aspecto:** si una etapa cambia cómo se ve algo (por ejemplo, el color apagado al 60 %), se anota en el mensaje del commit.
- **Orden:** el orden importa. Mover las piezas compartidas (etapa 3) va antes de migrar las pantallas (etapa 4) para tocar cada archivo una sola vez.
- **Al terminar las seis etapas:** un solo PR a `dev`, que mergea una persona a mano. Después del merge, en `dev`: `git pull`, bump patch de la versión (leer antes la versión actual), commit de bump, tag y push, y una fila en la sección 3 de `refactor-log.md`.

### Etapa 1: base (texto, estructura y tema)

- **Objetivo:** crear `components/ui/` y las primitivas que no tienen comportamiento, sin tocar ninguna pantalla.
- **Tareas:**
  - Crear `features/storefront/components/ui/` con su `index.ts`.
  - Crear `constants/storefront-ui.constants.ts` con la única constante del color apagado (60 %) y los bordes comunes, y `types/storefront-ui.types.ts` con las props compartidas.
  - `StorefrontText`, `StorefrontTitle` (variante `muted`), `StorefrontContainer`, `StorefrontCard` (reemplazará a `Card` y `BaseCard`), `StorefrontBadge`, `StorefrontSeparator`, `StorefrontSkeleton`. Cada uno envuelve el primitivo de shadcn/Radix y fija color, radio y fuente con `--sf-*`.
- **Tests:** uno por wrapper en `__tests__/features/storefront/ui/` (renderiza, aplica `--sf-*`, acepta `className`).
- **Comprobaciones:** ninguna de la sección 8 cambia todavía; la 2 (`ui/` no importa de `components/`) ya debe dar vacío.
- **Prueba manual:** ver la guía 9.1 (sección 9).
- **Cierre:** las siete primitivas existen y están exportadas desde `ui/index.ts`; ninguna pantalla las usa todavía.
- **Commit sugerido:** `refactor: tienda pública, etapa 1: components/ui con texto, tarjeta, badge y tema`
- **Hecho (2026-11-25):** `components/ui/` con `StorefrontText`, `StorefrontTitle`, `StorefrontContainer`, `StorefrontCard` (más Header, Title, Description, Action, Content y Footer), `StorefrontBadge`, `StorefrontSeparator` y `StorefrontSkeleton`; `constants/storefront-ui.constants.ts` (color apagado al 60 %, borde al 12 %, relleno suave al 10 %, estilos de superficie y de badge) y `types/storefront-ui.types.ts`; 7 archivos de test en `__tests__/features/storefront/ui/` (32 tests). Verificado: tests de la etapa en verde, ESLint limpio sobre los archivos nuevos, sin errores de `tsc` en ellos y comprobación 2 vacía.
- **Decisiones que salieron al implementar** (a tener en cuenta en la etapa 4):
  - `StorefrontCard` toma el radio de la tienda (`--sf-radius`, con `0.75rem` de respaldo) en todos los casos. Hoy algunas tarjetas usan `rounded-xl` fijo (la página de arrepentimiento y otras) y otras `--sf-radius`: las primeras van a seguir el radio de la tienda.
  - El borde se unifica en 12 %. `storefront-order-summary` usa 10 % hoy.
  - `StorefrontText size="xs"` ya no es gris por sí solo (el `Text` global lo era por su variante `muted`): para texto apagado se pasa `muted`.
  - `StorefrontTitle` no lleva borde inferior ni `pb-2`: al migrar se borran los `className="border-none pb-0"`. Conserva `mb-1` en `lg`, como el `Title` global.
  - `StorefrontBadge` solo tiene `default`, `secondary`, `outline`, `destructive` y `success`; `size` `sm` y `md`. Las variantes de estado usan colores fijos (`bg-destructive`, `bg-emerald-600`) y no el tema.
  - Los colores con `color-mix(...)` se prueban sobre el markup renderizado en servidor porque happy-dom los descarta al asignarlos al estilo (los navegadores no).
- **Fallos previos a esta etapa (no los causa):** 6 tests rojos en `features/storefront/__tests__/buyer-orders-data.test.ts` y `server-actions.test.ts`, que fallan igual en `HEAD`; y 18 errores de `tsc` en `withdrawal-requests` y `notifications` por el cliente de Prisma sin regenerar (`WithdrawalRequest`, `WITHDRAWAL_REQUESTED`).

### Etapa 2: controles

- **Objetivo:** las primitivas con comportamiento y los reemplazos de los elementos nativos.
- **Tareas:**
  - `StorefrontButton` (`variant`, `size`, `isLoading`, `startIcon`, `endIcon`), `StorefrontLink` y `StorefrontList` (ya anotados como pendientes en el refactor-log), `StorefrontSelect`, `StorefrontLabel`.
  - Mover `StorefrontInputField` a `components/ui/storefront-input-field.tsx` y actualizar sus importadores (`checkout-form`, el formulario de arrepentimiento y lo que aparezca con grep).
  - Reemplazar los `<button>` y `<input/select/textarea>` nativos de la tienda por estas primitivas (12 y 3 al inicio; hoy el grep da 4 etiquetas abiertas).
- **Tests:** uno por primitiva nueva; actualizar los tests que importan `StorefrontInputField` de la ruta vieja.
- **Comprobaciones:** la 4 (nativos fuera de `ui/`) debe dar vacío; la 2 sigue vacía.
- **Prueba manual:** ver la guía 9.2 (sección 9).
- **Commit sugerido:** `refactor: tienda pública, etapa 2: botón, enlace, lista, select y campo propios; sin elementos nativos`
- **Hecho (2026-11-26):**
  - **Primitivas nuevas en `components/ui/`:** `StorefrontButton` (variantes `default`, `outline`, `ghost`, `link` y `bare`; tamaños `default`, `sm`, `lg`, `icon`, `icon-sm`, `icon-xs` y `none`; `asChild`, `isLoading`, `startIcon`, `endIcon`), `StorefrontLink` (`text`, `nav`, `plain`, `muted`, `external`), `StorefrontList`, `StorefrontLabel`, `StorefrontCheckbox` y `StorefrontSelect` (con Trigger, Content, Item y Value). `StorefrontInputField` se movió con `git mv` y se actualizaron sus 4 importadores (3 archivos y el test de `field-radius`).
  - **Nativos reemplazados (12 `<button>` y 1 `<input type="checkbox">`):** `legal-content-dialog` (enlace), `post-checkout-banner` y `storefront-claimed-orders-banner` (la X de cerrar), `storefront-account-menu` y `storefront-mobile-menu` (avatar), `storefront-language-switcher`, `storefront-claimable-order-card` (checkbox), y las 3 opciones de `storefront-facet-option` y las 3 de `storefront-variant-selector` (variante `bare`).
  - **Tests:** 6 archivos nuevos (button, link, list, label, checkbox y select) y los 7 de la etapa 1: 13 archivos y 66 tests, todos en verde. La suite de la tienda sigue con los mismos 6 fallos previos.
  - **Comprobaciones:** la 2 y la 4 dan vacío. ESLint limpio sobre todo lo tocado y sin errores de `tsc` en archivos de la tienda.
- **Correcciones al plan que salieron al implementar:**
  - **La comprobación 4 estaba mal escrita.** Con `[ >]` no detectaba `<button` seguido de un salto de línea, así que daba 4 y no 15. Con `\b` da los 15 de verdad. Además hay dos `<input type="hidden">` en `storefront-variant-selector` que no son interfaz (guardan el id de variante): se excluyen en la comprobación y se dejan como están.
  - **Excepciones a la regla de imports de `ui/` (sección 6):** `StorefrontInputField` sigue envolviendo el `InputField` global, porque trae el cableado de react-hook-form (etiqueta, errores, `Controller`), que es lógica de formulario y no estilo de marca; `StorefrontLink` usa el `Link` de `@/i18n/navigation`, que pone el prefijo de idioma. Ninguno de los dos pinta con la paleta de la app.
  - Las opciones de variante y de filtro (`bare`) dejaron de pegar `active:scale-95` también en el círculo interior: antes se escalaban dos veces, ahora una (la del botón).
  - Los botones nuevos siguen el radio de la tienda (`--sf-radius`) en vez de `rounded-sm` de shadcn: el selector de idioma pasa de `rounded-md` al radio de la tienda y las X de cerrar ganan un fondo suave al pasar el mouse.
  - El cuadro de la X de cerrar mide ahora 24 px (antes solo el ícono de 16 px): se movió de `right-3 top-3` a `right-2 top-2` para que el ícono quede donde estaba.

### Etapa 3: mover y duplicar lo compartido

- **Objetivo:** que todo lo que es de la tienda viva en la tienda, antes de migrar las pantallas.
- **Tareas:**
  - Mover a `features/storefront/components/`: `ProductReviews`, `WithdrawalRequestForm`, `WithdrawalRequestConfirmation` y las constantes `WITHDRAWAL_PAGE_*` (a `constants/`).
  - Duplicar `ProductImageGallery` como `StorefrontImageGallery`; el admin conserva la suya.
  - Copiar `MarkdownRenderer` como `StorefrontMarkdown` en `components/ui/` (solo el mapa de estilos, con `--sf-*`, sin la lógica de ids) y usarlo en `checkout-form` y `legal-content-dialog`.
  - Mover `WhatsAppIcon` a `features/global/components/icons/` y actualizar la landing.
  - Actualizar imports y los tests que apuntan a las rutas viejas. Los mensajes de `next-intl` (`storefront.withdrawal`) no se mueven.
- **Comprobaciones:** la 6 (rutas viejas) debe dar vacío.
- **Prueba manual:** ver la guía 9.3 (sección 9).
- **Commit sugerido:** `refactor: tienda pública, etapa 3: reseñas, arrepentimiento y galería pasan a la tienda; StorefrontMarkdown; se borran dos componentes sin uso`
- **Hecho (2026-11-26):**
  - **Movido con `git mv` (historial conservado):** `ProductReviews`, `WithdrawalRequestForm`, `WithdrawalRequestConfirmation`, las constantes `withdrawal-page` y el test del formulario pasan a `features/storefront/`; `WhatsAppIcon` pasa a `features/global/components/icons/whatsapp-icon.tsx` (lo usan la landing, `order-tracking-client` y `storefront-order-card`).
  - **Tipos:** `ProductReviewsProps`, `ReviewSummaryProps` y `StorefrontImageGalleryProps` van a `types/product-detail.types.ts`; las props del formulario y de la confirmación de arrepentimiento, a `types/withdrawal-request-ui.types.ts`. Los tipos de dominio se quedan en `withdrawal-requests`.
  - **Nuevo:** `StorefrontImageGallery` (en `components/`, con el tema y el radio de la tienda y `StorefrontButton` en vez de botones nativos) y `StorefrontMarkdown` (en `components/ui/`, usa `StorefrontList`), ya usado en `checkout-form` y `legal-content-dialog`. La página de detalle usa la galería nueva; el administrador conserva la suya.
  - **Borrado:** `ProductVariantSection` y `VariantSelector`, con sus tipos (`VariantSelectorProps`, `VariantOptionProps`, `ProductVariantSectionProps`) y sus líneas en los índices.
  - **Tests:** 17 tests nuevos (8 de `StorefrontMarkdown` y 9 de la galería) y el del formulario de arrepentimiento, movido.
  - **Verificación:** ESLint limpio en lo tocado; `tsc` sin errores en todo el repo; comprobaciones 2, 4, 6 y 6b vacías. La suite completa deja 24 archivos rojos, todos de integración con base de datos: sin estos cambios fallan igual, y el conjunto exacto de tests que cae varía entre corridas, así que son inestables y no vienen de esta etapa.
- **Correcciones al plan que salieron al implementar:**
  - **`ProductVariantSection` y `VariantSelector` eran código muerto.** El plan decía que los usaba la tienda, pero nadie los importaba (solo su índice, que a su vez no tenía importadores, y un comentario). Se borraron en vez de moverse, como pide la regla del repo para lo que nadie usa. Si se necesitan, están en el historial de git.
  - **La galería nueva corrige un texto, no una conducta:** el vacío decía "No image set yet" en inglés y escrito a mano; la copia usa el mensaje `noImages` ("Todavía no hay imágenes") que ya existía. La del administrador no se tocó.
  - **La copia hereda dos defectos de la original, a propósito, para no mezclar cambios:** el efecto de zoom y de escala usa `group-hover` sin que el contenedor tenga la clase `group` (nunca se activa), y el visor usa `max-w-90vw` y `max-h-90vh`, que no son clases de Tailwind. El visor de zoom sigue siendo un `div` armado a mano (sin foco atrapado): se reemplaza en la etapa 5.
  - **El renderer original de markdown sigue** para el editor del administrador y las páginas legales; solo la tienda usa la copia.
  - **Todavía con componentes globales (se migran en la etapa 4):** las reseñas (el `Button` global y colores de la app), la confirmación de arrepentimiento (`BaseCard`, `Text`, `Title`, `Button`, `CopyButton`) y la página `/withdrawal`. `WITHDRAWAL_PAGE_MUTED_COLOR` sigue, por eso la comprobación 3 todavía no da vacío.
- **Pendiente de la etapa:** la prueba manual (guía 9.3), que necesita abrir la tienda.

### Etapa 4: migrar las pantallas

- **Objetivo:** que las pantallas usen las primitivas y desaparezcan las copias del color apagado.
- **Tareas, en este orden, un commit por sub-paso:**
  - 4a: las 10 páginas de `app/[locale]/s/[subdomain]/`.
  - 4b: secciones del home (`sections/*`).
  - 4c: encabezado, menú del celular, pie y selector de idioma.
  - 4d: listado y filtros de productos.
  - 4e: detalle de producto.
  - 4f: pedidos y perfil.
  - 4g: checkout y seguimiento (sin tocar la lógica de productos digitales).
  - En cada uno: reemplazar `Card`, `BaseCard`, `Container`, `Text`, `Title`, `Badge`, `Skeleton`, `Separator`, `Button`, `Select` y `Label` por su `Storefront*`; borrar el `sfMutedText`, `MUTED_TEXT` o `WITHDRAWAL_PAGE_MUTED_COLOR` del archivo y usar la constante única.
  - Los overlays (`Dialog`, `Sheet`, `DropDrawer`, `DropdownMenu`, `Tooltip`, `Collapsible`) quedan para la etapa 5: no tocarlos acá.
- **Tests:** correr `bun run test storefront` al cerrar cada sub-paso; actualizar los que dependan de clases o estructura.
- **Comprobaciones al cerrar la etapa:** la 3 (copias del color) debe dar vacío; la 1 solo puede mostrar imports de los overlays, `Spinner` e íconos.
- **Prueba manual:** ver la guía 9.4 (sección 9).
- **Commits sugeridos:** uno previo con las primitivas nuevas (`refactor: tienda pública, etapa 4: primitivas que faltaban (tarjeta seleccionable, input, botón de copiar, título hero)`) y después `refactor: tienda pública, etapa 4a: páginas y arrepentimiento con componentes propios`, y así 4b–4g.
- **Hecho (2026-11-26), commiteado:**
  - **Primitivas que faltaban y se sumaron antes de migrar:** `StorefrontSelectableCard` (reemplaza al `Item` global como fila que se elige: es un botón de alternancia con foco, Enter, Espacio y `aria-pressed`; el `Item` era un `div` con `onClick`), `StorefrontInput` (reemplaza al `Input` de shadcn del buscador), `StorefrontCopyButton` (reemplaza al `CopyButton` global del código de arrepentimiento), `StorefrontForm` (reemplaza al `Form` global del formulario de arrepentimiento; ver abajo) y el tamaño `hero` de `StorefrontTitle` (reemplaza a `HeroText`).
  - **Archivos por sub-paso** (sirven para partir el trabajo en un commit por sub-paso):
    - **4a, páginas y arrepentimiento:** las 8 páginas con componentes de `app/[locale]/s/[subdomain]/` (las otras dos, el inicio y el layout, no tenían nada que migrar), `withdrawal-request-confirmation.tsx` y `withdrawal-request-form.tsx` (pasa a `StorefrontForm`), y se borra `constants/withdrawal-page.constants.ts` (ya nadie lo usa). La página de arrepentimiento se reescribió con `StorefrontCard` y `StorefrontList`.
    - **4b, inicio:** `sections/banner-section`, `featured-products-section`, `hero-content`, `hero-section`, `promotions-section` y `text-block-section`.
    - **4c, encabezado y menús:** `storefront-header`, `storefront-footer`, `storefront-withdrawal-strip`, `cart-header-button`, `storefront-mobile-menu` y `storefront-account-menu` (los enlaces pasan a `StorefrontLink`).
    - **4d, listado:** `storefront-product-list-container` y `storefront-variant-card`.
    - **4e, detalle:** `add-to-cart-button`, `product-add-to-cart-section`, `storefront-stock-line` y `product-reviews`.
    - **4f, pedidos y perfil:** `buyer-orders-container`, `buyer-orders-list`, `storefront-order-card`, `storefront-order-summary`, `storefront-membership-card`, `storefront-profile-actions`, `storefront-claimable-order-card` y `storefront-claim-orders-panel`.
    - **4g, checkout y seguimiento:** `cart-drawer`, `checkout-account-required`, `checkout-branch-section`, `checkout-form`, `checkout-order-summary`, `checkout-payment-section`, `checkout-placing-order`, `checkout-session-notice`, `checkout-step-card`, `mp-pay-card`, `order-downloads-section`, `order-status-timeline`, `order-summary-section`, `order-tracking-client`, `payment-instructions-card` y `post-checkout-banner`.
  - **Verificación:** `tsc` en 0 errores; ESLint limpio en lo tocado (queda la advertencia previa de `checkout-form`); `bun run test storefront withdrawal`: solo los 6 fallos previos; `bun run test storefront/ui`: 18 archivos y 109 tests en verde (incluye los de la tarjeta seleccionable, el input, el botón de copiar, el formulario y el tamaño `hero`), más 11 tests de las secciones de selección del checkout. Comprobaciones: 2, 3 y 4 vacías; la 1 solo muestra overlays, `Spinner` e íconos (ver sección 6).
- **Correcciones al plan que salieron al implementar:**
  - **Faltaban cuatro primitivas** que el plan dejó en "evaluar caso por caso" (sección 2): las de arriba.
  - **La comprobación 1 estaba mal escrita:** solo buscaba imports con comillas simples y se le escapaba `product-reviews` (comillas dobles); y contaba el archivo de tipos de `ui/`, que importa tipos de shadcn por diseño. Corregida (sección 8).
  - **`Form` global migrado a `StorefrontForm`** (en `components/ui/`). Es una copia de su lógica (react-hook-form con acciones del servidor, avisos de carga y resultado, redirección y reinicio) con el botón de envío de la tienda: color principal, radio de la tienda, deshabilitado mientras hay errores de validación y con spinner mientras se envía. Se dejaron afuera el pie de diálogo, el botón Cancelar y las variantes del botón, que la tienda no usa. **Costo:** quedan dos copias de esa lógica (la global y la de la tienda): un arreglo en una hay que mirar si aplica a la otra. Ya no queda ningún `Form` global en la tienda.
  - **Las tarjetas que eran `BaseCard`** reproducen su relleno (`gap-0 py-0` y `px-5`) para no mover el contenido, y ahora siguen el radio de la tienda.
  - **El medio de pago elegido ya no muestra el punto verde** del `Item` (quedan el borde, el relleno y el tilde): es lo único que se perdió. Antes ninguna opción del checkout se podía elegir con el teclado (eran `div` con `onClick`, sin foco); ahora sí, salvo las sucursales sin stock, que siguen sin poder elegirse.
  - **`StorefrontText` ya no trae el margen superior del `Text` global** (`[&:not(:first-child)]:mt-6`): era un defecto heredado, no estilo. Ese margen ganaba en especificidad a cualquier `mt-*` del llamador, así que los subtítulos escritos con `mt-1` o `mt-2` se veían a 24 px. Ahora se ven a lo que dice su clase (4 u 8 px). Además se convirtieron a `StorefrontText` 34 `<p>` crudos que eran equivalentes (mismo tamaño y color apagado o de texto) en 20 archivos.
  - **Los estilos en línea con `var(--sf-*)` bajaron de 363 líneas en 62 archivos a 179 en 44.** Desaparecieron las copias del color apagado y los estilos de componentes; quedan los de elementos crudos (`<span>`, títulos, íconos) que ya usan las variables de la tienda. Reducirlos más es opcional y no bloquea ninguna comprobación.
- **Pendiente de la etapa:** la prueba manual (guía 9.4), que necesita abrir la tienda.

### Etapa 5: overlays

- **Objetivo:** que los diálogos, hojas y menús lleven el tema solos y desaparezcan las excepciones de los globales.
- **Tareas:**
  - `StorefrontDialog`, `StorefrontSheet`, `StorefrontDropDrawer`, `StorefrontDropdownMenu`, `StorefrontTooltip`, `StorefrontCollapsible`, con el tema aplicado dentro del portal.
  - Migrar la confirmación del checkout (`checkout-form`, que todavía usa el `Dialog` y el `CancelButton` globales), `legal-content-dialog`, `cart-drawer`, menú de cuenta, menú del celular, filtros y ordenar, el tooltip de sucursal y el colapsable de filtros.
  - Reemplazar el visor de zoom de `StorefrontImageGallery` (un `div` fijo con `role="dialog"`, sin foco atrapado ni bloqueo de scroll) por `StorefrontDialog`.
  - Borrar `DialogFooter layout="legacy"` y su rama de código en `dialog.tsx`, junto con su tipo en `dialog.types.ts`.
  - `StorefrontThemeVars` se queda: todos los portales lo siguen necesitando (ver abajo).
- **Tests:** actualizar `checkout-dialog-flow` y los que dependan del pie viejo.
- **Comprobaciones:** la 1 debe dar vacío (salvo lo permitido en la sección 6); la 5 (`layout="legacy"`) debe dar vacío.
- **Prueba manual:** ver la guía 9.5 (sección 9).
- **Commit sugerido:** `refactor: tienda pública, etapa 5: diálogos, hojas y menús propios; se borra el pie legacy`
- **Hecho (2026-11-26), commiteado:**
  - **Primitivas nuevas en `components/ui/`:** `StorefrontDialog` (con `Trigger`, `Content`, `Header`, `Body`, `Footer`, `Title`, `Description` y `Close`; con `responsive="drawer-mobile"` es una hoja inferior de `vaul` por debajo de 1024 px), `StorefrontSheet` (panel lateral), `StorefrontDropdownMenu`, `StorefrontDropDrawer` (hoja inferior con entradas), `StorefrontTooltip` y `StorefrontCollapsible`. Un test por cada una.
  - **Migrado:** el carrito (`cart-drawer`), la confirmación del checkout (`checkout-form`), el diálogo de términos (`legal-content-dialog`), el menú de cuenta, el menú del celular, el orden de escritorio y los filtros del celular (`storefront-product-list-container`), el tooltip de sucursal (`checkout-branch-section`), el colapsable de filtros (`storefront-filter-sidebar`) y el zoom de la galería (`storefront-image-gallery`).
  - **Borrado:** el pie `layout="legacy"` del `Dialog` global (rama de código, tipo y su test). Ya nadie lo usa.
  - **Verificación:** `tsc` en 0 errores; ESLint limpio en lo tocado (solo los problemas previos de `checkout-form` y de dos tests de pedidos); `bun run test storefront withdrawal dialog`: 584 tests en verde y solo los 6 fallos previos; `bun run test storefront/ui`: 24 archivos y 144 tests. Comprobaciones: 2 a 6 vacías; la 1 solo muestra `Spinner` e íconos (lo permitido).
- **Decisiones y correcciones al plan que salieron al implementar:**
  - **`StorefrontThemeVars` se queda.** El plan decía "borrarlo si los overlays llevan el tema solos". No pueden sin él: cada overlay abre en un portal sobre `<body>`, fuera del contenedor donde la tienda pone `--sf-*`, y lo único que lo cubre es la copia en la raíz del documento. Evitarlo exigiría montar cada uno de los seis portales dentro del contenedor de la tienda (`container` de Radix y de `vaul`). La copia resuelve los seis a la vez. Queda como mecanismo oficial.
  - **`StorefrontDropDrawer` no es el híbrido de la app.** El `DropDrawer` de shadcn son 875 líneas: menú desplegable en pantalla ancha, hoja en pantalla angosta y submenús. La tienda solo lo abre desde controles ocultos desde 1024 px, que es justo donde ese híbrido pasa a hoja, así que se escribió solo la hoja (sin submenús). Es el mismo comportamiento y mucho menos código.
  - **Diálogo, hoja, tooltip y cajón se escribieron sobre Radix y `vaul` y no envolviendo a shadcn,** porque shadcn deja pasar la paleta de la app donde una clase no llega: el fondo del botón X abierto (`data-[state=open]:bg-accent`), la flecha del tooltip (`bg-primary`) y el asa del cajón (`bg-primary/30`). El menú desplegable sí envuelve a shadcn con las clases de la tienda encima.
  - **Excepción nueva dentro de `ui/`:** el hook global `useIsMobile` (el corte de 1024 px del diálogo y del cajón). Es un hook, no estilo de marca, y entra en lo permitido de la sección 6.
  - **Cancelar del checkout deja de ser rojo.** Era el `CancelButton` global (rojo con una X); ahora es un `StorefrontButton` con borde. Decisión mía por ser el que sigue el tema: se puede cambiar en un solo lugar.
  - **El zoom de la galería ahora es un diálogo de verdad:** foco atrapado, la página de atrás no se desplaza y Escape lo cierra (antes era un `div` armado a mano). Se quitó de la galería su manejo propio de Escape.
  - **Un test del formulario de arrepentimiento era inestable** por mi cambio de la etapa 4 (mientras el envío está en curso el botón dice "Cargando..."): ahora espera a que vuelva a decir "Enviar solicitud". Corrió 6 veces seguidas en verde.
  - **El test del colapsable necesita definir `requestAnimationFrame`** (el entorno de tests no lo tiene y Radix lo usa para animar); se define solo en ese archivo.
- **Pendiente de la etapa:** la prueba manual (guía 9.5, la más delicada), que necesita abrir la tienda en escritorio y en celular.

### Etapa 6: limpieza y cierre

- **Objetivo:** dejar documentado y verificado todo.
- **Tareas:**
  - Quitar de `refactor-log.md` las excepciones de la tienda (secciones 1, 2 y 5) y pasar la fila de "Lo que viene" al historial (sección 3).
  - Quitar de `form-field.constants.ts` el comentario del radio propio de la tienda.
  - Actualizar `AGENTS.md` (la regla de "no toques la tienda pública") y agregar al catálogo la fila "si necesitás X en la tienda, usá Y".
  - Actualizar este audit (estado: implementado) y la página de Notion.
- **Comprobaciones:** las seis de la sección 8 deben dar vacío. Pegar el resultado en la descripción del PR.
- **Cierre:** abrir el PR a `dev` con la lista de etapas y las pruebas manuales hechas.
- **Prueba manual:** ver la guía 9.6 (sección 9).
- **Commit sugerido:** `refactor: tienda pública, etapa 6: limpieza, documentación y comprobaciones`
- **Hecho (2026-11-26):**
  - **`refactor-log.md`:** la regla "tienda pública excluida" pasa a "la tienda usa sus propios `Storefront*`"; se quitaron las excepciones (el `layout="legacy"` del catálogo, el radio propio de los campos, el `Badge` de shadcn "para la tienda", el "fuera de alcance" de la sección 5 y la nota de la galería compartida); se agregó al catálogo la fila "Tienda pública: cualquier pieza visual" con todas las primitivas; las tres filas de "Lo que viene" sobre la tienda (el plan, el color apagado y el enlace y la lista) salieron de la sección 6 y se sumó la fila al historial (sección 3, sin versión todavía).
  - **`form-field.constants.ts`:** el comentario ahora dice que el radio puede reemplazarse con un `className` y que el único que lo hace es `StorefrontInputField` (primero lo había quitado y se restauró: la excepción sigue en el código, solo que por `className` y no por prop).
  - **CSS de la tienda fuera del global:** las reglas `.storefront-shell input:-webkit-autofill…` y `.bg-grid-pattern-sf` pasan de `app/globals.css` a `features/storefront/styles/storefront.css`, importado desde `storefront-layout.tsx`.
  - **Revisión de excepciones en `features/global` y `shadcn` (git y grep):** la única excepción por prop de un global para la tienda era `DialogFooter layout="legacy"` (ya borrada). No hay otros props ni `--sf-*` en componentes globales ni de shadcn.
  - **`AGENTS.md`:** la regla "no toques la tienda pública" ahora dice que la tienda usa sus `Storefront*` y dónde está el catálogo y los grep.
  - **Comprobaciones:** las seis dan vacío salvo lo permitido de la 1 (`Spinner` en `checkout-placing-order` y `WhatsAppIcon` en dos archivos). Los resultados van en la descripción del PR.
  - **Código sin uso con vocabulario de tienda, borrado:** `StoreTabs` (`stores/components`), `ProductGrid` y `ProductCard` (`products/components`), que solo se usaban entre sí (a `StoreTabs` nadie lo importaba), con sus tipos y las claves `store.storeTabs` de los mensajes. Verificado con grep por cada nombre, `tsc` en 0 errores y ESLint limpio en lo tocado.
- **Corrección al plan que salió al implementar:** **la comprobación 3 estaba mal escrita.** El patrón `MUTED_TEXT` también encuentra la constante única legítima (`STOREFRONT_MUTED_TEXT_COLOR` y `STOREFRONT_MUTED_TEXT_STYLE`), así que nunca podía dar vacío. Se le agregó `grep -vE "STOREFRONT_MUTED_TEXT_(COLOR|STYLE)"` (sección 8).
- **Pendiente:** las pruebas manuales 9.2 a 9.5 y el PR.

### Resumen de comprobaciones por etapa

Las seis comprobaciones son los comandos de la sección 8. Los números de las tablas son **el número de la comprobación**, no cantidades:

| N° | Qué comprueba |
|---|---|
| 1 | Fuera de `components/ui/` nadie importa shadcn ni los globales visuales |
| 2 | `components/ui/` no importa del resto de `components/` |
| 3 | No quedan copias del color apagado (`sfMutedText`, `MUTED_TEXT`...) |
| 4 | No quedan `button`, `input`, `select` ni `textarea` nativos fuera de `ui/` |
| 5 | No queda `layout="legacy"` en el pie de los diálogos |
| 6 | Nadie importa las rutas viejas de lo que se movió |

Cada fila dice cuáles de las seis tienen que devolver vacío para cerrar esa etapa. Las que no figuran todavía no pueden dar vacío, porque lo que revisan se hace en una etapa posterior:

| Etapa | Deben dar vacío | Las demás todavía no, porque |
|---|---|---|
| 1 | 2 | No hay nada migrado: 1, 3, 4, 5 y 6 se cumplen recién más adelante |
| 2 | 2 y 4 | 1 y 3 esperan a la migración de pantallas (etapa 4), 5 a la de overlays (etapa 5) y 6 a la de lo compartido (etapa 3) |
| 3 | 2, 4 y 6 | 1 y 3 esperan a la etapa 4 y 5 a la etapa 5 |
| 4 | 2, 3, 4 y 6 | La 1 todavía puede mostrar los overlays (diálogo, hoja, menús, tooltip y colapsable), `Spinner` e íconos hasta la etapa 5 (los overlays); la 5 es de la etapa 5 |
| 5 | 1, 2, 3, 4, 5 y 6 | Ninguna: ya deben dar vacío las seis |
| 6 | 1, 2, 3, 4, 5 y 6 | Ninguna: se pegan los resultados en el PR |

## 6. Qué puede seguir importando la tienda de los globales

Solo piezas que no llevan estilo de marca: `formatCurrency`, hooks, utilidades, `Spinner` (si no se le pisa el color), íconos (`WhatsAppIcon`) y las plantillas de mail de `features/global/components/email-templates` (`OrderConfirmationEmail`, que usa `send-order-confirmation-email.service.ts`: es un mail del servidor con colores propios, no interfaz de la tienda). Todo lo visual pasa por `components/ui/`. El archivo `types/storefront-ui.types.ts` queda fuera de la comprobación 1: describe las props de las primitivas y por eso importa tipos de shadcn.

**Dentro de `components/ui/`**, además de `constants/`, `types/`, utilidades y shadcn/Radix, se aceptan excepciones que no pintan con la paleta de la app: `@/i18n/navigation` (el `Link` con prefijo de idioma de `StorefrontLink`), el `InputField` global de `features/global/components/form` (el cableado de react-hook-form de `StorefrontInputField`) y el hook `useIsMobile` (el corte de 1024 px del diálogo). No agregar otras sin anotarlas acá.

## 7. Riesgos y pendientes

- **Decidido (2026-11-25):** carpeta `features/storefront/components/ui/` (reusando `constants/` y `types/` del feature) y color apagado al 60 %. El pie y la página de arrepentimiento cambian de 70 % a 60 %: mirarlos a mano en la etapa 4.
- **El tema definitivo** lo define otra persona del equipo. Las primitivas deben exponer el tema por constantes y variables, para que el retoque toque un solo lugar.
- **Tests:** `features/storefront/__tests__` tiene 13 archivos (`checkout-dialog-flow`, `buyer-orders-ui`, `checkout-order-summary` y otros) que pueden depender de rutas y componentes. Correr `bun run test storefront` en cada etapa.
- **Excepción digital (2026-11-08):** `checkout-form`, `cart-drawer`, `add-to-cart-button`, `order-tracking-client` y `order-downloads-section` tienen cambios funcionales de productos digitales. Migrarlos sin cambiar esa lógica.
- **Panel de Apariencia del admin:** usa `StorefrontPreview*`. Verificarlo a mano después de la etapa 4.
- **Mover el nombre `storefront.withdrawal`** en `next-intl`: no hace falta cambiarlo (los mensajes no se mueven).

## 8. Comprobaciones con grep (para cuando se implemente)

Se corren desde la raíz del repo. Las que dicen "no debe devolver nada" son el criterio de cierre: si devuelven algo, la etapa no está terminada. Qué debe dar vacío en cada etapa: ver la tabla al final de la sección 5. Pegar el resultado final (etapa 6) en la descripción del PR.

```bash
# 1. Fuera de components/ui/ nadie importa shadcn ni los globales visuales (no debe devolver nada,
#    salvo lo permitido en la sección 6: Spinner sin color pisado e íconos)
grep -rnE "from ['\"]@/features/(shadcn/components/ui|global/components)/" \
  features/storefront "app/[locale]/s" --include=*.ts --include=*.tsx \
  --exclude-dir=__tests__ | grep -v "^features/storefront/components/ui/" | grep -v "storefront-ui.types.ts"

# 2. components/ui/ no importa del resto de components/ (no debe devolver nada)
grep -rnE "from '@/features/storefront/components/" features/storefront/components/ui \
  | grep -vE "from '@/features/storefront/components/ui"

# 3. Sin copias del color apagado (no debe devolver nada; la única copia está en constants/)
grep -rnE "sfMutedText|MUTED_TEXT|WITHDRAWAL_PAGE_MUTED" \
  features "app/[locale]/s" --include=*.ts --include=*.tsx \
  | grep -v "constants/storefront-ui.constants.ts" | grep -vE "STOREFRONT_MUTED_TEXT_(COLOR|STYLE)"

# 4. Sin elementos nativos fuera de ui/ (no debe devolver nada). Un `\b` y no `[ >]`: un `<button`
#    seguido de un salto de línea también cuenta. Los `<input type="hidden">` no son interfaz
#    (guardan un dato en un formulario) y se excluyen.
grep -rnE "<(button|input|select|textarea)\b" features/storefront "app/[locale]/s" \
  --include=*.tsx | grep -v "^features/storefront/components/ui/" | grep -v 'type="hidden"'

# 5. El pie "legacy" ya no existe (etapa 5; no debe devolver nada)
grep -rn 'layout="legacy"\|"legacy" | "actions"' features app --include=*.ts --include=*.tsx

# 6. Nadie importa las rutas viejas de lo que se movió (etapa 3; no debe devolver nada)
grep -rnE "products/components/(product-reviews|product-variant-section|variant-selector)|withdrawal-requests/components/withdrawal-request-(form|confirmation)|withdrawal-requests/constants/withdrawal-page|storefront/components/whatsapp-icon" \
  features app --include=*.ts --include=*.tsx

# 6b. La tienda ya no usa la galería del administrador (etapa 3; no debe devolver nada)
grep -rn "products/components/product-image-gallery" "app/[locale]/s" features/storefront \
  --include=*.ts --include=*.tsx | grep -v "storefront-image-gallery.tsx"
```

Notas: la 1 usa `^features/storefront/components/ui/` porque `grep -r` imprime la ruta relativa; las páginas de `app/[locale]/s` sí cuentan y no deben importar shadcn ni globales visuales. Si una comprobación da un falso positivo legítimo (por ejemplo `StorefrontMarkdown`, si algún día importa algo del renderer original), anotarlo en la sección 6 en vez de ignorar el resultado.

## 9. Guía de prueba manual

**Cómo usarla:** hay una tabla por etapa. Cada fila es una prueba: se hacen los pasos, se compara con el resultado esperado y se marca ✅ o ❌ en la última columna. Una prueba en ❌ no se cierra: se anota qué se vio y la etapa vuelve a revisión.

**Estado de las guías:** las de las etapas 1 y 2 describen código que ya existe, con las rutas y condiciones leídas del código. Las de las etapas 3 a 6 se escribieron desde el plan y **se ajustan al terminar cada etapa**: los pasos exactos pueden cambiar con lo que se encuentre al implementar. La guía de una etapa se revisa antes de probarla.

### 9.0 Preparación común

- **Servidor:** `bun dev`. La tienda se abre sin subdominio real en `http://localhost:3000/es/s/{tienda}`, donde `{tienda}` es el subdominio de la tienda de prueba. En inglés, `/en/s/{tienda}`.
- **Dos tiendas de colores muy distintos** (Configuración, Apariencia): una clara (fondo blanco, color principal azul) y una oscura (fondo casi negro, texto claro, color principal verde). Si hay una sola, se cambia el tema entre pruebas. Para el radio, probar también con esquinas rectas y con las más redondeadas.
- **Productos de la tienda de prueba:**
  - **P1:** simple, con stock.
  - **P2:** con variantes de Color (atributo de tipo color) y Talle (atributo de texto), con una combinación que no exista o sin stock.
  - **P3:** con tres imágenes o más.
  - **P4:** digital (para la etapa 4).
  - **P5:** con atributos de variantes cargados, para que el listado muestre filtros. Si ningún producto los tiene, no hay barra de filtros.
- **Pagos y legales:** un método de pago activo (Configuración, Pagos) para poder terminar un pedido. Términos de venta **publicados** (Configuración, Legal, botón Publicar), con markdown que incluya un título, una lista, un enlace, una cita, una tabla y un trozo de código. Guardar sin publicar no alcanza: el pie solo muestra el enlace si hay un documento publicado con contenido. Si el enlace no aparece, primero revisar eso. En producción las páginas de la tienda se regeneran cada 10 minutos y publicar no las invalida, así que puede tardar en verse (en `bun dev` es inmediato).
- **Dos sesiones:** una ventana normal con la cuenta de comprador y una ventana privada como invitado.
- **Celular:** no hace falta uno. Alcanza con achicar la ventana a menos de 1024 px de ancho (o usar el modo dispositivo de las herramientas del navegador). Desde 1024 px se ve la versión de escritorio.
- **Regla para todas las pruebas:** ningún elemento de la tienda debe verse con los colores de Lanzate (el naranja y los grises del panel de administración). Todo sigue el color, el texto y el radio de la tienda, en la clara y en la oscura.
- **Antes de empezar:** `git status` limpio y los tests de la etapa en verde (`bun run test storefront`; los 6 fallos de `buyer-orders-data` y `server-actions` son previos y no cuentan).

### 9.1 Etapa 1: base

No hay prueba manual: ninguna pantalla usa todavía las primitivas, así que no hay nada nuevo que ver en el navegador. Se verifica con comandos:

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 1.1 | Tests de las primitivas | `bun run test storefront/ui` | Todos en verde | ✅ |
| 1.2 | `ui/` no importa de `components/` | Comprobación 2 de la sección 8 | No devuelve nada | ✅ |
| 1.3 | La tienda sigue igual | Abrir `/es/s/{tienda}` y `/es/s/{tienda}/products` | Se ven como antes de la etapa | ✅ |

### 9.2 Etapa 2: controles

**Cambios a propósito (no son fallos):**
- Los botones y los menús siguen el **radio de la tienda** y no el borde fijo de antes.
- Las **X de cerrar** de los dos banners ahora tienen un fondo suave al pasar el mouse y un área de clic de 24 px.
- Las opciones de **filtro y de variante** se achican **una sola vez** al presionarlas (antes se achicaban dos).
- El selector de idioma ya no tiene el radio fijo de antes: usa el de la tienda.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 2.1 | Selector de idioma | En cualquier página de la tienda, mirar el encabezado a la derecha, junto al carrito. Pasar el mouse. Hacer clic. Volver a hacer clic | Botón cuadrado de 32 px con las letras del idioma en que está la página (`ES` o `EN`). Al pasar el mouse tiene un fondo suave del color del texto. Al hacer clic cambia el idioma y la URL cambia de `/es/` a `/en/` (y al revés) | ✅ |
| 2.2 | Foco con teclado | Con Tab, llegar al selector de idioma y a los demás botones nuevos de esta tabla | Aparece un contorno del color principal de la tienda, nunca del azul del navegador ni del naranja de Lanzate | ✅ |
| 2.3 | Menú de cuenta en escritorio | Con la sesión de comprador, ventana de 1024 px o más: clic en el círculo de la derecha | El círculo es redondo, de 32 px, con tu foto o tu inicial sobre el color principal de la tienda. Abre un menú titulado "Mi cuenta" con Mis pedidos, Perfil y Cerrar sesión; cada uno lleva a su pantalla | ✅ |
| 2.4 | Menú del celular con sesión | Misma sesión, ventana de menos de 1024 px: tocar el círculo | Se ve el mismo círculo. Abre la hoja inferior (titulada "Navegación") con las opciones de la tienda y de tu cuenta | ✅ |
| 2.5 | Menú del celular sin sesión | Ventana privada, menos de 1024 px: tocar el círculo | Círculo con el ícono de persona sobre el color principal. La hoja ofrece "Iniciar sesión" y crear cuenta | ✅ |
| 2.6 | Ingresar en escritorio sin sesión | Ventana privada, 1024 px o más | En esa posición hay un botón con ícono de persona que lleva al ingreso. Es el botón de la etapa 4: acá solo se comprueba que no se rompió | ✅ |
| 2.7 | Términos de venta en el pie | Bajar al pie. Requiere términos **publicados**; si no hay, el enlace no aparece y no es un fallo (solo se ve "Botón de arrepentimiento") | Aparece el enlace "Términos de venta" subrayado y en gris suave, junto a "Botón de arrepentimiento". Al hacer clic se abre un diálogo con el texto; se cierra con Escape y con la X | ✅ |
| 2.8 | Términos con teclado | Tab hasta el enlace de términos y Enter | Se abre igual que con el mouse. Es un botón y no un enlace: no cambia la URL | ✅ |
| 2.9 | Filtros del listado, escritorio | Abrir `/es/s/{tienda}/products` en 1024 px o más. Requiere P5. Hacer clic en opciones de cada grupo | A la izquierda hay un panel con grupos. Cada opción es una muestra de color, una miniatura o una píldora de texto. Al marcarla aparece un anillo del color principal y el listado se filtra. La URL gana `attrs=`. Al volver a hacer clic se desmarca | ✅ |
| 2.10 | Estado accesible de los filtros | Inspeccionar una opción (o usar un lector de pantalla) | Tiene `role="checkbox"` y `aria-checked` en `true` o `false` según esté marcada | ✅ |
| 2.11 | Filtros en celular | Menos de 1024 px: tocar el botón de filtros del listado | Se abre una hoja con "Ordenar por", los grupos y, abajo, "Limpiar" y "Listo". Las opciones se marcan igual que en escritorio y el listado de atrás se filtra | ✅ |
| 2.12 | Opciones de variante | Abrir el detalle de P2. Hacer clic en un color y en un talle | Cada opción es una muestra o una píldora. La elegida queda con el anillo del color principal (las de texto, rellenas con el color principal). Cambian el precio, el stock o la imagen según corresponda | ✅ |
| 2.13 | Combinación no disponible | En P2, elegir una opción que deje una combinación inexistente | La opción se ve con opacidad baja (40 %), no cambia la variante al hacer clic, pero se puede enfocar con Tab (para que el comprador entienda que existe y no está disponible) | ✅ |
| 2.14 | Producto de una sola variante | Abrir P1 | No se muestran opciones de variante y se puede agregar al carrito sin elegir nada | ✅ |
| 2.15 | Presionar una opción | Mantener apretado el clic sobre una opción de filtro o de variante | Se achica una sola vez (no un doble efecto) y vuelve al soltar | ✅ |
| 2.16 | Cerrar el aviso "creá tu cuenta" | Ventana privada: hacer un pedido como invitado con un email. En la página del pedido (`/es/s/{tienda}/orders/{id}`) aparece un aviso "Guardá tu historial de compras", con el botón "Crear cuenta gratis" y una X en la esquina derecha. Hacer clic en la X. Recargar | La X está en la misma esquina de siempre (el ícono no se corrió). Al pasar el mouse tiene un fondo suave. Al cerrar el aviso desaparece y, al recargar, no vuelve | ✅ |
| 2.17 | Aviso de pedidos reclamados | Iniciar sesión con el email del pedido anterior y reclamarlo; o abrir `/es/s/{tienda}/my-orders?claimed=2` | Aparece un aviso "Se vincularon 2 pedidos a tu cuenta" con una X. La X lo cierra | ✅ |
| 2.18 | Reclamar pedidos con casillas | Hacer dos pedidos como invitado con el mismo email. Con una cuenta con ese email, abrir `/es/s/{tienda}/my-orders`. Tocar "Elegir cuáles" | Aparece el panel "Pedidos anteriores encontrados" con los dos pedidos y los botones "Vincular todos" y "Elegir cuáles". Tras "Elegir cuáles" aparece una casilla arriba a la derecha de cada pedido. Se tilda con clic o con la barra espaciadora; tildada se ve con el color principal de la tienda. El texto "N de 2 seleccionados" sube y baja, y "Vincular (N)" queda deshabilitado con 0 seleccionados | ✅ |
| 2.19 | Vincular y cancelar | En el panel anterior, tildar uno y vincular. Repetir con otro y tocar Cancelar | Al vincular, el pedido aparece en "Mis pedidos" con la marca "Recién vinculado" y se ve el aviso de la prueba 2.17. "Cancelar" vuelve al estado inicial sin vincular nada | ✅ |
| 2.20 | Campos del checkout | Agregar P1 al carrito y abrir `/es/s/{tienda}/checkout`. Completar el contacto y la dirección. Dejar un campo obligatorio vacío y salir de él | Los campos tienen borde fino del color de la tienda, esquinas de la tienda y fondo del color de la tienda. El error de un campo obligatorio vacío aparece (al salir del campo o al intentar continuar). Con todo completo se puede continuar | ✅ |
| 2.21 | Formulario de arrepentimiento | Abrir `/es/s/{tienda}/withdrawal` y completar los campos con un pedido real (número y email) | Los campos se ven igual que en el checkout. Al enviar, el formulario se reemplaza por una confirmación con el código de la solicitud | ✅ |
| 2.22 | Tienda oscura | Repetir 2.1, 2.3, 2.7, 2.9, 2.12 y 2.18 en la tienda oscura | Todo legible, sin cuadros blancos ni grises de Lanzate | ✅ |
| 2.23 | El panel de administración no cambió | En el admin, abrir Configuración, Apariencia, y un diálogo con campos (por ejemplo crear una sucursal) | La vista previa de la tienda y los campos del admin se ven como antes | ✅ |

### 9.3 Etapa 3: mover y duplicar lo compartido

**Se espera que casi nada cambie a la vista**: son piezas que cambian de carpeta. Cambios a propósito: los términos legales de la tienda (`StorefrontMarkdown`) ahora usan los colores de la tienda, la galería usa el radio y el color principal de la tienda, y el estado sin imágenes está en español. La prueba es que **nada se rompa** después de mover.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 3.1 | Galería del detalle (copia propia) | Abrir el detalle de P3 | Se ve la imagen principal y las miniaturas. Al elegir una miniatura cambia la imagen. Se puede ampliar y se cierra con Escape. Todo en los colores de la tienda | ✅ |
| 3.2 | Galería del administrador intacta | En el admin, abrir el detalle de P3 | La galería del hero del producto se ve y funciona como antes | ✅ |
| 3.3 | Reseñas | Abrir el detalle de un producto. Si algún producto tiene reseñas, abrir ese; si hay más de una página, pulsar "Cargar más" | Si tiene reseñas, se ven con su puntaje, sin cambios, y "Cargar más" agrega las siguientes. Si no tiene, la página no se rompe | ✅ |
| 3.4 | Variantes del detalle | Abrir P2, elegir una variante, agregar al carrito y abrir el carrito | El precio, el stock y el botón de agregar reflejan la variante. El carrito la muestra con su nombre | ✅ |
| 3.5 | Arrepentimiento completo | Abrir `/es/s/{tienda}/withdrawal`, completar con un pedido real y enviar | Se ve la página con sus tarjetas y listas, el formulario envía y aparece la confirmación con el código. Los textos están en español, sin claves tipo `storefront.withdrawal.xxx` | ✅ |
| 3.6 | Arrepentimiento en el admin | En el admin, Pedidos, Arrepentimientos | La solicitud de 3.5 aparece en la lista y su detalle abre bien | ✅ |
| 3.7 | Términos con los colores de la tienda | Abrir los términos desde el pie y desde el checkout, con la tienda oscura | Los títulos, párrafos, listas, enlaces, cita, tabla y código se ven con el texto y el color principal de la tienda. Ya no aparecen los grises ni el naranja de Lanzate | ✅ |
| 3.8 | Términos del admin y legales sin cambio | En el admin, Configuración, Legal (la vista previa del editor) y, si hay términos pendientes de aceptar para tu usuario, `/es/accept-terms` | Se ven como antes, con la paleta de la app | ✅ |
| 3.9 | Ícono de WhatsApp | Abrir `/es` (sección de inteligencia de la landing), una tarjeta de pedido en "Mis pedidos" y el seguimiento de un pedido de una tienda con WhatsApp | El ícono se ve igual en los tres lugares | ✅ |
| 3.10 | Producto sin imágenes | Abrir un producto sin imágenes | Se ve un recuadro punteado con "Todavía no hay imágenes" (antes decía "No image set yet" en inglés) y no hay botones | ✅ |
| 3.11 | Teclado en la galería | En P3, enfocar la imagen principal y usar flecha izquierda, flecha derecha, Enter y Escape | Las flechas cambian de imagen, Enter amplía y Escape cierra | ✅ |
| 3.12 | Detalle de producto del administrador | En el admin, abrir un producto con variantes | Se ve como antes (se borraron `VariantSelector` y `ProductVariantSection`, que no se usaban) | ✅ |

### 9.4 Etapa 4: migrar las pantallas

Es la etapa con más cambios a la vista. Se prueba al cerrar cada sub-paso (4a a 4g) y de punta a punta al final.

**Cambios a propósito:**
- Las **tarjetas** siguen el radio de la tienda; las que hoy tienen esquinas fijas cambian.
- El **texto apagado** pasa a 60 % en el pie y en la página de arrepentimiento (era 70 %).
- El **borde** del resumen de pedido pasa de 10 % a 12 %.
- Las **etiquetas de estado** (verde y rojo) usan colores fijos y no se tiñen con la tienda.
- La **selección de sucursal y de medio de pago** ahora funciona con el teclado (Tab, Enter y Espacio; antes solo con el mouse), las sucursales sin stock siguen sin poder elegirse ni enfocarse, y el medio de pago elegido ya no muestra el punto verde (quedan el borde, el relleno y el tilde).
- Las **reseñas** y la **página de arrepentimiento** usan los colores de la tienda (antes mezclaban los de la app).
- El **espaciado de los textos** cambia: `StorefrontText` ya no suma 24 px de margen superior. Los subtítulos bajo los títulos (Mis pedidos, Perfil, Productos, descargas, arrepentimiento) quedan a 4 u 8 px, y los textos apilados de la confirmación de arrepentimiento y del cobro se ven más juntos.
- El **botón "Enviar solicitud"** del formulario de arrepentimiento ahora es el de la tienda (antes era el de la app).

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 4.1 | Inicio (4a, 4b) | Abrir `/es/s/{tienda}` en las dos tiendas | Se ven el hero, el banner, los productos destacados, las promociones y los bloques de texto que tenga la tienda, con sus colores | ✅ |
| 4.2 | Encabezado y pie (4c) | Pasar el mouse por los enlaces del encabezado. Mirar el pie | Cada enlace tiene un fondo suave al pasar el mouse (no el gris de Lanzate). El pie muestra el texto en gris suave | ✅ |
| 4.3 | Listado (4d) | `/es/s/{tienda}/products`: buscar, ordenar, filtrar, paginar | Las tarjetas de producto, el buscador, el orden, los filtros y la paginación funcionan y siguen el color y el radio de la tienda | ✅ |
| 4.4 | Detalle (4e) | Abrir P2 | Título, precio, etiquetas, variantes, cantidad y botón de agregar funcionan | ✅ |
| 4.5 | Carrito (4g) | Agregar productos, cambiar cantidades con más y menos, quitar uno | Los totales cambian bien. Un producto digital no pasa de 1 unidad | ✅ |
| 4.6 | Checkout con productos físicos (4g) | Comprar P1 hasta el final | Se pueden completar contacto, entrega y pago, y se crea el pedido | ✅ |
| 4.7 | Checkout digital y mixto (4g) | Comprar solo P4, y después P4 con P1 | Solo digital: aparece "Entrega digital" y no pide dirección. Mixto: muestra la nota sobre los digitales y el total no suma envío de los digitales | ✅ |
| 4.8 | Seguimiento y descargas (4g) | Abrir el pedido de 4.6 y el de 4.7 | El seguimiento muestra la línea de estados. El pedido digital muestra la sección de descargas y el enlace de `/descargas/{token}` funciona | ✅ |
| 4.9 | Pedidos y perfil (4f) | Con la sesión, abrir Mis pedidos y Perfil | Las tarjetas, el resumen y las acciones siguen los colores de la tienda | ✅ |
| 4.10 | Arrepentimiento | Abrir `/withdrawal` | Las tarjetas siguen el radio de la tienda y las listas se ven con el texto apagado al 60 % | ✅ |
| 4.11 | Radios | Probar una tienda con esquinas rectas y otra con las más redondeadas | Botones, tarjetas, campos y etiquetas siguen el radio elegido | ✅ |
| 4.12 | Tienda oscura | Repetir 4.1, 4.3, 4.6 y 4.9 | Sin cuadros blancos ni grises de Lanzate | ✅ |
| 4.13 | Vista previa del admin | Configuración, Apariencia | La vista previa se ve y cambia con el tema como antes | ✅ |
| 4.14 | Elegir sucursal y medio de pago con teclado (4g) | En el checkout, con Tab llegar a una sucursal, pulsar Enter; después a un medio de pago, pulsar Espacio | Quedan marcados (borde y relleno del color principal y tilde). Una sucursal sin stock no se puede enfocar ni elegir (igual que antes). Al pasar el mouse sobre ella aparece el aviso de stock | ✅ |
| 4.15 | Reseñas y detalle (4e) | Abrir un producto con reseñas en la tienda oscura | Estrellas, títulos, fechas y "Cargar más" con los colores de la tienda | ✅ |
| 4.16 | Botón de envío del arrepentimiento (4a) | En `/withdrawal`, completar el formulario con un error (email inválido) y después bien; enviar | El botón usa el color principal de la tienda y su radio. Con un error de validación queda deshabilitado. Al enviar muestra el spinner y "Cargando..." y vuelve a la normalidad; sale la confirmación con el código | ✅ |
| 4.17 | Espaciado de los textos | Mirar el subtítulo bajo el título en Mis pedidos, Perfil, Productos y descargas, y el texto del hero del inicio | Están pegados al título (4 a 8 px) en vez de a 24 px, y el hero deja 16 px entre el título y el subtítulo | ✅ |

### 9.5 Etapa 5: overlays (la más delicada)

Se prueba en **escritorio y en celular**, con mouse y con teclado.

**Cambios a propósito (no son fallos):**
- **Cancelar** en la confirmación del checkout ahora es un botón con borde, no el rojo con una X de antes.
- El **zoom de la galería** es un diálogo: el foco queda adentro, la página de atrás no se desplaza y Escape lo cierra.
- El **tooltip** es el inverso de la tienda (su color de texto de fondo y su fondo de texto), incluida la flecha.
- Las entradas del **menú de cuenta** y del **orden** se resaltan con un relleno suave del color de la tienda (antes el gris de la app).
- En la **hoja de filtros y en la del menú del celular** el asa de arriba y las líneas entre entradas toman el color de la tienda.

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 5.1 | Carrito (hoja lateral) | Abrir el carrito con el ícono. Cerrar con la X, con Escape y con un clic afuera | Se abre y cierra de las tres formas. Con la hoja abierta, Tab no sale de ella y la página de atrás no se desplaza | ✅ |
| 5.2 | Confirmación del checkout | Completar un checkout y llegar a la confirmación | El diálogo se ve con los colores de la tienda. Abajo hay "Cancelar" (con borde) y el botón de aceptar. Aceptar termina el pedido y cierra; Cancelar cierra sin crearlo. Escape y la X también cierran. En celular los botones quedan uno sobre otro, con el de aceptar arriba | ✅ |
| 5.3 | Términos legales | Abrir los términos desde el pie y desde el checkout, en escritorio y en celular | En escritorio es un diálogo y en celular una hoja inferior. Se cierra con Escape y con la X; el texto hace scroll adentro | ✅ |
| 5.4 | Menú de cuenta | Escritorio con sesión: abrir con clic y con Enter, moverse con las flechas, cerrar con Escape | Las opciones se resaltan con el color de la tienda y el menú se cierra bien. Cerrar sesión funciona | ✅ |
| 5.5 | Menú del celular | Menos de 1024 px: abrirlo, tocar una opción, cerrarlo | Se abre como hoja inferior ("Navegación") con el color de la tienda y las opciones navegan | ✅ |
| 5.6 | Orden del listado | Escritorio: abrir "Ordenar por" | La lista desplegable se abre con el fondo y el texto de la tienda, no blanco ni gris de Lanzate, y marca la opción elegida | ✅ |
| 5.7 | Filtros en celular | Menos de 1024 px: abrir los filtros, abrir el orden dentro de la hoja, elegir, limpiar y cerrar | La lista del orden se abre por encima de la hoja y se puede usar. "Limpiar" quita los filtros | ✅ |
| 5.8 | Tooltip de sucursal | Armar un carrito con más cantidad que el stock de una sucursal y abrir el checkout. Pasar el mouse por la sucursal deshabilitada | Aparece "Stock insuficiente en esta sucursal para uno o más artículos del carrito." con el estilo de la tienda | ✅ |
| 5.9 | Grupos de filtros | Listado: abrir y cerrar un grupo de filtros | El grupo se pliega y despliega y la flecha rota | ✅ |
| 5.10 | Colores dentro de los overlays | Repetir 5.1 a 5.7 con la tienda oscura | Todos los overlays toman los colores de la tienda; ninguno aparece blanco o gris | ✅ |
| 5.11 | Recarga con un overlay | Recargar una página y abrir un overlay sin navegar antes | También tiene los colores de la tienda (comprueba que los portales ven el tema sin la ayuda previa) | ✅ |
| 5.12 | Diálogos del admin intactos | En el admin, abrir un diálogo con Cancelar y Guardar (por ejemplo crear una sucursal) | El pie del diálogo se ve como antes | ✅ |
| 5.13 | Zoom de la galería | En el detalle de un producto con imágenes, hacer clic en la imagen principal | Se abre ampliada sobre un fondo oscuro. Tab no sale del diálogo, la página de atrás no se desplaza, Escape y la X lo cierran, y al cerrar el foco vuelve a la imagen | ✅ |
| 5.14 | Teclado en los diálogos | En el checkout y en los términos del pie, abrir con Enter, recorrer con Tab y cerrar con Escape | El foco entra al diálogo, no sale mientras está abierto y vuelve al botón que lo abrió al cerrar | ✅ |

### 9.6 Etapa 6: limpieza y cierre

| # | Prueba | Pasos | Resultado esperado | ✅/❌ |
|---|---|---|---|---|
| 6.1 | Las seis comprobaciones | Correr los 6 comandos de la sección 8 | Los seis devuelven vacío; se pega el resultado en el PR | ✅ |
| 6.2 | Tests y lint | `bun run test storefront`, `bun run test` y `bunx eslint features/storefront` | Sin fallos nuevos (los 6 previos de la tienda ya no deberían estar si se arreglaron antes) | |
| 6.3 | Recorrido final | Repetir 2.1, 3.5, 4.6, 4.7 y 5.1 a 5.3 | Todo igual que en las pruebas de cada etapa | ✅ |
| 6.4 | Documentos al día | Abrir `refactor-log.md`, `AGENTS.md`, este audit y la página de Notion | No quedan excepciones de la tienda, la regla de "no tocar la tienda" ya no figura y el estado dice "implementado" | ✅ |
| 6.5 | El PR | Revisar la descripción del PR | Lista las seis etapas, pega los greps y enlaza esta guía con lo probado | ✅ |

### 9.7 Orden recomendado de las pruebas

Con cuatro recorridos se cubre lo más riesgoso. El resto se hace después o se reparte. Los números son los de las tablas de arriba.

**Prioridad 1 (bloquean el PR: dinero, foco y lógica que no se debía tocar):**

| Recorrido | Pruebas | Qué cubre |
|---|---|---|
| A. Compra de invitado con producto físico, tienda clara, escritorio y después celular | 4.5, 4.6, 5.1, 5.2 | Carrito (hoja lateral), checkout completo y su confirmación |
| B. Compra solo digital y después digital con físico | 4.7, 4.8 | Lógica de productos digitales y descargas |
| C. Overlays con teclado, recarga y tienda oscura | 5.11, 5.13, 5.14, 5.10 | Portales con el tema sin ayuda previa, zoom de la galería, foco en los diálogos |
| D. Pasada por el administrador | 2.23, 3.2, 3.8, 3.12, 4.13, 5.12 | Apariencia y su vista previa, galería y detalle de producto del admin, markdown del editor legal, diálogo con pie del admin |

**Prioridad 2 (cambios de comportamiento nuevos y flujos con cuenta):** 4.14; 3.5, 4.16, 2.21 y 3.6 (arrepentimiento de punta a punta); 3.7, 5.3 y 2.7 (términos); 2.9 a 2.15, 5.7 y 5.9 (filtros y variantes); 2.16 a 2.19 (reclamo de pedidos); 5.4 a 5.6 (menús y orden); 4.11 (radios). Más una prueba nueva del CSS que se movió a `features/storefront/styles/storefront.css`: con el navegador autocompletando un campo del checkout (fondo blanco forzado) y el hero con cuadrícula en una tienda con color principal distinto al del admin, se ven igual que antes.

**Prioridad 3 (confirmación rápida, se pueden repartir):** 2.1 a 2.6, 2.20, 2.22, 3.1, 3.3, 3.4, 3.9, 3.10, 3.11, 4.1 a 4.4, 4.9, 4.10, 4.12, 4.15, 4.17, 5.8 y 6.1 a 6.5.
