# Unificación de las listas de la tienda: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que las 10 listas del admin de tienda compartan marco, barra de herramientas, banner, badges de estado, acciones por fila, paginación y formato de moneda y fecha.

**Architecture:** Piezas globales nuevas en `features/global/` (`ListPageLayout`, `ListToolbar`, `ListBanner`, `StatusBadge`, `RowActions`, `ListFooter`, `ExportCsvButton`, formateadores y utilidades de paginación de servidor) y después se migra cada ruta, conservando sus columnas y celdas. Una sola rama, un commit por tarea.

**Tech Stack:** Next.js 16 (App Router), React, TypeScript estricto, Tailwind v4, next-intl, nuqs, Bun test con Testing Library, Prisma 7.2.0 (congelado).

**Spec:** `agent-os/specs/2026-11-28-list-pages-unification/design.md`

## Global Constraints

- Antes de escribir código de Next, leer la guía que corresponda en `node_modules/next/dist/docs/` (esta versión rompe convenciones conocidas).
- Rama única `refactor/list-pages-unification` desde `dev`. Commits con prefijo `refactor`, `feature` o `fix`, nunca `chore`. Cada commit termina con `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Imports siempre con `@/`, nunca relativos. Tipos en `types/`, constantes en `constants/`, funciones y no clases. Archivos en kebab-case (`.service.ts`, `.data.ts`, `.action.ts`).
- **Un componente por archivo**, en su propia carpeta (`features/global/components/<nombre>/<nombre>.tsx`), como `active-filters-badge` o `search-field`. Un subcomponente auxiliar también va en su propio archivo; nada de varios componentes en un mismo `.tsx`.
- **Tipos e interfaces siempre en archivos aparte**: props, resultados y specs van en `features/<feature>/types/<nombre>.types.ts` (en global, `features/global/types/<nombre>.types.ts`), nunca declarados dentro del componente, de un util, una action ni un data. Un archivo de tipos por componente o concepto, como `badge.types.ts` o `active-filters-badge.types.ts`. Las constantes (mapas de tonos, umbrales como los 3 días, tamaños) van en `features/<feature>/constants/<nombre>.constants.ts`.
- Un `index.ts` de barrel solo si la carpeta ya lo tiene (como `pagination/index.ts`); no se crean barrels nuevos por costumbre.
- Textos de UI solo por i18n: toda clave nueva va en `messages/es.json` y `messages/en.json` (hay un test de paridad).
- CSS propio mínimo: usar variantes y tamaños de los globales (`Button`, `Badge`, `ToggleGroup size="field"`); `className` solo para layout. No tocar paleta ni tokens.
- Tests: se corren con `bun run test <filtro>`, nunca con `bun test`. No se mockea `next-intl`, `nuqs` ni `@/i18n/navigation`; se usa `__tests__/helpers/render-with-intl.tsx`.
- No actualizar Prisma ni sus paquetes. Si una tarea parece necesitarlo, parar y avisar.
- Tamaños de página: `PAGE_SIZE_OPTIONS = ["10","25","50","100"]`, por defecto `10`.
- Moneda `$ 1.234,56` (espacio fino U+202F tras el símbolo, mono con `tabular-nums`, a la derecha); fechas `dd/MM/yyyy HH:mm` en 24 h y zona `DEFAULT_TIME_ZONE` de `features/global/constants/time-zone.constants.ts`.
- Orden de acciones por fila: ver, editar, copiar, duplicar, acciones propias, y `DropDrawer` con lo destructivo al final. Toda acción lleva tooltip y `aria-label`. Una acción que no aplica al estado se muestra deshabilitada con tooltip del motivo; las de permisos se siguen ocultando.
- No se borra ninguna acción existente de ninguna fila ni de ningún slot.
- **Un solo estilo para todos los botones de fila** (acciones, ver detalle, expandir, copiar): `variant="outline"` y `size="icon-xs"`, siempre. Las constantes `ROW_ACTION_BUTTON_VARIANT` y `ROW_ACTION_BUTTON_SIZE` de `features/global/constants/row-actions.constants.ts` son la única fuente: ninguna fila escribe `ghost`, `default` ni `icon-sm` a mano. Hoy `ExpandToggleButton` sin `size` cae en `icon-sm` (es el expandir más grande de `products/expiry`) y varias filas usan `ghost` (empleados, invitaciones, cajas, turnos, lotes).

## Ajustes respecto del diseño (decisiones de este plan)

- **Paginación de Cajas y Vencimientos (decidido: todo en servidor):** las tres listas pasan a leer `page` y `pageSize` de la URL y el servidor devuelve solo la página. Los filtros y el orden de Cajas y de los productos con seguimiento, que hoy se aplican en el cliente, se mueven al servidor. Aclaración: el estado `PLAN_BLOCKED` de una caja y los filtros derivados dependen del conjunto completo, así que el servidor sigue leyendo todas las cajas (o todos los productos con seguimiento) de la tienda, aplica filtro, orden y recorte, y manda al cliente solo la página. Los productos sin seguimiento sí paginan en la consulta (`skip`/`take`).
- **Banner de `operations/cash-registers`:** no se agrega, porque esa pantalla ya muestra las tarjetas de turnos abiertos más de 24 h y de conflictos.
- **Banner de sucursales:** solo "sucursal sin horario" (`openingHours` nulo). No existe relación sucursal-empleado en el schema, por eso se descarta "sin empleados".
- **Banner de productos:** solo "productos sin stock". "Sin precio" se descarta porque el precio es obligatorio.
- **Badges de actividad del historial** (`activity-log-card-row`) son categorías, no estados: se quedan como `Badge`.

## Review Focus

- Un enlace viejo con `pageSize=5` o `25` (valores que dejan de ser opciones) debe mostrar ese tamaño en el selector, no vacío. Test en la Tarea 1.
- Una URL con `page=9` cuando solo hay 3 páginas, o tras borrar el último ítem de la última página, debe caer en la última página. Test en la Tarea 7.
- Una lista filtrada a cero resultados no muestra footer, pero sí conserva el banner y la barra. Test en la Tarea 6.
- Importes negativos, cero o nulos (`-$ 5,00`, `$ 0,00`, `—`) y una fecha cerca de medianoche UTC (muestra el día de Argentina). Test en la Tarea 2.
- Un CSV con comas, comillas, saltos de línea y celdas que empiezan con `=`, `+`, `-` o `@` (inyección de fórmulas en Excel). Test en la Tarea 9.

---

## Fase A: piezas globales

### Task 1: Tamaños de página unificados

**Files:**
- Modify: `features/global/constants/pagination.constants.ts`, `features/global/components/pagination/list-pagination.tsx`
- Modify (valores por defecto a 10): `features/products/constants/product-pagination.constants.ts`, `features/sales/constants/order-list.constants.ts`, `features/auth/constants/my-orders.constants.ts`, `features/cash-registers/constants/cash-registers.constants.ts` (`CASH_SHIFT_HISTORY_PAGE_SIZE`), `features/withdrawal-requests/constants/withdrawal-admin.constants.ts` (`WITHDRAWAL_LIST_PAGE_SIZE`), `features/product-expiry/constants/defaults.ts` (`BATCH_PAGE_SIZE`, `BATCH_ADJUSTMENT_PAGE_SIZE`)
- Test: `__tests__/features/global/components/pagination/list-pagination.test.tsx`, `__tests__/features/global/pagination-constants.test.ts`

**Interfaces:**
- Produces: `PAGE_SIZE_OPTIONS: readonly ["10","25","50","100"]` y `DEFAULT_PAGE_SIZE = 10` (ambos en `pagination.constants.ts`, exportados por el barrel `@/features/global/constants`).

- [ ] **Step 1: Write the failing tests**
  - `pagination-constants.test.ts`: `it('every list default page size is one of PAGE_SIZE_OPTIONS')` recorre `PRODUCT_DEFAULT_PAGE_SIZE`, `ORDER_DEFAULT_PAGE_SIZE`, `BRANCH_DEFAULT_PAGE_SIZE`, `EMPLOYEE_DEFAULT_PAGE_SIZE`, `CASH_SHIFT_HISTORY_PAGE_SIZE`, `BATCH_PAGE_SIZE`, `BATCH_ADJUSTMENT_PAGE_SIZE`, `SALE_EVENT_DEFAULT_PAGE_SIZE`, `WITHDRAWAL_LIST_PAGE_SIZE`, `MY_ORDERS_DEFAULT_PAGE_SIZE`, `BILLING_DEFAULT_PAGE_SIZE` y espera `PAGE_SIZE_OPTIONS` `toContain(String(value))`.
  - `list-pagination.test.tsx`: `it('shows a page size that is not an option, e.g. an old ?pageSize=5 link')` renderiza con `pageSize={5}` y espera que el selector muestre `5` (`getByRole('combobox')` con texto `5`).
- [ ] **Step 2: Run to verify they fail**: `bun run test pagination` → FAIL (el 5 y el 25 no son opciones; `ListPagination` no lo muestra).
- [ ] **Step 3: Implement.** Cambiar `PAGE_SIZE_OPTIONS` y agregar `DEFAULT_PAGE_SIZE`. En `ListPagination`, las opciones del `Select` son `PAGE_SIZE_OPTIONS` más `pageSize` si no está incluido, ordenadas de menor a mayor. Poner en 10 los valores por defecto listados. `PRODUCT_PAGE_SIZE_OPTIONS` (`product-pagination.constants.ts`) pasa a derivarse de `PAGE_SIZE_OPTIONS` (números). Revisar `features/activity-log/utils/params.ts` y los parsers de las otras listas: ningún parser debe rechazar un `pageSize` válido de la nueva lista.
- [ ] **Step 4: Run to verify they pass**: `bun run test pagination` → PASS.
- [ ] **Step 5: Commit** `refactor: page sizes 10/25/50/100 with default 10 across lists`.

### Task 2: Formateadores de moneda y fecha

**Files:**
- Create: `features/global/utils/format-money.ts`, `features/global/utils/format-display-date.ts`, `features/global/components/money/money.tsx`, `features/global/types/money.types.ts` (props de `Money`)
- Modify: `features/global/utils/index.ts` (exportar los tres formateadores)
- Test: `__tests__/features/global/format-money-and-date.test.ts`, `__tests__/features/global/components/money.test.tsx`

**Interfaces:**
- Produces:
  - `formatMoney(amount: number | null | undefined, currency?: string): string` → `"$ 1.234,56"`; `null`/`undefined` → `"—"`; negativo → `"-$ 5,00"`.
  - `formatDisplayDate(date: Date | string, timeZone?: string): string` → `"28/11/2026"`.
  - `formatDisplayDateTime(date: Date | string, timeZone?: string): string` → `"28/11/2026 22:30"` (24 h).
  - `<Money amount={number | null | undefined} tone?: ... />` renderiza el texto de `formatMoney` con `Text` mono y `tabular-nums`, alineado a la derecha.

- [ ] **Step 1: Write the failing tests**: `formatMoney(1234.5) === '$ 1.234,50'`; `formatMoney(-5) === '-$ 5,00'`; `formatMoney(0) === '$ 0,00'`; `formatMoney(null) === '—'`; `formatDisplayDateTime(new Date('2026-11-29T01:30:00Z')) === '28/11/2026 22:30'`; `formatDisplayDate('2026-11-29T01:30:00Z') === '28/11/2026'`. `money.test.tsx`: `<Money amount={1234.5} />` muestra `$ 1.234,50` y tiene la clase `tabular-nums`.
- [ ] **Step 2: Run to verify they fail**: `bun run test format-money` → FAIL.
- [ ] **Step 3: Implement** con `Intl.NumberFormat('es-AR', { style: 'currency', currency })` y `formatToParts` (reemplazar el espacio por ` `); fechas con `Intl.DateTimeFormat('es-AR', { timeZone, hour12: false, ... })` armando las partes a mano para forzar `dd/MM/yyyy HH:mm`. El resto de funciones de `format-currency.ts` queda como está.
- [ ] **Step 4: Run to verify they pass**: `bun run test format-money` → PASS.
- [ ] **Step 5: Commit** `feature: formatMoney, formatDisplayDate and Money component`.

### Task 3: StatusBadge

**Files:**
- Create: `features/global/components/status-badge/status-badge.tsx`, `features/global/types/status-badge.types.ts`, `features/global/constants/status-badge.constants.ts`
- Test: `__tests__/features/global/components/status-badge.test.tsx`

**Interfaces:**
- Produces: `type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'muted'`; `STATUS_TONE_BADGE_VARIANT: Record<StatusTone, 'success' | 'warning' | 'danger' | 'info' | 'muted'>`; `StatusBadge({ tone, children, size?, tooltip? })`, que renderiza el `Badge` global con la variante de la tabla.

- [ ] **Step 1: Write the failing test**: para cada tono, `render(<StatusBadge tone={tone}>X</StatusBadge>)` contiene un elemento con el texto `X` y las clases de `badgeVariants({ variant: STATUS_TONE_BADGE_VARIANT[tone] })`.
- [ ] **Step 2: Run to verify it fails**: `bun run test status-badge` → FAIL.
- [ ] **Step 3: Implement** el componente sobre `Badge`, con `size="sm"` por defecto.
- [ ] **Step 4: Run to verify it passes**: `bun run test status-badge` → PASS.
- [ ] **Step 5: Commit** `feature: StatusBadge with semantic tones`.

### Task 4: ListBanner

**Files:**
- Create: `features/global/components/list-banner/list-banner.tsx`, `features/global/types/list-banner.types.ts`
- Test: `__tests__/features/global/components/list-banner.test.tsx`

**Interfaces:**
- Produces: `ListBanner({ variant, icon?, title?, children, action?, onDismiss? })` con `variant: 'info' | 'warning' | 'success' | 'destructive'` y `action?: { label: string; href?: string; onClick?: () => void }`. Se apoya en `BaseSurface` (`role="status"`, o `role="alert"` en `destructive`).

- [ ] **Step 1: Write the failing tests**: muestra título y texto; con `action.href` renderiza un link con el `label`; con `action.onClick` llama al handler al hacer clic; `variant="destructive"` usa `role="alert"` y las demás `role="status"`; sin `onDismiss` no hay botón de cerrar.
- [ ] **Step 2: Run to verify they fail**: `bun run test list-banner` → FAIL.
- [ ] **Step 3: Implement** con `BaseSurface variant=... padding="sm" rounded="sm"`, el ícono, `Text` con el `tone` que corresponde y la acción como `Button variant="link" size="xs"` (o `asChild` con `Link`).
- [ ] **Step 4: Run to verify they pass**: `bun run test list-banner` → PASS.
- [ ] **Step 5: Commit** `feature: ListBanner global component`.

### Task 5: RowActions

**Files:**
- Create: `features/global/components/row-actions/row-actions.tsx`, `features/global/types/row-actions.types.ts`, `features/global/constants/row-actions.constants.ts` (`ROW_ACTION_BUTTON_VARIANT = 'outline'`, `ROW_ACTION_BUTTON_SIZE = 'icon-xs'`; las usan `RowActions` y todas las filas para `ViewDetailsButton` y `ExpandToggleButton`)
- Test: `__tests__/features/global/components/row-actions.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  interface RowActionItem {
    key: string; label: string; icon: ReactNode
    kind?: 'view' | 'edit' | 'copy' | 'duplicate' | 'custom'   // default 'custom'
    onSelect?: () => void; href?: string
    destructive?: boolean; disabled?: boolean; disabledReason?: string
    shortcut?: string; hidden?: boolean
  }
  RowActions({ actions, menuTitle, menuDescription, isSelected? }): JSX
  ```
  Orden: `view`, `edit`, `copy`, `duplicate`, `custom` (en el orden recibido). En escritorio las no destructivas son `Button` con `ROW_ACTION_BUTTON_VARIANT` y `ROW_ACTION_BUTTON_SIZE` (outline, `icon-xs`) con tooltip y `aria-label`; las destructivas van dentro de un `DropDrawer` (botón "más acciones"). En celular todo va dentro del `DropDrawer`. `hidden` no se dibuja; `disabled` se dibuja deshabilitada y el tooltip muestra `disabledReason`. Si hay `shortcut`, se envuelve con `WithShortcut` y, con `isSelected`, se muestra el `ShortcutBadge`, igual que las filas de hoy.

- [ ] **Step 1: Write the failing tests**: (a) con acciones dadas en desorden (`custom`, `edit`, `view`) el DOM las muestra como ver, editar, custom; (b) una acción `destructive` no aparece como botón suelto sino dentro del menú; (c) una `disabled` con `disabledReason` está `disabled` y su tooltip tiene ese texto; (d) una `hidden` no está en el DOM; (e) todo botón tiene `aria-label`; (f) todo botón de `RowActions`, incluido el del menú "más acciones", tiene las clases de `variant="outline"` y `size="icon-xs"` (no `ghost`).
- [ ] **Step 2: Run to verify they fail**: `bun run test row-actions` → FAIL.
- [ ] **Step 3: Implement.** `view` con `href` reutiliza `ViewDetailsButton`; `copy` reutiliza `CopyButton`. Mirar `branch-card-row.tsx` y `product-card-row.tsx` para conservar el comportamiento del menú de celular y de los atajos antes de reemplazarlos.
- [ ] **Step 4: Run to verify they pass**: `bun run test row-actions` → PASS.
- [ ] **Step 5: Commit** `feature: RowActions with common order and destructive menu`.

### Task 6: ListToolbar, ListPageLayout y ListFooter

**Files:**
- Create: `features/global/components/list-toolbar/list-toolbar.tsx`, `features/global/components/list-page-layout/list-page-layout.tsx`, `features/global/components/list-footer/list-footer.tsx` (su prop es el `ListPaginationProps` existente, sin tipo nuevo), `features/global/types/list-toolbar.types.ts`, `features/global/types/list-page-layout.types.ts`
- Test: `__tests__/features/global/components/list-page-layout.test.tsx`

**Interfaces:**
- Consumes: `ListPagination` y `ListPaginationProps` (existentes), `ActiveFiltersBadge`.
- Produces:
  - `ListToolbar({ search, filters, activeFilters, trailing, primaryAction })`, todos `ReactNode` opcionales. Orden fijo: búsqueda, filtros, badge de filtros activos (se ubica solo a la derecha), `trailing` (segmented control o botones extra), `primaryAction` al final.
  - `ListFooter(props: ListPaginationProps)`: no dibuja nada si `totalItems === 0` y no está cargando.
  - `ListPageLayout({ banner, toolbar, children, footer })`: `ContainerInner` en columna con `grow`; `children` ocupa el alto sobrante y `footer` queda siempre al final.

- [ ] **Step 1: Write the failing tests**: (a) el DOM sigue el orden búsqueda → filtros → trailing → acción principal; (b) con `footer` y poco contenido, el footer es el último hijo del layout; (c) `ListFooter` con `totalItems={0}` y `isLoading={false}` no renderiza nada, y con `isLoading` renderiza la estructura con guiones; (d) con lista vacía el `banner` y el `toolbar` siguen presentes.
- [ ] **Step 2: Run to verify they fail**: `bun run test list-page-layout` → FAIL.
- [ ] **Step 3: Implement.** El layout reemplaza el `ContainerInner className="grow flex flex-col gap-4"` que hoy repite cada `page.tsx`.
- [ ] **Step 4: Run to verify they pass**: `bun run test list-page-layout` → PASS.
- [ ] **Step 5: Commit** `feature: ListToolbar, ListPageLayout and ListFooter`.

### Task 7: Utilidades de paginación de servidor

**Files:**
- Create: `features/global/utils/parse-list-pagination.ts`, `features/global/utils/paginate.ts`
- Modify: `features/global/types/pagination.ts` (suma `ParsedListPagination = { page: number; pageSize: number }` y `PaginatedResult<T> = { items: T[]; total: number; page: number }`, que usan las dos funciones)
- Test: `__tests__/features/global/list-pagination-utils.test.ts`

**Interfaces:**
- Produces:
  - `parseListPagination(searchParams: Record<string, string | string[] | undefined>, defaultPageSize?: number): { page: number; pageSize: number }`: `page` entero mayor o igual a 1 (si no, 1); `pageSize` solo si está en `PAGE_SIZE_OPTIONS`, si no `defaultPageSize ?? DEFAULT_PAGE_SIZE`.
  - `paginate<T>(items: T[], page: number, pageSize: number): { items: T[]; total: number; page: number }`: devuelve el recorte de la página pedida; si `page` supera la última, devuelve la última (`page` en el resultado es la efectiva); lista vacía → `{ items: [], total: 0, page: 1 }`.

- [ ] **Step 1: Write the failing tests**: `parseListPagination({ page: '3', pageSize: '25' })` → `{ page: 3, pageSize: 25 }`; `{ page: '0' }`, `{ page: 'x' }` y `{ page: '-2' }` → `page: 1`; `{ pageSize: '5' }` (ya no es opción) → `pageSize: 10`; `paginate` de 25 ítems con `page=2, pageSize=10` → los ítems 11 a 20 y `total: 25`; `paginate` de 25 ítems con `page=9` → `page: 3` y los ítems 21 a 25; lista vacía → `{ items: [], total: 0, page: 1 }`.
- [ ] **Step 2: Run to verify they fail**: `bun run test list-pagination-utils` → FAIL.
- [ ] **Step 3: Implement** ambas funciones (puras, sin dependencias de Next).
- [ ] **Step 4: Run to verify they pass**: `bun run test list-pagination-utils` → PASS.
- [ ] **Step 5: Commit** `feature: server-side list pagination utils`.

### Task 8: Título y breadcrumb coherentes con la ruta

**Files:**
- Modify: `features/stores/hooks/use-store-page-header-data.ts`, `messages/es.json`, `messages/en.json` (clave nueva `store.storePageHeader.expiryReports`: es "Reportes de lotes", en "Batch reports")
- Test: `__tests__/features/stores/use-store-page-header-data.test.tsx`

**Interfaces:**
- Produces: para `/stores/{subdomain}/products/expiry/reports` el hook devuelve `title` = `expiryReports` y los breadcrumbs: Tiendas › subdominio › Productos › Vencimientos (con `href` a `products/expiry`) › Reportes de lotes (último, sin `href`).

- [ ] **Step 1: Write the failing test**: con `PathnameContext.Provider value="/es/stores/demo/products/expiry/reports"` (como hace `render-with-intl.tsx`), el hook devuelve `title === 'Reportes de lotes'` y el último breadcrumb tiene ese `label`; con `/products/expiry` devuelve `title` de Vencimientos (hoy "Batches" en inglés, por clave `expiry`).
- [ ] **Step 2: Run to verify it fails**: `bun run test use-store-page-header-data` → FAIL (hoy muestra el título de `expiry`).
- [ ] **Step 3: Implement** el caso `segments[1] === 'expiry' && segments[2] === 'reports'` en la rama de subpáginas de productos. Revisar que el `generateMetadata` de cada una de las 10 rutas use la misma clave que su título (si alguna no, alinearla).
- [ ] **Step 4: Run to verify it passes**: `bun run test use-store-page-header-data messages-parity` → PASS.
- [ ] **Step 5: Commit** `fix: header title and breadcrumb for expiry reports`.

### Task 9: buildCsv y ExportCsvButton

**Files:**
- Create: `features/global/utils/build-csv.ts`, `features/global/components/export-csv-button/export-csv-button.tsx`, `features/global/types/export-csv-button.types.ts` (props del botón y `ExportCsvResult = { filename: string; csv: string } | { error: string }`, que también usan las actions de exportar), `features/global/constants/export.constants.ts` (`EXPORT_MAX_ROWS = 5000`, `EXPORT_PAGE_SIZE = 100`)
- Test: `__tests__/features/global/build-csv.test.ts`, `__tests__/features/global/components/export-csv-button.test.tsx`

**Interfaces:**
- Produces: `buildCsv(header: string[], rows: string[][]): string` (BOM UTF-8 al inicio, separador coma, fin de línea `\r\n`; escapa comillas, comas y saltos; antepone `'` a toda celda que empiece con `=`, `+`, `-` o `@`). `ExportCsvButton({ label, onExport })` con `onExport: () => Promise<{ filename: string; csv: string } | { error: string }>`; descarga con un `Blob`, muestra `Spinner` mientras corre y `toast.error` si vuelve `error`. Es un `Button variant="outline" size="field"` con ícono de descarga.

