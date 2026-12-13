# Spec: corrección de registro (G16) y estados vacíos (G14)

Plan escrito: 2026-12-13. Rama: **`feature/first-time-guidance`** (la misma, sin rama nueva).

**Este trabajo es parte del spec original** [`agent-os/specs/2026-12-08-first-time-guidance/`](../2026-12-08-first-time-guidance/spec.md): cubre **G16** (alta de cuenta) y **G14** (estados vacíos) de su catálogo, que el spec original dejó para "ramas siguientes" (`spec.md` original §12, y `tasks.md` original, etapa 1 y etapa 5). Acá se continúa la numeración de etapas del `tasks.md` original: **Etapa 6 = G16** y **Etapa 7 = G14**. Requisitos: [`planning/requirements.md`](planning/requirements.md) (confirmados por el usuario, sin ❓).

## 1. Resumen

- **Se construye:** (a) la corrección de los textos de registro y de «Revisá tu bandeja de entrada» (tildes, un solo voseo) y la baja del botón deshabilitado «¿Necesitás ayuda? Contactanos» **en las seis pantallas de cuenta que lo tienen** (registro, confirmación, login y las tres de reset-password); (b) una **regla escrita de estados vacíos** en el refactor-log y su aplicación pantalla por pantalla, con `EmptyState`.
- **Pantallas de G14:** Órdenes, Empleados, Campañas, Sucursales, Cajas, Lotes, Reportes de vencimiento (título por caso y «Limpiar filtros»), Temas de apariencia, y `StoreComingSoon` (Proveedores, Órdenes a proveedor y Categorías con línea propia; las otras seis con `notAvailable`). «Promociones» (`es.json:7820`) es la tienda pública: se verificó y **no se toca** (confirmado por el usuario, D5). Productos queda como está (G4).
- **Etapas:** 6a (G16 tanda 1), 6b (G16 tanda 2, tras la auditoría manual), 7A (regla, Órdenes, Campañas, «próximamente») y 7B (Cajas, Lotes, Temas, Empleados, Sucursales, Reportes).
- **No se construye:** soporte o contacto, rediseño del reenvío de confirmación, flujo de términos, correo de confirmación, textos legales, proveedores, órdenes de compra, categorías, estructura o lógica de empleados y sucursales.
- **Sin base de datos, sin migración, sin permisos nuevos, sin acciones de servidor nuevas.** Es todo interfaz y texto.
- **Auditoría manual de G16** (el usuario, con cuentas nuevas): paso aparte, con sus hallazgos alimentando la etapa 6b (ver `tasks.md`).
- **Aviso previo a Arturo (Tarea 0):** el trabajo toca archivos de su zona (§11); se le avisa con la lista ampliada antes de implementar la 6a.

## 2. Estado del código de partida

Verificado leyendo el código el 2026-12-13.

