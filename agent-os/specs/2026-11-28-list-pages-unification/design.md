# Unificación de las listas de la tienda: diseño

Fecha: 2026-11-28. Estado: **implementado** el 2026-11-29 en la rama `refactor/list-pages-unification` (20 tareas, plan en `plan.md`). La fila del historial de `agent-os/refactor-log.md` se agrega al mergear.

## Decisiones que cambiaron respecto del primer borrador

- **Paginación en servidor también en Cajas y Vencimientos:** el borrador la daba por hacer en el cliente; las tres listas leen `page` y `pageSize` de la URL y el servidor devuelve solo la página (cajas y productos con seguimiento siguen leyendo todo el conjunto en el servidor porque filtros y estado dependen de él). **Empleados** mantiene la paginación en el cliente, con el pie compartido.
- **Sin banner en `operations/cash-registers`:** ya muestra las tarjetas de turnos abiertos más de 24 h y de conflictos.
- **Breadcrumb de `products/expiry`:** el padre usa la etiqueta que ya existía ("Lotes"), no una nueva.
- **Exportar CSV solo en turnos de caja e historial;** los reportes de lotes van sin exportar.
- **Botones de fila `outline` + `icon-xs`** (constantes `ROW_ACTION_BUTTON_VARIANT` / `ROW_ACTION_BUTTON_SIZE`), no `ghost`: lo vigila el test de auditoría.
- **Regla de visibilidad:** una acción que no aplica al estado se muestra deshabilitada con el motivo; solo las de permisos se ocultan.
- **Cajas muestra la última apertura** de cada caja en su fila.
- **Auditoría:** `__tests__/features/global/list-pages-audit.test.ts` lee los archivos de `list-pages-audit.files.ts` y falla ante formatos a mano, colores de estado fijos, contenedores sin `ListFooter`, botones de fila sin las constantes, más de un componente por archivo o tipos exportados fuera de `types/`.

## Intención

Las 10 listas del admin de tienda se ven y se comportan distinto: títulos que no coinciden con el breadcrumb, barras de herramientas desparejas, banners ad-hoc, badges con colores a mano, acciones sin ícono, paginación con tamaños distintos y formatos de moneda y fecha propios. Se busca un marco y unas piezas comunes. Cada entidad conserva sus columnas y celdas.

Rutas: `operations/branches`, `operations/employees`, `operations/cash-registers`, `operations/cash-shifts`, `products`, `products/expiry`, `products/expiry/reports`, `products/promotions`, `orders`, `history`.

## Metas, no metas, anti-metas

- **Metas:** lista de abajo.
- **No metas:** no se reescriben las tablas con orden o sub-filas, no se toca la paleta ni los tokens, no se tocan las páginas de detalle ni la tienda pública (`Storefront*`).
- **Anti-metas:** un `DataTable` configurable por columnas que obligue a reescribir todo; className a mano para resolver diferencias (ver memoria `feedback_minimal-custom-css`).

## Hallazgos (recon)

- `ListPagination` es único, pero cada lista usa su propio tamaño: 5 (productos, órdenes), 10 (sucursales, empleados), 20 (turnos, retiros) y 25 (reportes de lotes).
- **Selector `Rows per page` vacío:** `PAGE_SIZE_OPTIONS = ["5","10","20","50","100"]` no incluye 25, el valor de Batch reports. El `Select` queda sin opción seleccionada.
- Hay tres sistemas de tabla: `DataTable`, `IndustrialTableHeader/Row` e `IndustrialDataTable`.
- `formatCurrency` y `formatNumber` existen (es-AR), pero unos 91 archivos formatean por su cuenta.
- 85 archivos usan `Badge` y 17 tienen colores `bg-*` a mano.

## Enfoque elegido

**Piezas con marco fino** (elegido entre: piezas sueltas, DataTable configurable). Se agregan componentes globales en `features/global/components/` y cada ruta se migra para usarlos.

| Pieza | Responsabilidad |
|---|---|
| `ListPageLayout` | Título, slot de acciones, banner, barra de herramientas, cuerpo y pie. El pie queda siempre abajo. |
| `ListToolbar` | `SearchField`, `FiltersDialog`, `ActiveFiltersBadge` y un slot derecho para el segmented control o botones extra. |
| `ListBanner` | Sobre `BaseSurface`. Variantes `info`, `warning`, `success`, `destructive`. Acción opcional. |
| `StatusBadge` | Mapa semántico de estado a variante de `Badge`. Cada dominio aporta su mapa estado → semántica. |
| `RowActions` | Orden fijo: ver, editar, copiar y menú `DropDrawer` para las destructivas. Tooltip siempre. Acción no aplicable: deshabilitada con motivo. |
| `ListFooter` | `ListPagination` con tamaños unificados. |
| `formatMoney`, `formatDate`, `formatDateTime` | Un solo formato en `features/global/utils/`. |