- [ ] **Step 1: Write the failing tests**: `buildCsv(['a'], [['x,y'], ['say "hi"'], ['l1\nl2'], ['=SUM(A1)']])` produce `"x,y"`, `"say ""hi"""`, `"l1\nl2"` entre comillas y `'=SUM(A1)`; empieza con `﻿`. Botón: al hacer clic llama a `onExport`; con `{ error }` no descarga.
- [ ] **Step 2: Run to verify they fail**: `bun run test build-csv export-csv-button` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run to verify they pass**: `bun run test build-csv export-csv-button` → PASS.
- [ ] **Step 5: Commit** `feature: buildCsv and ExportCsvButton`.

---

## Fase B: migración de rutas

Cada tarea de esta fase usa los globales de la Fase A, **conserva todas las acciones y controles existentes** (ver tablas del diseño), reemplaza los formatos locales por `formatMoney`, `formatDisplayDate` y `formatDisplayDateTime`, pasa los estados a `StatusBadge` con un mapa estado → tono en `constants/` de su feature, y actualiza el skeleton de la lista para que tenga la misma barra y footer (regla del refactor-log). Cada tarea termina con `bun run test <feature>`, `bun lint` y `bun typecheck` en verde, y un commit `refactor: <ruta> on shared list components`.

Regla de botones en esta fase: en cada fila migrada, `ViewDetailsButton` y `ExpandToggleButton` reciben `variant={ROW_ACTION_BUTTON_VARIANT}` y `size={ROW_ACTION_BUTTON_SIZE}`; los demás botones de fila salen de `RowActions`. Si una fila tiene un botón propio fuera de `RowActions` (por ejemplo un `Button` de "Reportar" con texto), no es un botón de ícono y queda como está. El expandir de `products/expiry` (`expiry-tracked-section.tsx`) deja de usar `icon-sm`.