| Qué | Dónde | Hoy | Qué cambia |
|---|---|---|---|
| Página de registro | `app/[locale]/(public)/signup/page.tsx:111-122` | Bloque «¿Necesitás ayuda?» + `<span>` deshabilitado con `title={tNav("comingSoon")}` (`:118`; `tNav` se declara en `:50`) | Se quita el bloque y `tNav`. Queda solo «¿Ya tenés una cuenta? Iniciar sesión» |
| Página de confirmación | `app/[locale]/(public)/signup/confirmation/page.tsx:67-78` | Mismo bloque en el pie (`title={tNav(...)}` en `:73`); `tNav` en `:39` | Se quita el bloque y `tNav`. El pie queda con el botón «Volver a iniciar sesión» |
| Formulario de registro | `features/auth/components/SignupForm.tsx:47-95` | Textos desde `auth.signup.form.*`; redirige a `/signup/confirmation` (`:55`) | Solo textos (claves en `es.json`). Sin cambios de código salvo que el barrido encuentre un texto fijo |
| Reenvío | `features/auth/components/ResendConfirmationForm.tsx:17,31` | Pide volver a escribir el correo | **No se toca** (anotado como pendiente) |
| Textos de registro y confirmación | `messages/es.json:388-415` (hoy `auth.signup.*`, ver tabla del §6.1), `en.json` mismas claves | Sin tildes y voseo/tuteo mezclado; `Únete`, `Empieza` | Se corrigen (§6.1) y se quitan 4 claves de «Contactanos» |
| Mismo botón «Contactanos» en login y reset-password | `login/page.tsx:100-106` (`tNav` en `:40` **se sigue usando** en `:46-47`: no se quita), `reset-password/page.tsx:75-81` (`tNav` `:27`), `reset-password/update/page.tsx:83-89` (`tNav` `:43`), `reset-password/confirmation/page.tsx:71-77` (`tNav` `:42`) | Igual de deshabilitado; claves `auth.login.page.links`, `auth.resetPassword.page.links`, `auth.resetPasswordUpdate.page.links`, `auth.resetPassword.confirmation.links` (`es.json:437-441, 501-505, 547-549, 565-569`) | **Entra al alcance por decisión del usuario (D4)**: se quita el bloque en las 4 páginas y sus claves, igual que en registro |
| `EmptyState` global | `features/global/components/empty-state/empty-state.tsx` | Props `icon`, `title`, `description`, `action`, `size`, `rounded` (`rounded="control"` por defecto); envuelve a `Item` | **No se modifica** (regla del proyecto: no tocar `Item`) |
| Regla de vacíos | `agent-os/refactor-log.md:73` (fila del catálogo) | Describe el componente, no cuándo ni qué decir | Se agrega la sección «Estados vacíos» en §4 y se enlaza desde la fila (§5.1) |
| Referencia de G4 | `features/products/components/product-list-container.tsx:160-187` | Título/descripción según `isStoreWithoutProducts` y filtros; acción «Limpiar filtros» o «Crear producto» si `canCreate` | Es el modelo. No se toca |
| Órdenes | `features/sales/components/order-list-container.tsx:76-90`; fetcher `order-list-fetcher.tsx:27-34`; `es.json:5643-5646` (`orders.list`) | Título fijo `noOrders` «No se encontraron órdenes» aun sin pedidos; descripción cambia con `hasFilters`; sin botón. El contenedor no sabe si la persona puede vender | Título propio por caso, botón «Nueva venta» (solo si `canSell`) y «Limpiar filtros» (§6.2) |
| Campañas | `features/sale-events/components/sale-event-list-container.tsx:82-87`; `es.json:4262-4263` (`store.saleEvents`) | Solo título; el texto sin filtros no dice qué es una campaña | Descripción y «Limpiar filtros» (§6.2). El botón «Nueva campaña» y su diálogo viven en `sale-events-page-content.tsx:20-42` y no se mueven |
| Empleados (zona de Arturo) | `features/employees/components/employees-page-content.tsx:180-185`; `es.json:5003` y `:4922` (`store.employees`) | Dos `EmptyState` (sin datos / filtrado) solo con título; ya distingue los casos | Se suma `description` al primero. Texto + 1 prop |
| Sucursales (zona de Arturo) | `features/stores/components/branch-list-container.tsx:116-121`; `es.json:2019-2021` (`store.branches`) | Título fijo «Sin sucursales» aun con filtros; descripción sí cambia | Título por caso (1 expresión) y textos |
| Cajas | `features/cash-registers/components/admin/cash-registers-page-content.tsx:179-189`; `es.json:2666`, `:2838-2839` (`store.cashRegisters`) | Tres vacíos (sin sucursales / filtrado / sin cajas), solo título, sin acción. El botón «Nueva caja» está en la barra (`:152-163`) con `canConfigure && createBranchId` | Descripción en los tres; acción «Nueva caja» en el vacío sin filtros si `canConfigure && createBranchId`; «Limpiar filtros» con `setParams` |
| Lotes | `features/product-expiry/components/batch-list-empty-state.tsx:14-25`; usado por `batch-list-fetcher.tsx:40` y `batch-product-list-fetcher.tsx:32`; `es.json` `store.productExpiry.emptyState` | Título con `¡…!`; con filtros no hay descripción ni salida | Título sin signos de exclamación, descripción en ambos casos. Sin acción (los lotes se crean desde cada producto: `batch-tab-content.tsx:39`, `expiry-tracked-section.tsx:71`) |
| Reportes de vencimiento | `features/product-expiry/components/expiry-reports-container.tsx:45-63` (cliente; ya lee `search/status/type/batchId` con `useQueryStates` de `nuqs` en `:34-39`, solo lectura); `es.json:4560-4563` | El título es **siempre** `emptyTitle` («Todavía no hay reportes»), también con filtros (`:48`); con filtros la descripción dice «No hay reportes que coincidan…» y no hay acción. **No cumple la regla** (punto 2: título «Ninguno coincide» y salida) | Título por caso (`emptyTitle` / `emptyFilteredTitle`, nueva) y acción «Limpiar filtros» (`clearFilters`, nueva) con el setter de `useQueryStates` (mismo hook, sin estado nuevo) |
| Temas de apariencia | `features/stores/components/settings/appearance/store-theme-empty-state.tsx`; `es.json:5061-5065` (`store.appearance.themeEmpty`: título «Sin temas configurados», descripción, botón «Crear primer tema»); la página pide `isOwner` o `can_manage_store` (`settings/appearance/page.tsx:32`) | El título dice «Sin …» (la regla lo prohíbe) y la descripción no explica qué es un tema | Título «Todavía no hay temas» y descripción nueva (solo claves `title` y `description`) |
| «Próximamente» | `features/stores/components/store-coming-soon.tsx:8-29` (un `Item` con `opacity-50 hover:opacity-100`); páginas `operations/suppliers/page.tsx`, `operations/purchase-orders/page.tsx`, `products/categories/page.tsx` | `description` por defecto = «Próximamente» | `StoreComingSoon` pasa a `EmptyState` y **siempre** usa `notAvailable` (+ línea propia si la hay); las tres páginas pasan una línea propia (§6.3) |
| Otras páginas con `StoreComingSoon` | `store-detail.tsx:12,20`, `stores/[subdomain]/docs/page.tsx`, `profile/settings/page.tsx`, `profile/settings/notifications/page.tsx`, `profile/support/page.tsx`, `profile/docs/page.tsx` | Mismo componente; hoy solo «Próximamente» | **Heredan el cambio**: marco punteado, sin opacidad y descripción `notAvailable` («Esta sección todavía no está disponible.»), con lo que cumplen el punto 4 de la regla. No se tocan sus páginas |
| «Promociones» (`es.json:7820`) | `messages/es.json:7818-7819` = `storefront.promotions.emptyTitle`; se dibuja en `features/storefront/components/sections/promotions-section.tsx:50-62` | Es la **sección Promociones de la tienda pública** (la ve quien compra), con los componentes `Storefront*`. **No es** una pantalla del admin (la pantalla del admin se llama «Campañas» y vive en `products/promotions`) | **No se toca**: ya tiene título + línea de apoyo y es zona de Horacio y de los `Storefront*` (§10, D5) |
| Auditoría de listas | `__tests__/features/global/list-pages-audit.test.ts` (reglas 6 y 7: un solo componente exportado por `.tsx` y sin `interface`/`type` exportados en los archivos listados) y `list-pages-audit.files.ts` | Lista, entre otros, `order-list-container`, `sale-event-list-container`, `branch-list-container` | Los cambios **no pueden** agregar componentes ni tipos exportados a esos archivos |
| `legal/06` | `agent-os/legal/06-propuesta-de-cambios-en-la-app.md` | — | **No se agrega fila** (ver §10, D6) |

## 3. Modelo de datos

**Sin cambios.** No hay modelos, enums, índices, `onDelete` ni migración. Es una rama de textos y de interfaz; no cambia ninguna lectura ni escritura de la base.

## 4. Reglas del servidor

**No hay acciones nuevas ni cambios en las existentes.** Los permisos que ya se calculan en el servidor se **leen** para decidir qué botón se dibuja; el servidor sigue validando cada acción como hoy.

Único toque en el servidor de lectura: la página de Órdenes ya calcula `canStartSale(accessContext)` (`app/[locale]/(private)/stores/[subdomain]/orders/(list)/page.tsx:82`, `features/sales/utils/can-start-sale.ts:8`) para la barra; ahora también se pasa al `OrderListFetcher` y de ahí al `OrderListContainer` como `canSell`. Es un booleano; no se agrega consulta.

## 5. Cambios en código existente

### 5.1 Documentación

| Archivo | Cambio |
|---|---|
| `agent-os/refactor-log.md` | (1) Sección nueva **«### Estados vacíos (regla G14, 2026-12-13)»** en el §4 con el texto del §6.4 de este spec. (2) La fila del catálogo (`:73`) suma «La regla de qué decir y cuándo poner botón está en §4, Estados vacíos». (3) Fila nueva en el historial §3 con esta rama (texto en §6.4). (4) Si hay una entrada de `StoreComingSoon` en §5 (hoy no hay), actualizarla |
| `agent-os/specs/2026-12-08-first-time-guidance/tasks.md` | Fila nueva en la tabla de etapas (6 y 7) con enlace a esta carpeta; en «Fuera de alcance» del spec original, una nota «G14 y G16: ver `2026-12-13-first-time-audit-g14-g16`» |
| `agent-os/legal/06-propuesta-de-cambios-en-la-app.md` | **Sin cambios** (§10, D6) |

### 5.2 Etapa 6 (G16): registro, confirmación y el botón «Contactanos» de las pantallas de cuenta

