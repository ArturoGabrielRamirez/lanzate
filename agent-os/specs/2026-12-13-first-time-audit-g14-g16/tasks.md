# Tareas: corrección de registro (G16) y estados vacíos (G14)

Plan escrito: 2026-12-13 (revisado con `reviews/plan-review-1.md`). Rama: **`feature/first-time-guidance`** (la misma del spec original).

Plan aprobado: 2026-12-13. La implementación todavía no empezó: el usuario pidió commitear el plan y esperar antes de arrancar (Tarea 0 y etapa 6a).

Este trabajo es parte de [`2026-12-08-first-time-guidance`](../2026-12-08-first-time-guidance/tasks.md) (G14 y G16 de su catálogo). Sus etapas son **1, 2A, 3, 2B, 4, 3b y 5** (hechas); acá siguen **6a y 6b (G16)** y **7A y 7B (G14)**. Leé `spec.md` de esta carpeta primero. Estados y reglas: `agent-os/standards/feature-pipeline.md`.

Reglas para todas las etapas:
- Imports con `@/`. Archivos en kebab-case. Textos en `messages/es.json` y `messages/en.json` **a la vez**, junto a la clave hermana. Voseo, tildes, sin `¡…!`, sin el nombre de la persona.
- Interfaz solo con globales (`EmptyState`, `Button`, `Text`, `Title`). **No se toca `Item`** ni `EmptyState`. Sin `<div>` ni `<button>` a mano para el vacío. Los `Link` son los de `@/i18n/navigation`.
- Sin migración, sin Prisma, sin acciones nuevas, sin permisos nuevos. No se toca `features/storefront` ni `app/[locale]/s/`.
- No se toca el flujo de términos, el correo de confirmación ni los textos legales. Sin fila en `legal/06` (spec §10, D6).
- En `branch-list-container.tsx`, `employees-page-content.tsx`, `sale-event-list-container.tsx`, `order-list-container.tsx`, `cash-registers-page-content.tsx` y `expiry-reports-container.tsx` **no se agregan componentes ni tipos exportados** (reglas 6 y 7 de `list-pages-audit.test.ts`).
- Antes de cualquier filtro de tests, listar qué archivos agarra. Nunca un `*.integration.test.ts` (el `signup-form.integration.test.tsx` **no se corre**).
- Cada etapa termina con `bunx tsc --noEmit` y `bunx eslint <archivos tocados>` sin errores nuevos.
- Los commits de `es.json`/`en.json` se hacen apenas cierra cada etapa (otras sesiones comparten esos archivos).

## Tarea 0: avisar a Arturo (antes de la etapa 6a)

Estado: pendiente
Quién: el coordinador con el usuario (no es código).
Depende de: nada. **Se hace antes de empezar la 6a**, porque la etapa 6 ya toca su zona.

- [ ] Avisarle a Arturo, con esta lista (spec §11), qué archivos de su zona se tocan y cuándo:
  - *6a/6b:* `app/[locale]/(public)/signup/page.tsx`, `signup/confirmation/page.tsx`, `login/page.tsx`, `reset-password/page.tsx`, `reset-password/update/page.tsx`, `reset-password/confirmation/page.tsx`, y las claves `auth.signup.*`, `auth.login.page.links`, `auth.resetPassword.*`, `auth.resetPasswordUpdate.page.links`.
  - *7A:* `features/sale-events/components/sale-event-list-container.tsx` (Campañas), `features/stores/components/store-coming-soon.tsx` (afecta a 9 pantallas) y las páginas `operations/suppliers`, `operations/purchase-orders`, `products/categories`.
  - *7B:* `features/employees/components/employees-page-content.tsx` (una prop), `features/stores/components/branch-list-container.tsx` (el título), `features/product-expiry/components/batch-list-empty-state.tsx` (Lotes), `features/product-expiry/components/expiry-reports-container.tsx` (Reportes), `features/stores/components/settings/appearance/store-theme-empty-state.tsx` (solo sus claves) y las claves de `es.json`/`en.json` correspondientes.
- [ ] Pedirle que confirme que no tiene ramas abiertas sobre esos archivos ni sobre `es.json`/`en.json`, o que las mergee antes.