Reglas de archivos en esta fase: cada `build*Banner`, parser de parámetros y action de exportar va en su propio archivo; los tipos que declaran (entradas, resultados, `CashRegisterListFilters` y similares) se agregan al archivo `types/*.types.ts` de la feature, no al util; los umbrales (3 días, 24 h) y los mapas estado → tono van en `constants/`. `ListBannerSpec` se define una sola vez en `features/global/types/list-banner.types.ts` (Tarea 4) y las features lo importan.

Mapa de tonos común: activo, completado, gratis, aprobado → `success`; pendiente → `warning`; vencido, rechazado, retirado, error → `danger`; en revisión, informativo → `info`; inactivo, cancelado → `muted`.

### Task 10: `operations/branches`

**Files:** Modify `app/[locale]/(private)/stores/[subdomain]/operations/branches/(list)/page.tsx`, `features/stores/components/branch-filters.tsx`, `branch-list-container.tsx`, `branch-card-row.tsx`, `branch-list-skeleton.tsx`. Create `features/stores/data/count-branches-without-opening-hours.data.ts`, `features/stores/utils/build-branches-banner.ts`. Test `__tests__/features/stores/branches-list.test.tsx`.

**Interfaces:**
- Produces: `countBranchesWithoutOpeningHoursData(storeId: string): Promise<number>` (sucursales con `deletedAt` nulo y `openingHours` nulo); `buildBranchesBanner(count: number): ListBannerSpec | null` (devuelve `warning` con acción hacia la sucursal si `count > 0`).