| Archivo | Cambio |
|---|---|
| `app/[locale]/(public)/signup/page.tsx` | Quitar el `<div>` con `needHelp` + `helpLink` (`:111-122`) y `const tNav` (`:50`). Dejar el bloque `hasAccount`. Los `space-y-2 pt-2` del contenedor siguen bien con un solo hijo |
| `app/[locale]/(public)/signup/confirmation/page.tsx` | Quitar el `<div className="flex gap-2 …">` del pie (`:67-78`) y `tNav` (`:39`). Queda el `Button asChild` a `/login` |
| `app/[locale]/(public)/login/page.tsx` | Quitar el bloque `needHelp` + `helpLink` (`:100-106`). **`tNav` se queda** (se usa en `:46-47`) |
| `app/[locale]/(public)/reset-password/page.tsx`, `reset-password/update/page.tsx`, `reset-password/confirmation/page.tsx` | Quitar el bloque (`:75-81`, `:83-89`, `:71-77`) y el `tNav` de cada una (`:27`, `:43`, `:42`; ya no se usa en ninguna: verificar con `Grep` antes de quitarlo y revisar imports) |
| `messages/es.json`, `messages/en.json` | Corregir textos de `auth.signup.*` (§6.1). Quitar en **los dos** idiomas: `auth.signup.page.links.needHelp` y `helpLink`; `auth.signup.confirmation.links` (objeto entero); `auth.login.page.links.needHelp` y `helpLink`; `auth.resetPassword.page.links.needHelp` y `helpLink`; `auth.resetPassword.confirmation.links` (objeto entero); `auth.resetPasswordUpdate.page.links.needHelp` y `helpLink`. Un `Grep` de `helpLink`/`needHelp` debe quedar sin resultados en `app/`, `features/` y `messages/` |
| `features/auth/components/SignupForm.tsx`, `ResendConfirmationForm.tsx` | Solo si el barrido (tarea de la etapa) encuentra un texto escrito en el código. Si no, sin cambios |

### 5.3 Etapa 7 (G14): vacíos

Todos los `Link` de este apartado (Órdenes, Campañas, Reportes) son el de **`@/i18n/navigation`** (como en `expiry-reports-container.tsx:14`), no el de `next/link`, para que respeten el idioma.

**Etapa 7A:** regla, Órdenes, Campañas y `StoreComingSoon` con sus tres páginas. **Etapa 7B:** Cajas, Lotes, Temas, Empleados, Sucursales y Reportes.

| Archivo | Cambio |
|---|---|
| `features/sales/components/order-list-container.tsx` (7A) | Prop nueva `canSell`. Título: `noOrders` sin filtros, `noResultsTitle` con filtros. Descripción: líneas 1 y 2 sin filtros, `noResultsFiltered` con filtros. Acción: con filtros, «Limpiar filtros» (`Button variant="outline" size="sm" asChild` con `Link` de `@/i18n/navigation` a `/stores/${subdomain}/orders`, que borra todos los parámetros); sin filtros y `canSell`, «Nueva venta» (`Button size="sm" asChild` con `Link` de `@/i18n/navigation` a `LAYOUT_NEW_SALE_ROUTE`, ícono `Plus`) |
| `features/sales/components/order-list-fetcher.tsx` | Recibe y pasa `canSell` |
| `features/sales/types/order-listing.types.ts` y `types/components.ts:42-52` | `canSell: boolean` en `OrderListFetcherProps` y `OrderListContainerProps` |
| `app/[locale]/(private)/stores/[subdomain]/orders/(list)/page.tsx` | Pasar `canSell={canStartSale(accessContext)}` al `OrderListFetcher` (una sola llamada a `canStartSale`: guardarla en una constante para la barra y el fetcher) |
| `features/sale-events/components/sale-event-list-container.tsx` | `description` (sin filtros: `emptyStateDescription`) y acción «Limpiar filtros» (con filtros), con `Link` a `/stores/${subdomain}/products/promotions` |
| `features/employees/components/employees-page-content.tsx` (**Arturo**) | `description={t('noActiveEmployeesDescription')}` en el primer `EmptyState` (`:181`). Nada más |
| `features/stores/components/branch-list-container.tsx` (**Arturo**) | `title={hasActiveFilters ? t("emptyFilteredTitle") : t("emptyTitle")}` (`:119`). Nada más |
| `features/cash-registers/components/admin/cash-registers-page-content.tsx` | Los tres vacíos de `:179-189` con descripción; acción «Nueva caja» (mismo `onClick` que la barra: `setFormTarget({ kind: 'create', branchId: createBranchId })`) en el vacío sin filtros si `canConfigure && createBranchId`; «Limpiar filtros» (`void setParams({ search: '', branchId: '', status: '', pending: '', page: 1 })`, mismas claves que `params` en `:101-104`) si `isFiltered`. Sin componentes ni tipos exportados nuevos (regla 6 y 7 de la auditoría) |
| `features/product-expiry/components/batch-list-empty-state.tsx` | Descripción en ambos casos; sin acción |
| `features/product-expiry/components/expiry-reports-container.tsx` | Título por caso (`hasActiveFilters ? emptyFilteredTitle : emptyTitle`). Con filtros, acción «Limpiar filtros» (`Button variant="outline" size="sm"` con `onClick` que llama al setter de `useQueryStates`: se desestructura `[filterParams, setFilterParams]` y se pasa `{ search: null, status: null, type: null, batchId: null, page: null }`; verificar contra `expiry-reports-filters.tsx` qué claves escribe, incluida `page`). Sin componentes ni tipos exportados nuevos (el archivo está en `list-pages-audit.files.ts:95`). Sin filtros, sigue «Ir a Lotes» |
| `features/stores/components/settings/appearance/store-theme-empty-state.tsx` | Sin cambio de código; solo el texto de `themeEmpty.title` y `themeEmpty.description` |
| `features/stores/components/store-coming-soon.tsx` | `Item` → `EmptyState` (ícono `ClockFading`, título = nombre de la sección, descripción = **siempre** `store.comingSoon.notAvailable` + la línea propia si la hay). Se quitan las clases `opacity-50 hover:opacity-100`. La clave `default` queda sin uso en el componente; si ningún otro archivo la lee, se quita (verificar con `Grep`) |
| `features/stores/types/components.ts:93-96` | `StoreComingSoonProps.description` se mantiene opcional (es la línea propia, no reemplaza a `notAvailable`) |
| `app/[locale]/(private)/stores/[subdomain]/operations/suppliers/page.tsx`, `operations/purchase-orders/page.tsx`, `products/categories/page.tsx` | Pasar `description` desde `store.comingSoon.*` (§6.3) |
| `messages/es.json`, `messages/en.json` | Claves de §6.2 y §6.3 |

**Caminos que escriben pagos, reembolsos y órdenes:** ninguno. Se recorrió: no se toca ninguna acción, servicio ni `data`.

## 6. Interfaz

### 6.1 Etapa 6: textos de registro y confirmación (`auth.signup.*`)

Voseo único («Unite», «Empezá», «Confirmá», «Revisá»); tildes; sin «Hemos». En inglés solo se verifica la paridad de claves (no se cambia el texto salvo que el barrido encuentre un error).