Criterio de terminado: Arturo avisado y sin objeciones.

**Tabla de etapas**

| Etapa | Qué | Estado |
|---|---|---|
| 0 | Aviso a Arturo | pendiente |
| 6a | G16, tanda 1: registro, confirmación y baja de «Contactanos» en las seis pantallas de cuenta | pendiente |
| 6b | G16, tanda 2: ajustes con los hallazgos de la auditoría manual | pendiente (espera `reviews/stage-6-audit-1.md`) |
| 7A | G14: regla en el refactor-log, Órdenes, Campañas, `StoreComingSoon` | pendiente |
| 7B | G14: Cajas, Lotes, Temas, Empleados, Sucursales, Reportes | pendiente |

Orden: **0 → 6a → 7A → 7B**, con la **6b** cuando llegue la auditoría (puede ir antes o después de la 7). La 7A puede empezar con la 6a cerrada, sin esperar a la 6b. La 7 no depende de la 6 por contenido; va después para que `es.json`/`en.json` tengan commits separados. Si hay que recortar, ver el último apartado.

---

## Etapa 6a: G16, tanda 1 (registro, confirmación y «Contactanos»)

Estado: pendiente
Depende de: Tarea 0
Objetivo: que el tramo «crear cuenta → confirmar correo» tenga tildes, un solo voseo y ningún botón que no funciona, y que login y reset-password pierdan el mismo botón.

Tareas (la hace `feature-implementer`; ~8 archivos de código más los dos de mensajes):
- [ ] `app/[locale]/(public)/signup/page.tsx`: quitar el bloque `needHelp` + `helpLink` (`:111-122`) y `const tNav = await getTranslations("nav")` (`:50`). Dejar «¿Ya tenés una cuenta? Iniciar sesión».
- [ ] `app/[locale]/(public)/signup/confirmation/page.tsx`: quitar el `<div>` de ayuda del pie (`:67-78`) y `tNav` (`:39`). Dejar el `Button asChild` a `/login`. Revisar que no quede un import sin usar.
- [ ] `app/[locale]/(public)/login/page.tsx`: quitar el bloque `needHelp` + `helpLink` (`:100-106`). **No quitar `tNav`** (se usa en `:46-47`).
- [ ] `app/[locale]/(public)/reset-password/page.tsx` (`:75-81`, `tNav` `:27`), `reset-password/update/page.tsx` (`:83-89`, `tNav` `:43`), `reset-password/confirmation/page.tsx` (`:71-77`, `tNav` `:42`): quitar el bloque y el `tNav` si ya no se usa en la página (verificar con `Grep`), sin dejar imports sin usar.
- [ ] `messages/es.json`: aplicar la tabla de `spec.md` §6.1 sobre `auth.signup.*` (tildes, voseo, «Te enviamos», «Creando tu cuenta…»). Quitar `needHelp` y `helpLink` de `auth.signup.page.links`, `auth.login.page.links`, `auth.resetPassword.page.links` y `auth.resetPasswordUpdate.page.links`, y los objetos `links` de `auth.signup.confirmation` y `auth.resetPassword.confirmation`.
- [ ] `messages/en.json`: quitar las mismas claves; revisar que el texto de `auth.signup.*` no tenga errores. Mismo conjunto de claves que `es`.
- [ ] Barrido: leer `features/auth/components/SignupForm.tsx` y `ResendConfirmationForm.tsx` y buscar textos escritos en el código (no en `es.json`); si hay, pasarlos a claves de `auth.signup.*` (es/en). Revisar también los mensajes de error de validación que **este** formulario muestra (esquema de registro) por tildes y voseo.
- [ ] `Grep` de `needHelp` y `helpLink` en `app/`, `features/` y `messages/`: tiene que quedar **sin resultados**.
- [ ] Actualizar la tabla de etapas del `tasks.md` original (`2026-12-08-first-time-guidance/tasks.md`): filas 6a, 6b, 7A y 7B con enlace a esta carpeta, y una línea en el «Fuera de alcance» de su `spec.md` («G14 y G16: ver `2026-12-13-first-time-audit-g14-g16`»).

