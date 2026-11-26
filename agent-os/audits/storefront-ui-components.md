# Componentes propios de la tienda pública (`Storefront*`)

**Fecha:** 2026-11-25 · **Estado:** etapas 1 y 2 hechas, 3 a 6 pendientes · **Rama de origen:** `feature/public-global-components`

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
| `ProductVariantSection`, `VariantSelector` | `products/components/` (solo los usa la tienda, vía `product-add-to-cart-section`) | **Se mueven.** Ya existe `StorefrontVariantSelector`: revisar si se pueden fusionar |
| `ProductImageGallery` | `products/components/` (la usan la tienda y `admin-detail/product-hero-card`) | **Se duplica** como `StorefrontImageGallery`. El admin conserva la suya |
| `WithdrawalRequestForm`, `WithdrawalRequestConfirmation`, `WITHDRAWAL_PAGE_*` | `withdrawal-requests/` (importan `StorefrontInputField`) | **Se mueven** a `storefront/` (la página `/withdrawal` ya es de la tienda) |
| `MarkdownRenderer` | `legal/components/` (5 consumidores: diálogo legal y checkout de la tienda, páginas legales y vista previa del `MarkdownEditor`) | **Se copia** como `StorefrontMarkdown` en `components/ui/`. Su estilo usa tokens de la app (`text-foreground`, `text-primary`, `bg-muted`), así que hoy los términos se ven con la paleta de Lanzate y no con la de la tienda. La copia duplica solo el mapa de estilos (~80 líneas), lee `--sf-*` y no lleva la lógica de ids (`headingSlugsByLine`, `idPrefix`), que la tienda no usa porque no tiene índice de secciones. El original queda para el admin y las páginas legales |
| `WhatsAppIcon` | `storefront/components/` (la landing lo importa) | Pasa a `global/components/icons/` |
| `StorefrontPreviewContainer` / `Content` | `storefront/components/preview/` (los usa Apariencia del admin) | Se dejan, sin nada que migrar: no importan nada de `global/` ni de shadcn, fijan `--sf-*` por su cuenta y usan sus propias piezas `Preview*`. Que el admin los importe es legítimo (son la vista previa de la tienda). Solo se verifica a mano después de la etapa 4 |
| `DialogFooter layout="legacy"` | `global/components/dialog/` | **Se borra** al terminar la etapa 5 (ya nadie lo usa) |
| `StorefrontThemeVars` | `storefront/components/` | Se evalúa borrarlo si `StorefrontDialog`/`Sheet` llevan el tema solos (etapa 5) |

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
- **Prueba manual:** ninguna, no hay cambio visible.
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
- **Prueba manual:** abrir carrito, checkout y formulario de arrepentimiento y comprobar que los botones y campos se ven y se comportan igual.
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
- **Pendiente de la etapa (prueba manual, requiere abrir la tienda):** carrito, checkout y formulario de arrepentimiento; menú del celular y de cuenta; selector de idioma; filtros y variantes de un producto; cerrar el banner de después del pago y el de pedidos reclamados; tildar un pedido en la pantalla de reclamo.

### Etapa 3: mover y duplicar lo compartido

- **Objetivo:** que todo lo que es de la tienda viva en la tienda, antes de migrar las pantallas.
- **Tareas:**
  - Mover a `features/storefront/components/`: `ProductReviews`, `ProductVariantSection`, `VariantSelector` (revisar si se fusiona con `StorefrontVariantSelector`), `WithdrawalRequestForm`, `WithdrawalRequestConfirmation` y las constantes `WITHDRAWAL_PAGE_*` (a `constants/`).
  - Duplicar `ProductImageGallery` como `StorefrontImageGallery`; el admin conserva la suya.
  - Copiar `MarkdownRenderer` como `StorefrontMarkdown` en `components/ui/` (solo el mapa de estilos, con `--sf-*`, sin la lógica de ids) y usarlo en `checkout-form` y `legal-content-dialog`.
  - Mover `WhatsAppIcon` a `features/global/components/icons/` y actualizar la landing.
  - Actualizar imports y los tests que apuntan a las rutas viejas. Los mensajes de `next-intl` (`storefront.withdrawal`) no se mueven.
- **Comprobaciones:** la 6 (rutas viejas) debe dar vacío.
- **Prueba manual:** detalle de producto (galería, variantes, reseñas), `/withdrawal` completo y el diálogo de términos legales del checkout; la landing con el ícono de WhatsApp; el admin: detalle de producto, que debe seguir igual.
- **Commit sugerido:** `refactor: tienda pública, etapa 3: reseñas, variantes, arrepentimiento y galería pasan a la tienda; StorefrontMarkdown`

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
- **Comprobaciones al cerrar la etapa:** la 3 (copias del color) debe dar vacío; la 1 solo puede mostrar imports de los seis overlays, `Spinner` e íconos.
- **Prueba manual:** recorrer la tienda de punta a punta (home, listado, detalle, carrito, checkout, pedido, perfil) en escritorio y celular, con dos tiendas de colores distintos. Mirar el pie y la página de arrepentimiento (70 % a 60 %), las tarjetas (ahora siguen el radio de la tienda) y el resumen de pedido (borde de 10 % a 12 %). Abrir Apariencia en el admin y comprobar que la vista previa sigue igual.
- **Commits sugeridos:** `refactor: tienda pública, etapa 4a: páginas de app/s con componentes propios`, y así 4b–4g.

### Etapa 5: overlays

