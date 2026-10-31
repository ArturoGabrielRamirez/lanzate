# Registro del refactor de componentes globales

**Para quién es:** cualquier persona o agente que toque la interfaz de Lanzate. Explica qué se cambió, por qué, qué componente reemplaza a qué, qué se descartó y qué viene. Está versionado en el repo (no está en `.gitignore`) para que nadie rehaga o deshaga algo por no saber que ya se decidió.

**Cómo mantenerlo:** al mergear una rama de refactor, agregar una fila a la sección 3 y, si hubo una decisión nueva o una opción descartada, a la sección 4. Los análisis largos viven en `agent-os/audits/` y el plan de ramas en `agent-os/branch-plan.md`; este archivo es el resumen que enlaza todo.

Última actualización: 2026-10-31, `dev` v0.105.41.

---

## 1. Qué se está haciendo y por qué

La app fue creciendo con componentes que no seguían el estándar: botones, campos, badges y tablas escritos a mano en cada pantalla, cada uno con sus colores y su forma. El objetivo es **unificar todo en los componentes globales de `features/global/`** y en el estilo industrial de Lanzate (esquinas rectas, letra mono en mayúsculas para etiquetas, un solo color de acento). Se hace en ramas chicas, cada una con su PR.

Informe de origen (grep, no lectura línea a línea): `agent-os/audits/global-components.md`. Plan de sub-ramas 3a a 3o: `agent-os/branch-plan.md`.

### Reglas que valen para todo este flujo

- **Primero reusar:** antes de escribir UI a mano, mirar la sección 2. Si falta algo, se agrega al global en vez de resolverlo en la pantalla.
- **No tocar la paleta** de colores ni los tokens.
- **Tienda pública excluida:** `tienda.lanzate.app`, `features/storefront` y `app/[locale]/s/...` **no se tocan**. El estilo lo va a definir otra persona del equipo. Si un componente lo comparten el admin y la tienda pública (por ejemplo `variant-selector`, `product-image-gallery` y el `Badge` de shadcn), se deja como está hasta que llegue ese estilo.
- Código: imports con `@/`, tipos en `types/`, constantes en `constants/` (nunca sueltas dentro de un componente), funciones y no clases.
- Commits: prefijos `fix`, `feature` o `refactor`, nunca `chore`.
- Antes de borrar algo, buscar quién lo importa. Si nadie lo usa ni se planea usarlo, se borra.
- Lo que está pensado como excepción queda en la sección 5, con el motivo.

### Flujo de ramas

1. Rama propia desde `dev` (`refactor/...` o `fix/...`), nunca commits directos a `dev`.
2. PR a `dev`. Lo mergea una persona, a mano en GitHub.
3. Después del merge, en `dev`: `git pull`, subir la versión patch en `package.json` y `package-lock.json`, commit `refactor|fix: bump version to vX.Y.Z — <rama> merged`, tag `vX.Y.Z`, push de `dev` y del tag. **Leer siempre la versión actual antes de subirla:** más de una persona hace bumps.
4. Un merge que solo toca documentación no necesita bump.

---

## 2. Catálogo: si necesitás X, usá Y