Criterio de terminado:
- Las seis pantallas de cuenta (`/signup`, `/signup/confirmation`, `/login`, `/reset-password`, `/reset-password/update`, `/reset-password/confirmation`) sin «Contactanos» ni «¿Necesitás ayuda?»; registro y confirmación con tildes y un único voseo; `es` y `en` con las mismas claves; `tsc` y `eslint` limpios.

Tests de la etapa (los escribe `feature-tester`):
- `__tests__/features/auth/signup-messages.test.ts` (nuevo): sin formas sin tilde conocidas ni `Únete`/`Empieza`/`Hemos enviado`/`reenvía` en `es.auth.signup`; `needHelp`/`helpLink` no existen en ninguno de los dos idiomas en `auth.signup`, `auth.login`, `auth.resetPassword` ni `auth.resetPasswordUpdate`.
- `__tests__/app/signup/confirmation.test.tsx` (actualizar): sin texto `helpLink`/`needHelp`, sin elemento `cursor-not-allowed`; el enlace a `/login` sigue.
- Login y reset-password: buscar con `Grep` tests existentes que afirmen «Contactanos» o `needHelp` y actualizarlos; si no hay, un test chico nuevo (`__tests__/app/auth-pages-no-help-link.test.tsx`) que verifique que el fuente de las seis páginas de cuenta no contiene `needHelp`/`helpLink`.
- `__tests__/features/auth/pages.test.tsx` (revisar el mock de `auth.signup.page` y quitar `links.helpLink`/`needHelp` si están).
- Siguen pasando: `__tests__/features/global/messages-parity.test.ts`, `__tests__/features/auth/components.test.tsx`.

Prueba manual (la hace el usuario):
1. Las seis pantallas de cuenta en `es` y `en`: sin «Contactanos»; registro y confirmación con tildes.
2. Registrarse con un correo nuevo: el mensaje de éxito y la pantalla de confirmación se leen bien.
3. Tema claro y oscuro, móvil y escritorio: el pie de cada pantalla no quedó con un hueco raro (login y reset-password incluidos).

### Auditoría manual de G16 (la hace el usuario; paso aparte, **entre la 6a y la 6b**)

Cómo entra al flujo: el coordinador commitea la 6a y le pasa al usuario los pasos de abajo con la 6a ya en su servidor local. El usuario **no** corrige nada: anota. El resultado se guarda como `reviews/stage-6-audit-1.md` en esta carpeta (una línea por punto: qué vio, captura si algo se ve mal, y a qué lista pertenece cada hallazgo: *texto de G16*, *pendiente de otra rama*, *anotar para la abogada o para Supabase*). Esa lista decide la 6b. **No bloquea la 7A**: la 6a queda `hecha` al cerrar su criterio y la 6b se abre cuando llega el archivo.

Pasos (cuentas nuevas con correos de prueba; el correo se mira en la bandeja real):
1. Crear cuenta con email y contraseña: en `/signup/confirmation` anotar qué se ve (¿dice a qué correo se mandó?, botón de reenvío, ¿ya no hay ayuda deshabilitada?) y si los textos del registro suenan bien en `es` y `en`.
2. **Sin confirmar el correo**, ir a login e intentar entrar: qué mensaje aparece y si ofrece reenviar la confirmación.
3. Hacer clic en el enlace del correo: dónde se cae (términos, dashboard o reclamo de pedidos) y cuánto tarda.
4. En `/accept-terms`: qué ve una persona de primera vez (solo observar; no se cambia).
5. Primer ingreso al dashboard: que aparezca la guía de G1 y nada raro entre medio.
6. Repetir con Google y con un correo ya registrado: qué dice el registro si ya existe.
7. Mirar el correo recibido: asunto, idioma, tuteo o voseo. Solo anotar para pasarlo a la abogada o a Supabase.

---

## Etapa 6b: G16, tanda 2 (ajustes con los hallazgos)

Estado: pendiente (se abre cuando existe `reviews/stage-6-audit-1.md`)
Depende de: 6a y la auditoría manual
Objetivo: aplicar los hallazgos de texto de la auditoría; no cambia flujos.

