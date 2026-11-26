# Componentes propios de la tienda pública (`Storefront*`)

**Fecha:** 2026-11-25 · **Estado:** plan, nada implementado · **Rama de origen:** `feature/public-global-components`

**Cómo se hizo:** grep sobre los 74 `.tsx` de `features/storefront/components` y `app/[locale]/s`, más lectura a mano de los archivos clave (`storefront-input-field`, `storefront-theme-vars`, `dialog.tsx`, `refactor-log.md`). No se leyó cada línea de los 184 archivos del feature. Antes de migrar un archivo, leerlo entero.

## 1. Decisiones tomadas

| Tema | Decisión |
|---|---|
| Estilo | Propio de la tienda. Las primitivas nacen como **wrappers delgados** (misma forma que hoy, pero leyendo `--sf-*`) y el estilo definitivo se retoca después, en un solo lugar |
| Prefijo | `Storefront*` (`StorefrontButton`, `StorefrontCard`...) |
| Código compartido con el admin | **Duplicar.** La tienda tiene su copia; el admin conserva la suya |
| Ramas | Varias, todas descritas en este único archivo (sección 5) |
| Carpeta | `features/storefront/ui/` (confirmada) |
| Color apagado | **60 %** (`color-mix(in srgb, var(--sf-text) 60%, transparent)`), una sola constante en `ui/constants/`. Es el valor de 16 de los 18 lugares; el pie y la página de arrepentimiento (70 %) pasan a 60 %. Contraste de texto negro sobre blanco: ~5,7:1 (pasa AA). Si el estilo final pide más contraste, se cambia en ese único lugar |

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
| `Item` (2 archivos), `Spinner`, `HeroText`, `CancelButton`, `Label`, `Input` | 1–2 c/u | Evaluar caso por caso (ver rama 5) |

## 3. Estructura propuesta

```
features/storefront/ui/
├── constants/storefront-theme.constants.ts   # STOREFRONT_MUTED_TEXT_COLOR, bordes, etc. (una sola copia)
├── types/
├── storefront-text/        # Text, Title (variante muted)
├── storefront-button/
├── storefront-card/
├── storefront-badge/
├── storefront-container/
├── storefront-link/        # enlace de texto + lista
├── storefront-form/        # StorefrontInputField (se mueve acá), Select, Label
├── storefront-dialog/      # Dialog, Sheet, DropDrawer, DropdownMenu, Tooltip
├── storefront-feedback/    # Skeleton, Separator, Spinner
└── index.ts
```

Reglas: imports con `@/`, constantes en `constants/`, tipos en `types/`, funciones y no clases, sin copiar `sfMutedText` en ningún archivo. Cada wrapper delgado envuelve al primitivo de shadcn/Radix (no al global del admin) y fija color, radio y fuente con `--sf-*`. Así dejan de depender de los globales y la excepción desaparece de ellos.

## 4. Qué se mueve, qué se copia y qué se deja

| Pieza | Hoy | Acción |
|---|---|---|
| `StorefrontInputField` | `storefront/components/` | Se mueve a `ui/storefront-form/` |
| `ProductReviews` | `products/components/product-reviews.tsx` (solo la usa la tienda) | **Se mueve** a `storefront/components/` |
| `ProductVariantSection`, `VariantSelector` | `products/components/` (solo los usa la tienda, vía `product-add-to-cart-section`) | **Se mueven.** Ya existe `StorefrontVariantSelector`: revisar si se pueden fusionar |
| `ProductImageGallery` | `products/components/` (la usan la tienda y `admin-detail/product-hero-card`) | **Se duplica** como `StorefrontImageGallery`. El admin conserva la suya |
| `WithdrawalRequestForm`, `WithdrawalRequestConfirmation`, `WITHDRAWAL_PAGE_*` | `withdrawal-requests/` (importan `StorefrontInputField`) | **Se mueven** a `storefront/` (la página `/withdrawal` ya es de la tienda) |
| `MarkdownRenderer` | `legal/components/` (lo usan la tienda y las páginas legales) | Se deja. Se evalúa una prop de tema; no se copia |
| `WhatsAppIcon` | `storefront/components/` (la landing lo importa) | Pasa a `global/components/icons/` |
| `StorefrontPreviewContainer` / `Content` | `storefront/components/preview/` (los usa Apariencia del admin) | Se dejan. Migran a las primitivas junto con el resto |
| `DialogFooter layout="legacy"` | `global/components/dialog/` | **Se borra** al terminar la rama 5 (ya nadie lo usa) |
| `StorefrontThemeVars` | `storefront/components/` | Se evalúa borrarlo si `StorefrontDialog`/`Sheet` llevan el tema solos (rama 5) |