| Necesitás | Usá | Notas |
|---|---|---|
| Un botón | `Button` (`features/global/components/button/button.tsx`) | Variantes `default`, `outline`, `secondary`, `ghost`, `destructive`, `link`. Tamaños `xs`, `sm`, `lg`, `icon-xs`, `icon-sm`, `icon-lg`. Acepta `tooltip`, `startIcon`, `endIcon`, `isLoading` |
| Botón de ícono solo | `Button variant="ghost" size="icon-xs"` o `icon-sm` | Con `aria-label` siempre |
| Texto que parece link | `Button variant="link" size="xs" className="h-auto p-0"` | No usar `<button>` con `underline` |
| Flecha de expandir/contraer | `ExpandToggleButton` | `onToggle` recibe el evento (para `stopPropagation` en filas). El `aria-label` sale traducido |
| Copiar al portapapeles | `CopyButton` | |
| Cancelar | `CancelButton` | |
| Etiqueta de estado | `Badge` (`features/global/components/badge/`) | Variantes `success`, `danger`, `warning`, `info`, `primary`, `violet`, `teal`, `muted`, `default`, `secondary`, `destructive`, `outline`. Los de estado muestran un cuadradito. `shape="circle"` para contadores |
| Contador sobre un ícono (campanita) | `Badge shape="circle" variant="default"` + `COUNTER_BADGE_CLASSNAME` | Usar `default` (sólido). El `primary` es translúcido y se pierde sobre un botón naranja |
| Opción clickeable que se marca o desmarca (marcas de tarjeta, filtros, días) | `SelectableChip` | `selected` se expone como `aria-pressed`. `tone="warning"` pinta de amarillo el estado marcado (por ejemplo, un día en conflicto) |
| Elegir una opción entre dos o tres visibles | `ToggleGroup` | Bandeja con aire. Tamaños `sm` y `md`. A ancho completo: `className="w-full [&>button]:flex-1"` |
| Campo numérico de formulario | `NumberField` | Sin − y + por defecto. `showStepper` solo para enteros chicos con tope (días, cantidades de lote); nunca en dinero ni porcentajes |
| Campo numérico con unidad (kg/g, %/$, cm/in) | `NumberField` con `unitSelect` | Menú desplegable dentro del campo. No convierte el valor al cambiar la unidad. Las opciones de peso y medidas están en `features/products/constants/physical-units.constants.ts` |
| Número chico con − y + dentro de una fila o celda | `NumberStepper` (`features/global/components/number-stepper/`) | Valor como texto, `min`/`max`, etiquetas accesibles por i18n. Para un campo de formulario completo usar `NumberField` |
| Texto largo en markdown con índice de secciones y vista previa | `MarkdownEditor` (`features/global/components/markdown-editor/`) y el hook `useMarkdownOutline` | Cada pantalla pasa sus textos por `labels`, su botón de publicar en `actions`, el pie en `footerStart` y lo extra (guía) como hijo. Usa `MarkdownRenderer` y `parseHeadings` de `features/legal` |
| Mostrar una imagen ampliada (visor a pantalla completa) | `ImageLightbox` (`features/global/components/media/image-lightbox/`) | Se apoya en el `Dialog`: cierra con Escape o clic afuera, atrapa el foco y bloquea el scroll. Recibe `open`, `onOpenChange`, `src`, `alt` y `title` (para lectores de pantalla). Muestra la imagen sin recorte |
| Campana de notificaciones o panel chico anclado a un botón | `BellPopover` (`features/global/components/bell-popover/`) y `PopoverDrawer` (`features/global/components/popover-drawer/`) | `BellPopover` pone el botón con contador y abre el contenido como popover en escritorio o hoja inferior en celular (un solo botón en la página). Se pasan `count`, `ariaLabel`, `title`, `closeLabel` y el panel (puede ser una función que recibe `close`). `PopoverDrawer` sirve para cualquier panel chico anclado a un botón |
| Fila de una lista de notificaciones (punto de no leído, mensaje, fecha) | `NotificationListRow` (`features/global/components/bell-popover/`) | Recibe `message`, `dateLabel`, `isUnread`, `onClick` y `meta` opcional |
| Elegir un valor de una lista corta desde un botón con menú (filtros) | `OptionSelect` (`features/global/components/option-select/`) | Recibe `value`, `onChange`, `options` (`{ value, label }`) y `className`. Si el valor no coincide con ninguna opción muestra la primera (la opción "Todos"). Las listas de opciones van en `constants/` por feature |
| Mostrar que una lista, tabla o panel está vacío (con ícono, texto y, si hace falta, un botón) | `EmptyState` (`features/global/components/empty-state/`) | Borde punteado y sin opacidad. `size="compact"` para tarjetas y paneles chicos, `default` para el área principal. La acción (crear, limpiar filtros) va en `action`. Las filas vacías de tablas siguen usando `DataTableEmpty` |
| Mostrar que una lista o panel no pudo cargarse (con botón Reintentar) | `ErrorState` (`features/global/components/error-state/`) | Título por defecto genérico (o el `loadError` de la pantalla en `title`), `description` opcional. "Reintentar" vuelve a pedir la ruta (`router.refresh()`); `showRetry={false}` lo oculta y `onRetry` lo reemplaza. Para errores de formularios y acciones se sigue usando `toast.error` |
| Indicar que algo está cargando (botón, panel, pantalla) | `Spinner` (`features/global/components/spinner/`) para una acción en curso; `Skeleton` de shadcn para la forma de lo que va a aparecer | `Spinner` tiene tamaños `xs`/`sm`/`md`/`lg`/`xl` y acepta `className` para el color y los márgenes; pasale `label` solo si va solo (suelto, sin texto al lado). Los `RefreshCw` que giran como acción de recargar se dejan, y el pulso del ícono de búsqueda al filtrar también. No armes un círculo con `border` ni un `div` con `animate-pulse`. Para una lista paginada usá `ListSkeleton` (encabezado de columnas, paginador y filas dentro de la tabla industrial) y para una pantalla con `DataTable`, `TableSkeleton` (mismo número de columnas). Si cambiás una lista o una tarjeta, cambiá su skeleton |
| Mostrar que una ruta falló, no existe o está cargando (`error.tsx`, `not-found.tsx`) | `RouteError` y `NotFoundState` (`features/global/components/route-error/`, `not-found-state/`) | Cada archivo de ruta solo los devuelve (`app/[locale]/error.tsx`, `(private)/error.tsx`, `not-found.tsx`, y `app/global-error.tsx` para el layout raíz y `app/not-found.tsx` para las URLs sin ruta). No hay `loading.tsx` genérico: un esqueleto único no se parece a ninguna pantalla y aparecía antes de la tabla real (se quitó en `refactor/skeletons-lists`); si una ruta lo necesita, su `loading.tsx` se arma con las mismas piezas de la página (filtros + `ListSkeleton`). En Next 16 el `error.tsx` recibe `retry`, no `reset`. En un fetcher de detalle, si la acción falla usá `notFoundOrThrow(result)`: 404 si es un fallo esperado (no existe, sin acceso) y error con reintento si es inesperado (base caída) |
| Armar un mail (plantilla de React Email) | `EmailLayout` y las piezas `EmailButton`, `EmailCode`, `EmailAlert`, `EmailInfoBlock` (`features/global/components/email-templates/`) | La plantilla solo pone su contenido dentro de `EmailLayout` (preview, subtítulo); los colores y las fuentes salen de `EMAIL_COLORS` y `EMAIL_FONTS` en `constants.ts` (los clientes de mail no entienden `oklch` ni variables CSS, por eso son hex). Los mails de autenticación de Supabase se generan con `bun run emails:supabase` a `supabase/email-templates/`; no se editan a mano |
| Poner una pantalla "dentro de la app" o "dentro del sitio público" fuera de su layout (por ejemplo un 404) | `PrivateShell` y `PublicShell` (`features/layout/components/`) | `PrivateShell` es todo el layout de `(private)`: controles de sesión y de cuenta, proveedores, encabezado, menú inferior, atajos y el asistente. `PublicShell` es el de `(public)`: encabezado, pie y aviso de cookies de la landing. Los layouts solo los llaman; el 404 de las URLs sin ruta usa uno u otro según haya sesión. Si cambia el marco de la app, se cambia ahí |
| Casilla de verificación | `Checkbox` (`features/shadcn/components/ui/checkbox.tsx`) o `CheckboxField` con formularios | No armar casillas con un `<button>` |
| Sección que se abre y cierra (acordeón) | `Collapsible` + `CollapsibleTrigger asChild` con `Button ghost` | Para filas anchas agregar `active:scale-100` (ver trampas) |
| Tabla con estilo industrial | `IndustrialTableShell` + `IndustrialTableHeader` + `IndustrialTableRow` | El grid de columnas va en una constante `*_ROW_GRID_CLASSNAME` por feature |
| Tarjeta general | `BaseCard` | 94 archivos. Sigue vigente |
| Tarjeta con tira de datos y esquinas rectas | `IndustrialCard` | 10 archivos. Tiene `interactive` para tarjetas que son un solo clic |
| Campo de formulario | Los campos de `features/global/components/form/` (`SelectField`, `NumberField`, `CheckboxField`, y los de texto) | No usar `<input>`, `<select>` ni `<textarea>` nativos |
| Casilla | `Checkbox` (`ui/`) o `CheckboxField` (con etiqueta) | |
| Formato de moneda | `formatCurrency` (`features/global/utils/format-currency.ts`) | La moneda sale del dato, no del idioma |
| Fechas | `features/global/utils/date-formatting.ts` | **En revisión** (rama 3k): hoy hay copias locales. Ver `audits/locale-formatting.md` |

### Lo que NO se debe volver a escribir

| Patrón viejo | Reemplazo |
|---|---|
| `<span className="rounded-full bg-emerald-100 ...">` para un estado | `Badge` con su variante |
| Mapas `*_BADGE_CLASSES` con clases `bg-*-100` | Mapas `BadgeVariant` en `constants/` |
| `import { Badge } from '@/features/shadcn/components/ui/badge'` | El `Badge` global (el de shadcn queda solo para la tienda pública) |
| `<button>` con chevron y `rotate-180` | `ExpandToggleButton` |
| Cabecera y filas de tabla armadas con `BaseCard` y clases sueltas | `IndustrialTableHeader` e `IndustrialTableRow` |
| Bloques `{false && (...)}` para "apagar" UI | Borrar el bloque |
| Chips redondos hechos a mano que se marcan | `SelectableChip` |
| Dos botones sueltos para alternar un modo | `ToggleGroup` |

---

## 3. Historial por versión