| Clave | Hoy (es) | Propuesto (es) |
|---|---|---|
| `page.description` | Crea tu cuenta para comenzar con Lanzate | Creá tu cuenta para empezar con Lanzate |
| `page.header.description` | Crea tu cuenta para comenzar | Creá tu cuenta para empezar |
| `page.links.loginLink` | Iniciar sesion | Iniciar sesión |
| `page.image.alt` | Ilustracion de registro | Ilustración de registro |
| `form.fields.email.label` | Correo electronico | Correo electrónico |
| `form.fields.email.tooltip` | Ingresá la direccion de correo electronico asociada con tu cuenta. | Ingresá el correo electrónico con el que querés crear tu cuenta. |
| `form.fields.password.tooltip` | Ingresá la contraseña asociada con tu cuenta. | Elegí una contraseña para tu cuenta. |
| `form.fields.confirmPassword.tooltip` | Ingresá la contraseña asociada con tu cuenta. | Escribí de nuevo la misma contraseña. |
| `form.messages.success` | …antes de iniciar sesion. | …antes de iniciar sesión. |
| `form.messages.loading` | Registrandote... | Creando tu cuenta… |
| `social.label` | O continua con | O continuá con |
| `panel.title` | Únete a miles de emprendedores | Unite a miles de emprendedores |
| `panel.subtitle` | Empieza tu negocio online hoy con Lanzate | Empezá tu negocio online hoy con Lanzate |
| `confirmation.page.description` | Confirma tu correo electronico… | Confirmá tu correo electrónico para completar tu registro |
| `confirmation.description` | Hemos enviado un enlace de confirmacion a tu correo electronico | Te enviamos un enlace de confirmación a tu correo electrónico |
| `confirmation.instructions` | Por favor revisá… confirmacion. Debés confirmar… sesion. | Revisá tu bandeja de entrada y hacé clic en el enlace de confirmación. Tenés que confirmar tu correo antes de poder iniciar sesión. |
| `confirmation.note.message` | …o reenvía el correo de confirmación. | Revisá la carpeta de spam o reenviá el correo de confirmación. |
| `confirmation.actions.backToLogin` | Volver a iniciar sesion | Volver a iniciar sesión |
| `confirmation.resend.button` | Reenviar correo de confirmacion | Reenviar correo de confirmación |
| Quitar | `page.links.needHelp`, `page.links.helpLink`, `confirmation.links.*` (y las mismas dos claves en `auth.login.page.links`, `auth.resetPassword.page.links`, `auth.resetPasswordUpdate.page.links` y `auth.resetPassword.confirmation.links`, ver §5.2) | — |

Los textos de la auditoría manual (punto 1 a 7 de los requisitos) pueden sumar cambios en una segunda tanda; esta tabla es lo que se sabe leyendo el código. Los títulos de la confirmación ya están bien («Revisá tu bandeja de entrada»).

**Estados:** no hay estados vacíos, de carga ni de error nuevos. La pantalla de confirmación sigue igual (correo no mostrado, reenvío pide volver a escribirlo: anotado, no se toca). **Atajos de teclado:** estas pantallas no usan. **Componentes globales:** no se agrega ninguno (`Button`, `Text`, `Title` ya están).

### 6.2 Etapa 7: textos de vacíos por pantalla (es; el inglés va en paralelo con el mismo sentido)

Convención: título en positivo y corto («Todavía no hay …»), sin «no se encontraron» cuando no hay nada que filtrar; voseo; sin `¡…!`; sin «aquí/aparecerán» (es-ES): «acá / van a aparecer».

| Pantalla (`namespace.clave`) | Sin datos | Con filtros | Sin permiso |
|---|---|---|---|
| **Órdenes** (`orders.list`) | `noOrders`: «Todavía no hay órdenes». `noOrdersDescriptionLine1`: «Acá vas a ver todas tus ventas: las que cargás desde el POS y las que llegan de tu tienda online.» `…Line2`: «Cuando hagas la primera, va a aparecer en esta lista.» Acción «Nueva venta» (clave existente `newSale`) | `noResultsTitle` (nueva): «Ninguna orden coincide con los filtros». `noResultsFiltered` (cambia el valor): «Probá con otros filtros o limpialos para ver todas las órdenes.» Acción `clearFilters` (nueva): «Limpiar filtros» | Sin `canSell`: no hay botón; el texto igual sirve (no promete una acción) |
| **Campañas** (`store.saleEvents`) | `emptyState`: «Todavía no tenés campañas». `emptyStateDescription` (nueva): «Una campaña es una promoción por tiempo limitado sobre los productos que elijas: un porcentaje de descuento, un precio especial o un combo. Creá la primera con «Nueva campaña».» | `emptyStateWithFilters`: «Ninguna campaña coincide con los filtros». Acción `clearFilters` (nueva): «Limpiar filtros» | No aplica: la página entera pide `can_manage_promotions` (`products/promotions/page.tsx`, chequeo de `can_manage_promotions`) |
| **Empleados** (`store.employees`) | `noActiveEmployees`: «Todavía no hay empleados». `noActiveEmployeesDescription` (nueva): «Invitá a tu equipo por email con el botón «Invitar empleado»: vas a elegir su rol y sus permisos. Las invitaciones pendientes también aparecen acá.» | `noResultsFiltered` ya dice «Ningún empleado coincide con la búsqueda o los filtros.»: sin cambios. La salida «Limpiar» ya está en la barra (`ActiveFiltersBadge`) | El botón de invitar lo muestra siempre la barra (deshabilitado en el límite del plan); sin variante propia |
| **Sucursales** (`store.branches`) | `emptyTitle`: «Todavía no hay sucursales». `emptyDefault`: «Una sucursal es cada local o punto de venta de tu tienda. Creá una con «Crear sucursal».» | `emptyFilteredTitle` (nueva): «Ninguna sucursal coincide con los filtros». `emptyFiltered`: «Probá con otra búsqueda o quitá los filtros desde la barra de arriba.» | Sin variante: el botón de crear lo gobierna la barra |
| **Cajas** (`store.cashRegisters`) | `list.empty`: «Todavía no hay cajas». `list.emptyDescription` (nueva): «Una caja lleva el efectivo de un puesto de venta: se abre un turno, se cobra y se cierra con el conteo.» Acción «Nueva caja» (`actions.create`) si `canConfigure && createBranchId` | `list.emptyFiltered`: «Ninguna caja coincide con los filtros». Acción `list.clearFilters` (nueva): «Limpiar filtros» | Sin `canConfigure`: `list.emptyDescriptionNoPermission` (nueva): «Quien administra la tienda puede crear cajas.» en lugar del botón |
| **Cajas, sin sucursales** (`store.cashRegisters.noBranches`) | Título: «Todavía no hay sucursales activas». `noBranchesDescription` (nueva): «Las cajas pertenecen a una sucursal. Activá o creá una sucursal para empezar a usarlas.» | — | — |
| **Lotes** (`store.productExpiry.emptyState`) | `noBatches`: «Todavía no hay lotes registrados». `noBatchesDescription`: «Registrá lotes con fecha de vencimiento desde cada producto para llevar el control del inventario.» | `noResults`: «Ningún lote coincide con los filtros». `noResultsDescription` (nueva): «Probá con otros filtros o quitalos desde la barra de arriba.» | Sin acción: se crea desde el producto |
| **Reportes de vencimiento** (`store.productExpiry.reportsPage`) | `emptyTitle` («Todavía no hay reportes»), `emptyDefault` y el botón «Ir a Lotes» no cambian | `emptyFilteredTitle` (nueva): «Ningún reporte coincide con los filtros». `emptyFiltered` (cambia el valor): «Probá con otros filtros o limpialos para ver todos los reportes.» Acción `clearFilters` (nueva): «Limpiar filtros» | Ya distingue `emptyCanApprove` / `emptyWaiting` |
| **Temas** (`store.appearance.themeEmpty`) | `title` (cambia): «Todavía no hay temas». `description` (cambia): «Un tema guarda los colores y el estilo de tu tienda. Podés crear varios y activar el que quieras: empezá con «Crear primer tema».» El botón sigue como hoy | No hay búsqueda ni filtros | La página pide dueño o `can_manage_store`: sin variante |