## 5. Ramas (en orden)

Cada rama sale de `dev`, va a su PR y se mergea a mano, como el resto del refactor. Después del merge: bump patch y fila en `refactor-log.md` sección 3.

### Rama 1: `refactor/storefront-ui-foundation`
- Crear `features/storefront/ui/` con `constants/` (un único color apagado al 60 %) y el `index.ts`.
- Primitivas de texto y estructura: `StorefrontText`, `StorefrontTitle` (variante `muted`), `StorefrontContainer`, `StorefrontCard` (reemplaza `Card` y `BaseCard`), `StorefrontBadge`, `StorefrontSeparator`, `StorefrontSkeleton`.
- Sin migrar pantallas todavía, solo tests de cada wrapper.

### Rama 2: `refactor/storefront-ui-controls`
- `StorefrontButton` (con `variant`, `size`, `isLoading`), `StorefrontLink` y `StorefrontList` (ya anotados como pendientes en el refactor-log), `StorefrontInputField` (movido), `StorefrontSelect`, `StorefrontLabel`.
- Reemplaza también los 12 `<button>` y los 3 inputs nativos.

### Rama 3: `refactor/storefront-ui-migrate-pages`
Migrar las pantallas a las primitivas de las ramas 1 y 2, en este orden: (a) `app/[locale]/s/...` (10 páginas), (b) secciones del home (`sections/*`), (c) encabezado, menú del celular, pie, (d) listado y filtros de productos, (e) detalle de producto, (f) pedidos y perfil, (g) checkout y seguimiento. Se borran las 14 copias de `sfMutedText`, `MUTED_TEXT` y `WITHDRAWAL_PAGE_MUTED_COLOR`. Es la rama grande: si hace falta, partirla en 3a–3g con un PR cada una.

### Rama 4: `refactor/storefront-ui-move-shared`
- Mover `ProductReviews`, `ProductVariantSection`, `VariantSelector` y las piezas de arrepentimiento (sección 4); duplicar la galería; mover `WhatsAppIcon`.
- Actualizar imports y los tests que apuntan a las rutas viejas.

### Rama 5: `refactor/storefront-ui-overlays`
- `StorefrontDialog`, `StorefrontSheet`, `StorefrontDropDrawer`, `StorefrontDropdownMenu`, `StorefrontTooltip`, `StorefrontCollapsible`.
- Migrar `checkout-form` (confirmación), `legal-content-dialog`, `cart-drawer`, menú de cuenta, menú del celular, filtros y ordenar.
- Borrar `DialogFooter layout="legacy"` y su rama de código en `dialog.tsx`; evaluar borrar `StorefrontThemeVars`.
- Esta rama es la más riesgosa (foco, scroll, portales): probarla a mano en celular y escritorio.

### Rama 6: `refactor/storefront-ui-cleanup`
- Quitar de `refactor-log.md` las excepciones de la tienda (secciones 1, 2 y 5), de `form-field.constants.ts` el comentario del radio propio, y actualizar `AGENTS.md`.
- Buscar con grep que ningún archivo de `features/storefront` importe ya `@/features/shadcn/components/ui/*` ni `@/features/global/components/*` (salvo los permitidos en la sección 6).

## 6. Qué puede seguir importando la tienda de los globales

Solo piezas que no llevan estilo de marca: `formatCurrency`, hooks, utilidades, `Spinner` (si no se le pisa el color) e íconos. Todo lo visual pasa por `ui/`.

## 7. Riesgos y pendientes

- **Decidido (2026-11-25):** carpeta `features/storefront/ui/` y color apagado al 60 %. El pie y la página de arrepentimiento cambian de 70 % a 60 %: mirarlos a mano en la rama 3.
- **El tema definitivo** lo define otra persona del equipo. Las primitivas deben exponer el tema por constantes y variables, para que el retoque toque un solo lugar.
- **Tests:** `features/storefront/__tests__` tiene 13 archivos (`checkout-dialog-flow`, `buyer-orders-ui`, `checkout-order-summary` y otros) que pueden depender de rutas y componentes. Correr `bun run test storefront` en cada rama.
- **Excepción digital (2026-11-08):** `checkout-form`, `cart-drawer`, `add-to-cart-button`, `order-tracking-client` y `order-downloads-section` tienen cambios funcionales de productos digitales. Migrarlos sin cambiar esa lógica.
- **Panel de Apariencia del admin:** usa `StorefrontPreview*`. Verificarlo a mano después de la rama 3.
- **Mover el nombre `storefront.withdrawal`** en `next-intl`: no hace falta cambiarlo (los mensajes no se mueven).