| Versión | Rama | Qué cambió |
|---|---|---|
| v0.103.1 | `fix/vercel-build-deleted-scripts-tests` | Arreglo de build en Vercel |
| v0.103.2 | `fix/storefront-fake-reviews` | Quitó el rating falso 4.5/23, el "Cargar más" que no hacía nada y la exposición de emails de reseñas |
| v0.103.3 | `fix/expiry-batch-validation` | No se pueden crear lotes de un producto sin seguimiento de vencimiento; el estado de pago ya no se mostraba crudo en el POS |
| v0.103.4 | `refactor/remove-dead-shadcn-components` (3a) | Borró `bottom-menu`, `discover-button` y `dynamic-toolbar`, que no usaba nadie |
| v0.103.5 | `refactor/global-ui-primitives` (3b) | Nuevo `Checkbox` y `ExpandToggleButton`, adoptados en 6 tarjetas de ajustes (pagos y POS) |
| v0.103.6 | `fix/employee-invitation-accept-status` | La invitación pasa a aceptada en la misma transacción que crea al empleado |
| v0.103.7 | `refactor/native-form-controls` (3c, tanda 1) | Diálogos de empleados con campos globales; nuevo `CheckboxField`; sueldo con `NumberField`; tabla de invitaciones industrial |
| v0.103.8 | `refactor/native-form-controls-sale-events` (3c, tanda 2) | Formulario de campañas con campos globales |
| v0.103.9 | `refactor/native-form-controls-legal-expiry` (3c, tanda 3) | `SelectField` con modo controlado; legal y vencimientos sin `select` ni `textarea` nativos |
| v0.103.10 | `fix/legal-duplicate-headings` | Identificadores únicos para títulos repetidos en el editor legal, la vista previa y el render |
| v0.104.1 | `refactor/native-form-controls-checkout-filters` (3c, tanda 4) | Checkout, POS, alertas y filtros sin `select`, `textarea` ni fecha nativos. El valor `SAME_BRANCH_VALUE` pasó a `features/sales/constants/fulfillment.ts` |
| v0.104.2 | `refactor/industrial-table-shared` (3m) | `IndustrialTableHeader` e `IndustrialTableRow`; 10 cabeceras y 10 filas migradas; borrados 14 bloques `{false && ...}` y los encabezados huérfanos `DashboardHeader`, `StorePageHeader` y `ProfilePageHeader` |
| v0.104.4 | `refactor/industrial-badges` (3n) | `Badge` industrial (ver sección 4); mapas de color de empleados, campañas, activity-log, pagos, suscripción y Mercado Pago pasaron a variantes; billing, marketplace y POS dejaron el Badge de shadcn; activity-log con textos traducidos |
| v0.104.5 | `refactor/badge-leftovers` (3o) | Contadores de campanita y atajos de teclado al `Badge` global; borrado `CATEGORY_COLORS` |
| v0.104.6 | `fix/order-date-hydration` | La fecha de las órdenes fija zona horaria y normaliza espacios: arregló el error de hidratación en `/orders` en celular |
| v0.104.7 | `refactor/native-buttons-icon-link` (3d) | 11 chevrones a `ExpandToggleButton`; 9 botones de ícono y 8 links a `Button`; 3 triggers de menú; textos de `NaviBubble` traducidos; análisis de formato por idioma (3k) |
| v0.104.8 | `refactor/selectable-chip-toggle-group` (3e, tanda 1) | `SelectableChip` y `ToggleGroup`; migrados marcas de tarjeta, modo del dashboard y Envío/Retiro del POS; chip "propietario" más chico; corregido un guion largo mal codificado en el POS |
| v0.104.9 | `refactor/remove-dead-checkout-code` (3e, tanda 0) | Borrados `storefront-home`, `pos-checkout-step-indicator` y los pasos de orden, entrega y pago del checkout de varios pasos (nadie los importaba). `SelectableCard` ya no hace falta |
| v0.104.10 | `refactor/native-buttons-tanda-2` (3e, tanda 2) | Botones simples a `Button`: 5 del cookie-banner, 2 íconos de `navi-chat-card`, "ver datos" del checkout, nombre de campaña, historial de lotes, X de los valores de variantes, guía markdown |
| v0.104.11 | `refactor/toggle-chip-checkbox-tanda-3` (3e, tanda 3) | QR/Alias de Mercado Pago a `ToggleGroup`; días de un horario a `SelectableChip` con el nuevo `tone="warning"` para conflictos; casillas del cookie-banner a `Checkbox`; textos accesibles del cartel a i18n |
| v0.104.12 | `refactor/storefront-general` (compañero) | Cambios de la tienda pública, fuera de este refactor |
| v0.104.13 | `refactor/guide-collapsible-tanda-6` (3e, tanda 6) | Acordeón de la guía a `Collapsible` + `Button`. El efecto de presión del `Button` ahora se puede pisar por `className` |
| v0.104.14 | `refactor/number-stepper-profile-stats` (3e, tanda 7) | Nuevo `NumberStepper` global (el número en el blanco más claro) usado en los días de aviso de vencimientos; tarjetas de estadística del perfil público a `IndustrialCard` (`ProfileStatCard`), interactivas las de seguidores y siguiendo; sus drawers pasan al `Dialog` global (`responsive="drawer-mobile"`); los días de aviso se limitan a 1–365 en el editor y en el servicio (la acción ya no usa Prisma directo: pasa por `service` y `data`) |
| v0.104.15 | `refactor/number-field-stepper-style` (3p) | `NumberField` con el mismo estilo industrial que `NumberStepper`: esquinas rectas, bandeja gris, botones discretos que se tiñen de primario al pasar el mouse, número en mono sobre el fondo claro. Lo usan 23 formularios |
| v0.104.16 | `refactor/number-field-optional-stepper` (3q) | `NumberField` con `showStepper` (apagado por defecto). Activado solo en 8 campos de enteros chicos con tope: días de aviso, vencimiento de presupuesto, cantidades de lote (crear, corrección, renovación, resolver retención, editar producto) y transferir stock. Dinero y porcentajes quedan sin − y + |
| v0.104.17 | `refactor/number-field-unit-select` (3r) | `NumberField` con `unitSelect`: celda con menú desplegable de unidad (divisoria, chevron fijo, primario al apuntar). Cambiar la unidad no convierte el número. Usada en el recargo (`%`/`$`, a la izquierda) y en peso y medidas de crear producto y editar variante (8 copias a mano menos). Etiqueta del recargo: "Recargo". El recargo en porcentaje se limita a 100 en el campo, al cambiar de tipo y en el esquema del servidor |
| v0.105.0 | `feature/onboarding` (compañero) | Recorrido de bienvenida de la página de operaciones de la tienda, fuera de este refactor |
| v0.105.1 | `refactor/payment-method-cards` (3s) | Tarjetas de métodos de pago (paso Pagos del asistente y diálogo de editar): `BaseSurface` con esquinas rectas, dos líneas por tarjeta (nombre e interruptor / estado y "Configurar" con texto), el nombre ya no se corta, la línea de estado se oculta con el método apagado sin cambiar el alto, Cancelar al agregar un método propio con `CancelButton variant="ghost"` y el aviso informativo con `BaseSurface variant="muted"` |
| v0.105.2 | `refactor/navi-store-selector-shared` (3t) | `navi-chat-card` usa el `NaviStoreSelector` que ya existía (se borró la copia a mano); la pantalla de bienvenida pasa a `NaviStorePicker`; las tiendas de las listas son `Button`; textos fijos de Navi ("¿Con cuál tienda querés hablar?", "Empleado", "(empleado)") a i18n |
| v0.105.3 | `fix/navi-store-selection` (3v) | El panel flotante de Navi (escritorio y móvil) pide elegir tienda cuando hay más de una, igual que la tarjeta del dashboard; la tienda elegida se guarda por sesión del navegador y se comparte entre ambos |
| v0.105.4 | `fix/navi-language-and-guardrails` (3w) | Navi responde en el idioma en que le escribís (la interfaz solo es el respaldo); el saludo, las 4 sugerencias de la pantalla vacía y los mensajes de error del chat (servicio no disponible, demasiadas consultas, sin acceso) pasan a i18n, y el cliente elige el texto por código de error en vez de mostrar el texto en español del servidor; el prompt suma reglas de alcance: solo Lanzate y la tienda, sin código, sin datos de clientes ni de otras tiendas, sin revelar instrucciones ni cambiar de rol |
| v0.105.5 | `refactor/markdown-editor-shared` (3u) | Editor de markdown global (`MarkdownEditor` y `useMarkdownOutline`): los formularios legales de plataforma y de tienda dejan de repetir el índice de secciones, el truco de scroll y el diálogo de vista previa; cada uno conserva su acción de publicar y la tienda su guía. Unas 150 líneas menos. En celular el índice y la vista previa pasan a una sola columna |
| v0.105.6 | `refactor/confirm-dialog-adoption` (3f, rama 1) | Los 9 diálogos de confirmación armados a mano (borrar y duplicar producto, borrar variante, convertir a producto simple) pasan a `ConfirmDialog` en 5 archivos: se ven igual, con botones de tamaño normal y hoja inferior en celular. Incluye el análisis de 3f (`agent-os/audits/overlays-3f.md`) |
| v0.105.7 | `fix/confirm-before-destructive` (3f, rama 2) | Ahora piden confirmación (`ConfirmDialog`) tres acciones que se ejecutaban con un solo clic: desconectar MercadoPago, borrar una imagen de la galería de perfil y borrar un tema de la tienda. En la galería, el tacho de borrar ahora se ve siempre en celular (antes solo aparecía al pasar el mouse) |
| v0.105.8 | `refactor/image-lightbox` (3f, rama 3) | `ImageLightbox` global sobre el `Dialog` (con Escape, foco atrapado y scroll bloqueado) usado en la galería de imágenes del detalle de producto; el formulario de contacto de la landing pasa del `Drawer` crudo al `Dialog` global (`contact-form-dialog`, sin el `✕` hecho a mano). La galería de la tienda pública no se toca |
| v0.105.9 | `fix/profile-header-onboarding-provider` | Las páginas de perfil público (`/u/...`) fallaban con `useNextStep must be used within a NextStepProvider` cuando se entraba logueado: el menú de avatar usa el tour de onboarding y el provider solo estaba en el layout privado. Se envuelve `app/[locale]/u/layout.tsx` en un `NextStepProvider` vacío (mínimo); queda para el compañero decidir si el tour también debe poder iniciarse desde `/u` |
| v0.105.10 | `refactor/bell-popover` (3g, rama 1) | Las tres campanas (perfil público, cuenta y tienda) usan `BellPopover`, `PopoverDrawer` y `NotificationListRow`: un solo botón por campana (antes dos de ellas dibujaban escritorio y celular a la vez), mismo color al tener pendientes y fila con el mensaje en negrita si no está leído. Se borra `BellWithBadge`. Incluye el análisis de 3g |
| v0.105.11 | `refactor/option-select` (3g, rama 2) | `OptionSelect` global; los tres selects de filtro de órdenes (estado, pago y canal), que eran el mismo archivo copiado con otra lista, pasan a usarlo con sus opciones en `order-filter-options.constants.ts`. Se borran los tres archivos y las props sin uso `open` y `onOpenChange`. El enlace directo de la tarjeta de WhatsApp (ajustes generales) ahora se corta con puntos suspensivos en celular, en vez de ensanchar la página y achicar el menú inferior. Incluye el informe de estado del refactor (`agent-os/audits/refactor-status-report.md`) |
| v0.105.12 | `refactor/address-popover-drawer` (3g, rama 3) | El popover de dirección de la caja usa `PopoverDrawer` (antes tenía su propio popover y drawer). `PopoverDrawer` ahora acepta estado de apertura controlado, título oculto, contenido sin relleno, `portal={false}` (para vivir dentro de un diálogo sin romper Tab) y manejo del foco al abrir y cerrar; `PopoverContent` de shadcn recibe `portal`. El comportamiento no cambia: se abre solo al elegir envío, con la tecla `D`, y el foco va al primer campo |
| v0.105.13 | `refactor/pos-and-promotions` (Horacio, no es de la 3) | Rama del compañero: reordena el POS y las promociones en 14 puntos (precio único, calculadora de totales, servidor del POS, ventas sin conexión, lotes y stock iguales en caja y tienda, campañas por variantes, una sola transacción de creación de órdenes, pagos posteriores y recargos por medio de pago). Trae dos migraciones nuevas (`add_sale_event_variants`, `add_payment_surcharges`) y los análisis `agent-os/audits/pos-*.md` |
| v0.105.14 | `refactor/empty-state` (3i, rama 1) | `EmptyState` global: reemplaza el "sin resultados" armado a mano en 17 pantallas (órdenes, productos, sucursales, actividad, empleados, invitaciones, facturación, notificaciones, campañas, inventario, lotes, reportes, variantes, pedidos del perfil, POS, temas y detalle de orden). Se saca la opacidad al 50 % que parecía deshabilitado. Los textos fijos en español (temas) e inglés (actividad) pasan a `next-intl`. Incluye el análisis de 3i (`agent-os/audits/global-states-3i.md`) |
| v0.105.15 | `refactor/error-state` (3i, rama 2) | `ErrorState` global con botón Reintentar: reemplaza el recuadro rojo repetido en los 9 fetchers de lista (actividad, notificaciones, lotes, reportes, inventario, productos, órdenes, campañas, sucursales), en `my-orders` y `billing`. Los dos que tenían el texto fijo en inglés (actividad y notificaciones) usan el mensaje traducido. Si falla la carga de los lotes de un producto, ya no se muestra como "sin lotes" |
| v0.105.16 | `fix/activity-log-readable` (historial, rama 1) | Las 46 etiquetas de acción del historial pasan a `next-intl` (es/en); "hace X días" sale en el idioma de la interfaz (y en la fila de notificaciones) con `formatTimeAgo`; el botón de flecha de órdenes, productos y sucursales lleva a la administración y no a la tienda pública. Incluye el análisis `agent-os/audits/activity-log-readable.md` |
| v0.105.17 | `refactor/activity-log-entities-and-details` (historial, rama 2) | La columna Entidad del historial muestra el nombre (`#0023`, producto, sucursal, tienda, empleado) y no el id: `insertActivityLog` lo guarda en `metadata.entityLabel` al escribir y, para entradas viejas, se busca el nombre actual (una consulta por tipo; el perfil público no lo recibe). Los detalles de órdenes, pagos, reembolsos, ventas sin conexión y cierre de tienda se guardan como `metadata.detail` (clave y datos) y se traducen (`activityLog.details.*`); las 5 frases fijas viejas se traducen con `LEGACY_DETAIL_KEYS`. Sin migración |
| v0.105.18 | `feature/pos-mp-payment-verification` (Horacio, no es de la 3) | Rama del compañero: todo cobro de MercadoPago en el POS se verifica con el servidor antes de cerrar la venta; el QR vence al instante cuando deja de ser el que se usa; el cajero puede hacer coincidir una transferencia por alias en lugar de confirmar a ciegas. Sin migraciones; análisis en `agent-os/audits/pos-pending-mp-verification.md` |
| v0.105.18 | `refactor/activity-log-details` (historial, rama 3) | El historial muestra qué pasó, no solo qué acción fue. Paso 1: stock fijado y transferido (`Stock fijado en 12`), ediciones en lote (`3 productos archivados`), cambios hechos por Navi y plan elegido; las entradas de inventario y de variante eliminada ahora llevan `storeId` y aparecen en el historial de la tienda (antes no); las variantes muestran `Producto · SKU` como entidad. Paso 2: al editar un producto, variante, sucursal o empleado se compara con el estado anterior y se guarda qué cambió (`Cambió: precio, SKU`, o permisos del empleado); el sueldo nunca se guarda. Nombres en letra normal y tooltip con el nombre completo. Sin migración |
| v0.105.21 | `refactor/spinner-and-skeletons` (3i, rama 3) | `Spinner` global: reemplaza los `Loader2` y `Loader` sueltos (43 usos en 22 archivos, incluido el botón con `isLoading`), los tres círculos armados con `border` (cuenta eliminada, restablecer contraseña, Navi) y el paquete que giraba en stock. Los `animate-pulse` a mano (pestañas del perfil, tres fallbacks de `Suspense` de páginas privadas, `PosSearchResultSkeleton` con colores `zinc` fijos y el skeleton de secciones del producto, que armaba una clase `h-${...}` que Tailwind no genera) pasan a `Skeleton`. La tienda pública no se tocó |
| v0.105.22 | `feature/route-boundaries` (3i, rama 4) | La app deja de mostrar las pantallas genéricas de Next: `error.tsx` en `[locale]` y `(private)` (con `ErrorState` y Reintentar, y el código de error), `not-found.tsx` con `NotFoundState`, `loading.tsx` con un esqueleto de página en `(private)` y en `stores/[subdomain]`, y `global-error.tsx` para el layout raíz. Dentro de una tienda el 404 se ve bajo el encabezado y las pestañas de la tienda y lleva a "Volver a la tienda" (`stores/[subdomain]/not-found.tsx`); en el resto de `(private)` lleva a "Volver al panel". El layout de la tienda también usa `notFoundOrThrow`. Incluye la auditoría `agent-os/audits/not-found-and-errors.md`. Los 17 fetchers de detalle (producto, variante, orden) y 3 páginas que mostraban 404 ante cualquier fallo usan `notFoundOrThrow`: 404 solo si el registro no existe o no hay acceso; si falla la base, error con Reintentar |
| v0.105.23 | `fix/email-logo-and-templates` | Los mails con el logo roto (los enviados antes de que `main` tuviera `public/brand/logo.png` y los anteriores al 15/10, que apuntan a `/logo.png`) recuperan la imagen: `next.config.ts` redirige `/logo.png` y `/logo-mark.png` a `/brand/logo.png`. Incluye el análisis de las 23 plantillas (`agent-os/audits/email-templates.md`) y la propuesta de un diseño compartido (`refactor/email-design-system`) |
| v0.105.23 | `refactor/email-design-system` | Los 23 mails comparten `EmailLayout` (documento, vista previa, tarjeta oscura con filete naranja, encabezado con logo y pie) en lugar de repetir el envoltorio; los colores salen de `EMAIL_COLORS` (primario `#fa6c4b` como el logo, superficies cálidas como la app) y las esquinas son rectas; `EmailButton` reemplaza los 9 botones armados a mano y `EmailCode` el código del OTP. Los 6 mails de Supabase (confirmar registro, invitación, código, cambio de correo, restablecer contraseña, reautenticación) se generan desde las mismas piezas con `bun run emails:supabase`, ya con el logo como imagen (Gmail y Outlook eliminaban el `<svg>` incrustado). Sin cambios de textos |
| v0.105.24 | `feature/permission-denied-coverage` | Un empleado que pertenece a la tienda pero no tiene el permiso ya no ve "no encontramos esta página" en cuatro pantallas: lista de productos, detalle de sucursal, ajustes legales y cuenta de MercadoPago (solo dueño); ahora ven "Sin acceso" (`StoreAccessDenied`). Se agrega `checkStoreAccess`, que distingue "sin permiso" (se muestra la pantalla) de "no existe / no es tuyo / tienda cerrada" (sigue el 404, para no revelar que existe). `requireStoreAccess` no cambia. Las pantallas de detalle de producto y variante y las acciones siguen devolviendo 404 ante falta de permiso, a propósito |
| v0.105.25 | `feature/not-found-unmatched-urls` | Una URL que no coincide con ninguna ruta (por ejemplo `/es/algo-raro`) muestra el 404 de Lanzate, en el idioma de la URL y con estado HTTP 404, en lugar de la pantalla nativa de Next: `app/not-found.tsx` (estable, sin la opción experimental `global-not-found`) trae su propio proveedor de traducciones y la misma elección de encabezado que `/u`: quien inició sesión ve el encabezado de la app y "Volver al panel"; quien no, el encabezado de la landing y "Volver al inicio". Los recibos (`(print)`) usan un 404 cuyo botón lleva al panel y no a la landing. Se probó con un servidor de desarrollo: `/es/...`, `/en/...` y una URL sin idioma |
| v0.105.26 | `refactor/private-shell` | El 404 de las URLs sin ruta se ve igual que el resto de la app: con sesión iniciada aparece dentro del marco real (encabezado con menú, atajos y campana, menú inferior y asistente) y sin sesión dentro del marco de la landing (encabezado, pie y cookies). Para eso el cuerpo de `(private)/layout.tsx` pasa a `PrivateShell` y el de `(public)/layout.tsx` a `PublicShell`; los dos layouts solo los llaman, sin cambios de comportamiento. Reemplaza el `MinimalAppHeader` que se había copiado de `/u`. Como el 404 vive fuera de `[locale]`, trae los mismos proveedores que `[locale]/layout.tsx` (`LocaleProviders`: URL, barra de progreso, tema, traducciones y avisos); sin ellos el shell fallaba con "useProgress must be used within a ProgressProvider" |
| v0.105.27 | `refactor/skeletons-lists` (skeletons, rama 1) | Borra 5 skeletons que no usaba nadie (secciones del producto, inventario, pedido mínimo, sucursales de pagos y tasa de impuestos). Un `ListSkeleton` global reemplaza las cuatro copias de actividad, productos, órdenes y sucursales: ahora dibuja la misma tabla industrial que la lista cargada, con su encabezado de columnas y filas divididas por líneas, y el paginador. Lotes y campañas usan un `TableSkeleton` con las mismas columnas que su `DataTable` (9 y 7). El skeleton de la búsqueda del POS es una tarjeta como la del resultado real, en la misma grilla de 1 a 4 columnas. La celda del SKU en la fila de productos medía lo mismo que la fila (el separador de columna llegaba de punta a punta) mientras Estado y Stock medían 44 px (separador con aire arriba y abajo); ahora mide 44 px como las demás. Se quitan los dos `loading.tsx` genéricos de v0.105.22 (`(private)` y `stores/[subdomain]`) y su `PageLoading`: aparecían antes de cada lista con otra forma. Incluye la auditoría `agent-os/audits/skeletons.md` |
| v0.105.28 | `refactor/skeletons-cards-and-details` (skeletons, rama 2, parte 1) | Skeletons industriales para las tarjetas de tienda del panel y de `/stores` (`StoreCardsSkeleton`: tarjeta de tienda con su franja de datos, tarjeta "Nueva tienda" y tarjeta de Navi, con la misma grilla que `StoresGrid`), reemplazando los de `Card` de shadcn. Un `EntityBannerSkeleton` compartido para los encabezados de tienda (6 botones) y de perfil (2), con las medidas del real (113 px, logo de 80, botones de 32). `loading.tsx` por ruta, armado con las piezas de cada página: órdenes e historial con sus filtros reales y la lista; productos y sucursales con una barra de herramientas de relleno (sus filtros necesitan datos del plan); y "Mi tienda" con los accesos rápidos, las tarjetas de pendientes (una con un paso y otra con dos, como las reales) y el aviso de la sucursal sin medios de pago (su página pasa a un grupo de rutas `operations/(home)` para que ese `loading.tsx` no tape a sucursales, empleados ni proveedores; la URL no cambia). Faltan los detalles (producto, variante, orden, sucursal) y los lugares sin skeleton |
| v0.105.29 | `refactor/skeletons-details` (skeletons, rama 2, parte 2) | Skeletons de las pantallas de detalle con la forma de sus tarjetas: `DetailsCardSkeleton` (marco de `DetailsCard` con cabecera, título, franja de actividad y secciones de filas), `DetailSideCardSkeleton` (tarjetas de al lado, a la altura medida de la real) y `DetailRowsSkeleton` (listas de abajo), en `features/global/components/details-card/`. Se usan en producto, variante, orden y sucursal, tanto en el `Suspense` de cada tarjeta como en un `loading.tsx` propio de cada ruta de detalle; se quitan `OrderDetailCardSkeleton`, `OrderDetailSectionSkeleton` y los rectángulos `h-40/h-56/h-72/h-96`. Los `loading.tsx` de órdenes, productos y sucursales tapaban también sus detalles (mostraban el skeleton de la lista): las listas pasan a un grupo de rutas `(list)`, igual que `operations/(home)`; las URLs no cambian. Los avisos condicionales del detalle de orden (contracargo, venta offline, stock) siguen sin skeleton a propósito: reservarles lugar dejaría un hueco cuando no aparecen. Alturas de la sucursal estimadas, sin medir. Análisis y facturación del perfil tenían `fallback={null}` en `Suspense` que nunca se veían (la página espera los datos antes de renderizar; en facturación solo envolvía al banner de pago, que es condicional); lo que faltaba era un `loading.tsx` en cada ruta: `AnalyticsSkeleton` (filtros, 4 KPI, gráfico, top productos y canales) y `BillingHistorySkeleton` (encabezado, tarjeta de membresía, filtros y tabla con `ListSkeleton`), esta última en un grupo `profile/billing/(history)` para no tapar `my-plan` |
| v0.105.30 | `refactor/store-home-responsive` | "Mi tienda" se desfasaba según el ancho: el grupo de avisos ocupaba ~520 px fijos al lado de los accesos rápidos desde 768 px de pantalla, y como la barra lateral le quita ~250 px, los accesos quedaban con 172 a 450 px (1 o 2 columnas con títulos y subtítulos cortados, mosaicos de 92 px). Ahora el layout lo decide el ancho del contenedor de la página (container queries): apilado (avisos primero) hasta 72 rem y lado a lado desde ahí, con la columna de avisos de 520 px; los accesos pasan a 2 columnas cuando su sección mide 36 rem o más. Los botones del aviso ("No mostrar más", "Minimizar") pasan a solo ícono bajo 640 px de pantalla y no bajo 1024. `StoreHomeSkeleton` sigue el mismo layout. Medido a 860, 940, 1200 y 1500 px (CSS) sin textos cortados. Queda fuera: el encabezado de la tienda a ~860 px (rótulo bajo el nombre) y la etiqueta del aviso de pagos, que se corta con puntos suspensivos |
| v0.105.40 | `refactor/store-header-responsive` | El título del encabezado de la tienda (`StoreHeaderVisual`) usaba `flex-wrap`: cuando la barra de botones dejaba poco lugar para el nombre más el rótulo "PROPIETARIO", el rótulo bajaba debajo del nombre y el encabezado cambiaba de alto (medido: a 960 px de ancho CSS, 113 → 118 px, con "Maxikiosco El Rincón"; con nombres más largos el quiebre sube). Ahora es una sola fila que no salta de línea: el nombre se recorta con puntos suspensivos (`min-w-0`) y los rótulos (propietario, deshabilitada) mantienen su tamaño (`shrink-0`), igual que el encabezado de perfil. Medido de 700 a 1100 px: misma fila y 113 px de alto en todos (89 px en el modo compacto móvil) |
| v0.105.41 | `refactor/banner-crop-render` (imágenes, rama 1) | La portada del encabezado (tienda y perfil) se veía estirada ~6× en horizontal: el recorte 3:1 se forzaba a una banda de ~17:1 (`getCropStyle` solo es exacto si el contenedor tiene la proporción del recorte). Nuevo `CroppedCoverImage` (`features/global/components/media/`): mide la imagen al cargar, arma un marco con la proporción real del recorte y lo hace cubrir el contenedor centrado (como `object-fit: cover`, con unidades de contenedor `cqw`/`cqh`), así que se ve una franja del recorte sin deformar. `EntityBanner` lo usa para la portada. **Sigue guardando por coordenadas**: no cambia la base de datos ni los recortes ya guardados. Medido en la tienda de prueba: marco 3:1 exacto y misma escala en X e Y (1,1026). No se tocó la tienda pública (`product-card`, `product-image-gallery`) ni los demás sitios, cuyos contenedores sí respetan la proporción del recorte. Incluye la auditoría `agent-os/audits/media-unification.md` |
| (en revisión) | `fix/background-remover-restore-and-progress` (imágenes, rama 2) | Tres arreglos del quitafondos. (1) **El pincel no pintaba**: `drawOnCanvas` medía el mouse contra el canvas de trabajo, que vive en un contenedor `hidden` (caja de 0×0), así que las coordenadas salían infinitas y ni "Borrar" ni "Restaurar" dibujaban; además lo dibujado solo se veía al re-renderizar. Ahora la posición se mide contra el canvas sobre el que se dibuja (`mapPointerToCanvas`) y ese mismo canvas se refresca en cada trazo. (2) **"Restaurar" devuelve lo original**: antes copiaba de la imagen ya procesada, así que no podía recuperar lo que el modelo borró de más; ahora copia píxeles de la foto original (que el editor tiene en memoria durante la sesión, sin guardar nada extra) y solo lee y escribe el cuadrado bajo el pincel (`restoreBrushPatch`), no todo el canvas. (3) **Progreso real**: se quita el contador simulado de 0 a 90 % y se usa el callback `progress` de `@imgly/background-removal`; la descarga del modelo (primera vez) ocupa el 70 % de la barra con el texto "Descargando el modelo de IA..." y el procesamiento el resto; durante la inferencia, que no reporta nada, la barra pulsa. Probado en el navegador con una foto de prueba: descarga 3 → 70 %, procesa, el trazo de restaurar devuelve el celeste original, borrar y deshacer andan. También probado de punta a punta en el alta de producto real (subir → recortar → quitar fondo → "Usar imagen"): el archivo queda en el storage como WebP recortado y con transparencia, y quitarlo desde la interfaz lo borra. La etapa pasa a "procesando" cuando termina la descarga (antes seguía diciendo "descargando" ~14 s mientras el modelo se cargaba en memoria). Pendiente conocido: el pincel solo escucha eventos de mouse, no de toque. 25 tests nuevos |
| v0.105.19 | `fix/pos-mp-transfer-candidates-not-found` (Horacio, no es de la 3) | Arreglo del compañero: "Transferencias recibidas" del cobro con MercadoPago en el POS nunca encontraba una transferencia real. Incluye un test del servicio |
| v0.105.20 | `fix/background-remover-use-image-disabled` | En el editor de imagen, tras quitar el fondo, "Usar imagen" quedaba deshabilitado hasta abrir la pestaña "Editar detalles": los canvas que exporta ese botón viven en esa pestaña, que no se montaba hasta entrar. Ahora se monta siempre (oculta mientras no está activa). Además, al guardar, la imagen sin fondo se exportaba de 1 píxel (en blanco): `optimizeCanvas` recibía la calidad (0.85) en el lugar del tamaño máximo; ahora recibe cada cosa en su lugar |