Tareas (la hace `feature-implementer`, solo si hay hallazgos de texto):
- [ ] Leer `reviews/stage-6-audit-1.md` y aplicar **solo** los hallazgos marcados *texto de G16* (claves de `auth.signup.*`, `auth.login.*` mientras sean textos del tramo, `es` y `en` a la vez).
- [ ] Los hallazgos *pendiente de otra rama* se copian al apartado «Pendientes anotados» del mismo archivo de la auditoría (sin código) y, si el coordinador lo pide, al `agent-os/refactor-log.md` §6 «Lo que viene».
- [ ] Los hallazgos *para la abogada o Supabase* (correo, términos) se anotan como fila en `agent-os/legal/06-propuesta-de-cambios-en-la-app.md` **solo** si cambian lo que dicen los textos legales o el correo; si no, quedan en el archivo de la auditoría.
- [ ] Fila de historial de G16 en `agent-os/refactor-log.md` §3 (texto en `spec.md` §6.4, versión para G16).

Criterio de terminado:
- Hallazgos de texto aplicados (o la auditoría postergada por el usuario y la etapa cerrada sin cambios), fila en el refactor-log, `tsc` y `eslint` limpios.

Tests de la etapa: los de la 6a más, si se agregan textos, ampliar `signup-messages.test.ts`.

Prueba manual: repetir los pasos de la auditoría que tuvieron hallazgos.

---

## Etapa 7A: G14, regla de estados vacíos, Órdenes, Campañas y «próximamente»

Estado: pendiente
Depende de: Tarea 0 (la 6a ya cerrada solo por el orden de commits de `es.json`/`en.json`; no necesita la 6b)
Objetivo: fijar por escrito qué dice un estado vacío y aplicarlo en lo que la persona nueva ve primero: Órdenes, Campañas y las pantallas «próximamente». **Es el mínimo para el lanzamiento.**

Tareas (~13 archivos de código):

*Regla y documentación*
- [ ] `agent-os/refactor-log.md`: sección «Estados vacíos (regla G14…)» en el §4 con el texto de `spec.md` §6.4 (punto 1 con el criterio de D3); enlace desde la fila del catálogo (`:73`); fila de historial en el §3.

*Órdenes (zona de Horacio)*
- [ ] `features/sales/types/components.ts` (`OrderListContainerProps`) y `features/sales/types/order-listing.types.ts` (`OrderListFetcherProps`): `canSell: boolean`.
- [ ] `app/[locale]/(private)/stores/[subdomain]/orders/(list)/page.tsx`: calcular `canStartSale(accessContext)` una vez y pasarlo a `OrdersToolbar` y a `OrderListFetcher`.
- [ ] `features/sales/components/order-list-fetcher.tsx`: pasar `canSell` al contenedor.
- [ ] `features/sales/components/order-list-container.tsx`: título por caso (`noOrders` / `noResultsTitle`), descripción (`noOrdersDescriptionLine1/2` / `noResultsFiltered`), acción «Nueva venta» (`Button size="sm" asChild` + `Link` de `@/i18n/navigation` a `LAYOUT_NEW_SALE_ROUTE`, solo sin filtros y con `canSell`) y «Limpiar filtros» (`Button variant="outline" size="sm" asChild` + `Link` de `@/i18n/navigation` a `/stores/${subdomain}/orders`, solo con filtros).
- [ ] `messages/es.json` y `en.json`: `orders.list.noOrders`, `noOrdersDescriptionLine1/2`, `noResultsFiltered` (valores nuevos), `noResultsTitle`, `clearFilters` (claves nuevas; reusar `orders.list.newSale`).

*Campañas*
- [ ] `features/sale-events/components/sale-event-list-container.tsx`: `description` sin filtros (`emptyStateDescription`, que nombra «Nueva campaña» entre comillas: el botón vive en `sale-events-page-content.tsx` y no se repite) y acción «Limpiar filtros» con filtros (`Link` de `@/i18n/navigation` a `/stores/${subdomain}/products/promotions`).
- [ ] `messages/es.json` y `en.json`: `store.saleEvents.emptyState`, `emptyStateWithFilters` (valores nuevos), `emptyStateDescription`, `clearFilters`.