- [ ] **Step 1: Write the failing tests**: `buildBranchesBanner(0) === null`; `buildBranchesBanner(2)` tiene `variant: 'warning'`. Fila: las acciones en el DOM son (en orden) ver detalle, editar, transferir stock, marcar como principal, y "eliminar" dentro del menú; expandir sigue funcionando.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Implement.** Barra con `ListToolbar` (`AddBranchButtonGate` como `primaryAction`); fila con `RowActions` (editar con atajo `E`, "transferir" y "marcar como principal" como `custom`, "eliminar" `destructive` con atajo `⌫` si hoy lo tiene); pie con `ListFooter`.
- [ ] **Step 4: Run to verify they pass** → PASS.
- [ ] **Step 5: Commit.**

### Task 11: `operations/employees`

**Files:** Modify `features/employees/components/employees-page-content.tsx`, `employees-table.tsx`, `employee-card-row.tsx`, `employee-row-actions.tsx`, `invitation-card-row.tsx`, `invitation-row-actions.tsx`, `employees-list-skeleton.tsx`. Create `features/employees/utils/build-employees-banner.ts`. Test `__tests__/features/employees/employees-list.test.tsx`.

**Interfaces:**
- Produces: `buildEmployeesBanner(invitations: { expiresAt: Date }[], now?: Date): ListBannerSpec | null` (`info` si alguna invitación vence en los próximos 3 días y no venció).