---

## 4. Decisiones y alternativas descartadas

### Badge industrial (3n)
- **Elegido:** rectángulo, letra mono en mayúsculas, cuadradito de estado en `success`, `danger`, `warning` e `info`.
- **Descartado:** una versión con marcas de esquina tipo "mira". Las tablas ya usan esas marcas, y en una pantalla con tabla se iban a confundir.
- **Colores:** se mantienen con color (no se pasó a monocromo), pero menos pastel y sin bordes redondeados. Un solo mapa de variantes en lugar de clases sueltas.
- **Contador de campanita:** usa `variant="default"`. Con `primary` (translúcido) desaparecía sobre el botón naranja.

### SelectableChip y ToggleGroup (3e, tanda 1)
- **`SelectableChip`:** mismo lenguaje visual que el Badge, pero clickeable. Elegido: borde naranja, fondo suave y cuadradito.
- **`ToggleGroup`:** primera versión como barra plana pegada. Se descartó: parecía una barra de formulario y desentonaba. **Elegido:** bandeja con padding y separación entre opciones, que ocupa solo lo necesario. También se evaluó dejar dos chips sueltos; se prefirió la bandeja.
- **Tamaños:** `sm` y `md`. Un `xs` se puede agregar más adelante si hace falta.
- **No se hizo `SelectableCard`:** se propuso para tarjetas de opción, pero sus dos únicos usos eran código que nadie importa (ver sección 6).