*«Próximamente» (las 9 pantallas)*
- [ ] `features/stores/components/store-coming-soon.tsx`: pasar de `Item` a `EmptyState` (`ClockFading`, título; descripción = **siempre** `notAvailable` + línea propia si la hay); quitar `opacity-50 hover:opacity-100`.
- [ ] `app/[locale]/(private)/stores/[subdomain]/operations/suppliers/page.tsx`, `operations/purchase-orders/page.tsx`, `products/categories/page.tsx`: pasar la `description` (`store.comingSoon.suppliers`, `purchaseOrders`, `categories`).
- [ ] `messages/es.json` y `en.json`: `store.comingSoon.notAvailable`, `suppliers`, `purchaseOrders`, `categories`. `default`: quitarla solo si ningún otro archivo la lee (`Grep`).

*Cierre de la 7A*
- [ ] `Grep`: Órdenes y Campañas sin `<div>` armando el vacío; sin claves huérfanas; paridad `es`/`en`.
- [ ] Confirmar que **no** se tocó `features/storefront` ni `storefront.promotions` (D5).

Criterio de terminado:
- Una tienda nueva ve «Todavía no hay órdenes» con «Nueva venta» (solo si puede vender) y «Todavía no tenés campañas» con la explicación y «Nueva campaña» nombrado.
- Con filtros sin resultados, Órdenes y Campañas dicen «Ninguna/o … coincide con los filtros» y ofrecen «Limpiar filtros»; nunca la explicación de «tienda nueva».
- Las nueve pantallas «próximamente» muestran «Esta sección todavía no está disponible.», con el marco de `EmptyState` y sin botón; Proveedores, Órdenes a proveedor y Categorías suman su línea.
- `tsc`, `eslint` y los tests de abajo pasan; el refactor-log tiene la sección y la fila.

Tests de la etapa (los escribe `feature-tester`):
- `__tests__/features/sales/orders-list.test.tsx` (actualizar: `:494` y `:500`; `renderContainer` con `canSell`): sin filtros, título `noOrders`, «Nueva venta» solo con `canSell`; con filtros, título `noResultsTitle` y «Limpiar filtros» con `href` a `/stores/<subdomain>/orders`, sin «Nueva venta».
- `__tests__/features/sale-events/sale-events-list.test.tsx` (actualizar `:459`): título, descripción y «Limpiar filtros».
- `__tests__/features/stores/components/store-coming-soon.test.tsx` (nuevo): `EmptyState`, sin `opacity-50`, siempre `notAvailable`, más la línea propia si la hay.
- `__tests__/features/global/empty-states-messages.test.ts` (nuevo): paridad `es`/`en` de las claves nuevas de la 7A; ningún título de «sin datos» contiene «No se encontraron» ni empieza con «Sin »; se amplía en la 7B.
- Siguen pasando: `list-pages-audit.test.ts`, `messages-parity.test.ts`, `product-list-container-empty.test.tsx`, `product-list-container-first-product.test.tsx`.

Prueba manual (la hace el usuario; escritorio y móvil, `es` y `en`, tema claro y oscuro):
1. Tienda nueva sin órdenes: Órdenes dice «Todavía no hay órdenes» con «Nueva venta»; con un empleado sin permiso de vender, sin botón.
2. En una tienda con órdenes, buscar algo que no existe: «Ninguna orden coincide con los filtros» y «Limpiar filtros» que vuelve a la lista completa.
3. Campañas sin campañas: la línea explica qué es una campaña y nombra «Nueva campaña». Buscar algo que no existe: «Limpiar filtros».
4. Menú: Proveedores, Órdenes a proveedor y Categorías con el marco punteado, sin opacidad, sin botones y con su línea. Abrir también Docs de la tienda y Ajustes del perfil: «Esta sección todavía no está disponible.» con el marco nuevo.
5. La sección Promociones de la tienda pública no cambió.
6. `en`: los textos entran sin cortes.

---

## Etapa 7B: G14, Cajas, Lotes, Temas, Empleados, Sucursales y Reportes