- **Objetivo:** que los diálogos, hojas y menús lleven el tema solos y desaparezcan las excepciones de los globales.
- **Tareas:**
  - `StorefrontDialog`, `StorefrontSheet`, `StorefrontDropDrawer`, `StorefrontDropdownMenu`, `StorefrontTooltip`, `StorefrontCollapsible`, con el tema aplicado dentro del portal.
  - Migrar la confirmación del checkout (`checkout-form`), `legal-content-dialog`, `cart-drawer`, menú de cuenta, menú del celular, filtros y ordenar, el tooltip de sucursal y el colapsable de filtros.
  - Borrar `DialogFooter layout="legacy"` y su rama de código en `dialog.tsx`, junto con su tipo en `dialog.types.ts`.
  - Si los overlays ya llevan el tema, borrar `StorefrontThemeVars` y su uso en el layout; si algún portal sigue necesitándolo, dejarlo y anotar cuál.
- **Tests:** actualizar `checkout-dialog-flow` y los que dependan del pie viejo.
- **Comprobaciones:** la 1 debe dar vacío (salvo lo permitido en la sección 6); la 5 (`layout="legacy"`) debe dar vacío.
- **Prueba manual (la más delicada):** en escritorio y celular, abrir y cerrar cada overlay con mouse, teclado y Escape; comprobar foco atrapado, scroll bloqueado detrás, que el color de la tienda aparezca dentro del portal y que la confirmación del checkout complete una compra de prueba.
- **Commit sugerido:** `refactor: tienda pública, etapa 5: diálogos, hojas y menús propios; se borra el pie legacy`

### Etapa 6: limpieza y cierre

- **Objetivo:** dejar documentado y verificado todo.
- **Tareas:**
  - Quitar de `refactor-log.md` las excepciones de la tienda (secciones 1, 2 y 5) y pasar la fila de "Lo que viene" al historial (sección 3).
  - Quitar de `form-field.constants.ts` el comentario del radio propio de la tienda.
  - Actualizar `AGENTS.md` (la regla de "no toques la tienda pública") y agregar al catálogo la fila "si necesitás X en la tienda, usá Y".
  - Actualizar este audit (estado: implementado) y la página de Notion.
- **Comprobaciones:** las seis de la sección 8 deben dar vacío. Pegar el resultado en la descripción del PR.
- **Cierre:** abrir el PR a `dev` con la lista de etapas y las pruebas manuales hechas.
- **Commit sugerido:** `refactor: tienda pública, etapa 6: limpieza, documentación y comprobaciones`

### Resumen de comprobaciones por etapa

| Etapa | Qué debe dar vacío |
|---|---|
| 1 | 2 |
| 2 | 2 y 4 |
| 3 | 2, 4 y 6 |
| 4 | 2, 3, 4 y 6; la 1 solo muestra overlays, `Spinner` e íconos |
| 5 | 1, 2, 3, 4, 5 y 6 |
| 6 | 1 a 6 |

## 6. Qué puede seguir importando la tienda de los globales

Solo piezas que no llevan estilo de marca: `formatCurrency`, hooks, utilidades, `Spinner` (si no se le pisa el color) e íconos. Todo lo visual pasa por `components/ui/`.

**Dentro de `components/ui/`**, además de `constants/`, `types/`, utilidades y shadcn/Radix, se aceptan dos excepciones que no pintan con la paleta de la app: `@/i18n/navigation` (el `Link` con prefijo de idioma de `StorefrontLink`) y el `InputField` global de `features/global/components/form` (el cableado de react-hook-form de `StorefrontInputField`). No agregar otras sin anotarlas acá.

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
grep -rnE "from '@/features/(shadcn/components/ui|global/components)/" \
  features/storefront "app/[locale]/s" --include=*.ts --include=*.tsx \
  --exclude-dir=__tests__ | grep -v "^features/storefront/components/ui/"

# 2. components/ui/ no importa del resto de components/ (no debe devolver nada)
grep -rnE "from '@/features/storefront/components/" features/storefront/components/ui \
  | grep -vE "from '@/features/storefront/components/ui"

# 3. Sin copias del color apagado (no debe devolver nada; la única copia está en constants/)
grep -rnE "sfMutedText|MUTED_TEXT|WITHDRAWAL_PAGE_MUTED" \
  features "app/[locale]/s" --include=*.ts --include=*.tsx \
  | grep -v "constants/storefront-ui.constants.ts"

# 4. Sin elementos nativos fuera de ui/ (no debe devolver nada). Un `\b` y no `[ >]`: un `<button`
#    seguido de un salto de línea también cuenta. Los `<input type="hidden">` no son interfaz
#    (guardan un dato en un formulario) y se excluyen.
grep -rnE "<(button|input|select|textarea)\b" features/storefront "app/[locale]/s" \
  --include=*.tsx | grep -v "^features/storefront/components/ui/" | grep -v 'type="hidden"'

# 5. El pie "legacy" ya no existe (etapa 5; no debe devolver nada)
grep -rn 'layout="legacy"\|"legacy" | "actions"' features app --include=*.ts --include=*.tsx

# 6. Nadie importa las rutas viejas de lo que se movió (etapa 3; no debe devolver nada)
grep -rnE "products/components/(product-reviews|product-variant-section|variant-selector)|withdrawal-requests/components/withdrawal-request-(form|confirmation)|withdrawal-requests/constants/withdrawal-page" \
  features app --include=*.ts --include=*.tsx
```

Notas: la 1 usa `^features/storefront/components/ui/` porque `grep -r` imprime la ruta relativa; las páginas de `app/[locale]/s` sí cuentan y no deben importar shadcn ni globales visuales. Si una comprobación da un falso positivo legítimo (por ejemplo `StorefrontMarkdown`, si algún día importa algo del renderer original), anotarlo en la sección 6 en vez de ignorar el resultado.