- [ ] **Step 1: Write the failing tests**: banner nulo sin invitaciones por vencer; `info` con una que vence en 2 días; no cuenta una ya vencida. Estados: empleado inactivo usa `StatusBadge tone="muted"` y activo `success`; invitación pendiente `warning`. Acciones: empleado propio muestra "salir"; otro muestra editar y quitar (quitar en el menú); invitación muestra reenviar y cancelar (cancelar en el menú).
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Implement** con `InviteEmployeeButtonGate` como `primaryAction`. Las fechas de envío y vencimiento pasan a `formatDisplayDate`. Sumar "ver detalle" solo si ya existe la ruta de detalle del empleado (si no existe, no se agrega).
- [ ] **Step 4: Run to verify they pass** → PASS.
- [ ] **Step 5: Commit.**

### Task 12: `operations/cash-registers` (filtros y paginación en servidor)

**Files:** Modify `app/[locale]/(private)/stores/[subdomain]/operations/cash-registers/page.tsx`, `features/cash-registers/types/cash-registers.types.ts` (`CashRegistersPageProps` suma `searchParams`; `CashRegistersScreenData` pasa a llevar `registers` de la página más `total`, `page`, `pageSize`; `CashRegisterSummaryRow` suma `lastShiftOpenedAt: Date | null`), `features/cash-registers/data/list-store-cash-registers.data.ts` (calcula `lastShiftOpenedAt` con un `prisma.cashShift.groupBy({ by: ['registerId'], where: { registerId: { in: ids } }, _max: { openedAt: true } })`, una sola consulta para todas las cajas), `features/cash-registers/data/get-cash-registers-screen.data.ts`, `features/cash-registers/components/admin/cash-registers-page-content.tsx`, `cash-registers-filters.tsx`, `cash-register-row.tsx`, `cash-registers-list-skeleton.tsx`. Create `features/cash-registers/utils/parse-cash-register-list-params.ts`. Test `__tests__/features/cash-registers/cash-registers-list.test.tsx`, `__tests__/features/cash-registers/get-cash-registers-screen-paging.test.ts`.