Estado: pendiente
Depende de: 7A (la regla y el archivo de test de mensajes)
Objetivo: aplicar la regla al resto de las pantallas con vacío.

Tareas (~9 archivos de código):

*Cajas (zona de Horacio)*
- [ ] `features/cash-registers/components/admin/cash-registers-page-content.tsx` (`:179-189`): los tres vacíos con descripción; «Nueva caja» en el vacío sin filtros con `canConfigure && createBranchId` (mismo `onClick` que la barra); sin `canConfigure`, la línea «Quien administra la tienda puede crear cajas.»; «Limpiar filtros» con `setParams` (`search`, `branchId`, `status`, `pending`, `page`) cuando `isFiltered`.
- [ ] `messages/es.json` y `en.json`: `store.cashRegisters.list.empty`, `list.emptyFiltered`, `noBranches` (valores nuevos), `list.emptyDescription`, `list.emptyDescriptionNoPermission`, `list.clearFilters`, `noBranchesDescription`.

*Reportes de vencimiento*
- [ ] `features/product-expiry/components/expiry-reports-container.tsx`: título por caso (`emptyTitle` / `emptyFilteredTitle`); con filtros, acción «Limpiar filtros» (`Button variant="outline" size="sm"`) que llama al setter de `useQueryStates` poniendo en `null` `search`, `status`, `type`, `batchId` y `page` (confirmar contra `expiry-reports-filters.tsx` qué claves escribe); sin filtros sigue «Ir a Lotes».
- [ ] `messages/es.json` y `en.json`: `store.productExpiry.reportsPage.emptyFilteredTitle` (nueva), `clearFilters` (nueva), `emptyFiltered` (valor nuevo).

*Lotes, Temas, Empleados, Sucursales (solo texto y retoques de una línea)*
- [ ] `features/product-expiry/components/batch-list-empty-state.tsx`: descripción en los dos casos (`noResultsDescription` para filtros).
- [ ] `features/employees/components/employees-page-content.tsx` (**zona de Arturo**): `description` en el primer `EmptyState` (`:181`).
- [ ] `features/stores/components/branch-list-container.tsx` (**zona de Arturo**): título por caso (`emptyTitle` / `emptyFilteredTitle`) en `:119`.
- [ ] `features/stores/components/settings/appearance/store-theme-empty-state.tsx`: **sin cambio de código**; solo las claves `store.appearance.themeEmpty.title` («Todavía no hay temas») y `description` (spec §6.2).
- [ ] `messages/es.json` y `en.json`: `store.productExpiry.emptyState.noBatches`, `noBatchesDescription`, `noResults` (valores), `noResultsDescription` (nueva); `store.appearance.themeEmpty.title` y `description` (valores); `store.employees.noActiveEmployees` (valor) y `noActiveEmployeesDescription` (nueva); `store.branches.emptyTitle`, `emptyDefault`, `emptyFiltered` (valores) y `emptyFilteredTitle` (nueva).

*Cierre*
- [ ] `Grep`: ninguna pantalla de la lista con el vacío armado en `<div>`; sin claves huérfanas (por ejemplo `store.branches.emptyFiltered` sigue en uso); paridad `es`/`en`.
- [ ] Anotar en `agent-os/refactor-log.md` §6 «Lo que viene» el pendiente `es.json:1994` («Sin campañas activas» del panel admin).

Criterio de terminado:
- Una tienda nueva ve «Todavía no hay …» con una línea que explica la sección, y «Nueva caja» solo si puede hacerlo.
- Con filtros sin resultados, Cajas y Reportes ofrecen «Limpiar filtros»; Empleados, Sucursales y Lotes mandan a la barra de filtros; ninguna muestra la explicación de «tienda nueva».
- Ningún título de vacío empieza con «Sin » (Temas incluido).
- `tsc`, `eslint` y los tests de abajo pasan.