### Tablas (3m)
- Un solo conjunto de globales para cabecera y filas. El grid de columnas de cada tabla vive en una constante por feature, no dentro del componente.

### BaseCard e IndustrialCard
No se reemplazan entre sí. `BaseCard` es la tarjeta general (94 archivos). `IndustrialCard` es la variante industrial con tira de datos (10 archivos); su modo `interactive` está pensado para tarjetas de un solo clic.

### Fechas, zona horaria e idioma (3k, solo análisis por ahora)
- El idioma de la interfaz, la región de formato y la zona horaria son tres cosas distintas. `en` no significa EE. UU.
- **Primera versión:** zona fija `America/Argentina/Buenos_Aires` para los momentos, UTC para fechas de calendario (vencimientos), región `AR`, y todo pasando por una sola función `resolveDisplayTimeZone()`.
- **Más adelante:** zona de cada persona (cookie con la zona del navegador, luego la cabecera `x-vercel-ip-timezone` de Vercel, luego Buenos Aires). Falta confirmar si esa cookie entra como funcional según el cartel de cookies.
- Detalle completo y escenarios: `agent-os/audits/locale-formatting.md`.

---

## 5. Excepciones: lo que se deja a propósito

| Qué | Por qué |
|---|---|
| `selectable-tile.tsx` (galería de medios) | La imagen ocupa todo el botón y lleva un tilde y un botón de borrar encima; un chip no sirve |
| `generic-step-indicator.tsx` | Es navegación entre pasos, no un grupo de opciones, y cambia de forma según la pantalla |
| `entity-banner.tsx` | Superficies clickeables que cubren todo el banner |
| `bottom-nav-bar.tsx` y `bottom-nav-item.tsx` | Ya son el componente global de navegación |
| `print-page-shell.tsx` | Página de impresión en blanco y negro, fuera del tema |
| `stores-list-keyboard-shortcuts-provider.tsx` | Disparador oculto (`aria-hidden`) |
| Botón flotante de Navi (`ai-assistant-panel.tsx`) | Tiene animaciones propias de la mascota |
| Chips con una X para quitar un valor (`options-variants-step.tsx`) | Se resuelve junto con el botón de ícono, no como un chip |