**Interfaces:**
- Consumes: `parseListPagination`, `paginate`, `filterCashRegisters` (que pasa a usarse solo en el servidor), `ListFooter`, `RowActions`, `formatMoney`.
- Produces:
  - `parseCashRegisterListParams(searchParams): CashRegisterListFilters & { page: number; pageSize: number }`.
  - `getCashRegistersScreenData(storeId: string, viewerIsSupervisor: boolean, query: CashRegisterListFilters & { page: number; pageSize: number }): Promise<CashRegistersScreenData>` donde `registers` es solo la página y se suman `total: number`, `page: number`, `pageSize: number`. Arma todas las filas como hoy (incluido `PLAN_BLOCKED` y el nombre del cajero), aplica `filterCashRegisters` y `paginate`.

- [ ] **Step 1: Write the failing tests**: con 12 cajas y `pageSize: 10`, la página 1 trae 10 filas y `total: 12`; la página 2 trae 2; `status: 'PLAN_BLOCKED'` filtra antes de paginar (el `total` es el de las filtradas); `page: 9` devuelve la última. UI: el footer muestra "12 ítems"; cambiar un filtro actualiza la URL con `page` en 1 y `shallow: false`. Acciones de una fila: ver turno, cerrar turno (si hay turno abierto), retirar, aportar, asignar pago a proveedor, renombrar y "archivar" dentro del menú (destructivo). El importe de última caja cerrada usa `$ 1.234,56`. Línea bajo el nombre de la caja: una caja libre o bloqueada por plan con `lastShiftOpenedAt = null` muestra `Sin turnos todavía`; con una fecha muestra `Última apertura: 28/11/2026 22:30` (`formatDisplayDateTime`); una caja en uso conserva su línea de hoy (`Abierta desde ... · cajero`) y no muestra la nueva. Datos: `listStoreCashRegistersData` devuelve el máximo de `openedAt` de todos sus turnos (abiertos o cerrados) por caja, y `null` si no tuvo ninguno (test con una caja sin turnos y otra con dos).
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Implement.** Los filtros del componente escriben a la URL con `useQueryStates(..., { shallow: false })` y ya no filtran en el cliente. Botón "crear caja" (`actions.create`) como `primaryAction`, junto al badge de modo de caja. Los textos nuevos van en `store.cashRegisters.row.lastOpening` (con `{date}`) y `store.cashRegisters.row.neverOpened` en `es.json` y `en.json`. La línea va dentro del `description` del `BaseCardHeader`, en el estilo de las otras líneas secundarias (`text-xs text-muted-foreground`). La tabla de pagos pendientes de proveedor muestra los de las cajas de la página. Las tarjetas de turnos vencidos y conflictos no cambian (no hay banner nuevo).
- [ ] **Step 4: Run to verify they pass** → PASS.
- [ ] **Step 5: Commit.**

### Task 13: `operations/cash-shifts` (exportar, expandir, banner)

**Files:** Modify `features/cash-registers/components/admin/cash-shifts-history.tsx`, `cash-shift-history-row.tsx`, `cash-shifts-history-skeleton.tsx`, `app/[locale]/(private)/stores/[subdomain]/operations/cash-shifts/page.tsx`. Create `features/cash-registers/actions/export-cash-shifts-csv.action.ts`, `features/cash-registers/utils/build-cash-shifts-banner.ts`. Test `__tests__/features/cash-registers/cash-shifts-history.test.tsx`, `__tests__/features/cash-registers/export-cash-shifts-csv.test.ts`.

**Interfaces:**
- Produces: `exportCashShiftsCsvAction(storeId: string, filters: CashShiftHistoryFilters): Promise<{ filename: string; csv: string } | { error: string }>` (mismos permisos y filtros que `listCashShiftsAction`; pide páginas de `EXPORT_PAGE_SIZE` hasta `EXPORT_MAX_ROWS`; importes como número con punto decimal y dos decimales; fechas con `formatDisplayDateTime`); `buildCashShiftsBanner(conflictCount: number, cashRegistersHref: string): ListBannerSpec | null` (`warning` con acción hacia `operations/cash-registers` si hay turnos en conflicto, usando `listUnclosedConflictCashShiftsData(storeId)` desde el `page.tsx`).

- [ ] **Step 1: Write the failing tests**: banner nulo con 0 conflictos y `warning` con 3. La acción de exportación rechaza a quien no es supervisor (`{ error }`) y devuelve un CSV con la fila de encabezado más una fila por turno. La fila tiene `ExpandToggleButton` y al expandir muestra apertura, esperado, contado y diferencia con `formatMoney`; los badges de conflicto, corregido y cierre automático usan `StatusBadge` (`warning`, `info`, `muted`).
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Implement.** `ExportCsvButton` va en `trailing` de la barra. Leer `CashShiftHistoryRow` para elegir los campos del expandido.
- [ ] **Step 4: Run to verify they pass** → PASS.
- [ ] **Step 5: Commit.**

### Task 14: `products`

**Files:** Modify `features/products/components/product-filters.tsx`, `product-list-container.tsx`, `product-card-row.tsx`, `product-pagination.tsx`, `product-list-skeleton.tsx`, `app/[locale]/(private)/stores/[subdomain]/products/(list)/page.tsx`. Create `features/products/data/count-out-of-stock-products.data.ts`, `features/products/utils/build-products-banner.ts`. Test `__tests__/features/products/products-list.test.tsx`.