Reglas que valen para todas: un solo componente (`EmptyState`, nunca `<div>` a mano); ícono ya existente de cada pantalla; ningún nombre de persona en el texto; texto en `es` y `en` junto a la clave hermana.

### 6.3 Etapa 7A: «próximamente» (las nueve pantallas)

Se mantiene la página «próximamente» (requisito 6, propuesta). `StoreComingSoon` pasa de `Item` con opacidad a `EmptyState`:
- título: nombre de la sección (el que ya llega);
- descripción: **siempre** `store.comingSoon.notAvailable`, más la línea propia de la sección si la página la pasa (Proveedores, Órdenes a proveedor, Categorías). Las otras seis pantallas (`store-detail`, docs de la tienda, ajustes, notificaciones, soporte y docs del perfil) muestran solo `notAvailable`: así las nueve cumplen el punto 4 de la regla y no hay excepción;
- sin botón (no hay adónde llevar).

| Clave nueva (`store.comingSoon`) | es |
|---|---|
| `notAvailable` | Esta sección todavía no está disponible. |
| `suppliers` | Acá vas a poder guardar a tus proveedores y llevar el control de lo que les comprás. |
| `purchaseOrders` | Acá vas a poder armar pedidos de mercadería a tus proveedores y registrar cuándo llegan. |
| `categories` | Acá vas a poder crear categorías para ordenar tus productos. |

La clave `store.comingSoon.default` («Próximamente») queda sin uso en `StoreComingSoon`; se conserva si otro archivo la lee y se quita si no (`Grep`). Las líneas son una **propuesta de intención de producto**: se revisan en la revisión del plan y en la prueba manual (no se promete nada que el menú no sugiera).

### 6.4 Texto para el refactor-log

**Sección nueva (§4 del refactor-log, después de «Texto y avisos»):**

> ### Estados vacíos (regla G14, `feature/first-time-guidance`, 2026-12-13)
>
> Toda lista, tabla o panel del admin sin nada que mostrar usa **`EmptyState`** (nunca un `<div>`). Una pantalla distingue los casos que le tocan:
>
> 1. **Sin datos (la sección nunca tuvo nada).** *Título:* corto y en positivo, «Todavía no hay …». No dice «no se encontraron» ni «sin …». *Línea de apoyo:* qué es la sección o de dónde le llegan datos, en una o dos oraciones. *Acción:* un solo `Button` que crea el primer elemento, **solo** si la persona puede hacerlo **y el contenedor puede abrirlo sin estado nuevo** (un `Link`, o el mismo `onClick` que ya tiene la barra en el mismo archivo): entonces va en el vacío aunque la barra también tenga el botón (Órdenes, Cajas, Productos). Si la acción solo vive en la barra o en un diálogo de la página (Campañas, Empleados, Sucursales) o se crea desde otra pantalla (Lotes), no se repite: la línea de apoyo nombra el botón entre comillas («Creá la primera con «Nueva campaña»»).
> 2. **Con filtros (hay datos, el filtro no encontró nada).** *Título:* «Ninguna/o X coincide con los filtros». *Línea:* una salida corta («Probá con otros filtros o limpialos»). *Acción:* «Limpiar filtros» (`Button variant="outline" size="sm"`) si el contenedor es dueño de los filtros o puede volver a la ruta sin parámetros (`Link`); si el «Limpiar» ya está en la barra (`ActiveFiltersBadge`), la línea manda ahí. **Nunca** ofrece crear ni explica qué es la sección (no es una tienda nueva).
> 3. **Sin permiso.** La lista se ve pero crear no corresponde: mismo título y misma explicación, **sin botón**; la línea dice quién puede («Quien administra la tienda puede crear cajas»). Nunca un botón deshabilitado ni un tooltip.
> 4. **Todavía no disponible** (`StoreComingSoon`). Título = nombre de la sección; línea = «Esta sección todavía no está disponible.» + para qué va a servir; sin botón.
>
> Tono: voseo, tildes, calidez («Todavía», «Acá vas a ver»), sin `¡…!`, sin «aquí / aparecerán / intenta», sin el nombre de la persona. Una falla de carga **no** es un vacío: usa `ErrorState`. Las filas vacías de una tabla chica siguen con `DataTableEmpty`. La tienda pública no usa `EmptyState`: tiene sus propios componentes `Storefront*` (por ejemplo la sección Promociones). `size="default"` en el área principal y `compact` en paneles chicos. Sin botón cuando la persona no puede o la acción ya está al lado.

**Fila de historial (§3):** `| sin versión todavía (sobre main v0.117.0; etapa 7 de first-time-guidance, G14) | feature/first-time-guidance | **Regla de estados vacíos y su aplicación.** Sección «Estados vacíos» en §4 (sin datos, con filtros, sin permiso, no disponible). Aplicada con EmptyState en Órdenes («Nueva venta» con permiso, «Limpiar filtros» con filtros), Campañas, Empleados y Sucursales (solo texto, y título por caso en Sucursales), Cajas (acción «Nueva caja» con permiso), Lotes y Temas (textos), Reportes de vencimiento (título por caso y «Limpiar filtros»). StoreComingSoon pasa de Item con opacidad a EmptyState (las 9 pantallas que lo usan heredan el marco punteado y el texto «Esta sección todavía no está disponible.»). Se parte en dos filas si 7A y 7B se mergean por separado. La sección Promociones de la tienda pública ya cumplía y no se tocó. |` y una fila gemela para la etapa 6 (G16).

## 7. Permisos

| Acción o pantalla | Permiso que se mira | Dónde |
|---|---|---|
| «Nueva venta» en el vacío de Órdenes | `canStartSale` (dueño o `can_create_orders`) | `order-list-container` recibe `canSell` |
| «Nueva caja» en el vacío de Cajas | `canConfigure && createBranchId` (ya existente) | `cash-registers-page-content.tsx` |
| Ver Campañas | `can_manage_promotions` o dueño (sin cambios) | `products/promotions/page.tsx` |
| Ver Empleados, Sucursales, Lotes, Reportes, Temas | Los que ya pide cada página (sin cambios) | — |
| Registro y confirmación | Páginas públicas (sin cambios) | — |