**Fuera de alcance por la tienda pública:** `variant-selector.tsx`, `product-image-gallery.tsx`, el `Badge` de shadcn y todo `features/storefront`.

---

## 6. Lo que viene

Ver `agent-os/audits/native-buttons-c-d.md` (botones restantes) y `agent-os/audits/locale-formatting.md` (fechas y números).

| Rama | Estado |
|---|---|
| Tanda 0 de la 3e: borrar código sin uso del checkout de varios pasos (`checkout-order-step`, `checkout-fulfillment-step`, `checkout-payment-step`, `pos-checkout-step-indicator`) y `storefront-home` | Hecho (v0.104.9) |
| 3e tanda 2: botones restantes a `Button` (cookie-banner, íconos de Navi, links de tabla) | Hecho (v0.104.10) |
| 3e tanda 3: `ToggleGroup` para QR/Transferencia, `SelectableChip` para los días de un horario, `Checkbox` del cartel de cookies | Hecho (v0.104.11) |
| 3e tanda 6: acordeón de la guía a `Collapsible` | Hecho (v0.104.13) |
| 3e tanda 5: unificar el índice de títulos del markdown y el selector de tienda de Navi | Analizada (ver 3t y 3u) |
| 3e tanda 7: stepper de días de aviso (vencimientos) y tarjetas de estadística del perfil | Hecho (v0.104.14) |
| 3p `refactor/number-field-stepper-style`: `NumberField` con el estilo de `NumberStepper` | Hecho (v0.104.15) |
| Cantidad del carrito del POS (`pos-cart-items`): evaluar si usa un stepper global | Pendiente |
| 3q `refactor/number-field-optional-stepper`: − y + opcionales en `NumberField` | Hecho (v0.104.16) |
| 3r `refactor/number-field-unit-select`: selector desplegable de unidad dentro de `NumberField` (recargo, peso, medidas) | Hecho (v0.104.17) |
| 3s `refactor/payment-method-cards`: tarjetas de métodos de pago | Hecho (v0.105.1) |
| 3t `refactor/navi-store-selector-shared`: selector y pantalla de bienvenida de Navi compartidos, textos a i18n | Hecho (v0.105.2; análisis en `agent-os/audits/duplications-tanda-5.md`) |
| 3u `refactor/markdown-editor-shared`: editor de markdown global para los dos formularios legales | Hecho (v0.105.5) |
| La fila de notificación de los popovers se unifica dentro de la 3g (`BellPopover`), no en una rama aparte | Pendiente |
| Diferido (feature, no refactor): método propio con nombre en cada pago y cuenta corriente de clientes. Análisis en `agent-os/audits/custom-payment-methods-and-customer-accounts.md` | Diferido |
| Deuda: `features/product-expiry/actions/get-nearest-expiry-batch.action.ts` usa Prisma directo; pasarlo a `data` y `service` (la acción de días de aviso ya se corrigió) | Pendiente |
| 3f overlays (diálogos de confirmación propios frente a `ConfirmDialog`, confirmar antes de desconectar MercadoPago / borrar imagen / borrar tema, lightbox, drawers crudos) | Analizada (ver `agent-os/audits/overlays-3f.md`). Rama 1 `confirm-dialog-adoption` hecha (v0.105.6); rama 2 `confirm-before-destructive` hecha (v0.105.7); rama 3 `image-lightbox` (incluye el formulario de contacto) hecha (v0.105.8). Serie 3f cerrada. Quedan: cambiar el visor de `ProductImageGallery` (compartido con la tienda pública) por `ImageLightbox` cuando el compañero termine su estilo; `contact-form-dialog` y `hero-section*` solo los usa la landing vieja `page.legacy.tsx`, candidata a borrarse |
| 3g campanas, popover de dirección y selects de filtro | Analizada (ver `agent-os/audits/bell-and-status-select-3g.md`). Rama 1 `bell-popover` hecha (v0.105.10); rama 2 `option-select` hecha (v0.105.11); rama 3 `address-popover-drawer` (popover de dirección de la caja) hecha (v0.105.12) |
| 3h superficies y skeletons; 3l navegación con idioma | Pendiente |
| 3i estados globales | Analizada (ver `agent-os/audits/global-states-3i.md`). Rama 1 `empty-state` hecha (v0.105.14); rama 2 `error-state` hecha (v0.105.15); rama 3 `spinner-and-skeletons` hecha (v0.105.21); rama 4 `feature/route-boundaries` hecha (v0.105.22); queda la auditoría de 404, sin permiso y URLs sin ruta (`audits/not-found-and-errors.md`) |
| Historial de actividad legible | Analizado (ver `agent-os/audits/activity-log-readable.md`). Ramas 1 y 2 hechas (v0.105.16, v0.105.17); rama 3 `refactor/activity-log-details` hecha (v0.105.18) |
| 3k formato de fechas y números (sub-ramas 3k-a a 3k-e) | Análisis hecho |
| Cargas de imagen sin criterio común (rama de media, aún sin número): definir qué capacidades lleva cada tipo de carga (una imagen, un conjunto, una elegida de una biblioteca): galería de archivos, recorte no destructivo (por coordenadas, sin tocar la original), quitar fondo (`@imgly/background-removal`, hoy solo en producto, `MediaField`, crear tienda y logo; no en el encabezado de la tienda ni en el perfil), borrado con confirmación (`useMediaManager.removeItem` borra el archivo sin preguntar). Antes de implementar, análisis con tabla de capacidades por pantalla | Pendiente (análisis primero) |
| Rama de tokens (`success`, `warning`, `info`, escalón `text-2xs`, escala de z-index) | Pendiente |
| `feature/eslint-conventions` (reglas para que los nativos no se vuelvan a acumular) | Diferida, con el compañero senior |