**Interfaces:**
- Produces: `countOutOfStockProductsData(storeId: string): Promise<number>` (productos activos, no archivados, con todas sus variantes de stock limitado en cero en todas las sucursales; leer `VariantInventory` en el schema); `buildProductsBanner(count: number): ListBannerSpec | null` (`warning`).

- [ ] **Step 1: Write the failing tests**: banner nulo con 0 y `warning` con 4. La fila muestra, en orden, copiar SKU, ver, editar, duplicar, transferir stock y "eliminar" en el menú con atajo `⌫`; expandir muestra las variantes.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Implement** con `AddProductButtonGate` como `primaryAction` y `product-pagination.tsx` reemplazado por `ListFooter` (borrar el archivo si nadie más lo importa).
- [ ] **Step 4: Run to verify they pass** → PASS.
- [ ] **Step 5: Commit.**

### Task 15: `products/expiry` (filtros y paginación en servidor)

**Files:** Modify `app/[locale]/(private)/stores/[subdomain]/products/expiry/page.tsx`, `features/product-expiry/actions/get-tracked-expiry-products.action.ts`, `features/product-expiry/services/get-products-with-expiry-tracking.service.ts`, `features/product-expiry/actions/get-untracked-expiry-products.action.ts` (y su servicio y `.data.ts`), `features/product-expiry/components/expiry-list-switcher.tsx`, `expiry-tracked-section.tsx`, `expiry-untracked-panel.tsx`, `expiry-untracked-fetcher.tsx`, `expiry-untracked-row.tsx`, `expiry-pending-reports-notice.tsx`, `batch-row-actions.tsx`, `batch-table.tsx`, `expiry-warning-chip.tsx`, `batch-list-skeleton.tsx`. Create `features/product-expiry/utils/parse-expiry-list-params.ts`, `features/product-expiry/utils/build-expiry-banners.ts`. Test `__tests__/features/product-expiry/expiry-list.test.tsx`, `__tests__/features/product-expiry/expiry-list-paging.test.ts`.

**Interfaces:**
- Consumes: `parseListPagination`, `paginate`, `filterTrackedProducts` (pasa a usarse solo en el servidor), `ListFooter`.
- Produces:
  - `parseExpiryListParams(searchParams): { view: ExpiryListView; search: string; status: string; branchId: string; sort: ExpiryTrackedSort; page: number; pageSize: number }`.
  - `getTrackedExpiryProductsAction(subdomain: string, query: Omit<ReturnType<typeof parseExpiryListParams>, 'view'>)` devuelve `{ products: TrackedProductRow[]; total: number; page: number; branches: { id: string; name: string }[]; summary: { expiredCount: number; nearExpiryCount: number } }`. `branches` y `summary` se calculan sobre todos los productos con seguimiento, antes de filtrar, para que las opciones del filtro y los banners no cambien al filtrar. El servicio aplica `filterTrackedProducts` y después `paginate`.
  - `getUntrackedExpiryProductsAction(subdomain: string, search: string | undefined, page: number, pageSize: number)` devuelve `{ products: UntrackedProductRow[]; total: number }` con `skip`/`take` en la consulta y el `total` con la misma búsqueda.
  - `buildExpiryBanners(input: { expiredCount: number; nearExpiryCount: number; pendingReportsCount: number }): ListBannerSpec[]` (`destructive` para vencidos, `warning` para por vencer, `info` para reportes pendientes con acción hacia `products/expiry/reports`; el aviso de reportes pendientes de hoy pasa a ser este mismo banner).

- [ ] **Step 1: Write the failing tests**: banners: con vencidos y reportes pendientes devuelve ambos en ese orden; sin nada, `[]`. Servicio tracked: con 12 productos y `pageSize: 10` devuelve 10 y `total: 12`; con `status: 'EXPIRED'` el `total` es el de los filtrados pero `summary.expiredCount` sigue siendo el global; `branches` no se achica al filtrar. Untracked: `page: 2, pageSize: 10` con 12 productos devuelve 2 y `total: 12`. UI: el footer aparece en ambas vistas con el `total`; cambiar un filtro o la búsqueda escribe la URL con `page` en 1 y `shallow: false`; el `ToggleGroup` Con seguimiento / Sin seguimiento y el botón `Reports` con badge siguen en la barra. Acciones de lote: reportar, ver reporte, editar reporte, ver reclamo aprobado, resolver retención y ver historial del lote siguen presentes. Estados de lote con `StatusBadge`.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Implement.** Conservar agregar lote, desactivar seguimiento y la alerta de días. El `page.tsx` parsea los `searchParams` una vez y se los pasa a las dos listas; cambiar entre vistas reinicia `page` a 1. La búsqueda sigue con su debounce, pero ahora provoca la re-renderización del servidor en ambas vistas.
- [ ] **Step 4: Run to verify they pass** → PASS.
- [ ] **Step 5: Commit.**

### Task 16: `products/expiry/reports`

**Files:** Modify `features/product-expiry/components/expiry-reports-filters.tsx`, `expiry-reports-container.tsx`, `expiry-report-card-row.tsx`, `report-row-actions.tsx`, `expiry-reports-skeleton.tsx`, `app/[locale]/(private)/stores/[subdomain]/products/expiry/reports/page.tsx`. Test `__tests__/features/product-expiry/expiry-reports-list.test.tsx`.

- [ ] **Step 1: Write the failing tests**: el selector `Rows per page` muestra `10` por defecto (hoy queda vacío con 25) y acepta `25`. La fila tiene `ExpandToggleButton` y al expandir muestra el motivo y las notas del `BatchAdjustment` (leer el tipo para los nombres de campo). Acciones: editar reporte y ver reporte en orden común, más el menú de más acciones. No hay botón de exportar en esta ruta. El estado del reporte usa `StatusBadge`. El link de limpiar filtro de lote y el `ToggleGroup` de estado se conservan.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Implement** con `ListFooter`.
- [ ] **Step 4: Run to verify they pass** → PASS.
- [ ] **Step 5: Commit.**

### Task 17: `products/promotions`