No se agrega ningún permiso ni se cambia ninguno.

## 8. Sin conexión, concurrencia y casos borde

| Caso | Qué pasa | Dónde se maneja |
|---|---|---|
| Alguien llega a `/signup/confirmation` sin haberse registrado | Igual que hoy: ve el mensaje genérico | Sin cambios |
| Registro sin conexión | El registro ya exige conexión; no cambia | Sin cambios |
| Tienda nueva sin órdenes | Título «Todavía no hay órdenes», botón «Nueva venta» si puede vender | `order-list-container` |
| Hay órdenes pero la página pedida (`?page=99`) queda vacía | El servidor ya recorta a la última página (`load-orders-page`), así que no llega vacía; el test existente lo cubre | `orders-list.test.tsx:455` |
| Filtro sin resultados en Órdenes | «Limpiar filtros» vuelve a `/orders` sin parámetros (también borra `pageSize`, que vuelve a 10) | Decisión D2 |
| Persona sin permiso de vender abre Órdenes vacío | Ve la explicación, sin botón | `canSell=false` |
| Persona sin `canConfigure` abre Cajas vacío | Ve «Quien administra la tienda puede crear cajas.» | `cash-registers-page-content` |
| Tienda sin sucursales activas en Cajas | Descripción que manda a Sucursales; sin botón | Idem |
| Cuenta de empleado sin tienda propia | No cambia | — |
| Páginas «próximamente» con `?` o permisos distintos | Mismo componente; sin lógica | `StoreComingSoon` |
| Tema oscuro y móvil | `EmptyState` ya los resuelve (borde punteado, `text-balance`) | Componente global |
| Textos en inglés más largos | Descripciones de ≤ 2 oraciones; se miran en la prueba manual | Prueba manual |
| Choque de `es.json`/`en.json` con otras sesiones | Commits chicos y rápidos por etapa; las claves van junto a las hermanas | Coordinación (§11) |

## 9. Tests

Convención del repo: sin `*.integration.test.ts` nuevos; antes de usar un filtro de `bun run test`, listar los archivos que agarra (`feature-pipeline.md` §4). Estas etapas **no necesitan `*.dbtest.ts`**: no hay base.

**Etapa 6 (6a y 6b)**
- `__tests__/features/auth/signup-messages.test.ts` (nuevo): las claves `auth.signup.*` de `es` no contienen las formas sin tilde conocidas (`sesion`, `confirmacion`, `electronico`, `direccion`, `Ilustracion`, `continua con`), ni `Únete`/`Empieza`/`Hemos enviado`/`reenvía`; las claves `needHelp`/`helpLink` no existen en ninguno de los dos idiomas en `auth.signup`, `auth.login`, `auth.resetPassword` ni `auth.resetPasswordUpdate`.
- `__tests__/app/signup/confirmation.test.tsx` (actualizar): suma «no hay ninguna palabra `helpLink`/`needHelp` ni elemento con `cursor-not-allowed`» y que el enlace a `/login` sigue.
- Páginas de login y reset-password: buscar los tests existentes de esas páginas (`Grep` de `login/page` y `reset-password` en `__tests__/`); si alguno afirma «Contactanos» o `needHelp`, se actualiza; si no hay, un test chico (`__tests__/app/auth-pages-no-help-link.test.tsx`, nuevo) que verifique que el fuente de las 6 páginas de cuenta no contiene `needHelp`/`helpLink`.
- `__tests__/features/auth/pages.test.tsx` (revisar): sigue pasando; si el mock de `auth.signup.page` lista `links.helpLink`/`needHelp`, se quitan del mock.
- `__tests__/features/global/messages-parity.test.ts`: tiene que seguir pasando.
- Siguen pasando: `__tests__/features/auth/components.test.tsx`. El `signup-form.integration.test.tsx` **no se corre** (es `.integration.`).

**Etapa 7A**
- `__tests__/features/sales/orders-list.test.tsx` (actualizar): `renderContainer` acepta `canSell`; sin filtros: título `noOrders`, botón «Nueva venta» con `canSell`, sin botón sin `canSell`; con filtros: título `noResultsTitle` y «Limpiar filtros» con `href` a `/stores/<subdomain>/orders` (el `Link` es el de `@/i18n/navigation`: se prueba con `render-with-intl`, sin mockearlo), y sin «Nueva venta».
- `__tests__/features/sale-events/sale-events-list.test.tsx` (actualizar, `:459`): título `emptyState`, descripción `emptyStateDescription`; con filtros, `emptyStateWithFilters` y «Limpiar filtros».
- `__tests__/features/stores/components/store-coming-soon.test.tsx` (nuevo): usa `EmptyState` (`data-slot="empty-state"`), sin clases `opacity-50`, **siempre** muestra `notAvailable` y, si hay línea propia, también ella (sin línea: solo `notAvailable`, nunca «Próximamente» a secas).
- `__tests__/features/global/empty-states-messages.test.ts` (nuevo, se crea en 7A y se amplía en 7B): paridad `es`/`en` de las claves nuevas; ningún título de los vacíos «sin datos» contiene «No se encontraron»; **ningún título de vacío (sin datos) empieza con «Sin »** (cubre `themeEmpty.title`, `store.branches.emptyTitle`, `store.cashRegisters.noBranches` y los demás); `comingSoon.notAvailable` existe en los dos idiomas.
- Siguen pasando en 7A: `list-pages-audit.test.ts` (reglas 6 y 7), `messages-parity.test.ts`, `product-list-container-empty.test.tsx` y `product-list-container-first-product.test.tsx` (G4).

**Etapa 7B**
- `__tests__/features/stores/branches-list.test.tsx` (actualizar): título `emptyTitle` sin filtros, `emptyFilteredTitle` con filtros.
- `__tests__/features/employees/employees-list.test.tsx` (actualizar): el vacío sin datos muestra `noActiveEmployeesDescription`; el filtrado sigue mostrando `noResultsFiltered`.
- `__tests__/features/cash-registers/cash-registers-screen.test.tsx` (actualizar, `:335`) y `cash-registers-list.test.tsx`: los tres vacíos; «Nueva caja» solo con `canConfigure && createBranchId`; sin permiso, la línea de «quien administra». **«Limpiar filtros»**: llama a `setParams` con `{ search: '', branchId: '', status: '', pending: '', page: 1 }` y aparece con `isFiltered`; un caso aparte con `pending=1`: como `isFiltered` cuenta `pending` **solo si `canSupervise`**, con `canSupervise=false` y solo `pending` activo no se muestra el vacío filtrado ni el botón (verificar contra `cash-registers-page-content.tsx` y dejar el test según el comportamiento real).
- `__tests__/features/product-expiry/components/batch-list-empty-state.test.tsx` (nuevo): ambos casos con descripción.
- `__tests__/features/product-expiry/expiry-reports-ui.test.tsx` (actualizar): sin filtros, título `emptyTitle` y «Ir a Lotes»; con filtros, título `emptyFilteredTitle`, «Limpiar filtros» presente y «Ir a Lotes» ausente; al hacer clic, el setter de `useQueryStates` se llama con las claves en `null`.
- `__tests__/features/stores/components/store-theme-empty-state.test.tsx` (nuevo, chico): título «Todavía no hay temas» (clave `title`), descripción y botón «Crear primer tema» llama a `onCreate`.
- `empty-states-messages.test.ts` (ampliar): claves nuevas de 7B (incluidas `reportsPage.emptyFilteredTitle`/`clearFilters`).
- Siguen pasando: `list-pages-audit.test.ts` (reglas 6 y 7), `messages-parity.test.ts`.