### Decisiones del usuario
- Abstracción: piezas con marco fino.
- Paginación: **10 por página por defecto, opciones 10/25/50/100** (sin el 5). El 25 pasa a ser válido y se arregla el selector vacío.
- Entrega: **una sola rama**.
- Formato: moneda `$ 1.234,56` (espacio fino tras el símbolo, a la derecha, mono con `tabular-nums`); fechas `dd/MM/yyyy HH:mm` en 24 h y zona horaria de la tienda.

### Llamadas mías (propuestas, a revisar)
- El título y el último segmento del breadcrumb salen de la misma clave de i18n.
- Slot de acciones: ver la sección "Slot de acciones por ruta" (el detalle por ruta está ahí).
- Estados: activo, completado y gratis → `success`; pendiente → `warning`; vencido, rechazado y retirado → `danger`; en revisión → `info`; inactivo y cancelado → `muted`.
- Metadatos secundarios bajo el título de la primera columna: mono, 11 px, gris.
- Sub-filas y filas expandibles: `ExpandToggleButton` y sub-fila con sangría.
- Banners propuestos por ruta: sucursal sin horario o sin empleados; invitaciones por vencer; turno abierto más de 24 h; turnos con diferencias sin revisar; productos sin stock o sin precio; lotes por vencer o vencidos; promociones por vencer; pagos pendientes en órdenes; Historial sin banner.
- Textos de estados y datos de dominio por i18n.

## Paginación (decidido: paginan TODAS las rutas)
Las 10 rutas llevan `ListFooter`, y también retiros (`orders/withdrawals`). Cajas (`cash-registers`) y vencimientos (`products/expiry`, tanto productos con seguimiento como lotes y sin seguimiento) hoy no tienen footer: hay que sumar `page` y `pageSize` a su consulta y a la URL. En `products/expiry` el tamaño es por lista (seguimiento / sin seguimiento), con el mismo footer.

## Selector de vista tabla/tarjetas (decidido: no debe existir)
Revisé las 10 rutas: **no queda ningún selector tabla/tarjetas** (no hay `viewMode`, ni íconos `LayoutGrid`/`LayoutList` en las listas). Las filas ya son siempre la fila industrial. No hay nada que eliminar.

Lo que sí hay en esas barras son `ToggleGroup` que filtran datos, no cambian el modo de dibujo. Se mantienen y están en el slot derecho de la barra:
- `products/expiry`: Con seguimiento / Sin seguimiento.
- `products/expiry/reports`: Pendientes / Aprobados / Rechazados / Todos.
- `orders`: Órdenes / Retiros (con contador de retiros abiertos).

## Slot de acciones por ruta
Los CTA no están en un slot junto al título: hoy van **al final de la fila del buscador** (`AddBranchButtonGate`, `InviteEmployeeButtonGate`, etc.). El título y el breadcrumb los pone la barra superior. Ese extremo derecho de la barra es el slot, y el orden es: acciones auxiliares, segmented control y CTA principal al final.

Regla: **nada de lo existente se borra**. Las filas "Nuevo" son propuestas a confirmar.

| Ruta | Existente (se conserva) | Propuesto (nuevo, a confirmar) |
|---|---|---|
| `operations/branches` | `AddBranchButtonGate` (agregar sucursal, con límite de plan) | ninguno |
| `operations/employees` | `InviteEmployeeButtonGate` (invitar empleado, con límite de plan) | ninguno |
| `operations/cash-registers` | Botón crear caja (`Plus`, `actions.create`) | ninguno |
| `operations/cash-shifts` | ninguno | Exportar CSV de los turnos filtrados |
| `products` | `AddProductButtonGate` (agregar producto, con límite de plan) | ninguno |
| `products/expiry` | `ToggleGroup` Con seguimiento / Sin seguimiento; botón `Reports` con badge (`RecentReportsDialog`) | ninguno |
| `products/expiry/reports` | `ToggleGroup` de estado; link "limpiar filtro de lote" cuando hay `batchId` | ninguno (descartado por el usuario: sin Exportar CSV) |
| `products/promotions` | Botón "Nueva promoción" (`CreateSaleEventDialog`) | ninguno |
| `orders` | `ToggleGroup` Órdenes / Retiros | CTA "Nueva venta" que abre el POS |
| `history` | ninguno | Exportar CSV del historial |