Tests de la etapa (los escribe `feature-tester`):
- `__tests__/features/stores/branches-list.test.tsx` (actualizar): título por caso.
- `__tests__/features/employees/employees-list.test.tsx` (actualizar): descripción del vacío sin datos; el filtrado sigue igual.
- `__tests__/features/cash-registers/cash-registers-screen.test.tsx` (`:335`) y `cash-registers-list.test.tsx` (actualizar): los tres vacíos; «Nueva caja» solo con `canConfigure && createBranchId`; línea sin permiso; **«Limpiar filtros» llama a `setParams` con `{ search: '', branchId: '', status: '', pending: '', page: 1 }`**; caso de `pending` con `canSupervise=false` (`isFiltered` no lo cuenta: ni vacío filtrado ni botón; confirmar el comportamiento real y dejarlo escrito).
- `__tests__/features/product-expiry/components/batch-list-empty-state.test.tsx` (nuevo).
- `__tests__/features/product-expiry/expiry-reports-ui.test.tsx` (actualizar): sin filtros, `emptyTitle` y «Ir a Lotes»; con filtros, `emptyFilteredTitle`, «Limpiar filtros» y sin «Ir a Lotes»; el clic llama al setter con las claves en `null`.
- `__tests__/features/stores/components/store-theme-empty-state.test.tsx` (nuevo, chico): título «Todavía no hay temas», descripción y botón que llama a `onCreate`.
- `__tests__/features/global/empty-states-messages.test.ts` (ampliar): claves nuevas de la 7B; ningún título de vacío empieza con «Sin » (incluye `themeEmpty.title`, `store.branches.emptyTitle` y `noBranches` de Cajas).
- Siguen pasando: `list-pages-audit.test.ts`, `messages-parity.test.ts`.

Prueba manual (la hace el usuario; escritorio y móvil, `es` y `en`, tema claro y oscuro):
1. Cajas: sin cajas, con «Nueva caja»; con un empleado sin `canConfigure`, la línea de «quien administra»; filtro sin resultados: «Limpiar filtros». Si hay una tienda sin sucursales activas, la línea que manda a Sucursales.
2. Lotes sin lotes y con filtro sin resultados; Reportes de vencimiento sin reportes (con «Ir a Lotes») y con filtro sin resultados («Ningún reporte coincide con los filtros» y «Limpiar filtros» que restablece la lista); Temas sin temas («Todavía no hay temas» y la descripción nueva).
3. Empleados y Sucursales (si hay una cuenta sin datos): textos nuevos; buscar algo que no existe: el título de filtros.
4. `en`: los textos entran sin cortes.

---

## Estimación

Supuestos: una etapa por sesión de trabajo; revisión y tests en la sesión siguiente; la auditoría manual de G16 la hace el usuario en paralelo (~45 minutos con cuentas de prueba); la Tarea 0 es un mensaje a Arturo (~0,25 jornada incluyendo la espera de respuesta, que puede correr en paralelo con la preparación).

| Etapa | Implementación | Revisión y tests | Total aproximado |
|---|---|---|---|
| 0. Aviso a Arturo | 0,1 | 0 | 0,1 |
| 6a. G16 tanda 1 (6 páginas de cuenta + mensajes) | 0,5 | 0,5 | 1 |
| 6b. G16 tanda 2 (según los hallazgos) | 0,25 | 0,25 | 0,5 |
| 7A. G14 regla + Órdenes + Campañas + «próximamente» (~13 archivos de código, 3 tests actualizados y 2 nuevos) | 0,75 | 0,5 | 1,25 |
| 7B. G14 Cajas + Reportes + Lotes + Temas + Empleados + Sucursales (~9 archivos de código, 5 tests actualizados y 3 nuevos) | 0,75 | 0,5 | 1,25 |
| **Total** | **~2,35** | **~1,75** | **~4 jornadas** (unos 5 a 6 días corridos con la auditoría y los rebotes) |

**Si no entra todo** (lanzamiento público tentativo ~14 a 18/12 según la hoja de ruta; confirmar con Horacio si sigue vigente): el mínimo es **Tarea 0 + 6a + 7A completa** (en ese orden; la 7A es la regla + Órdenes + Campañas + `StoreComingSoon` con sus tres páginas, sin partirla). Se pueden dejar para después la **7B** (Cajas, Reportes, Lotes, Temas, Empleados, Sucursales) y la **6b** con su auditoría.