Verificación de cierre en cada etapa: `bunx tsc --noEmit` (sin errores nuevos) y `bunx eslint <archivos>`.

## 10. Decisiones técnicas

- ✅ **D1. Dos etapas, misma rama, numeradas 6 y 7** (requisito 5, ahora ✅ por la confirmación general). La 6 es chica y no depende de nada; la 7 fija la regla y la aplica. Orden: 6 → 7 para que los dos toquen `es.json`/`en.json` en commits separados.
- ✅ **D2. «Limpiar filtros» de Órdenes y Campañas es un `Link` a la ruta sin parámetros**, no `useQueryStates` en el contenedor. Es lo más barato (no duplica las claves de `order-filters.tsx:29-38` ni su `startTransition`) y no agrega estado. Costo: también restablece `pageSize`. Cajas, que ya tiene `params`/`setParams` en el mismo archivo, usa `setParams`.
- ✅ **D3. El botón de crear solo va en el vacío si el contenedor puede abrirlo sin estado nuevo.** Órdenes (es un `Link`) y Cajas (mismo `setFormTarget`) sí. Campañas, Empleados y Sucursales **no**: el diálogo vive en la página o la barra (`sale-events-page-content.tsx:20-42`, `InviteEmployeeButtonGate`), y tocar eso en las zonas de Arturo es más que texto. La línea de apoyo nombra el botón de la barra. Lotes tampoco (se crea desde el producto).
- ✅ **D4. «Contactanos»: se quita, no se reemplaza, en las seis pantallas de cuenta (registro, confirmación, login y las tres de reset-password).** Decisión del usuario (la revisión 1 lo preguntó; recomendado y confirmado). Es lo más barato y no construye soporte. **Sobre si hay un contacto real conectado:** existe la página privada `stores/[subdomain]/support` con un formulario y la dirección `soporte@mail.lanzate.app` mostrada ahí, pero **no se verificó que esa dirección reciba correo** (el dominio `mail.lanzate.app` hoy se usa para enviar) y las pantallas de cuenta son **públicas** (la persona todavía no tiene sesión ni tienda, así que no llega a esa página). Por eso se quita en vez de enlazar. Descartado: `mailto:` a `EMAIL_SUPPORT` (`features/global/constants/email.constants.ts:13`) por lo mismo. Si Horacio verifica la casilla y lo quiere después, es un cambio de pocas líneas por pantalla.
- ✅ **D5. «Promociones» (`es.json:7820`) es la tienda pública y no se toca (confirmado por el usuario).** Está en `storefront.promotions` y se dibuja con `Storefront*` (`promotions-section.tsx:50-62`): título + descripción hacia quien compra, que ya cumple la regla de fondo. El `EmptyState` del admin no corresponde a la tienda pública (`AGENTS.md`), y es zona de Horacio. Se anota en la regla («la tienda pública no usa `EmptyState`»). El requisito 8 («alinear Promociones») se lee entonces como «verificar y no tocar».
- ✅ **D6. No hay fila en `legal/06`.** El cambio no toca datos personales, cookies, sesiones, correos que se envían, pagos ni proveedores: son textos de pantallas, y quitar el botón «Contactanos» no es legal. Si la auditoría manual (punto 7) encuentra algo del correo de Supabase, **eso** se anota en `legal/06` como hallazgo, sin cambiarlo.
- ✅ **D7. `StoreComingSoon` pasa a `EmptyState` para las nueve pantallas que lo usan**, no solo para las tres pedidas. Razón: la regla dice «sin opacidad» y un solo componente; mantener dos aspectos para «próximamente» sería peor. Las nueve muestran siempre `notAvailable` («Esta sección todavía no está disponible.»); las tres con línea propia suman su frase. Así no hay excepción a la regla 4 (revisión 1, hallazgo 7).
- ✅ **D8. Los títulos de «sin datos» pierden el «no se encontraron»** y las claves se conservan cuando se puede (`noOrders`, `emptyState`, `emptyTitle`, `list.empty`) para no romper los tests por nombre de clave; solo cambia el valor. Las claves nuevas son las del §6.2.
- ✅ **D9. En las zonas de Arturo solo se toca texto, con dos retoques de una línea** (la prop `description` de Empleados y el título condicional de Sucursales); no se mueve estructura ni permisos.
- ✅ **D10. La auditoría manual de G16 separa la Etapa 6 en 6a y 6b** (ver `tasks.md`): la 6a se cierra con la tanda 1; la 6b se abre cuando llega `reviews/stage-6-audit-1.md`. Así la 7A no espera al usuario y cada etapa tiene un estado válido. La auditoría corre sobre lo ya corregido y puede sumar textos, no cambia flujos.
- ✅ **D11. Los títulos y líneas de este spec son propuestas de copy**: se revisan en la revisión del plan y se afinan en la prueba manual. La línea «miles de emprendedores» (`panel.title`) se conserva tal cual con solo el voseo corregido (es una afirmación de marca que el pedido no discute).

- ✅ **D12. Reportes de vencimiento es una pantalla más de la 7B** (decisión del usuario): título por caso con clave nueva `emptyFilteredTitle` y acción «Limpiar filtros». No se relaja la regla.
- ✅ **D13. Temas cambia su título a «Todavía no hay temas»** en vez de declarar una excepción: la regla («sin …» no) vale para todas las pantallas y el cambio es una sola clave. El test de paridad lo comprueba para todos los títulos de «sin datos».
- ✅ **D14. La etapa 7 se parte en 7A y 7B.** 7A (regla, Órdenes, Campañas, `StoreComingSoon` y sus tres páginas) es exactamente el mínimo para el lanzamiento (§11); 7B (Cajas, Lotes, Temas, Empleados, Sucursales, Reportes) puede ir después.

No quedan decisiones ❓ abiertas.

## 11. Coordinación con la hoja de ruta

Documento: `agent-os/audits/launch-roadmap-2026-11.md` (escrito el 2026-11-08; fechas tentativas: beta ~30/11, lanzamiento público ~14 a 18/12).