### Decisiones tomadas (2026-10-22)
1. Se borra el código sin uso del checkout de varios pasos y `storefront-home`.
2. Días de un horario en conflicto: `tone="warning"` en `SelectableChip` (reutilizable).
3. Stepper de días de aviso: `NumberStepper` global. El número va en un blanco más fuerte que el resto del control, para que se note que es el valor editable. Después reemplaza a los steppers viejos.
4. Tarjetas de estadística del perfil: `IndustrialCard interactive`. Falta ver si la tira superior (`target`/tag) queda bien o es mucha carga visual; si sobra, se usa sin tira.
5. Criterio de tarjetas: `IndustrialCard` para la tarjeta de sentido primario de una pantalla; `BaseCard` para las secundarias. La diferencia visual tiene que notarse, igual que la bandeja del `ToggleGroup`.

### Drawers
El patrón es `Dialog responsive="drawer-mobile"` (diálogo en escritorio, hoja inferior en celular). Quedan con el `Drawer` crudo de shadcn, para revisar en la 3f: `contact-form-drawer`, `address-item`, `account-notification-bell`, `store-notifier-button`, `notification-bell` y `ai-assistant-panel` (algunos pueden ser excepciones válidas, como el panel de Navi).

### Convención de nombres de rama
En inglés y descriptivas, con el prefijo `refactor|fix|feature/`, sin números de tanda ni palabras en español. Las tres de la 3e que llevan `tanda-N` quedaron así por historia.