**Files:** Modify `features/sale-events/components/sale-events-page-content.tsx`, `sale-event-filters.tsx`, `sale-event-list-container.tsx`, `sale-event-card-row.tsx`, `sale-event-status-chip.tsx`, `sale-event-list-skeleton.tsx`, `features/sale-events/constants/` (`DISPLAY_STATUS_BADGE_VARIANTS` pasa a mapa de tonos). Create `features/sale-events/data/count-sale-events-ending-soon.data.ts`, `features/sale-events/utils/build-sale-events-banner.ts`. Test `__tests__/features/sale-events/sale-events-list.test.tsx`.

**Interfaces:**
- Produces: `countSaleEventsEndingSoonData(storeId: string, now?: Date): Promise<number>` (promociones `ACTIVE` con `endAt` en los próximos 3 días); `buildSaleEventsBanner(count: number): ListBannerSpec | null` (`warning`).

- [ ] **Step 1: Write the failing tests**: banner nulo con 0 y `warning` con 2. Acciones: ver detalle, editar, generar flyer, pausar o reanudar (una sola según estado), y "archivar" en el menú; el aviso de productos vencidos y expandir se conservan.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Implement** con el botón "Nueva promoción" como `primaryAction`.
- [ ] **Step 4: Run to verify they pass** → PASS.
- [ ] **Step 5: Commit.**

### Task 18: `orders` (Nueva venta, banner)

**Files:** Modify `features/sales/components/order-filters.tsx`, `order-list-container.tsx`, `order-card-row.tsx`, `payment-status-badge.tsx`, `order-list-skeleton.tsx`, `features/sales/utils/order-status-display.ts` (`paymentBadgeVariant` y `lifecycleBadgeVariant` pasan a devolver `StatusTone`: `paymentStatusTone`, `lifecycleStatusTone`), `features/withdrawal-requests/components/withdrawal-request-list-container.tsx` (mismo footer), `app/[locale]/(private)/stores/[subdomain]/orders/(list)/page.tsx`. Create `features/sales/data/count-unpaid-open-orders.data.ts`, `features/sales/utils/build-orders-banner.ts`. Test `__tests__/features/sales/orders-list.test.tsx`.

**Interfaces:**
- Produces: `countUnpaidOpenOrdersData(storeId: string): Promise<number>` (`lifecycleStatus = OPEN` y `paymentStatus = UNPAID`); `buildOrdersBanner(count: number): ListBannerSpec | null` (`info`, con acción que aplica el filtro de estado de pago de `order-filters` — leer el nombre del parámetro).

- [ ] **Step 1: Write the failing tests**: banner nulo con 0 e `info` con 5. "Nueva venta" es un link al POS (la ruta del ítem "Venta" del sidebar, `store-admin-sidebar.constants.tsx`, con el mismo permiso que ese ítem) y es el último control de la barra; el `ToggleGroup` Órdenes / Retiros sigue antes. Acciones de fila: ver, imprimir recibo; expandir.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run to verify they pass** → PASS.
- [ ] **Step 5: Commit.**

### Task 19: `history` (exportar)

**Files:** Modify `features/activity-log/components/activity-log-filters.tsx`, `activity-log-container.tsx`, `activity-log-card-row.tsx`, `activity-log-skeleton.tsx`, `app/[locale]/(private)/stores/[subdomain]/history/page.tsx`. Create `features/activity-log/actions/export-activity-log-csv.action.ts`. Test `__tests__/features/activity-log/export-activity-log-csv.test.ts`, `__tests__/features/activity-log/activity-log-list.test.tsx`.

**Interfaces:**
- Produces: `exportActivityLogCsvAction(storeId: string, filters: ActivityLogFilters): Promise<{ filename: string; csv: string } | { error: string }>` (mismos permisos que la lista: dueño o `can_view_reports`; mismas reglas de paginación que `exportCashShiftsCsvAction`).

- [ ] **Step 1: Write the failing tests**: la acción rechaza a quien no es dueño ni tiene `can_view_reports`; devuelve encabezado más una fila por registro con `formatDisplayDateTime`. La fila conserva ver detalle y expandir.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Implement** con `ExportCsvButton` en `trailing`.
- [ ] **Step 4: Run to verify they pass** → PASS.
- [ ] **Step 5: Commit.**

---

## Fase C: cierre

### Task 20: Auditoría y documentación

**Files:**
- Create: `__tests__/features/global/list-pages-audit.test.ts`
- Modify: `agent-os/refactor-log.md` (filas nuevas en el catálogo de la sección 2 (y corregir la fila "Botón de ícono solo" (hoy dice `ghost icon-xs` para filas de lista: pasa a `outline icon-xs`) para `ListPageLayout`, `ListToolbar`, `ListBanner`, `StatusBadge`, `RowActions`, `ListFooter`, `ExportCsvButton`, `Money`, `parseListPagination` y `paginate`; la fila del historial de la sección 3 se agrega al mergear), `agent-os/specs/2026-11-28-list-pages-unification/design.md` (estado: implementado)

- [ ] **Step 1: Write the failing test**: lee los archivos de lista de las 10 rutas (los de las Tareas 10 a 19) y espera que ninguno contenga `toLocaleString(`, `new Intl.NumberFormat(`, ni `formatCurrency(`; ni `bg-green-`, `bg-red-`, `bg-amber-`, `bg-yellow-`, `bg-blue-`; y que todos los `*-list-container`/contenedores de lista importen `ListFooter`; que en esos archivos todo `<ExpandToggleButton` y `<ViewDetailsButton` pase `ROW_ACTION_BUTTON_SIZE` y `ROW_ACTION_BUTTON_VARIANT`, y que ninguno tenga `size="icon-xs"` junto a `variant="ghost"`.
- [ ] **Step 2: Run to verify it fails**: `bun run test list-pages-audit` → FAIL si queda algún formato o color a mano.
- [ ] **Step 3: Corregir** lo que marque el test y actualizar el refactor-log.
- [ ] **Step 4: Run the full suite**: `bun run test`, `bun lint` y `bun typecheck` → PASS.
- [ ] **Step 5: Commit** `refactor: list pages audit test and refactor-log catalog`.