## Acciones por fila (columna ACTIONS)
Se conservan todas las de hoy. Orden común: **ver, editar, copiar, acciones propias, y menú `DropDrawer` con lo destructivo al final**. Íconos compartidos: ver (ojo, `ViewDetailsButton`), editar (lápiz), copiar (`CopyButton`), duplicar, eliminar o archivar o anular (papelera, destructivo). Cada una con tooltip y `aria-label`.

| Ruta | Acciones de hoy (se conservan) | Ajuste |
|---|---|---|
| `branches` | Ver detalle, editar (E), transferir stock, marcar como principal, eliminar, expandir. Celular: menú con las mismas | Pasa a orden común; "principal" y "transferir" quedan como propias |
| `employees` (empleado) | Editar, quitar; salir (el propio usuario) | Sumar ver detalle si existe la ruta del empleado |
| `employees` (invitación) | Reenviar, cancelar | Cancelar queda como destructiva al final |
| `cash-registers` | Ver turno, cerrar turno, retirar, aportar, asignar pago a proveedor, renombrar, archivar | Mover renombrar y archivar al final (archivar destructivo); las operaciones de caja quedan como propias |
| `cash-shifts` | Ver detalle | ver detalle es la única acción de hoy; mantener y sumar imprimir comprobante si ya existe `cash-shift-receipt` |
| `products` | Copiar SKU, ver, editar, duplicar, transferir stock, eliminar (⌫), expandir variantes | Sin cambios de contenido, orden común |
| `products/expiry` (producto con seguimiento) | Agregar lote, desactivar seguimiento, alerta de días | Agregar lote queda como propia |
| `products/expiry` (lote) | Reportar, ver reporte, editar reporte, ver reclamo aprobado, resolver retención, ver historial del lote | Todas como propias; ver historial del lote lleva a `reports?batchId=` |
| `products/expiry` (sin seguimiento) | Activar seguimiento | Sin cambios |
| `products/expiry/reports` | Editar reporte, ver reporte, menú de más acciones | Pasa a orden común |
| `products/promotions` | Ver detalle, editar, generar flyer, pausar, reanudar, archivar, aviso de productos vencidos, expandir | Archivar destructivo al final; pausar y reanudar son una sola acción según el estado |
| `orders` | Ver, imprimir recibo, expandir | Sin cambios |
| `history` | Ver detalle, expandir | Sin cambios |

Regla de visibilidad: la acción que no aplica al estado de la fila se muestra deshabilitada con tooltip que explica el motivo, no se oculta (excepto las de permisos, que ya se ocultan por rol).

## Filas expandibles
No se propone botón de expandir en todas las tablas. Hoy lo tienen donde hay contenido para mostrar: sucursales, productos (variantes), órdenes, promociones, historial (detalle) y lotes dentro del producto en vencimientos. Un expandir sin contenido sería ruido.

Lo que se unifica es **cómo** expanden (`ExpandToggleButton`, sub-fila con sangría, misma posición al final de la fila). **Aprobado:** se suma a turnos de caja (totales y diferencia) y a reportes de lote (motivo y notas). Empleados y cajas no lo necesitan hoy.

## Propuestas nuevas: estado
- Exportar CSV: aprobado en `operations/cash-shifts` e `history`; **descartado** en `products/expiry/reports`.
- "Nueva venta" en `orders` (abre el POS): aprobado.
- Expandir en turnos de caja y en reportes de lote: aprobado.

## Queda para quien implemente
- El mapa exacto estado → variante por dominio, tras leer los estados reales.
- Las acciones que existen hoy en cada fila y cómo caen en el orden común.
- Skeletons de cada lista alineados con el nuevo marco (regla del refactor-log).
- Tests: `bun run test` para las piezas nuevas; sumar fila al historial de `agent-os/refactor-log.md` al mergear.

## Riesgos
- Rama única y grande: se recomienda commits por fase (utilidades, piezas, migración de rutas) para poder revisar por partes.
- Cambiar el tamaño por defecto de 5 a 10 modifica el aspecto de productos y órdenes.