- **Ítems que toca o roza:** ninguno de la tabla lo resuelve ni lo choca directamente. Es de la **Fase 2 «primera impresión»**: acompaña **R-30** (estilo industrial: `StoreComingSoon` sale de la opacidad y usa el radio de `EmptyState`) y **R-31** (las pantallas siguen dentro de `ListPageLayout`; no se toca el padding). **No** toca R-11, R-12, R-15 ni R-16 (nada de caja de POS, pagos ni migraciones).
- **Archivos de zonas ajenas que se modifican (Tarea 0 de `tasks.md`: avisarle a Arturo antes de la etapa 6, con esta lista completa).** El pedido nombra empleados y sucursales; según la sección 2 de la hoja de ruta («Arturo: todo lo demás» fuera de POS y tienda pública; `launch-roadmap-2026-11.md:37-40`) la lista real es más larga:
  - *Etapa 6 (cuenta):* `app/[locale]/(public)/signup/page.tsx`, `signup/confirmation/page.tsx`, `login/page.tsx`, `reset-password/page.tsx`, `reset-password/update/page.tsx`, `reset-password/confirmation/page.tsx` y las claves `auth.signup.*`, `auth.login.page.links`, `auth.resetPassword.*`, `auth.resetPasswordUpdate.page.links`.
  - *Empleados y Sucursales (los nombrados):* `features/employees/components/employees-page-content.tsx` (una prop), `features/stores/components/branch-list-container.tsx` (el título), y en `messages/es.json` y `messages/en.json` las claves `store.employees.noActiveEmployees*` y `store.branches.empty*`.
  - *Otras que también caen en «todo lo demás»:* `features/sale-events/components/sale-event-list-container.tsx` (Campañas), `features/product-expiry/components/batch-list-empty-state.tsx` (Lotes), `features/product-expiry/components/expiry-reports-container.tsx` (Reportes), `features/stores/components/settings/appearance/store-theme-empty-state.tsx` (solo sus claves `title` y `description`), `features/stores/components/store-coming-soon.tsx` (afecta a las 9 pantallas) y las páginas `operations/suppliers`, `operations/purchase-orders`, `products/categories`.
  - *Compartidos:* `messages/es.json` y `messages/en.json` (varias secciones). Commits chicos y rápidos.
  - *Zona de Horacio (la del autor, sin aviso):* `features/sales/components/order-list-container.tsx`, `order-list-fetcher.tsx`, la página de Órdenes y `features/cash-registers/components/admin/cash-registers-page-content.tsx`; la tienda pública **no se toca**.
- **Estimación y fechas:** ~4 jornadas (§ final de `tasks.md`). Como el lanzamiento público tentativo es ~14 a 18/12 y hoy es 13/12, **si no entra todo**, el mínimo es: **6a** (tanda 1 completa: quitar el botón deshabilitado en las seis pantallas de cuenta y las tildes/voseo; es lo que ve un usuario nuevo en la primera pantalla) y **7A completa** (regla del refactor-log + Órdenes + Campañas + `StoreComingSoon` con sus tres páginas; es exactamente el mínimo, sin partirlo). Después del lanzamiento pueden ir la **7B** (Cajas, Lotes, Temas, Empleados, Sucursales, Reportes) y la **6b** con su auditoría. Confirmar con Horacio si las fechas del 08/11 siguen vigentes.

## 12. Fuera de alcance

- Flujo de aceptar términos (`accept-terms`, `private-shell.tsx:104`), textos legales y el contenido del correo de confirmación.
- Rediseño del reenvío (mostrar a qué correo se mandó, no pedirlo otra vez).
- Hacer funcionar «Contactanos» o construir soporte.
- Construir proveedores, órdenes de compra o categorías.
- Estructura o lógica de Empleados y Sucursales; mover el diálogo de «Nueva campaña» al vacío.
- Otras páginas «próximamente» (docs, ajustes, soporte, notificaciones del perfil): heredan el cambio visual y `notAvailable` pero no se les escribe una línea propia.
- La sección Promociones de la tienda pública.
- **Pendiente anotado:** `messages/es.json:1994` (clave `empty` junto a `title: «Campañas»`, `runningCount` y `subtitle`: «Sin campañas activas», texto del panel admin, no del vacío de la lista de Campañas). Dice «Sin …» y no pasa por `EmptyState`; no estaba en el pedido. Queda como pendiente para otra rama (anotarlo en `refactor-log.md` §6 «Lo que viene» al cerrar la 7B).
- Hacer funcionar un contacto de soporte público (verificar que `soporte@mail.lanzate.app` reciba, ver D4).

## Cambios por revisión 1

| Hallazgo | Resolución |
|---|---|
| 1 (importante) Regla de vacíos vs lo que se aplica | §6.4 punto 1 reescrito con el criterio de D3 (botón en el vacío si el contenedor lo abre sin estado nuevo; si solo vive en la barra o en un diálogo de la página, la línea nombra el botón entre comillas). Se quitó la frase «Si hay acción, la nombra» que lo contradecía |
| 2 (importante) Aviso a Arturo mal ubicado | §11 con la lista ampliada (incluye etapa 6 y las 4 páginas de cuenta); «Tarea 0» al inicio de `tasks.md`, antes de la 6a; §1 la menciona |
| 3 (importante) Reportes «ya cumple» | Falso, corregido en §2 (fila de Reportes), §5.3, §6.2 y §9: título por caso (`emptyFilteredTitle`) y «Limpiar filtros» con el setter de `useQueryStates`; es una pantalla de la 7B (D12) |
| 4 (importante) Corte de la 7 parte el mínimo; título de Temas | Etapa 7 partida en 7A y 7B (D14); el mínimo del lanzamiento es 7A (§11). Temas cambia el título a «Todavía no hay temas» (D13) y el test de paridad prohíbe títulos que empiecen con «Sin » |
| 5 (menor) Citas de línea | `signup/page.tsx:111-122` y `confirmation/page.tsx` `tNav` en `:39` (§2, §5.2) |
| 6 (menor) Estado de la etapa 6 | Partida en 6a y 6b (D10) |
| 7 (menor) Otras 6 pantallas «próximamente» | `StoreComingSoon` usa siempre `notAvailable` en las 9 (§6.3, D7) |
| 8 (menor) Detalles | Test de «Limpiar filtros» en Cajas con el caso de `pending`/`canSupervise` (§9); `Link` de `@/i18n/navigation` (§5.3, §9); descripción de Temas con la invitación a actuar (§6.2) |
| 9 (menor) Promociones y `es.json:1994` | D5 confirmada; `es.json:1994` anotado como pendiente en §12 |
| 10 | Verificado por el revisor; sin cambios |
| Preguntas 1 a 3 | Respondidas por el usuario: «Contactanos» se quita también en login y reset-password (D4, §5.2); Promociones no se toca (D5); Reportes con título por caso y «Limpiar filtros» (D12) |
- Guías de primera venta (G5) y de medios de pago (G6).