### Campos numéricos y métodos de pago (2026-10-24)
- **Selector de unidad:** va dentro del `NumberField` como una celda propia (fondo, chevron fijo, línea divisoria), y es un **menú desplegable**, no un botón que rota el valor. El campo de peso de Horacio (`options-variants-step`, 4 copias a mano) se reemplaza por esta pieza.
- **− y +:** apagados por defecto y activables. Solo en enteros chicos con tope: días de aviso, vencimiento de presupuesto, cantidades de lote, transferir stock. Nunca en dinero ni en porcentajes (sueldo con paso 1000 o impuestos con paso 0,01 no sirven con botones).
- **Tarjetas de métodos de pago:** `BaseSurface` con esquinas rectas (son secundarias dentro de un diálogo, `IndustrialCard` queda para lo principal de la pantalla); dos líneas por tarjeta (nombre e interruptor arriba, estado y "Configurar" abajo); "Configurar" con ícono y texto (en celular las tarjetas ocupan una columna, así que entra; `hideTextOnMobile` del `Button` queda como respaldo); Cancelar sin rojo.
- **Etiqueta del recargo:** pasa de "Recargo (%)" a "Recargo", porque la unidad vive en el selector.
- Diagrama usado: artefacto compartido en la sesión del 2026-10-24.

### Decisiones abiertas
- Formato de fechas: zona fija vs por tienda, formato numérico en tablas, tratamiento de emails y PDF.

---

## 7. Trampas conocidas

- **`Button variant="ghost"` fuerza `text-foreground`** y pisa el color que le pases por `className`. Para un color propio usar el modificador `!` (`text-destructive!`).
- **No poner un `<Text size=...>` dentro de un `Badge`:** el tamaño del texto interno le gana al del badge y queda más grande que los demás (pasó con "propietario", "mi cuenta" y "principal"). El `Badge` ya define su tamaño con `size`.
- **El `Button` se achica al apretar** (`active:scale-[0.9]`). En filas de ancho completo se ve mal: pasar `active:scale-100` en `className` (desde v0.104.12 el `className` puede pisarlo).
- **`tsc` puede saltarse la verificación** si existe el archivo local corrupto `features/employees/__tests__/access-gating.test.ts` (ignorado por git, regla `access-*`). Si `tsc` no da errores de tipos reales, buscarlo y apartarlo, o borrarlo.
- **Caché de Turbopack:** tras cambiar de rama con el servidor corriendo pueden aparecer errores raros (`X is not defined`, `MISSING_MESSAGE`, `CJS module can't be async`). Detener el servidor, borrar `.next` y volver a levantar.
- **Base de datos de desarrollo compartida:** correr `prisma migrate dev` desde una rama modifica la base de todos, y el código de esa rama todavía no está en `dev`. Resultado típico: tablas que "no existen" para los demás. Mergear el código antes, o usar una base propia. En producción: primero el código de `dev` en `main`, después `prisma migrate deploy`.
- **Errores de hidratación con fechas:** formatear una fecha sin zona horaria fija da distinto en el servidor (UTC) y en el navegador. Ver 3k.
- **Finales de línea:** muchos archivos están en CRLF; los avisos de git sobre CRLF son inofensivos. Guardar siempre en UTF-8 para no romper tildes ni guiones largos.
- **Tests:** la suite de unidad está al día (`bun run test`, un proceso por archivo). Los 49 tests de base de datos están fuera hasta que haya una base de pruebas: ver `agent-os/test-database.md`.
