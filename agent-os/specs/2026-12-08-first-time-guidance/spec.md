# Guía para usuarios nuevos (G1 a G4): diseño técnico

Estado: **plan corregido por la revisión 3** (2026-12-12; D1 a D4 decididas por el usuario; última vuelta de revisión) **y ampliado con la etapa 3b** (2026-12-12, decisión 16 de Horacio, `planning/requirements.md` §7; ver §4.8 y «Cambios por revisión 5»). Orden de etapas: **1 → 2A → 3 → 2B → 4 → 3b → 5**. Requisitos: `planning/requirements.md` (§7 tiene las decisiones cerradas). Etapas: `tasks.md`. Rama: `feature/first-time-guidance`. Responsable de producto: Arturo.

Convención: ✅ decidido, ❓ para el usuario. Las citas `archivo:línea` son del código de hoy (2026-12-12, sobre `v0.117.0`).

El catálogo completo de oportunidades (G1 a G16), los mecanismos M1 a M8 y la regla de elección salen del borrador anterior de este spec; quedan en el historial de git (`git log -p -- agent-os/specs/2026-12-08-first-time-guidance/spec.md`) y no se repiten acá. Este documento es el diseño de lo que se construye.

---

## 1. Resumen

- **Se construye:** la base común de guías (hook de "primera vez", un gestor que muestra **una guía superpuesta a la vez**, componentes comunes) y cuatro guías: **G1** dashboard de cuenta nueva (hero + diálogo de bienvenida + tour partido), **G2** crear tienda (nota fija + pantalla "tu tienda está lista", con **G7** adentro), **G3** crear producto (explicación B + C + D + E con un diagrama reutilizable) y **G4** "cargá tu primer producto".
- **Idea central:** los *conceptos* (sucursal principal, producto vs variante) se explican con énfasis la primera vez y quedan siempre disponibles en pequeño (un "?"); los *próximos pasos* (G1 hero, G4) se muestran mientras falten y se van solos, sin marca guardada.
- **Sin servidor nuevo:** ninguna acción, tabla ni migración. La marca "ya lo vio" sigue en `localStorage` (decidido). Prisma no se toca.
- **Hallazgo que cambia el diseño original:** la pantalla "tienda lista" **no puede vivir dentro del diálogo de crear tienda**: al crear la tienda el servidor revalida el dashboard (`create-store.action.ts:63-64`), el hero deja de renderizarse y se lleva su diálogo con él. Se muestra desde un proveedor montado en el shell (§4.4).
- **Etapa 3b (2026-12-12, decisión 16):** la bienvenida pasa a hablar de Lanzate en general y, antes del formulario de crear tienda, aparece un diálogo nuevo (tienda → sucursal → caja, caja opcional) con el patrón del de producto (§4.8).
- **No se construye:** B y C del catálogo (G5 a G16), modo Comprar, empleados invitados, páginas Docs, analítica, guardar la marca en la base.

## 2. Estado del código de partida

| Qué | Dónde | Qué cambia |
|---|---|---|
| Marca de "ya lo vio" en `localStorage` por usuario y por tour (`onboarding-tour-completed-{tour}-{userId}`); `isOnboardingCompleted` / `markOnboardingCompleted` | `features/onboarding/utils/onboarding-storage.ts:13-30` | Se **reutiliza**. Se suman `clearOnboardingCompleted` y una suscripción (para que dos componentes del mismo guía se enteren). Sin cambio de formato |
| Proveedor del tour NextStep. `finish` deduce el tour por prefijo (`operations-onboarding` o dashboard) y marca completado en `onComplete` y `onSkip` | `features/onboarding/components/onboarding-provider.tsx:22-59` | Suma el gestor de guías y el proveedor de "tienda lista"; avisa al gestor cuando termina un tour |
| Contexto con solo `userId` | `features/onboarding/contexts/onboarding-user-context.ts:5-9` | Suma `hasAnyStore`, `hasOwnStore`, `isRecentAccount` |
| Auto-inicio del tour del dashboard: arranca en **cualquier** pantalla privada si la cuenta no tiene tienda y la marca no está puesta; `startTour` navega a `/dashboard` | `onboarding-auto-start.tsx:16-27`, `hooks/use-onboarding-tour.ts:25-41` | Se reescribe: solo en `/dashboard`, solo con tienda propia, a través del gestor, sin navegar |
| Pasos del tour: `intro`, `firstStore` (solo sin tienda), `naviCard`, `newSaleLink`, `shortcuts` (solo escritorio). Dos tours (escritorio y móvil) | `constants/build-onboarding-steps.ts:41-115` (el `hasAnyStore` está en 91 y 106) | Se quitan `intro` y `firstStore`. Quedan Navi, Nueva venta y atajos; el primer paso lleva reintentos de selector (§4.2) |
| Tour de operaciones: arranca solo la primera vez en `/operations` | `operations-onboarding-auto-start.tsx:17-33` | Pasa por el gestor (no se apila con otra guía) |
| El shell calcula `hasAnyStore = !!defaultStoreId \|\| hasEmployeeStore` y arma los dos tours | `features/layout/components/private-shell.tsx:119-125`, `135-162`, `174-175` | Pasa más datos al proveedor; deja de pasar `hasAnyStore` a `buildOnboardingSteps` |
| "Repetir recorrido" arranca el tour del dashboard | `features/layout/components/user-avatar-menu.tsx:128-131` (`startTour`) | No cambia el menú: cambia lo que hace `startTour` (§4.2) |
| Dashboard de cuenta nueva: `StoresGrid` con `FirstStoreCTA` al lado de la tarjeta de Navi | `features/dashboard/components/store-stats.tsx:62-88`, `features/stores/components/stores-grid.tsx:114-121` | Con carga correcta y 0 tiendas, `StoreStats` muestra el hero en lugar de la grilla |
| El contenedor del dashboard, ante un error de `getUserStoresAction`, renderiza `StoreStats` con `stores={[]}` y `userId=""` (no distingue el error de "0 tiendas") | `features/dashboard/components/store-stats-container.tsx:16-24` | Pasa `loadFailed`; con error no se pinta el hero ni el diálogo (§4.5) |
| `FirstStoreCTA` al **50 % de opacidad** hasta el hover (en `Item` y en el botón) | `features/stores/components/first-store-cta.tsx:69,71` | Opacidad plena. Sigue usándose en `/stores` |
| Esqueleto del dashboard sin tiendas | `features/dashboard/components/store-stats-skeleton.tsx:17-30`, `features/stores/components/store-cards-skeleton.tsx:92-107` | Una variante con la forma del hero |
| Crear tienda: el éxito hace toast, `onCreated`, `reset()`, `setRedirecting(true)` y `router.push` **de inmediato**; la pantalla "Redirigiendo…" es un spinner | `features/stores/components/create-store-form/create-store-form-content.tsx:115-119`, `133-138` | Primera tienda: se cierra el diálogo y se abre la pantalla del shell (sin redirección sola). Las siguientes: igual que hoy, con otro toast |
| El servicio crea tienda + **sucursal principal con el nombre de la tienda** + **"Caja principal"** en una transacción | `features/stores/services/create-store.service.ts:82-130` | Sin cambios. La acción devuelve la tienda (`name`, `subdomain`) y alcanza para el texto |
| `branchSetupHint` existe en `es.json:1404` / `en.json:1400` y **no se usa** | `messages/` | Se usa (paso Entrega) |
| Paso 1 de la tienda: `StoreStepHint` con `description` en variante `warning` y los campos | `create-store-form/steps/store-basic-info-step.tsx:58-107` | Se suma la nota fija con el "?" |
| Paso Entrega: `StoreStepHint` y toggles; el texto dice "tu sucursal principal" sin definirla | `create-store-form/steps/store-fulfillment-step.tsx:178-209` | Suma `branchSetupHint` |
| Sucursal principal en la lista: solo un ícono de estrella, sin texto. En el detalle sí hay `Badge` "principal" | `features/stores/components/branch-card-row.tsx:86-92`; `branch-details-card.tsx:104-108` | Badge "Principal" en la fila |
| Método de creación de producto: diálogo con 5 opciones (código de barras, escanear, IA, importar, manual). Se monta en 3 lugares con `CreateProductForm` (+ el sidebar, que hoy está comentado) | `features/products/components/create-form/create-product-method-selection-content.tsx:58-204`; `add-product-button-gate.tsx:83-92`; `product-list-container.tsx:168-178`; `features/stores/components/store-header-toolbar.tsx:175,262` | G3-B pasa a ser un primer diálogo con pestañas, interceptado en `create-product-form-dialog.tsx`; nuevo prop `isFirstProduct` |
| Todos los métodos (barras, escanear, IA, manual) terminan en la fase `form` de 4 pasos; importar tiene su propia fase y no pasa por el paso 3 | `create-product-form-dialog.tsx:128-139,142-171,233-238` | Resuelve el "a verificar" del borrador: el paso 3 siempre existe salvo en la importación |
| Encabezado del diálogo de producto, por paso | `create-form/create-product-dialog-header.tsx:19-45`; textos `products.create.dialogHeader.3` = "Opciones, variantes y tipo" | Título nuevo y "?" en el paso 3 |
| Paso 3: ya trae `pickHint` y `optionsHint` (copy bueno, pero tarde) | `create-form/steps/options-variants-step.tsx:1127-1280,1725` | **No se toca** este archivo (2.330 líneas, lo toca R-65) |
| Tras crear el producto: toast y `closeDialog()`; no hay redirección al detalle | `create-form/create-product-form-content.tsx:90-99` | El toast del **primer** producto suma la acción «Ver producto» (D3, §4.6). G3-D vive en el detalle |
| Detalle de producto: el fetcher conoce `storeId`; la lista de variantes se titula con `products.cardRow.variantsTitle` ("Variantes del producto"), que también usa la fila de la lista | `admin-detail/product-admin-detail-page-fetcher.tsx:13-46`; `product-admin-variants-list.tsx:36`; `product-card-row.tsx:438` | Banner de G3-D; título nuevo solo para el detalle |
| Lista de productos vacía: `EmptyState` con "No se encontraron productos / Comienza agregando tu primer producto" y botón de crear | `product-list-container.tsx:157-182`; claves `products.ui.noProducts` y `noProductsDescription` | Texto de G4; el botón pasa `isFirstProduct` |
| Inicio de Operaciones: ya tiene `productCount` y `branchCount` de `getStoreDetailAction` | `app/[locale]/(private)/stores/[subdomain]/operations/(home)/page.tsx:51`; `features/stores/actions/get-store-detail.action.ts:70-82` | Suma la tarjeta "cargá tu primer producto" |
| Checklist de sucursal: no menciona productos | `features/stores/components/branch-setup-checklist.tsx:43-260` | No se toca (la tarjeta de G4 va aparte, ver §4.7) |
| `ListBanner` (aviso con `onDismiss` y `children`), `Item`, `EmptyState`, `PopoverDrawer`, `Dialog`, `Badge`, `CopyButton` | `features/global/components/` (catálogo de `agent-os/refactor-log.md` §2) | Se usan tal cual |
| Test del shell mockea `buildOnboardingSteps` con `{ hasAnyStore }` | `__tests__/features/layout/private-shell.test.tsx:91-97`, `313-331` | Se actualiza |
| **Etapa 3b.** Único punto de entrada del formulario de tienda: `CreateStoreForm` (`features/stores/components/create-store-form.tsx:13-19`) = `CreateStoreProvider` + `CreateStoreFormDialog` (`create-store-form/create-store-form-dialog.tsx:21-48`), cuyo `Dialog` abre con `onOpenChange(open ? openDialog() : closeDialog())` (línea 43). Lo usan `CreateStoreButton` (`create-store-button.tsx:40`, que a su vez usan `CreateStoreButtonGate` del hero `dashboard-first-step-hero.tsx:100` y `FirstStoreCTA` `first-store-cta.tsx:71`, y la tarjeta «Crear tienda» de la grilla) y `StoresListKeyboardShortcutsProvider` (atajo N, `stores-list-keyboard-shortcuts-provider.tsx:29`, que hace click sobre un trigger oculto). Verificado con Grep: nadie más llama a `openDialog` del contexto de tienda salvo el propio diálogo, el encabezado y el contenido | Se intercepta la apertura en `CreateStoreFormDialog`, igual que `CreateProductFormDialog.handleOpenChange` (`create-product-form-dialog.tsx:133-147`) |
| **Etapa 3b.** Patrón a copiar: `ProductModelDialog` (`features/products/components/guides/product-model-dialog.tsx:14-28`, sobre `GuideDialog`) con `useFirstTimeGuide` sin `overlay`, `guideOpen` local y `hasDraft` (`create-product-form-dialog.tsx:125-154`) | Clon para tienda; el borrador se detecta con `values.basicInfo.name.trim() !== ''` (`CREATE_STORE_INITIAL_VALUES.basicInfo.name = ""`, `features/stores/constants/create-store-form.ts:24-29`) |
| **Etapa 3b.** Bienvenida: título «¡Qué bueno tenerte en Lanzate!», cuerpo sobre armar la tienda «paso a paso» y tres puntos de la tienda, la caja y el stock/pedidos (`dashboard-welcome-dialog.tsx:33-37`; `es.json:73-85`). «Crear mi tienda» hace `click()` sobre `#onboarding-first-store-button` (`dashboard-welcome-dialog.tsx:29-31`) | Textos generales (§6); sin cambio de lógica: el `click()` ya cae en `CreateStoreFormDialog`, que ahora intercepta |
| **Etapa 3b.** Diagrama `storeBranch`: Tienda arriba y, debajo, **Sucursal principal y Caja principal lado a lado** (grilla de 2); la caja sin aclarar que es opcional (`concept-explainer.tsx:11-42`; textos `onboarding.guides.concept.storeBranch.*`, `es.json:102-110`). Lo usan la nota del paso 1 (`store-basic-info-step.tsx`, vía `ConceptHelpToggle`/`ConceptHelpPanel`) y sus tests | Jerarquía lineal tienda → sucursal → caja; la caja opcional. Es el mismo componente para el diálogo nuevo y el «?» |
| **Etapa 3b.** `CashRegisterMode`: `DISABLED` «Sin cajas» (el punto de venta vende sin abrir turno), `OPTIONAL`, `REQUIRED` (`prisma/schema.prisma:2340-2344`); el servicio de crear tienda siempre crea una «Caja principal» (`create-store.service.ts:82-130`, sin cambios) | Sostiene el texto «Es opcional: podés vender sin caja y activarla cuando quieras». No se toca el servicio |

## 3. Modelo de datos

**Ninguno.** Sin modelos, enums, índices ni migración. Es una decisión de requisitos (§3 de `planning/requirements.md`): la marca vive en `localStorage` y Prisma está congelado en 7.2.0.

Formato de las marcas nuevas (mismo prefijo que el tour, así que no hace falta tocar la limpieza de cuenta):

| Clave de `localStorage` | Cuándo se pone | Qué decide |
|---|---|---|
| `onboarding-tour-completed-guide-welcome-dialog-{userId}` | Al **cerrar** el diálogo de bienvenida (por el botón, "Ahora no", Esc o clic afuera) | G1-diálogo |
| `onboarding-tour-completed-dashboard-{userId}` | Ya existe: al terminar u omitir el tour del dashboard | G1-tour |
| `onboarding-tour-completed-operations-{userId}` | Ya existe | Tour de operaciones |
| `onboarding-tour-completed-guide-store-created-{userId}` | Al **cerrar** la pantalla "tienda lista" | G2-pantalla completa |
| `onboarding-tour-completed-guide-product-model-dialog-{userId}` | Al cerrar de cualquier forma el primer diálogo de «Crear producto» | G3-B |
| `onboarding-tour-completed-guide-product-created-callout-{userId}` | Al descartar el banner del detalle | G3-D |
| `onboarding-tour-completed-guide-store-model-dialog-{userId}` | Al cerrar de cualquier forma el diálogo previo a crear la primera tienda (etapa 3b, §4.8) | G2-diálogo previo |

Sin marca (se van por datos): hero de G1 (0 tiendas), tarjeta de G4 (0 productos), nota fija y "?" de G2 y G3-C (siempre).

Detalle con consecuencia: las marcas del tour del dashboard que **ya existen** en navegadores de cuentas viejas no se tocan, así que quien ya terminó o omitió el tour no lo vuelve a ver.

## 4. Reglas del servidor

**No hay acciones de servidor nuevas ni cambios en las existentes.** Lo que sigue es el contrato de cada pieza, porque la lógica de "cuándo se muestra" vive en el cliente y se apoya en datos que el servidor ya entrega. Las acciones que se usan sin modificarlas: `createStoreAction` (`features/stores/actions/create-store.action.ts:36-70`) y `createProductAction` (`features/products/actions/create-product.action.ts`); ambas validan con Yup, permisos y bloqueos propios (la tienda bloquea la fila del usuario con `FOR UPDATE`, `create-store.service.ts:84`). No se agrega ni se cambia ninguna validación.

Efectos que **no** se agregan: eventos, notificaciones y registro de actividad (no hay nada que registrar: ver una guía no es un hecho del negocio). Mensajes de error: ninguno nuevo.

### 4.1 Regla de "primera vez" y hook `useFirstTimeGuide`

- **Entrada:** `{ guideId, eligible, overlay? }`. `eligible` es un booleano que calcula quien llama a partir de datos que ya están en la página (cantidad de tiendas, de productos). `overlay` (`true` para el diálogo de bienvenida y los tours) lo mete en el gestor (§4.3).
- **Salida:** `{ shouldShow, dismiss, reset, isReady }`.
- **Regla:** `shouldShow = isReady && eligible && !dismissed && (!overlay || manager.activeId === guideId)`.
- **Hidratación:** `isReady` es falso en el servidor y en el primer render del cliente; la marca se lee con `useSyncExternalStore` (snapshot del servidor = "ya visto", así no se dibuja nada hasta montar). Mismo efecto que el patrón de `OnboardingAutoStart` pero sin parpadeo.
- **Marca al cerrar, no al mostrar** (decisión 8 de los requisitos): `dismiss()` es lo único que escribe. Un refresco con la guía abierta la vuelve a mostrar.
- **`reset()`** borra la marca y avisa a los demás componentes del mismo guía.
- **Sin red:** no hace ninguna llamada. Si `localStorage` falla (modo privado) `dismiss()` no persiste: la guía reaparece en la próxima visita, que es inocuo (mismo comportamiento que hoy, `onboarding-storage.ts:25-29`).
- **Cuenta cambiada en el mismo navegador:** la clave lleva el `userId`.

### 4.2 Tour partido y "Repetir recorrido"

- Los pasos `intro` y `firstStore` salen del tour (los reemplazan el diálogo y el hero). Quedan `naviCard`, `newSaleLink` y, en escritorio, `shortcuts`. `buildOnboardingSteps` deja de recibir `hasAnyStore` y deja de depender de él.
- **Auto-inicio** del tour del dashboard (`dashboard-tour`, prioridad 20 en el gestor): solo si estamos en `/dashboard`, la cuenta tiene **tienda propia** (`hasOwnStore`, no un puesto de empleado), la marca `dashboard` no está puesta y `isRecentAccount` (✅ D1: cuenta de menos de 14 días). **No navega**: a diferencia de hoy no mueve a nadie a `/dashboard`. Arranca solo cuando el gestor le da el turno (`activeId === 'dashboard-tour'`): si la pantalla "tienda lista" está abierta o reservada (§4.4), espera.
- **"Repetir recorrido"** (`startTour`): sin tienda (ni propia ni como empleado) reabre el diálogo de bienvenida (`reset()` del guía + navega a `/dashboard`); con tienda arranca el tour. Es la entrada de repetición de G1.
  - **Desde `/dashboard`:** arranca de inmediato.
  - **Desde otra ruta:** ya no se puede arrancar junto con la navegación (antes el paso `intro` se anclaba al logo del header, que sigue montado; el paso nuevo, `#naviCardDesktop` o `#naviBottomNav`, vive en la página del dashboard y puede no existir todavía). `startTour` navega a `/dashboard` y deja un pedido de repetición en el proveedor (`replayRequested`); un efecto de `OnboardingAutoStart` (montado en el shell, persiste entre rutas) reclama el gestor cuando `pathname === '/dashboard'` y arranca el tour cuando el gestor le da el turno (`activeId === 'dashboard-tour'`), aunque la cuenta no sea reciente ni dueña de la marca (es una acción explícita). **El pedido se consume solo cuando el tour efectivamente arranca** (revisión 3, hallazgo 3): si `store-created` o la bienvenida tienen el turno, el pedido se conserva hasta que lo tenga. Además, el primer paso del tour lleva `selectorRetryAttempts: 5` / `selectorRetryDelay: 250` (como `firstStoreStep` hoy, `build-onboarding-steps.ts:61-62`) para esperar a que la grilla pinte el destino.
- Un empleado sin tienda propia no recibe el auto-inicio (conserva el arreglo de la fila 27 de `agent-os/branch-plan.md`).

### 4.3 Gestor de una guía a la vez

Proveedor `GuideManagerProvider` (cliente). **Cómo se monta (revisión 2, hallazgo 2):** `finish` (`onboarding-provider.tsx:23-30`) vive en el mismo componente que hoy renderiza `NextStep`, así que no podría leer un contexto que ese componente provee. Se parte `OnboardingProvider` en dos: el externo monta `GuideManagerProvider` y `StoreCreatedGuideProvider`; un componente interno hijo (`OnboardingTourHost`) llama a `useGuideManager()`, define `finish` (marca la marca del tour y libera la guía en el gestor) y renderiza `NextStep` con `onComplete`/`onSkip`. El contexto de `OnboardingUserContext` y `replayRequested` los provee el externo.

- **API:** `claim(id, priority)`, `release(id)`, `activeId`. Gana el reclamo de menor número de prioridad; si dos tienen la misma prioridad, el primero en llegar.
- **Quién reclama:** las guías **superpuestas** (que tapan la pantalla): `store-created` (5), `welcome-dialog` (10), `dashboard-tour` (20), `operations-tour` (30). Las guías en línea (hero, banners, notas, tarjeta de G4) y las que el usuario abre a propósito dentro de un diálogo (tarjeta del diálogo de método, "?") **no** pasan por el gestor porque no se apilan con nada que se abra solo.
  - **Corrección de la revisión 1 (hallazgo 1):** la pantalla "tienda lista" **sí** reclama el gestor, con la prioridad más alta (5). Motivo: al crear la primera tienda el servidor revalida `/dashboard` (`create-store.action.ts:63-64`), el shell recalcula `hasOwnStore` (pasa a verdadero, `private-shell.tsx:119-125`) y el auto-inicio del tour (cuenta reciente, marca no puesta) quedaría elegible justo cuando se abre "tienda lista": dos superposiciones apiladas (§5.2 de los requisitos).
- **Liberación:** `dismiss()` del diálogo y de "tienda lista" cerrada con Esc/X/clic afuera, y `onComplete` / `onSkip` del tour (`finish` en `OnboardingTourHost`). **«Administrar mi tienda» y el camino corto de la primera tienda no liberan al instante** (revisión 2, hallazgos 1 y 3): el proveedor guarda una **liberación diferida** (`releaseOnNavigation`) y libera cuando `usePathname()` deja de ser `/dashboard` (efecto en `StoreCreatedGuideProvider`). **Precisiones (revisión 3, hallazgo 2):** al pedir `releaseOnNavigation()` el proveedor guarda la ruta de ese momento y libera cuando `usePathname()` **cambia respecto de ella** (no se compara contra el literal `/dashboard`: la primera tienda también se crea desde `/stores`, `FirstStoreCTA`). Red de seguridad: a los 10 s **libera siempre**, sin mirar la ruta (si el `router.push` falla, desde la pantalla que sea, la reserva no queda colgada); el tour puede arrancar entonces, que es el comportamiento de una cuenta que se quedó en el dashboard. El temporizador se cancela al liberar por cualquier camino (Esc/X/clic afuera, cambio de ruta, `cancelStoreCreated`) y al desmontar el proveedor.
- **Orden de reclamos para "tienda lista" (cierra la carrera):** no alcanza con reclamar al abrir, porque la revalidación puede llegar al cliente antes que la respuesta de la acción y el tour ya habría arrancado. Por eso el proveedor expone tres funciones (§4.4): `reserveStoreCreated()` reclama el gestor **antes** de llamar a `createStoreAction`; `cancelStoreCreated()` libera si la acción falla; `showStoreCreated(...)` abre la pantalla (el reclamo ya está hecho). Y, como segunda barrera, ningún tour arranca si `activeId` no es el suyo.
- **Después de cerrar "tienda lista" con Esc/X/clic afuera** (sin navegar): el gestor se libera y el tour de Navi / Nueva venta / atajos puede arrancar en ese momento, porque la cuenta es reciente, tiene tienda propia y no tiene la marca. Es el comportamiento buscado (D1), con una cosa a la vez.
- **Sin cola persistente (revisión 2, hallazgo 5):** `OnboardingAutoStart` está montado en el shell y **no se desmonta** al navegar, así que el reclamo de `dashboard-tour` no depende del desmontaje: vive en un efecto cuyo cleanup hace `release('dashboard-tour')` cuando deja de cumplirse la condición (`pathname !== '/dashboard'`, perdió `hasOwnStore`, apareció la marca, etc.), **salvo mientras el tour está corriendo** (en ese caso lo libera `finish`). **Implementación (revisión 3, hallazgo 4):** (a) son **dos efectos**: el de reclamo depende solo de la condición y el de arranque depende de `activeId`; si uno solo reclamara y arrancara, al cambiar `activeId` a `dashboard-tour` correría el cleanup y soltaría el reclamo recién ganado. (b) «tour corriendo» sale de `useNextStep()` de `nextstepjs` (`isNextStepVisible` y `currentTour`, `node_modules/nextstepjs/dist/types/index.d.ts:5,9`), leídos por ref para que el cleanup no dependa de ellos. Para las guías que sí se desmontan (diálogo de bienvenida, tour de operaciones en su página) el cleanup del mismo efecto cubre también el desmontaje. Un reclamo nunca queda huérfano. Nada se guarda.
- **Precisiones de la revisión 4 (cuatro menores):**
  - **Ref de «tour corriendo» al día (hallazgo 1):** con `replayRequested` en la condición del reclamo y consumido al arrancar, en una cuenta no reciente (o con la marca puesta) la condición pasa a falsa en el mismo render en que arranca el tour y el cleanup corre ahí. Si el ref de «tour corriendo» se asignara en un `useEffect`, estaría desactualizado y soltaría el reclamo con el tour recién abierto. Por eso el ref se **asigna en el cuerpo del render** (`runningRef.current = isNextStepVisible`, no en un efecto) **o** el pedido se consume recién cuando `isNextStepVisible` es verdadero (no al llamar a `startNextStep`). Se elige la primera como base y la segunda como refuerzo si el test lo pide.
  - **Navegación tardía con el tour corriendo (hallazgo 2):** si «Administrar mi tienda» tarda más de 10 s en navegar (primera carga en frío), la red de seguridad libera, el tour arranca en `/dashboard` y la navegación llega después: el cleanup no libera (el tour corre) y quedaría un tour con destinos que ya no existen. Comportamiento definido: un efecto de `OnboardingAutoStart` llama a `closeNextStep()` (mismo hook `useNextStep()`, `node_modules/nextstepjs/dist/types/index.d.ts:7`) cuando `pathname` cambia y `dashboard-tour` está corriendo; `closeNextStep()` no marca la guía como vista, así que no se pierde (el efecto de reclamo la libera al dejar de cumplirse la condición, ya sin tour corriendo).
  - **Strict Mode (hallazgo 4):** en desarrollo un efecto que llama a `startNextStep` cuando `activeId === 'dashboard-tour'` puede correr dos veces antes de que `isNextStepVisible` se actualice. El efecto de arranque guarda un **ref de «ya arrancado»** (se pone antes de llamar a `startNextStep`, se limpia cuando `activeId` deja de ser `dashboard-tour`) y no vuelve a arrancar mientras esté puesto; sumado a «el tour no corre» (leído por ref).
- **Pérdida de enfoque:** mientras haya una guía activa, el gestor no arranca otra aunque se cumpla su condición.

### 4.4 Pantalla "tienda lista" (G2 + G7)

- **Dónde vive:** `StoreCreatedGuideProvider`, montado en `OnboardingProvider` (shell). Expone `reserveStoreCreated()`, `cancelStoreCreated()` y `showStoreCreated({ name, subdomain })`. Renderiza un `Dialog` global propio, por eso **sobrevive a la revalidación** que desmonta el hero y su diálogo. Reclama el gestor (prioridad 5, §4.3).
- **Quién la dispara:** `CreateStoreFormContent`, en el éxito de `createStoreAction`:
  - decide `isFirstStore` **antes** de llamar a la acción, desde `OnboardingUserContext.hasOwnStore` (el valor del render previo, no el que llega con la revalidación). `handleComplete` es un `useCallback` cuyas dependencias hoy no incluyen el contexto (`create-store-form-content.tsx:63-127`): hay que sumar `hasOwnStore` y las funciones del proveedor a sus dependencias (o leerlos por ref) para no capturar un valor viejo;
  - **si `!hasOwnStore`** (revisión 2, hallazgo 3: con o sin la marca `storeCreated`), llama a `reserveStoreCreated()` **antes** de `createStoreAction`; si la acción devuelve error o lanza, `cancelStoreCreated()` (el flujo de error no cambia). Se reserva siempre que sea la primera tienda porque la revalidación vuelve elegible al tour en cualquier caso;
  - **primera tienda y marca `storeCreated` no puesta:** `onCreated()`, `reset()`, `closeDialog()` y `showStoreCreated(...)`; no navega;
  - **primera tienda con la marca ya puesta (camino corto):** como hoy (`setRedirecting(true)` + `router.push`) con el toast nuevo, y llama a `releaseOnNavigation()` en vez de liberar: el proveedor suelta la reserva cuando la ruta deja de ser `/dashboard` (§4.3);
  - **segunda tienda o posteriores** (`hasOwnStore`): como hoy (`setRedirecting(true)` + `router.push`), con el toast nuevo `store.create.form.messages.createdWithBranch` en lugar de `success.store.created` ("Tienda creada con su sucursal principal"). No reserva nada.
  - **Verificado a mano el 2026-12-12 (revisión 2, hallazgo 6): el layout del shell se vuelve a renderizar tras la revalidación y el tour arranca al cerrar «tienda lista» sin recargar; no hace falta `router.refresh()`. Texto original de la verificación:** todo lo anterior supone que, tras `revalidatePath('/[locale]/dashboard')` sin `type` (`features/stores/constants/routes.ts:1`), el **layout** del shell se vuelve a renderizar y `hasOwnStore` pasa a verdadero sin recargar. No está comprobado. Si no se re-renderiza, el tour no arranca hasta recargar (no rompe nada). Arreglo previsto si falla: `router.refresh()` al cerrar «tienda lista» con Esc/X/clic afuera.
- **Contenido** (todo desde `messages`): título «Tu tienda {name} está lista»; «Creamos su sucursal principal {name} y su caja principal»; «Tu tienda online ya existe en {subdomain}.lanzate.app» con **Copiar enlace** al final de esa fila (`CopyButton` en el `suffix` del `Item`, mismo patrón que `share-store-dialog.tsx:39-50`); «Siguiente: completá la dirección y los horarios de tu sucursal»; pie con **Ver tienda online** (enlace externo, a la izquierda, `start` del `DialogFooter`) y el botón principal **Administrar mi tienda** (a la derecha) (`router.push('/{locale}/stores/{subdomain}')`, como hoy `create-store-form-content.tsx:119`).
- **Cerrar** con Esc, la X o clic afuera: marca el guía, **libera el gestor al instante**, no navega (el dashboard ya se revalidó y muestra la tienda nueva); el tour puede arrancar entonces (D1 buscado). **No redirige sola** (decisión 9).
- **«Administrar mi tienda» (revisión 2, hallazgo 1):** marca el guía, cierra el diálogo, llama a `router.push` y pide la **liberación diferida** (`releaseOnNavigation`): el gestor sigue reservado hasta que `usePathname()` deja de ser `/dashboard` (o a los 10 s, §4.3). Sin esto, entre el clic y la llegada a Operaciones el shell ya tiene `hasOwnStore`, la cuenta es reciente y no hay marca del tour: el auto-inicio reclamaría el gestor y arrancaría el tour sobre una pantalla de la que la persona se está yendo, además de pelear el turno con el tour de operaciones (prioridad 30). Como segunda barrera, el efecto de `OnboardingAutoStart` solo reclama si la reserva diferida no está pendiente (lo ve por `activeId`).
- **Sin repetición** (✅ D4): no hay enlace ni menú para volver a verla. Quien la cierra sin leerla conserva la información en el "?" del paso 1 y en el checklist de la sucursal.
- **URL pública:** `https://{subdomain}.lanzate.app`, igual que `ShareStoreDialog` (`share-store-dialog.tsx:24`). ✅ Se mantiene esa cadena fija por consistencia; el día que se cambie, se cambia en los dos (es zona de la tienda pública, ver §11).
- **Sin red:** crear la tienda ya está deshabilitado sin conexión (`create-store-button.tsx:30-37`); la pantalla no hace llamadas.

### 4.5 Hero y diálogo de bienvenida (G1)

- **Solo con carga correcta (revisión 1, hallazgo 2):** `StoreStatsContainer` hoy responde a un error de `getUserStoresAction` con `StoreStats stores={[]} userId=""` (`store-stats-container.tsx:16-24`), idéntico a "0 tiendas". Con el cambio eso pintaría el hero y el diálogo ("Empecemos por tu tienda") a una cuenta que sí tiene tiendas. El contenedor pasa a `StoreStats` un prop `loadFailed` (`true` si `hasError` o no hay `payload`). Con `loadFailed`, `StoreStats` **no** pinta el hero ni el diálogo: renderiza el estado de error de la página (`dashboard.errors.loadingError`) en lugar de la grilla vacía. El hero y el diálogo salen solo con `!loadFailed && stores.length === 0`.
- **Hero (`DashboardFirstStepHero`):** reemplaza a `StoresGrid` en `StoreStats` cuando `!loadFailed && stores.length === 0`. Tres pasos numerados (1 Creá tu tienda, 2 Cargá tus productos, 3 Empezá a vender) y `CreateStoreButtonGate` a opacidad plena con `id={ONBOARDING_IDS.firstStoreButton}`. Hereda el límite del plan y el estado sin conexión del botón, que ya los resuelven.
- **Diálogo (`DashboardWelcomeDialog`):** una pantalla, dentro del hero (se monta solo si el hero se muestra, así el dato "0 tiendas" ya está). `overlay: true`, prioridad 10. Botones «Crear mi tienda» y «Ahora no».
  - «Crear mi tienda» cierra el diálogo (marca) y después hace `click()` sobre `#onboarding-first-store-button`. ✅ Se hace por el id compartido (el mismo que usaba el tour) y no subiendo el estado del diálogo de crear tienda al dashboard: `CreateStoreProvider` es privado de cada `CreateStoreForm` y no hay otro dueño razonable. El `click()` va después de `onCloseAutoFocus` con `preventDefault()` para que Radix no le devuelva el foco al botón y pise al diálogo nuevo. Si el botón está deshabilitado (sin conexión), el clic no hace nada y el hero lo explica con su tooltip.
- **Quién no lo ve:** cuentas con una tienda propia o un puesto de empleado (`stores.length > 0`), y nadie cuando la carga de tiendas falló (`loadFailed`).

### 4.6 G3: crear producto

- **B, primer diálogo de «Crear producto» (cambio del 2026-12-12, tras la prueba manual: la tarjeta plegable era «mucha info»):** `ProductModelDialog` (sobre `GuideDialog`) con dos pestañas del `Tabs` global, «Producto simple» (Lámpara → Variante única, que crea Lanzate sola) y «Con variantes» (Remera → S·Rojo / M·Rojo / M·Azul), compartidas con el «?» por `ProductModelExplainer`. Aparece al apretar «Crear producto» (el click en el trigger, interceptado en `CreateProductFormDialog.handleOpenChange`) solo si `isFirstProduct`, la marca no está puesta y no hay un borrador empezado; **no pasa por el gestor** (se abre por un click del usuario, no solo). «Crear mi primer producto» cierra la guía y abre el diálogo de crear producto; «Ahora no», Esc, X y clic afuera solo cierran. La marca se escribe al cerrar de cualquier forma. El diálogo de método ya no cambia (sin tarjeta). Cualquiera de los cuatro métodos que pasa por el paso 3 ya vio la explicación; importar no la necesita.
  - `isFirstProduct` entra por `CreateProductForm` → `CreateProductFormDialog` → `CreateProductMethodSelectionContent` (`types/create-product-form.types.ts:219-224` y `263-266`).
  - Quién lo pasa: `AddProductButtonGate` (`currentProductCount === 0`, ya lo recibe, `add-product-button-gate.tsx:35-42`), el estado vacío de la lista (`products.length === 0` sin filtros y `total === 0`) y la tarjeta de G4. El botón de la barra de la tienda (`store-header-toolbar.tsx:175,262`) no conoce el conteo y **no lo pasa** (✅ D2: no se agrega; no se toca `getStoreLayoutDataAction` ni `store-header-toolbar`). Consecuencia aceptada: quien crea su primer producto desde ese botón no ve la tarjeta B ni la acción «Ver producto» del toast (D3), pero sí C, D (si abre el detalle) y E.
- **C, "?" del paso 3:** `ConceptHelpToggle` (ícono de ayuda) + `ConceptHelpPanel`, que se abren **en línea** dentro de un `Collapsible` (no un popover: dentro del diálogo, con `transform` y `overflow-hidden`, el panel salía corrido y cortado, y con portal quedaría fuera del foco del diálogo) y muestran las dos pestañas (`ProductModelExplainer`), junto al título en `CreateProductDialogHeader` cuando `step === 3`. Siempre visible. Va en el encabezado y **no** en `options-variants-step.tsx` (lo modifica R-65 y es el archivo más grande del módulo). Es también la entrada de repetición de G3.
- **D, banner en el detalle:** `ProductCreatedCallout` (sobre `ListBanner` con `onDismiss`) arriba del `DetailPageLayout` de `ProductAdminDetailContent`. Elegible si el producto es **el único** de la tienda (`countStoreProductsData(storeId) === 1`, que ya usa la lista, `products/(list)/page.tsx`) y la marca no está puesta. El fetcher del detalle hace esa cuenta (un `count` por visita al detalle, solo se usa para este caso) y pasa `isFirstProduct`. Texto: «Lo que se vende, se cobra y se cuenta en stock son las variantes. Este producto ya tiene la suya; podés sumar más cuando quieras.» Para quien puede editar productos (`getCanUpdateProductsService`, que el fetcher de la página pide solo si `isFirstProduct`) el cartel lleva la acción «Agregar variantes» (`productCreated.addVariantsAction`): hace click en un disparador oculto de un `EditProductForm` montado junto al cartel con `section={PRODUCT_FORM_STEPS.OPTIONS_VARIANTS}` (el paso 3), como `LockedEditPencil`. Sin permiso, el cartel sale sin acción (2026-12-12, tras la prueba manual).
  - **Alcance de la regla (hallazgo 5, aceptado):** el banner se decide solo por dato + marca, sin ventana de cuenta reciente: una tienda vieja con un único producto, abierta en un navegador sin marca, lo ve una vez. Es inocuo (descartable, sin acción) y se escribe en §8.
  - **Camino principal (✅ D3):** el toast del **primer** producto lleva la acción «Ver producto» que abre su detalle, donde está el banner. Ver el siguiente punto.
- **D3, acción «Ver producto» en el toast:** `CreateProductFormContent` recibe `isFirstProduct` (mismo prop que baja de `CreateProductForm`, ver arriba) y, en el éxito, si es `true`, llama a `toast.success(mensaje, { action: <Button variant="ghost" size="sm" className="border border-border" …> })` (ghost: hereda el color del texto del toast en vez de un relleno primario): la acción es el `Button` global como `ReactNode` (el botón por defecto de sonner se veía gris, sin los estilos del sitio) y cierra el toast al navegar. El `onClick` hace `router.push` al detalle del producto con el `id` que devuelve `createProductAction` (`result.payload.id`, `create-product.action.ts:59-125`). El `subdomain` sale de `useParams()` (el formulario siempre corre bajo `/stores/[subdomain]/...`); si no hay `subdomain` en los parámetros, el toast sale sin acción. El implementador confirma la ruta del detalle (`/stores/{subdomain}/products/{id}`) leyendo `app/[locale]/(private)/stores/[subdomain]/products/`. Sin cambios en la acción del servidor. Texto: `onboarding.guides.productCreated.viewAction` «Ver producto».
- **E, rótulos:** el título del paso 3 de la **creación** pasa de «Opciones, variantes y tipo» a «¿Cómo lo vendés?» (subtítulo y etiqueta del indicador ajustados: `products.create.dialogHeader.3`, `stepIndicator.optionsVariants`); la lista de variantes del **detalle** se titula «Variantes (lo que se vende)» con una clave **nueva** (la actual, `products.cardRow.variantsTitle`, la comparte la fila de la lista). El título del paso 3 de **edición** (`products.edit.dialogHeader`) no se toca: queda para después.
- **`ConceptExplainer`:** un solo componente con tres variantes de contenido (`productSimple`: Lámpara → Variante única, sumada el 2026-12-12; `productVariants`: Remera → «S · Rojo / M · Rojo / M · Azul», cada una con precio y stock; `storeBranch`: Tienda → Sucursal principal + Caja principal) y dos tamaños (`full` para la tarjeta y la pantalla; `compact` para el "?"). Armado con `BaseSurface`, `Badge`, `Text` e íconos; sin imágenes y sin CSS propio más allá del layout. **Cuándo se crea (revisión 1, hallazgo 10):** no en la etapa 1 (no tendría consumidor). Se crea en la etapa 3 con la variante `storeBranch` (G2: nota fija y "?"), junto con `ConceptHelpButton`; la etapa 4 le suma `productVariants` y el tamaño `full`. Si la etapa 4 se hace antes que la 3 (orden de corte de §11), la 4 crea el componente con su variante y la 3 suma la suya: la dependencia es "quien llega primero lo crea".

### 4.7 G4: tarjeta "cargá tu primer producto"

- **Dónde:** inicio de Operaciones, arriba de la fila principal y debajo de `StaleShiftsHomeCard` (`operations/(home)/page.tsx:68-69`), a todo el ancho. **No** dentro de `BranchSetupChecklist` (es un componente de servidor por sucursal con su propio descarte; mezclar una tarea de la tienda ahí lo complica).
- **Elegible:** `productCount === 0` (ya llega de `getStoreDetailAction`). Sin marca: desaparece sola al cargar el primero y no se puede descartar.
- **Contenido:** `Item` informativo con texto «Todavía no cargaste productos. Es lo que falta para vender» y `CreateProductForm` con `isFirstProduct` y un botón «Crear producto». Respeta el límite del plan (con 0 productos nunca se alcanza).
- **Lista vacía:** solo cambia el texto del `EmptyState` existente («Acá van a estar todos los productos que vendés. Cargá el primero.»). La clave `products.ui.noProducts` la usa también `product-data-table.tsx:95`, así que se agrega una clave nueva para el estado vacío de la lista y no se cambia la compartida.

### 4.8 Etapa 3b: bienvenida general y diálogo previo a crear la tienda (decisión 16)

**Sin servidor, sin migración, sin acciones nuevas** (igual que el resto). Todo es cliente y `localStorage`.

- **Bienvenida (G1) más general.** Cambian solo los textos de `onboarding.guides.welcome.*` (§6) y, si hace falta, los íconos de los tres puntos (`dashboard-welcome-dialog.tsx:33-37`). No cambian la lógica, el gestor (prioridad 10), la marca ni el `click()` del botón. El cuerpo deja de hablar de «armar tu tienda paso a paso»: cuenta qué es Lanzate.
- **Diálogo nuevo `StoreModelDialog`** (`features/stores/components/guides/store-model-dialog.tsx`, sobre `GuideDialog`, gemelo de `ProductModelDialog`). Cuerpo: `ConceptExplainer variant="storeBranch"` (el mismo del «?» del paso 1) debajo de una frase de apertura.
- **Dónde se intercepta:** `CreateStoreFormDialog` (no `CreateStoreForm`, que solo arma el proveedor): es el único lugar donde llegan todos los botones (hero, `FirstStoreCTA`, tarjeta «Crear tienda» de la grilla y atajo N; ver §2). Se reescribe `onOpenChange` con un `handleOpenChange` como el de `CreateProductFormDialog` (`create-product-form-dialog.tsx:133-147`): al abrir, si el diálogo previo corresponde, se abre ese y **no** `openDialog()`; al cerrar, `closeDialog()` como hoy.
- **Cuándo corresponde** (las cuatro condiciones, todas):
  1. `!hasOwnStore` (`OnboardingUserContext`, el mismo dato que usa `CreateStoreFormContent` para `isFirstStore`; un empleado que crea **su** primera tienda propia sí lo ve, es su primera tienda);
  2. la marca `GUIDE_IDS.storeModelDialog` (`guide-store-model-dialog`) no está puesta (`useFirstTimeGuide({ guideId, eligible: !hasOwnStore })`, **sin** `overlay` ni `priority`: no pasa por el gestor, se abre por un clic del usuario);
  3. no hay un borrador empezado (`values.basicInfo.name.trim() !== ''`; el borrador sobrevive al cierre del formulario, nunca se superpone la guía a lo que la persona ya escribió);
  4. el hook está listo (`isReady`: con `userId` vacío, por ejemplo en un test o fuera del shell, nunca aparece).
- **Estado local `guideOpen`** (mismo motivo que en producto: la marca se escribe al cerrar y `shouldShow` bajaría a falso antes de la animación de salida).
- **Cierre:** `GuideDialog` llama primero a `onDismiss` (`setGuideOpen(false)` + `dismiss()` = marca) y **después**, ya cerrado, a la acción principal (`guide-dialog.tsx`, §«Lo que cambió al implementar» de la etapa 1). «Crear mi tienda» ejecuta `openDialog()` en esa acción diferida: **una sola vez** y sin apilar los dos diálogos. «Ahora no», Esc, X y clic afuera solo llaman a `onDismiss`: escriben la marca y **no** abren el formulario (la persona vuelve a apretar el botón y entra directo). Foco inicial en el botón principal (`autoFocus`, ya lo pone `GuideDialog`).
- **El botón «Crear mi tienda» de la bienvenida** sigue haciendo `click()` sobre el botón del hero, después de cerrar la bienvenida. Ese `click()` llega al `DialogTrigger` y entra por la interceptación: abre el diálogo nuevo, no el formulario. **Orden de una cuenta nueva: bienvenida → diálogo de la tienda → formulario → «Tu tienda está lista».** Con la marca ya puesta (cuenta que cerró el diálogo antes y vuelve) el clic abre el formulario directo. Segunda tienda en adelante (`hasOwnStore`): nunca lo ve.
- **No se apila con otra guía:** la bienvenida ya está cerrada cuando se dispara el `click()`; el tour del dashboard exige `hasOwnStore` y esta guía exige lo contrario, así que no coinciden; «tienda lista» se reserva recién al enviar el formulario (§4.4). Por eso no hace falta el gestor (T3 sigue valiendo: solo pasan por el gestor las guías que aparecen solas).
- **Diagrama `storeBranch` rehecho** (`concept-explainer.tsx`): tres cajas en columna con flechas, **Tienda → Sucursal → Caja**, una frase de apoyo por caja, esquinas rectas (`BaseSurface rounded="none"`, como hoy), `Badge` «Principal» en la sucursal y `Badge` «Opcional» en la caja (la nota de que la caja es opcional). Sin imágenes ni CSS propio más allá de layout. Mismas claves `onboarding.guides.concept.storeBranch.*` actualizadas (§6): se quita `mainBadge` solo si el diagrama deja de usarlo (no se dejan huérfanas). El «?» del paso 1 muestra el diagrama nuevo sin cambios en `store-basic-info-step.tsx`.
- **Textos de otras guías que tocan lo mismo y NO se cambian** (ver pregunta Q-3b): `storeBranch.note` («…y una caja principal») y `storeCreated.created` («Creamos su sucursal principal… y su caja principal»). Son ciertos (el servicio crea la «Caja principal»), pero dicen «caja» sin el matiz de opcional.
- **Diagrama `storeBranch` ilustrado (2026-12-13, pedido de Horacio, reemplaza al de tres cajas en columna):** `StoreModelDiagram` (`features/onboarding/guides/components/store-model-diagram.tsx`), que `ConceptExplainer variant="storeBranch"` dibuja en los tres lugares que lo usan (diálogo «Antes de crear tu tienda», «?» del paso 1 y panel `ConceptHelpPanel`). La tienda arriba («Lo que ven tus clientes») y, colgando de ella **lado a lado**, la sucursal y la caja, cada una con su línea punteada: la caja es de la tienda y de quien cobra, no de la sucursal. La sucursal muestra seis viñetas estilo Pana en una grilla de 3 × 2 (dirección, horarios, stock, delivery, retiro y mostrador, este marcado «Siempre»: el POS siempre está habilitado). La caja aporta la cuenta de la plata (apertura, entradas, salidas, «Hay»), con un interruptor que solo cambia el ejemplo. Un recorrido corto ilumina tienda → sucursal → caja con su línea y un texto de apoyo debajo; pasar el mouse, enfocar o tocar una tarjeta o una viñeta lo pausa y explica esa parte. Con movimiento reducido no avanza solo. Textos en `onboarding.guides.concept.storeBranch.*` (claves nuevas: `customersTag`, `storeUrl`, `branchSubtitle`, `registerSubtitle`, `registerOffTitle`, `registerOffHint`, `registerToggle`, `exploreHint`, `ledger.*`, `items.*`). Esto deja sin efecto «tres cajas en columna con flechas» y «sin animación» de arriba solo para este diagrama; los de producto siguen igual.
- **Diagrama de producto y variantes ilustrado (2026-12-13, pedido de Horacio, reemplaza a las dos pestañas):** `ProductModelDiagram` (`features/onboarding/guides/components/product-model-diagram.tsx`), en el diálogo «Antes de empezar: producto y variantes» (`ProductModelDialog`) y en el «?» del paso 3 (`ConceptHelpPanel variant="productModel"`). Un solo ejemplo, la remera: arriba la ficha («Lo que ve tu cliente»: foto, nombre y descripción, sin stock propio) y, colgando de ella con líneas punteadas, las variantes («Lo que vendés y contás en stock»), cada una con su precio y su stock, y un contador («1 variante», «4 variantes»). Simple y con variantes **no se eligen con botones**: un recorrido corto arranca con la ficha sin opciones y una sola variante «Única» (que ocupa todo el ancho, con «La crea Lanzate»); después aparece «+ Talle» en la ficha, se prende y la variante se abre en S y M; después «+ Color» y quedan las cuatro combinaciones (2 × 2, la M azul con otro precio); al final se vende una y baja solo su stock. Pasar el mouse, enfocar o tocar la ficha o una variante lo pausa y explica esa parte. Una vez a la vista, las opciones (`SelectableChip`) se pueden prender y apagar: eso deja el recorrido (modo manual). Con movimiento reducido arranca en modo manual. Pasos de 4,6 a 6,6 s para que se llegue a leer cada texto. Textos en `onboarding.guides.concept.productModel.*`; se borraron `concept.productSimple`, `concept.productVariants`, `productModel.tabSimple`, `productModel.tabVariants`, `ProductModelExplainer` y las variantes `productSimple`/`productVariants` de `ConceptExplainer`. Las líneas punteadas (`ConnectorLines`) y el texto de apoyo (`ConceptCaption`) quedaron compartidos con el de tienda. Esto deja sin efecto, para producto, las dos pestañas de B y C y las variantes de `ConceptExplainer` descritas arriba.
- **Sin conexión:** el diálogo no usa la red. El botón de crear tienda ya está deshabilitado sin conexión (`create-store-button.tsx:30-37`), así que el diálogo no se abre desde ahí; el atajo N no cambia respecto de hoy (la guía solo se suma a lo que ya pase al abrir el formulario).
- **Permisos:** ninguno nuevo (quien puede abrir el formulario de tienda puede ver la guía; el límite del plan lo resuelve el botón antes).

## 5. Cambios en código existente

No hay cambios en pagos, reembolsos, órdenes, stock, vencimientos, precios, empleados ni permisos: ninguna acción de servidor ni consulta se toca, y se verificó que `createStoreAction` y `createProductAction` solo tienen un llamador cada uno (`create-store-form-content.tsx:87`, `create-product-form-content.tsx:76`; `import-products.action.ts` copia sus guardas pero no las llama). Lo único que se agrega del lado servidor es un `count` ya existente en el fetcher del detalle de producto.

| Archivo | Qué cambia y por qué |
|---|---|
| `features/onboarding/utils/onboarding-storage.ts` | Suma `clearOnboardingCompleted` y `subscribeOnboardingCompleted` (evento propio + `storage`) para `useSyncExternalStore`. `isOnboardingCompleted` y `markOnboardingCompleted` notifican a los suscriptores. Firma de las dos existentes sin cambios |
| `features/onboarding/contexts/onboarding-user-context.ts` | Valor `{ userId, hasAnyStore, hasOwnStore, isRecentAccount }` (valor por defecto con todo en falso) |
| `features/onboarding/types/onboarding.types.ts` | `OnboardingProviderProps` suma los tres datos; `OnboardingCopy` pierde `intro` y `firstStore` |
| `features/onboarding/components/onboarding-provider.tsx` | Se parte en un externo (monta `GuideManagerProvider` y `StoreCreatedGuideProvider`, pasa los datos al contexto, guarda `replayRequested`, §4.2) y un componente interno `OnboardingTourHost` que lee el gestor, define `finish` (marca + libera la guía) y renderiza `NextStep` (§4.3, revisión 2 hallazgo 2) |
| `features/onboarding/components/onboarding-auto-start.tsx` | Reescrito: solo `/dashboard`, solo tienda propia y cuenta reciente (D1), a través del gestor y esperando el turno; el reclamo vive en un efecto con cleanup que libera al dejar de cumplirse la condición, salvo con el tour corriendo (§4.3); suma el efecto que arranca el tour pedido por «Repetir recorrido» desde otra ruta; ya no recibe `hasAnyStore` |
| `features/onboarding/components/operations-onboarding-auto-start.tsx` | Reclama prioridad 30 en el gestor antes de `startNextStep`; libera al terminar |
| `features/onboarding/hooks/use-onboarding-tour.ts` | `startTour` bifurca (§4.2): sin tienda reabre el diálogo; con tienda arranca ya en `/dashboard` o, desde otra ruta, navega y deja el pedido de repetición; `isCompleted` sin cambios |
| `features/onboarding/constants/build-onboarding-steps.ts` | Sin `intro`, sin `firstStore`, sin `hasAnyStore`; primer paso con `selectorRetryAttempts`/`selectorRetryDelay` **ya en la etapa 2A** (revisión 2, hallazgo 4: «Repetir recorrido» con tienda desde otra ruta sigue andando aunque 2A se despliegue sola); `ONBOARDING_TOUR_NAMES` igual |
| `features/onboarding/constants/onboarding-ids.ts` | Sin cambios (`introAnchor` queda por si se vuelve a usar; `firstStoreButton` lo usa el hero) |
| `features/layout/components/private-shell.tsx` | Calcula `hasOwnStore = !!defaultStoreId` y `isRecentAccount` (cuenta creada hace menos de 14 días, ✅ D1, `dbUser.createdAt`); los pasa a `OnboardingProvider`; ya no pasa `hasAnyStore` a `buildOnboardingSteps` ni a `OnboardingAutoStart`; quita `intro` y `firstStore` del copy |
| `__tests__/features/layout/private-shell.test.tsx` (líneas 53, 91-97, 313-331) | El mock de `buildOnboardingSteps` ya no recibe `hasAnyStore`; el test pasa a verificar que el shell pasa `hasAnyStore`, `hasOwnStore` e `isRecentAccount` al proveedor. Las 4 pruebas de la fila 27 siguen valiendo |
| `features/dashboard/components/store-stats-container.tsx` | Pasa `loadFailed` a `StoreStats` (hallazgo 2) |
| `features/dashboard/components/store-stats.tsx` | Prop `loadFailed`; con error, estado de error de la página; rama `!loadFailed && !hasStores` → `DashboardFirstStepHero`; si no, `StoresGrid` como hoy |
| `features/dashboard/components/store-stats-skeleton.tsx`, `features/stores/components/store-cards-skeleton.tsx` | La variante `firstStore` del esqueleto toma la forma del hero (si no, el dashboard "salta" al cargar) |
| `features/stores/components/first-store-cta.tsx` | Quita `opacity-50 group-hover:opacity-100` (en el `Item` y en el contenedor del botón) |
| `features/stores/components/stores-grid.tsx` | Sin cambios: `FirstStoreCTA` sigue para `/stores` |
| `features/stores/components/create-store-form/create-store-form-content.tsx` | Captura `isFirstStore` antes de la acción (sumando `hasOwnStore` y las funciones del proveedor a las dependencias del `useCallback`), reserva el gestor antes de llamar y lo libera si falla; éxito: primera tienda → `showStoreCreated`; resto igual con el toast nuevo |
| `features/stores/components/create-store-form/steps/store-basic-info-step.tsx` | Nota fija bajo el nombre con `ConceptHelpButton variant="storeBranch"` |
| `features/stores/components/create-store-form/steps/store-fulfillment-step.tsx` | Usa `branchSetupHint` (texto corregido, con tildes) como segunda línea |
| `features/stores/components/branch-card-row.tsx` | `Badge` «Principal» junto al nombre si `branch.isMain` |
| `features/products/components/create-form/create-product-form-dialog.tsx` | Intercepta la apertura y muestra el primer diálogo de G3-B (`ProductModelDialog`) + marca al cerrarlo |
| `features/products/components/create-form/create-product-form-dialog.tsx`, `create-product-form.tsx`, `features/products/types/create-product-form.types.ts` | Prop `isFirstProduct` de punta a punta (hasta `CreateProductMethodSelectionContent` y `CreateProductFormContent`) |
| `features/products/components/create-form/create-product-form-content.tsx` | D3: el toast del primer producto lleva la acción «Ver producto» (`router.push` al detalle con `result.payload.id`); sin cambios de validación ni de acción |
| `features/products/components/create-form/create-product-dialog-header.tsx` | Título del paso 3 y `ConceptHelpButton` |
| `features/products/components/add-product-button-gate.tsx` | Pasa `isFirstProduct={currentProductCount === 0}` |
| `features/products/components/product-list-container.tsx` | Texto de G4 en el vacío y `isFirstProduct` en su botón |
| `features/products/components/admin-detail/product-admin-detail-page-fetcher.tsx`, `product-admin-detail-content.tsx` | `isFirstProduct` y el banner de G3-D |
| `features/products/components/admin-detail/product-admin-variants-list.tsx` | Título «Variantes (lo que se vende)» con clave nueva |
| `app/[locale]/(private)/stores/[subdomain]/operations/(home)/page.tsx` | Monta la tarjeta de G4 |
| `messages/es.json`, `messages/en.json` | Textos nuevos bajo `onboarding.guides.*`, `store.create.form.messages.createdWithBranch`, `products.ui.noProductsFirst*`, `products.cardRow.variantsSellTitle`; se corrigen `branchSetupHint` (es y en) y los títulos de E; se quitan `onboarding.intro` y `onboarding.firstStore` si nada más los usa |
| `agent-os/legal/06-propuesta-de-cambios-en-la-app.md` | Fila nueva en el Registro (estado «anotado») |
| **Etapa 3b** `features/stores/components/create-store-form/create-store-form-dialog.tsx` | `handleOpenChange` con la interceptación del diálogo previo (§4.8): `useFirstTimeGuide`, `guideOpen`, `hasDraft`, `useContext(OnboardingUserContext)` para `hasOwnStore`; monta `StoreModelDialog` junto al `Dialog` del formulario. Sin cambios en el cierre ni en `useDiscardUnsavedMediaOnClose` |
| **Etapa 3b** `features/stores/components/guides/store-model-dialog.tsx` (nuevo) | `StoreModelDialog` sobre `GuideDialog` (clon de `product-model-dialog.tsx`) con `ConceptExplainer variant="storeBranch"` |
| **Etapa 3b** `features/stores/types/components.ts` | `StoreModelDialogProps` (`open`, `onDismiss`, `onStart`), al lado de `CreateStoreFormDialogProps` (línea 242); mismo patrón que `ProductModelDialogProps` en `features/products/types/components.ts` |
| **Etapa 3b** `features/onboarding/guides/constants/guide-ids.constants.ts` | `GUIDE_IDS.storeModelDialog` (`store-model-dialog` → marca `guide-store-model-dialog`) |
| **Etapa 3b** `features/onboarding/guides/components/concept-explainer.tsx` | `StoreBranchDiagram` rehecho: tienda → sucursal → caja, caja opcional (§4.8). Archivo ya modificado y sin commitear por la etapa 4 (`ProductSimpleDiagram`, `ProductVariantsDiagram`): la 3b se implementa **después de commitear la 4** |
| **Etapa 3b** `features/dashboard/components/dashboard-welcome-dialog.tsx` | Solo íconos de los tres puntos si el texto nuevo lo pide (hoy `Globe`, `Wallet`, `Package`); la lógica no cambia |
| **Etapa 3b** `messages/es.json`, `messages/en.json` | `onboarding.guides.welcome.*` (título, cuerpo, 3 puntos), `onboarding.guides.concept.storeBranch.*` (textos nuevos, `optionalBadge`), `onboarding.guides.storeModel.*` (`title`, `intro`, `cta`) |
| **Etapa 3b** tests | `__tests__/features/onboarding/guides/concept-explainer.test.tsx`, `concept-help-button.test.tsx`, `__tests__/features/stores/create-store-steps-guidance.test.tsx` y `__tests__/features/dashboard/dashboard-welcome-dialog.test.tsx` leen textos de `storeBranch` y de la bienvenida: se actualizan a los textos nuevos (§9) |

Nuevos archivos (todos bajo `features/onboarding/guides/` salvo el hero, el diálogo de bienvenida y los de producto): constantes de ids y prioridades, hook, gestor, `GuideDialog`, `ConceptExplainer`, `ConceptHelpButton`, `StoreCreatedGuideProvider` + diálogo, `DashboardFirstStepHero` y `DashboardWelcomeDialog` (en `features/dashboard/components/`), `ProductModelDialog` (reemplazó a `ProductModelCard` el 2026-12-12) y `ProductCreatedCallout` (en `features/products/components/guides/`), `ProductModelExplainer` (en `features/onboarding/guides/components/`), `FirstProductCallout` (en `features/stores/components/`). Detalle en `tasks.md`.

## 6. Interfaz

**Componentes globales** (según `agent-os/refactor-log.md` §2; nada de `<button>` ni badges a mano): `Dialog` + `DialogHeader/Body/Footer` y `ActionButton`/`Button` (diálogos), `Item` (tarjeta de G4, pasos del hero), `ListBanner` (banner de G3-D, con `onDismiss`), `EmptyState` (lista vacía), `Badge` (Principal), `Text`, `BaseSurface` (diagrama), `CopyButton`, `Collapsible` + `Button ghost` (el "?" en línea; desde el 2026-12-12 ya no usa `PopoverDrawer`), `Tabs` (producto simple / con variantes). Sin CSS propio más allá de layout (`flex`, `gap`, `w-full`).

| Pantalla | Qué se ve | Vacío / cargando / error |
|---|---|---|
| Dashboard, 0 tiendas | Hero «Empecemos por tu tienda» con 3 pasos y botón grande; la primera vez, además, el diálogo de bienvenida | Esqueleto con la forma del hero (`firstStore`). Error de datos (`loadFailed`): estado de error con `dashboard.errors.loadingError`, sin hero ni diálogo (§4.5) |
| Dashboard, con tienda | Grilla como hoy; el tour (Navi, Nueva venta, atajos) la primera vez si la cuenta tiene menos de 14 días (D1) | — |
| Primer diálogo de «Crear tienda» (etapa 3b) | Diálogo «Antes de crear tu tienda» con el diagrama tienda → sucursal → caja (caja opcional) y «Crear mi tienda» / «Ahora no». Aparece al abrir el formulario desde cualquier botón, solo sin tienda propia, sin marca y sin borrador. Componentes: `GuideDialog`, `ConceptExplainer`, `BaseSurface`, `Badge`, `Text`; esquinas rectas; sin CSS propio más allá de layout. Móvil: hoja inferior (la trae `GuideDialog`) | Sin estados de carga (no hace pedidos) |
| Crear tienda, paso 1 | Nota fija «Tu tienda arranca con una sucursal principal…» con "?" que abre el diagrama Tienda → Sucursal principal + Caja principal | — |
| Crear tienda, paso Entrega | `branchSetupHint` | — |
| "Tu tienda está lista" (diálogo global del shell) | Título, qué se creó, dirección con Ver / Copiar, siguiente paso y «Administrar mi tienda» | Sin estados de carga (no hace pedidos) |
| Primer diálogo de «Crear producto» | Diálogo con dos pestañas (simple / con variantes) y «Crear mi primer producto» | — |
| Crear producto, paso 3 | Título «¿Cómo lo vendés?» y "?" | — |
| Detalle de producto (primer producto) | Banner descartable arriba | — |
| Operaciones (0 productos) | Tarjeta a todo el ancho con «Crear producto» | Desaparece sola con el primero |
| Lista de productos vacía | `EmptyState` con el texto nuevo | Con filtros sigue el texto de «sin resultados» |
| Lista de sucursales | Badge «Principal» | — |

**Foco y teclado:** todo diálogo cierra con Esc y atrapa el foco (lo trae `Dialog`). No se agregan atajos nuevos, así que no hay choque con los existentes (D, N, atajos de lista); el diálogo de bienvenida bloquea los atajos mientras está abierto como cualquier `Dialog` (`modalDepth`). Movimiento reducido: el diagrama no anima; el hero usa la entrada de `framer-motion` que ya usa `FirstStoreCTA` (`first-store-cta.tsx:50-55`) respetando `useReducedMotion`.

**Textos nuevos** (es con voseo; en inglés al lado, misma clave). Bajo `onboarding.guides`:
- `welcome.title`: «Bienvenido a Lanzate, {name}» · `welcome.body`: «En unos minutos vas a tener tu tienda online. Primero creás la tienda, después cargás tus productos y ya podés vender, en el mostrador o por internet.» · `welcome.cta`: «Crear mi tienda» · `welcome.later`: «Ahora no».
- `hero.title`: «Empecemos por tu tienda» · `hero.step1`: «Creá tu tienda» · `hero.step2`: «Cargá tus productos» · `hero.step3`: «Empezá a vender».
- `storeBranch.note`: «Tu tienda arranca con una <b>sucursal principal</b> (el local desde el que vendés) y una caja principal. Después podés sumar más.» (en `en`, la misma etiqueta `<b>`). `next-intl` no interpreta Markdown: se renderiza con `t.rich('storeBranch.note', { b: (chunks) => <strong>{chunks}</strong> })` (✅ revisión 1, hallazgo 8; sin asteriscos en los textos). · `storeBranch.helpLabel`: «¿Qué es la sucursal principal?».
- `storeCreated.title`: «Tu tienda {name} está lista» · `storeCreated.created`: «Creamos su sucursal principal {name} y su caja principal.» · `storeCreated.online`: «Tu tienda online ya existe en {url}.» · `storeCreated.next`: «Siguiente: completá la dirección y los horarios de tu sucursal.» · `storeCreated.go`: «Administrar mi tienda» · `storeCreated.view`: «Ver tienda online» · `storeCreated.copy`: «Copiar enlace».
- `productModel.title`: «Producto y variantes» · `productModel.body`: «Cargás el producto una vez y vendés sus variantes.» · `productModel.productLabel`: «Producto: la ficha (nombre, fotos, descripción)» · `productModel.variantLabel`: «Variante: lo que se vende (precio, stock y código propios)».
- `productCreated.message`: ver §4.6. `productCreated.viewAction`: «Ver producto» (acción del toast del primer producto, D3).
- `firstProduct.title`: «Cargá tu primer producto» · `firstProduct.message`: «Todavía no cargaste productos. Es lo que falta para empezar a vender.» · `firstProduct.cta`: «Crear producto».

**Etapa 3b: textos nuevos y cambiados** (decisión 16; **reemplazan** a `welcome.body`, `welcome.point1..3Title/point1..3` y `concept.storeBranch.*` de arriba y de lo que dejaron las etapas anteriores). Voseo, tono cálido, `es` y `en` en paralelo; sin Markdown. Los tres primeros puntos los fijó Horacio; el resto es base para el implementador:
- `welcome.title` queda («¡Qué bueno tenerte en Lanzate!»). `welcome.body`: «Lanzate te ayuda a vender online y en el mostrador, con todo tu negocio en un mismo lugar. Te mostramos cómo empezar.» / en: «Lanzate helps you sell online and at the counter, with your whole business in one place. Let us show you how to get started.»
- `welcome.point1Title`: «Una tienda online para tus clientes» · `point1`: «Con tu propio link, lista para compartir.» / «An online store for your customers» · «With your own link, ready to share.»
- `welcome.point2Title`: «Un lugar para vender en el mostrador» · `point2`: «Cobrá en efectivo, con transferencia o con tarjeta.» / «A place to sell at the counter» · «Take cash, transfer or card payments.»
- `welcome.point3Title`: «Todo tu negocio ordenado en un solo panel» · `point3`: «Productos, stock, pedidos y ventas, a un clic.» / «Your whole business organized in one dashboard» · «Products, stock, orders and sales, one click away.»
- `welcome.cta` («Crear mi tienda») y el botón «Ahora no» no cambian.
- `storeModel.title`: «Antes de crear tu tienda» / «Before you create your store» · `storeModel.intro`: «Así se organiza tu negocio en Lanzate. Son tres piezas y la última es opcional.» / «This is how your business is organized in Lanzate. There are three pieces and the last one is optional.» · `storeModel.cta`: «Crear mi tienda» / «Create my store». El «Ahora no» sale de `onboarding.guides.dialog.later`.
- `concept.storeBranch.store`: «Tienda» · `storeHint`: «Tu negocio en Lanzate: tu marca y tu tienda online.» / «Store» · «Your business on Lanzate: your brand and your online store.»
- `concept.storeBranch.branch`: «Sucursal» · `branchHint`: «La parte operativa de tu tienda y su cara visible: la dirección, los horarios, el delivery y el retiro que ven tus clientes. Tu tienda arranca con una sucursal principal.» / «Branch» · «The operational side of your store and its public face: the address, the opening hours, the delivery and the pickup your customers see. Your store starts with a main branch.»
- `concept.storeBranch.register`: «Caja» · `registerHint`: «Donde cobrás en el mostrador. Es opcional: podés vender sin caja y activarla cuando quieras.» / «Cash register» · «Where you take payments at the counter. It is optional: you can sell without one and turn it on whenever you want.»
- `concept.storeBranch.mainBadge`: «Principal» (se conserva en la sucursal) y **nueva** `concept.storeBranch.optionalBadge`: «Opcional» / «Optional» (en la caja).
- Las claves `store`, `branch` y `register` pasan de «Tu tienda / Sucursal principal / Caja principal» a nombres de elemento sin «principal»; la palabra «principal» queda solo en el `Badge` y en la frase de la sucursal.

Los textos exactos los fija el implementador con estos como base; cada clave va en `es.json` y `en.json` a la vez, al lado de su clave hermana.

## 7. Permisos

| Pieza | Permiso |
|---|---|
| Hero y diálogo de bienvenida | Cualquier cuenta autenticada sin tienda; crear tienda sigue sujeto al límite del plan (`hasReachedStoreLimit`) y al estado sin conexión, que ya resuelve `CreateStoreButtonGate` |
| Tour del dashboard | Solo dueños de tienda (`hasOwnStore`) |
| Tour de operaciones | Sin cambios (la página ya redirige a los no dueños) |
| Pantalla "tienda lista" | La ve quien acaba de crear la tienda (dueño por definición) |
| Tarjeta de G4 | Inicio de Operaciones, que es solo del dueño (`operations/(home)/page.tsx:47-49`); crear producto exige `can_create_products` en el servidor como siempre |
| Tarjeta de G3-B | Quien abre el diálogo de método: ya está filtrado por `canCreate` / dueño |
| Banner de G3-D | Quien pueda abrir el detalle (informativo, sin acción) |
| Diálogo previo a crear tienda (3b) | Quien abre el formulario de tienda (límite del plan y sin conexión ya resueltos por el botón); solo si `!hasOwnStore` |
| "?" y notas | Sin permiso |

No se agrega ningún permiso nuevo a `ACCESS_PERMISSIONS`.

## 8. Sin conexión, concurrencia y casos borde

| Caso | Qué pasa | Dónde se maneja |
|---|---|---|
| Sin conexión, cuenta sin tienda | El hero y el diálogo se dibujan (no usan la red); «Crear mi tienda» y el botón del hero están deshabilitados con tooltip | `CreateStoreButton` + `useOfflineWriteGuard` (`create-store-button.tsx:30-37`); el `click()` programático no hace nada sobre un botón deshabilitado |
| Página guardada en el aparato (`SavedCopyBanner`) | Las guías dependen de `localStorage` y de props del servidor ya renderizadas: se muestran igual | §4.1 |
| Dos pestañas, una cierra la guía | La otra se entera por el evento `storage` y la oculta | `subscribeOnboardingCompleted` |
| Refresco con el diálogo de bienvenida abierto | Vuelve a aparecer (marca al cerrar) | Decisión 8 |
| Hero + tour al mismo tiempo (cuenta con tienda que borra datos) | No pasa: el tour exige tienda propia y el hero exige 0 tiendas | §4.2, §4.5 |
| Diálogo de bienvenida y tour elegibles a la vez | Gana el diálogo (10) sobre el tour (20) | Gestor, §4.3 |
| Tour de operaciones y tour del dashboard | Pantallas distintas; si una persona cae en una con la otra pendiente, gana la prioridad menor y la otra espera | Gestor |
| Empleado sin tienda propia en `/dashboard` | No ve el tour ni, si tiene un puesto, el hero | `hasOwnStore`; `stores.length > 0` por el puesto |
| Cuenta vieja con tienda en un navegador nuevo | No ve el diálogo (tiene tienda) ni el hero ni el tour solo (cuenta de más de 14 días, D1). Lo alcanza con «Repetir recorrido» | Regla de datos + marca + `isRecentAccount` |
| Se crea la tienda y el servidor revalida el dashboard | La pantalla "lista" sigue abierta porque vive en el shell, no en el hero | §4.4 |
| **Revalidación y tour al mismo tiempo (hallazgo 1):** la primera tienda hace que `hasOwnStore` pase a verdadero en `/dashboard`, con cuenta reciente y sin marca del tour | El tour **no** arranca encima de "tienda lista": el formulario reserva el gestor (prioridad 5) antes de llamar a la acción y ningún tour arranca si `activeId` no es el suyo. Al cerrar "tienda lista" sin navegar, el tour arranca (una cosa a la vez). Si la acción falla, se libera la reserva | §4.3, §4.4 (`reserveStoreCreated` / `cancelStoreCreated`) |
| **«Administrar mi tienda» (revisión 2, hallazgo 1):** entre el clic y la llegada a Operaciones la persona sigue en `/dashboard`, con `hasOwnStore` en verdadero y cuenta reciente | El tour de Navi **no** arranca: el gestor sigue reservado y se libera cuando `pathname` deja de ser `/dashboard` (o a los 10 s si la navegación falló). El tour de operaciones (30) toma el turno recién entonces | §4.3 y §4.4 (`releaseOnNavigation`) |
| **Primera tienda con la marca `storeCreated` ya puesta (revisión 2, hallazgo 3):** camino corto, `router.push` | Igual que arriba: se reservó antes de la acción y se libera al cambiar la ruta | §4.4 (reserva siempre que `!hasOwnStore`) |
| **Reclamo huérfano de `dashboard-tour` (revisión 2, hallazgo 5):** la persona sale de `/dashboard` con el reclamo hecho y el auto-inicio sigue montado | El cleanup del efecto libera el reclamo; no bloquea al resto. Con el tour corriendo, lo libera `finish` | §4.3 (efecto con cleanup) |
| **Repetición en cuenta no reciente o con la marca puesta (revisión 4, hallazgo 1):** al consumirse el pedido la condición del reclamo pasa a falsa en el mismo render en que arranca el tour | El reclamo no se suelta: el ref de «tour corriendo» se asigna en el cuerpo del render (o el pedido se consume cuando `isNextStepVisible` es verdadero) | §4.3 (precisiones de la revisión 4) |
| **«Administrar mi tienda» tarda más de 10 s (revisión 4, hallazgo 2):** la red de seguridad libera, el tour arranca en `/dashboard` y luego llega la navegación | Al cambiar `pathname` con `dashboard-tour` corriendo se llama a `closeNextStep()`; no queda un tour con destinos inexistentes ni se marca como visto | §4.3; `OnboardingAutoStart` (etapa 2B) |
| **Strict Mode en desarrollo (revisión 4, hallazgo 4):** el efecto de arranque corre dos veces | Un ref de «ya arrancado» evita el segundo `startNextStep` | §4.3; `OnboardingAutoStart` (etapa 2B) |
| **El layout del shell no se re-renderiza tras la revalidación (revisión 2, hallazgo 6)** | El tour no arranca hasta recargar; no rompe nada. A verificar en la prueba manual de la etapa **2B** (cuando el tour se reactiva; antes no se nota); si falla, `router.refresh()` al cerrar «tienda lista» (en el proveedor de la etapa 3) | §4.4 (verificación pendiente) |
| **Error al cargar las tiendas del dashboard (hallazgo 2)** | Estado de error de la página; sin hero ni diálogo de bienvenida a una cuenta que sí tiene tiendas | `loadFailed` de `StoreStatsContainer` a `StoreStats` (§4.5) |
| **«Repetir recorrido» desde otra pantalla (hallazgo 3)** | Navega a `/dashboard`; el tour arranca cuando la ruta cambió y con reintentos de selector hasta que existe el destino del primer paso | `replayRequested` + efecto de `OnboardingAutoStart` (§4.2) |
| Tienda vieja con un único producto, en un navegador sin marca (hallazgo 5) | Ve el banner de G3-D una vez; es descartable y sin acción. Regla aceptada, sin ventana de cuenta reciente | §4.6-D |
| Crear la tienda falla (subdominio repetido, límite) | Sin cambios: toast de error y el diálogo queda en el paso | `create-store-form-content.tsx:89-113` |
| Dos tiendas creadas seguidas en la misma sesión | Solo la primera muestra la pantalla; la segunda toma el camino de siempre | `isFirstStore` capturado antes de la acción |
| Cerrar la pantalla "lista" sin tocar nada | Marca puesta, no navega, el dashboard ya muestra la tienda; no hay forma de volver a verla (✅ D4) | §4.4 |
| `localStorage` bloqueado | La guía reaparece en cada visita; no rompe nada | `onboarding-storage.ts` |
| Primer producto creado desde el botón de la barra de la tienda | No ve la tarjeta de G3-B ni la acción «Ver producto» del toast (no conoce el conteo); sí C, D (si abre el detalle) y E | ✅ D2: no se toca `store-header-toolbar` |
| Producto único borrado y otro creado | El banner de G3-D vuelve a ser elegible si no se descartó | Regla de datos |
| Importar productos | No pasa por el paso 3: sin C; la tarjeta B ya se mostró en el diálogo de método | Fase `import` |
| **Etapa 3b:** cuenta nueva aprieta «Crear mi tienda» en la bienvenida | Se cierra la bienvenida, se abre el diálogo de la tienda (no el formulario); «Crear mi tienda» ahí abre el formulario una sola vez | `DashboardWelcomeDialog` (`click()` diferido) → `CreateStoreFormDialog.handleOpenChange` (§4.8) |
| **Etapa 3b:** «Ahora no», Esc, X o clic afuera en el diálogo de la tienda | Escribe la marca y no abre nada; el próximo clic en cualquier botón de crear tienda abre el formulario directo | `handleGuideDismiss` |
| **Etapa 3b:** borrador empezado (cerró el formulario con el nombre escrito) y no vio nunca la guía | No aparece: va directo al formulario con su borrador | `hasDraft` |
| **Etapa 3b:** cuenta con tienda propia (segunda tienda), o empleado con puesto pero sin tienda propia | Con `hasOwnStore` nunca aparece; el empleado sin tienda propia sí lo ve la primera vez (es su primera tienda) | `eligible: !hasOwnStore` |
| **Etapa 3b:** dos instancias de `CreateStoreForm` (hero, grilla, atajo N) y una cierra la guía | La otra se entera por `subscribeOnboardingCompleted` y ya no la muestra | `useFirstTimeGuide` (§4.1) |
| **Etapa 3b:** `localStorage` bloqueado | La guía reaparece cada vez que se abre el formulario sin borrador (inocuo; en la misma sesión la respalda la memoria del módulo) | `onboarding-storage.ts` |
| **Etapa 3b:** doble clic en «Crear mi tienda» | Una sola apertura del formulario: `GuideDialog` cierra primero y ejecuta la acción una sola vez | `guide-dialog.tsx` (acción diferida) |
| Idioma | Todo texto sale de `messages` (`es` y `en`) | Tests de paridad |
| Limpieza al cerrar sesión o eliminar la cuenta | Las marcas están en `localStorage` con prefijo ya existente; la limpieza que hace offline al eliminar la cuenta las borra | Sin cambio (verificar en etapa 1) |

## 9. Tests

Unitarios con `bun run test`, **nunca con filtro sin listar** (ver `feature-pipeline.md` §4). Se usa `__tests__/helpers/render-with-intl.tsx` y no se mockea `next-intl`, `nuqs` ni `@/i18n/navigation`. Sin `*.dbtest.ts`: ninguna etapa toca la base. Carpeta nueva `__tests__/features/onboarding/guides/` más los lugares de cada feature.

| Etapa | Qué se prueba |
|---|---|
| 1 | `onboarding-storage` (poner, leer, borrar, notificar, `localStorage` que falla); `useFirstTimeGuide` (elegible / no elegible, marca, `reset`, `isReady`, snapshot de servidor); gestor (prioridad incluida la 5, liberación, desmontaje, una activa a la vez); `GuideDialog` cierra con Esc y escribe la marca al cerrar |
| 2A | `buildOnboardingSteps` (sin `intro` ni `firstStore`, móvil y escritorio); `StoreStats` (0 tiendas con carga correcta → hero; con tiendas → grilla; **`loadFailed` → error, sin hero ni diálogo**); `StoreStatsContainer` pasa `loadFailed`; hero (botón con el id, límite del plan); `DashboardWelcomeDialog` (marca al cerrar con botón, Esc y "Ahora no"; «Crear mi tienda» hace clic en el botón); `FirstStoreCTA` sin clases de opacidad; `startTour` sin tienda reabre el diálogo; **el primer paso del tour lleva reintentos de selector** (movido desde 2B, revisión 2 hallazgo 4); **`startTour` con tienda sigue funcionando desde otra ruta** (navega y arranca con reintentos); `private-shell.test.tsx` actualizado |
| 3 | `ConceptExplainer` (`storeBranch`) y `ConceptHelpButton` se dibujan en `es`; `CreateStoreFormContent`: primera tienda → reserva el gestor, muestra la pantalla y no navega; falla la acción → libera la reserva; segunda → navega con el toast nuevo y no reserva; **primera tienda con marca puesta → reserva, camino corto y liberación al cambiar la ruta**; `StoreCreatedGuideProvider` sigue abierto aunque se desmonte el formulario y **reclama el gestor con prioridad 5 (a nivel gestor: un reclamo de prioridad 20 no gana mientras está abierto o reservado, y sí al cerrarlo)**; **«Administrar mi tienda»: el gestor sigue reservado hasta que `pathname` cambia respecto de la ruta del pedido (desde `/dashboard` y desde `/stores`) y se libera a los 10 s siempre; el temporizador se cancela al liberar y al desmontar**; botones Ver tienda online / Copiar / Administrar mi tienda; nota del paso 1 con `t.rich` y `branchSetupHint` en Entrega; Badge «Principal» en la fila |
| 2B (va después de la 3) | Auto-inicio (solo `/dashboard`, solo dueño, solo cuenta reciente de menos de 14 días, no navega, **espera el turno del gestor**, **libera el reclamo al salir de `/dashboard` sin tour corriendo y no lo libera con el tour corriendo**, **el reclamo ganado no se suelta al cambiar `activeId` (dos efectos)**); **el pedido de repetición se conserva mientras otra guía tiene el turno y se consume solo cuando arranca el tour**; **repetición en cuenta no reciente (o con la marca puesta): el reclamo no se suelta al consumirse el pedido** (revisión 4, hallazgo 1); **con `dashboard-tour` corriendo, un cambio de `pathname` llama a `closeNextStep()`** (revisión 4, hallazgo 2); **en Strict Mode el tour arranca una sola vez** (ref de «ya arrancado», revisión 4, hallazgo 4); `startTour` con tienda (desde `/dashboard` arranca; **desde otra ruta navega y arranca al llegar a `/dashboard`**); tour de operaciones por el gestor; el tour **no** arranca si hay otra guía activa; **con el proveedor real de la 3: el tour no arranca mientras «tienda lista» está abierta o reservada y sí al cerrarla; con «Administrar mi tienda» no arranca (reservado hasta que cambia la ruta; 10 s si no cambia)**. (`OnboardingTourHost` libera en `onComplete` y `onSkip`: se prueba en la etapa 1, `onboarding-provider.test.tsx`, no acá.) |
| 4 | `ConceptExplainer` (`productVariants`, `full`); primer diálogo B (solo con `isFirstProduct`, sin marca y sin borrador; marca al cerrar de cualquier forma; reemplazó a la tarjeta plegable el 2026-12-12); `CreateProductDialogHeader` (título del paso 3 y "?", solo en el 3); `AddProductButtonGate` pasa `isFirstProduct`; toast del primer producto con la acción «Ver producto» (y sin acción si no es el primero o no hay `subdomain`); banner D (único producto, descartable, no se muestra con 2 productos); título nuevo de la lista de variantes del detalle |
| 3b (va después de la 4) | `StoreModelDialog` (mismos casos que `product-model-dialog.test.tsx`, adaptados: abre solo con `!hasOwnStore`, sin marca y sin borrador; «Crear mi tienda» abre el formulario una sola vez; «Ahora no», Esc, X y clic afuera no abren nada; la marca se escribe al cerrar de cualquier forma; no aparece con marca puesta, con borrador, con `hasOwnStore` ni sin usuario; no reclama el gestor); **el botón «Crear mi tienda» de la bienvenida lleva al diálogo nuevo y no al formulario directo** (bienvenida + `CreateStoreForm` reales con un botón con el id del hero); la bienvenida muestra los textos generales nuevos; `ConceptExplainer storeBranch` dibuja tienda → sucursal → caja con el `Badge` «Opcional» y sin la grilla de dos columnas; paridad `es`/`en` de lo nuevo y ninguna clave huérfana (`concept.storeBranch.*`, `welcome.*`) |
| 5 | Tarjeta de G4 (0 productos; no se dibuja con 1 o más; abre el diálogo con `isFirstProduct`); texto del vacío de la lista (y que `product-data-table` conserva su clave); paridad de claves `es`/`en` de todo lo nuevo |

Tests existentes que **tienen que seguir pasando** (correrlos por archivo, sin filtro que arrastre `*.integration.test.ts`): `__tests__/features/layout/private-shell.test.tsx` (actualizado), `__tests__/features/layout/components/user-avatar-menu-logout.test.tsx` (mockea `useOnboardingTour`), `__tests__/features/cash-registers/stale-shifts-home-card.test.tsx` (mockea el auto-inicio de operaciones), `__tests__/features/dashboard/integration.test.tsx` (solo `it.todo`), los tests de `features/stores/components` y `features/products/components/create-form`. Si algún mock de barrel se rompe por un export nuevo, usar `__tests__/helpers/mock-barrel-exports.ts`.

**Prueba manual** (no la corre un agente; ver `tasks.md`): cuenta nueva y cuenta con datos, escritorio y móvil, `es` y `en`.

## 10. Decisiones técnicas

| # | Decisión | Estado |
|---|---|---|
| T1 | Sin base de datos: marca en `localStorage` con el formato del tour (`guide-<id>`) | ✅ Requisito |
| T2 | La marca se escribe **al cerrar**, no al mostrar | ✅ Decisión 8 |
| T3 | Solo las guías **superpuestas** pasan por el gestor (bienvenida, tours y, desde la revisión 1, "tienda lista"); las guías en línea y las que el usuario abre dentro de un diálogo (tarjeta B, "?") no | ✅ Evita sobrediseñar: las otras no se apilan con nada que se abra solo |
| T4 | La pantalla "tienda lista" vive en el shell, no en el diálogo de crear tienda | ✅ El diálogo se desmonta con la revalidación del dashboard (§4.4) |
| T5 | «Crear mi tienda» del diálogo de bienvenida hace `click()` sobre el botón del hero por su id | ✅ Alternativa descartada: subir el estado de `CreateStoreProvider` al dashboard (provider privado de cada formulario, más cambios en una zona compartida) |
| T6 | El "?" de G3-C va en `CreateProductDialogHeader`, no en el paso 3 | ✅ No tocar `options-variants-step.tsx` (R-65 lo modifica, 2.330 líneas) |
| T7 | La tarjeta de G4 va aparte del checklist, a todo el ancho | ✅ El checklist es de sucursal, de servidor y con descarte propio |
| T8 | URL pública de la tienda: `https://{subdomain}.lanzate.app` como `ShareStoreDialog` | ✅ Consistencia; ver hallazgo en §11 |
| T9 | Título del paso 3 de **edición** no cambia | ✅ Fuera de la entrega; se puede alinear después |
| T10 | Hero reemplaza a la grilla (y a la tarjeta de Navi) con 0 tiendas; `FirstStoreCTA` queda para `/stores` | ✅ Navi sin tienda no tiene contexto (`lanzatitoStoreId=''`); en móvil Navi sigue por el panel flotante |
| T11 | Tarjeta de G3-B abierta la primera vez | Reemplazada el 2026-12-12 tras la prueba manual («mucha info»): hoy es el primer diálogo con pestañas (§4.6-B). Se deja como registro |
| T12 | La pantalla "tienda lista" reclama el gestor (prioridad 5) y se reserva **antes** de llamar a `createStoreAction` | ✅ Revisión 1, hallazgo 1: evita que el tour se superponga tras la revalidación (§4.3, §4.4) |
| T13 | «Repetir recorrido» desde otra ruta navega y arranca al llegar (pedido de repetición + reintentos de selector) | ✅ Revisión 1, hallazgo 3 (§4.2) |
| T14 | `StoreStatsContainer` pasa `loadFailed`; sin hero ni diálogo si falló la carga | ✅ Revisión 1, hallazgo 2 (§4.5) |
| T15 | `ConceptExplainer` y `ConceptHelpButton` se crean en la etapa 3, no en la 1 | ✅ Revisión 1, hallazgo 10: cada etapa deja código usado |
| T16 | El texto con énfasis de `storeBranch.note` usa `t.rich` con `<b>` | ✅ Revisión 1, hallazgo 8 |
| T17 | ✅ El diálogo previo a crear la tienda **no** pasa por el gestor y se intercepta en `CreateStoreFormDialog`, como el de producto | Decisión 16: se abre por un clic del usuario y todos los botones convergen ahí (§2, §4.8). Alternativa descartada: ponerlo en cada botón (cuatro lugares, y el atajo N quedaría fuera) |
| T18 | ✅ Un único componente de diagrama (`ConceptExplainer storeBranch`) para el diálogo nuevo y el «?» del paso 1 | Decisión 16: un solo texto que mantener (§4.8) |
| T19 | ✅ Sin migración, acción ni base de datos: la marca nueva es otra clave de `localStorage` con el prefijo de siempre | Misma regla que T1; sin cambio en la limpieza de cuenta |
| Q-3b | ❓ **Textos que quedan hablando de «una caja principal» sin decir que es opcional** (`storeBranch.note`, paso 1 de crear tienda, y `storeCreated.created`, «tienda lista»). **Opciones:** (a) no tocarlos (son ciertos: el servicio crea la «Caja principal»); (b) en la nota del paso 1 sumar «(opcional)»: «…y una caja principal (opcional)»; (c) b y además suavizar «tienda lista». **Recomendación: (b)**: el paso 1 y el «?» del mismo paso no se contradicen; «tienda lista» cuenta un hecho y puede quedar | Para el usuario |
| D1 | ✅ **Tour de Navi / Nueva venta / atajos solo en cuentas de menos de 14 días con tienda propia y sin la marca del tour** (decisión del usuario, 2026-12-12). `dbUser.createdAt`; constante nueva `GUIDE_NEW_ACCOUNT_WINDOW_MS` (no se reutiliza `isNewUser`, que dura 24 h). **Reinterpreta el punto 1 de §7 de los requisitos:** los pasos no se muestran a toda cuenta con tienda, solo a las recientes; las viejas los alcanzan por «Repetir recorrido» |
| D2 | ✅ **No** se agrega la tarjeta de G3-B al botón de la barra de la tienda (decisión del usuario, 2026-12-12). No se toca `getStoreLayoutDataAction` ni `store-header-toolbar.tsx`. La tarjeta sale desde la lista, el estado vacío y la tarjeta de G4 |
| D3 | ✅ **Acción «Ver producto» en el toast del primer producto** (decisión del usuario, 2026-12-12). Sonner `action` en `create-product-form-content.tsx`; sin redirección (no cambia la carga masiva) |
| D4 | ✅ **Sin forma de volver a ver "tienda lista"** (decisión del usuario, 2026-12-12). La información queda en el "?" del paso 1 y el checklist de la sucursal |

## 11. Coordinación con la hoja de ruta

Fuente: `agent-os/audits/launch-roadmap-2026-11.md` (zonas: Horacio = POS y tienda pública; Arturo = el resto; compartido = migraciones, `isStockTracked`, variables de entorno, permisos de empleados).

**Ítems que este trabajo resuelve, toca o choca**

| Ítem | Relación |
|---|---|
| R-67 (offline y PWA) | **Toca.** Esta rama sale de `main` después de `v0.117.0` (offline mergeado). Comparte `private-shell.tsx`, `user-avatar-menu.tsx` y `create-store-button.tsx`: ya están con los cambios de offline; mi parte es mínima y sobre esa base. Sin conflicto de fondo, pero si R-67 se retoca antes del merge hay que rebasear |
| R-65 (sucursal en el alta de producto) | **Choca potencialmente** en `create-form/steps/options-variants-step.tsx` e `initial-stock-branch-field.tsx`. Se evita no tocando esos archivos (T6) |
| R-35 (aviso de nombre repetido) | **Vecino.** `duplicate-name-notice.tsx` y sus textos (`duplicateNoticeHint` habla de variantes) no se tocan; G3 y R-35 deberían usar la misma frase sobre variantes. Avisar a quien tome R-35 |
| R-17 (carga masiva) | **Vecino.** La opción «Importar desde archivo» ya está en el diálogo de método; la tarjeta de G3-B va arriba de ese listado sin cambiar las opciones |
| R-31 (padding header/main) | **Puede chocar** con el hero del dashboard (`BlueprintFrame` con `fixedPadding`): si R-31 cambia el padding, revisar el hero |
| R-32 (hints y atajos) | **Vecino.** No se agregan atajos nuevos; los diálogos usan `Esc` y bloquean atajos con `modalDepth` |
| R-30 (estilo industrial) | **Vecino.** Todo usa globales (`Item`, `Dialog`, `ListBanner`); sin tokens nuevos |
| R-12, R-15, R-16 | Sin relación (pagos, Link de pago, caja) |
| R-50 (legales) | **Toca:** la marca en `localStorage` cuenta como almacenamiento del navegador; fila en `agent-os/legal/06` (sección 15 ya cubre `localStorage` de offline; esta fila se apunta a ella). No se tocan `01` a `05` |

**Archivos de zonas ajenas que se modifican (avisar antes).** Ninguno es de POS ni de la tienda pública (Horacio): no se toca `features/storefront`, `app/[locale]/s/`, `features/sales` ni `features/cash-registers`. Todo cae en la zona de Arturo o en lo compartido:

| Zona | Archivos |
|---|---|
| Compartida: shell y menú (los toca R-67 y la fila 27 de `branch-plan.md`) | `features/layout/components/private-shell.tsx`; `__tests__/features/layout/private-shell.test.tsx` |
| Compartida: textos | `messages/es.json`, `messages/en.json` (zona de conflicto frecuente: tocar solo al lado de las claves hermanas) |
| Compartida: legales | `agent-os/legal/06-propuesta-de-cambios-en-la-app.md` |
| Arturo: tiendas y sucursales | `create-store-form-content.tsx`, `store-basic-info-step.tsx`, `store-fulfillment-step.tsx`, `branch-card-row.tsx`, `first-store-cta.tsx`, `store-cards-skeleton.tsx`, `operations/(home)/page.tsx`, y `create-store-button.tsx` solo si se lee el contexto (no se espera tocarlo) |
| Arturo: productos | `create-product-method-selection-content.tsx`, `create-product-form-dialog.tsx`, `create-product-form.tsx`, `create-product-dialog-header.tsx`, `create-product-form-content.tsx` (toast, D3), `add-product-button-gate.tsx`, `product-list-container.tsx`, `product-admin-detail-*.tsx`, `product-admin-variants-list.tsx`, `types/create-product-form.types.ts` |
| Arturo: dashboard y onboarding | `features/dashboard/components/store-stats*.tsx` (incluye `store-stats-container.tsx`), todo `features/onboarding/` |
| **Etapa 3b** (decisión 16). `features/stores` es zona compartida: avisar a Arturo y a Horacio antes | Código: `features/stores/components/create-store-form/create-store-form-dialog.tsx` (modifica); `features/stores/components/guides/store-model-dialog.tsx` (nuevo); `features/stores/types/components.ts` (suma un tipo). Arturo: `features/onboarding/guides/constants/guide-ids.constants.ts`, `features/onboarding/guides/components/concept-explainer.tsx`, `features/dashboard/components/dashboard-welcome-dialog.tsx` (solo íconos, si hace falta). Compartido: `messages/es.json`, `messages/en.json`. Tests: `__tests__/features/stores/create-store-steps-guidance.test.tsx`, `__tests__/features/dashboard/dashboard-welcome-dialog.test.tsx`, `__tests__/features/onboarding/guides/concept-explainer.test.tsx`, `concept-help-button.test.tsx` y los nuevos. No toca POS, tienda pública, `features/cash-registers` ni `features/sales` |
| No se toca (pero se cita) | `share-store-dialog.tsx` (URL fija), `store-header-toolbar.tsx` y `getStoreLayoutDataAction` (✅ D2: no se tocan), `options-variants-step.tsx` (R-65), `duplicate-name-notice.tsx` (R-35) |

**Hallazgo para Arturo:** `ShareStoreDialog` arma la dirección pública con `https://${subdomain}.lanzate.app` fijo (`share-store-dialog.tsx:24`), mientras `features/withdrawal-requests/utils/build-storefront-url.ts` usa `ROOT_DOMAIN`. G2 copia la primera para no abrir otra variante; conviene unificarlas en otra rama.

**Encaje con las fechas.** El lanzamiento público estaba tentativo para el 14 al 18 de diciembre y la hoja de ruta ya lo corre hasta terminar R-67 (decisión D2 de la fase offline), así que este trabajo no debería ser lo que fije la fecha. La estimación (`tasks.md`) es de unas 6 jornadas de implementación más revisión y prueba manual. **Si no entra todo**, el orden de corte por valor:

**Orden de etapas (revisión 3, hallazgo 1; sumada la 3b): 1 → 2A → 3 → 2B → 4 → 3b → 5.** La 3b (decisión 16) va **después de la 4** porque `concept-explainer.tsx` y `guide-dialog.tsx` tienen cambios de la 4 sin commitear: se implementa sobre la 4 ya commiteada. Es de valor medio y riesgo bajo (solo cliente): si el lanzamiento aprieta, se corta antes que la 5; las etapas 1, 2A y 3 no dependen de ella. La 2B reactiva el auto-inicio del tour para cuentas recientes con tienda propia; sin la reserva del gestor de la etapa 3, esa cuenta recibiría el tour sobre Operaciones al crear su primera tienda (el formulario aún redirige de inmediato). Por eso la 2B va después de la 3 y **no se mergea sin ella**. La 3 funciona sin la 2B (el auto-inicio está desactivado desde la 2A); lo que se prueba recién en la 2B es que el tour espera a «tienda lista».

1. **Mínimo para el lanzamiento: etapa 1 (base) + etapa 2A** (G1: hero con botón destacado, diálogo, tour sin pasos de "crear tienda"). Resuelve el primer ejemplo de Arturo y el "no sé qué hacer" del primer ingreso. **La 2B solo si ya está la 3**: sin ella el tour no arranca solo, pero la app queda consistente.
2. **Muy recomendable:** de la etapa 4 los textos de **C y E** (rótulos y "?", sin tarjeta ni banner): el segundo y tercer ejemplo de Arturo, casi sin riesgo.
3. **Después:** etapa 3 (G2 con la pantalla "tienda lista"), luego la 2B, la etapa 4 completa (B y D) y por último la 5 (G4).

Las etapas 3 y 4 dependen de la 1 y comparten `ConceptExplainer` / `ConceptHelpButton`: quien llega primero los crea y el otro suma su variante (T15). La 4 se puede reordenar respecto de la 3 y la 2B; la 2B, no respecto de la 3.

## 12. Fuera de alcance

- G5 a G16 del catálogo (y la auditoría de sus pantallas) (caja y turno, medios de pago, sucursales, vencimientos, empleados, Navi, campañas, estados vacíos en general, ayuda y docs, registro): quedan para ramas siguientes, de a una.
- Modo **Comprar** del dashboard (decisión 3), onboarding de **empleados invitados** (decisión 4) y páginas **Docs** «próximamente» (decisión 5).
- Guardar la marca en la base o sincronizarla entre dispositivos; analítica de uso de las guías.
- Rehacer el tour completo; unificar la URL pública de la tienda (hallazgo de §11); cambiar el título del paso 3 de edición (T9).
- Cambios en `options-variants-step.tsx` (T6) y en el aviso de nombre repetido (R-35).
- Onboarding del comprador en la tienda pública.
- La **auditoría manual con cuenta nueva** de la etapa 1 de `tasks.md` queda reducida a lo que resuelve un "a verificar" de G1 a G4; la hace el usuario (ningún agente maneja el navegador) y **no condiciona el cierre de la etapa 1**. Lo demás de la auditoría original (vacíos de nueve pantallas, alta de cuenta G16, tabla de G14) pasa a la rama de G5 a G16.
- Forma de volver a ver "tienda lista" (D4) y tarjeta B desde la barra de la tienda (D2).

## Lo que cambió al implementar

Etapa 1 (revisión de código 1, 2026-12-12; informe `reviews/stage-1-code-review-1.md`):

- `TOUR_CLAIM_IDS` (`dashboard-tour`, `operations-tour`) en `guide-ids.constants.ts`: ids de reclamo de los dos tours, separados de `GUIDE_IDS` porque los tours conservan sus marcas (`dashboard`, `operations`) y no pasan por `guideStorageId`. Mismos ids que nombra §4.3.
- `useFirstTimeGuide` recibe además `priority`, obligatoria cuando `overlay: true` (tipo unión; sin `overlay` no se pasa): el gestor necesita la prioridad de cada guía superpuesta y el hook es quien reclama. Sin valor por defecto (vuelta 2).
- `isReady` también exige `userId !== ''` (el contexto por defecto no tiene usuario): sin usuario no hay marca que leer ni guía que mostrar.
- `isRecentAccount(createdAt, now?)` vive en `features/onboarding/guides/utils/is-recent-account.ts` (puro, testeable); el shell lo llama.
- `GuideDialog` llama primero a `onDismiss()` y ejecuta `primaryAction.onClick()` ya cerrado el diálogo (en `onCloseAutoFocus`, con un temporizador de respaldo de 400 ms para el drawer móvil). Así el `click()` de «Crear mi tienda» (§4.5) no abre el formulario encima del diálogo.
- `onboarding-storage.ts` tiene un respaldo en memoria (`Set` de módulo): sin `localStorage` utilizable la guía igual se cierra en la sesión y reaparece al recargar. Cerrado en la vuelta 2.

Etapa 2A (revisión de código 1, 2026-12-12; informe `reviews/stage-2a-code-review-1.md`):

- `welcome.title` quedó «Bienvenido a Lanzate» sin `{name}`: el contexto del onboarding solo lleva `userId` y sumar el nombre exige pasar un dato nuevo desde el shell. El spec §6 da los textos como base, así que no es una desviación del diseño; se puede sumar después si producto lo pide.
- `OnboardingAutoStart` pierde la prop `hasAnyStore` y queda como placeholder que renderiza `null` hasta la 2B (a propósito, §4.2 de `tasks.md` 2A).
- El primer paso del tour (`naviCard`) lleva `selectorRetryAttempts: 5` / `selectorRetryDelay: 250` tanto en escritorio como en móvil (es el primer paso de los dos tours).
- El esqueleto `firstStore` no dibuja la tarjeta de Navi (el hero ya no la muestra con 0 tiendas, T10).

Etapa 2A, ronda de mejora de interfaz tras la prueba manual (revisión de código 2, 2026-12-12; informe `reviews/stage-2a-code-review-2.md`):

- El hero ya no es una celda de la grilla de tiendas: es una `IndustrialCard` que llena el alto del tablero (cadena `flex-1`/`min-h-0` en `app/[locale]/(private)/dashboard/page.tsx`), con encabezado, tres pasos numerados (lista ordenada) y el botón. Con tiendas la grilla no cambia.
- Textos nuevos `onboarding.guides.hero.*` (`eyebrow`, `title`, `subtitle`, `stepTag`, `step1..3` y sus `Hint`, `ctaHint`) y `welcome.point1..3`; el diálogo muestra tres puntos (tienda online, caja, stock y pedidos) en vez de repetir los pasos.
- La variante `firstStore` de `StoreCardsSkeleton` copia la forma del hero y deja de ser una celda de la grilla.

Etapa 2A, segunda ronda de interfaz (revisión de código 3, 2026-12-12; informe `reviews/stage-2a-code-review-3.md`):

- `GuideDialog` suma la prop `wide` (`sm:max-w-2xl` en escritorio en vez de `sm:max-w-md`; el cajón móvil no cambia). La usa el diálogo de bienvenida.
- El diálogo de bienvenida pasa el cuerpo como `description` de `GuideDialog`, sin ícono grande, y muestra la ilustración `features/landing/assets/hero-section.svg` (`next/image`, decorativa) a la izquierda en escritorio y arriba, a mitad de ancho, en celular. Cada punto tiene título corto (`welcome.point1Title..3Title`) y una frase de apoyo (`welcome.point1..3`).
- Pendiente de nota: la ilustración es de Freepik; revisar si pide crédito antes del lanzamiento.

Etapa 3 (revisión de código 1, 2026-12-12; informe `reviews/stage-3-code-review-1.md`):

- `STORE_CREATED_RELEASE_TIMEOUT_MS` (10 000) en `guide-ids.constants.ts`: la constante de la red de seguridad de 10 s de §4.3, para que el test y el proveedor lean el mismo valor.
- Fuera del proveedor, `useStoreCreatedGuide()` devuelve funciones que no hacen nada (valor inerte, igual que el gestor): un formulario suelto en un test no se rompe.
- La nota fija del paso 1 del formulario es un `Item` (`variant="info"`, ícono `Building2`) con el `ConceptHelpButton` como `suffix`; las clases sueltas sobre `Item` son decisión del usuario de no tocar el componente global.
- El `Badge` «Principal» de `BranchCardRow` reutiliza `store.branches.mainBadge` (ya existía); no hay clave nueva.
- `branchSetupHint` en el paso de entrega es un `Text size="xs"`; solo se corrigió la ortografía en `es` (el texto en `en` ya estaba bien).
- La dirección pública sigue fija en `https://{subdomain}.lanzate.app` (§4.4, T8). Existe `ROOT_DOMAIN` (`features/subdomain/constants/domains.ts`, lee `NEXT_PUBLIC_ROOT_DOMAIN`), que `build-storefront-url.ts` ya usa: queda para unificar con Arturo junto con `ShareStoreDialog`.

Etapa 2B (revisión de código 1, 2026-12-12; informe `reviews/stage-2b-code-review-1.md`):

- El contexto del pedido de repetición vive en un archivo propio, `features/onboarding/contexts/onboarding-replay-context.ts` (`replayRequested`, `setReplayRequested`; valor inerte fuera del proveedor), igual que el contexto del usuario. Los consumidores lo leen con `useContext` (no hay hook envoltorio). `OnboardingAutoStart` limpia un pedido colgado: si el usuario termina en una ruta que no es donde hizo el pedido ni `/dashboard` (o sale de `/dashboard` con otra guía teniendo el turno) y el tour no corre, pone `replayRequested` en `false`; la ruta donde se vio el pedido por primera vez es la referencia, así que el salto hacia `/dashboard` no lo borra.
- «Tour corriendo» es `isNextStepVisible` y que `currentTour` sea uno de los dos nombres del tour del dashboard (escritorio o móvil), no solo `isNextStepVisible`: así el tour de operaciones no cuenta como tour del dashboard. El ref se asigna en el cuerpo del render, con un `eslint-disable react-hooks/refs` justificado.
- La condición del reclamo usa `useSyncExternalStore` sobre la marca `dashboard` (snapshot del servidor = «ya visto»), igual que el tour de operaciones: si la marca cambia en la misma pestaña, la condición se recalcula sin recargar.
- «Repetir recorrido» sirve también a un empleado con puesto y sin tienda propia (`hasAnyStore`), como antes de la etapa; no hay comprobación de dueño porque es una acción explícita del menú.

Etapa 4 (revisión de código 1, 2026-12-12; informe `reviews/stage-4-code-review-1.md`):

- `ConceptExplainerProps.size` sigue sin efecto: `full` y `compact` dibujan lo mismo (una frase de apoyo por caja). Se dejó el prop para no cambiar la firma que ya usan la etapa 3 y el "?"; se puede quitar en la etapa 5.
- La lista de variantes del detalle de **variante** (las otras variantes, `excludeVariantId`) comparte `ProductAdminVariantsList` y también pasa a decir «Variantes (lo que se vende)»: sigue siendo cierto y no se condicionó.
- La etiqueta del indicador de pasos «Cómo lo vendés» se corta con puntos suspensivos entre 640 y 768 px de ancho (`max-w-[60px]` de `GenericStepIndicator`); en móvil solo se ven los íconos y desde `md` entra entera. Aceptado, anotado como menor.
- En el estado vacío de la lista, `isFirstProduct={!hasActiveFilters && _total === 0}` repite la guarda de filtros (esa rama ya es el caso sin filtros); es inocuo.
- Corrección tras la prueba manual (revisión de código 2, 2026-12-12; informe `reviews/stage-4-code-review-2.md`): la tarjeta `ProductModelCard` (§4.6-B, T11 y revisión 3) pasó a `ProductModelDialog`; `ConceptHelpButton` (etapa 3) pasó a `ConceptHelpToggle` + `ConceptHelpPanel` en línea con `Collapsible` (el paso 1 de crear tienda también); `GuideDialog` pone `autoFocus` en el botón principal (cambia también la bienvenida de la 2A); el toast del primer producto usa el `Button` global como acción de sonner. Las menciones a la tarjeta y al `PopoverDrawer` que quedan en los textos de las revisiones y de la etapa 3 son historia.
- Esc en el formulario de crear producto: `useMultiStepFormKeyboard` (global, sin tocar) retrocede de paso con Esc estando el foco donde esté (no mira el foco), y el `Dialog` de Radix también lo cierra (comportamiento de antes en todos los pasos). Con el panel en línea ya no hay una capa que absorba el Esc: apretar Esc con el «?» abierto cierra el diálogo, como en cualquier otro punto del formulario. Aceptado; la alternativa (levantar el estado del panel y deshabilitar el hook mientras está abierto) está en el informe.

Etapa 3b (revisión de código 1, 2026-12-12; informe `reviews/stage-3b-code-review-1.md`):

- Q-3b se resolvió con (b): `storeBranch.note` dice «…y una caja principal (opcional)»; `storeCreated.created` no cambió. Lo de §4.8 sobre «NO se cambian» vale solo para `storeCreated.created`.
- `mainBadge` («Principal») se conserva y se usa en la sucursal; la clave nueva es `optionalBadge` (`Badge variant="muted"` en la caja). Ninguna clave quedó huérfana.
- Los íconos de los tres puntos de la bienvenida son `Globe`, `Store` y `LayoutDashboard` (se quitó `Wallet` y `Package`).
- Con el «?» del paso 1 en el panel en línea de `max-h-[30dvh]`, el diagrama de tres cajas en columna ya no entra entero en la mayoría de las pantallas: el panel hace scroll interno (la nota del paso 1 ya dice «(opcional)»). Anotado como menor.
- Si hay dos `CreateStoreForm` montados (por ejemplo el botón y el atajo N en `/stores`), cada uno monta su `StoreModelDialog` cerrado; solo se abre el del que recibió el clic.

Etapa 5, correcciones de la prueba manual (revisión de código 3, 2026-12-13; informes `reviews/stage-5-manual-1.md` y `reviews/stage-5-code-review-3.md`):

- El «?» del paso 1 de crear tienda vuelve a abrir contenido aparte, ahora en un `Dialog` global anidado (`StoreBranchHelpDialog`, `nested`), no en el panel en línea de la etapa 4 (`ConceptHelpToggle`/`ConceptHelpPanel` siguen solo en el paso 3 de crear producto). Clave nueva `onboarding.guides.dialog.close`.
- El paso 1 tiene un solo aviso (`warning`) que fusiona «solo el nombre es obligatorio» con la nota de la sucursal principal (`storeBranch.note`); `StoreStepHint basicInfo description` ya no se usa en ese paso.
- Paso 4: se quitó `fields.branchSetupHint` (repetía el aviso azul de `StoreStepHint`).
- `BranchSetupChecklist` suma la prop `part` (`all` | `setup` | `payment`); Operaciones dibuja los avisos de medios de pago a todo ancho bajo la tarjeta de primer producto y las tarjetas de configuración en la fila de siempre.
- Botón de la tarjeta de primer producto: `Button` global sin props de tamaño ni variante; acción del toast: `variant="outline"` con `ml-auto` y `classNames.content` `mr-4`.

---

## Cambios por revisión 5

Pedido de Horacio del 2026-12-12 (decisión 16 de `planning/requirements.md` §7), después de la prueba manual de las etapas 2A a 4. No hay informe de revisión; es una etapa nueva. La etapa 4 (`lista para QA manual`) **no se modifica**.

1. **Bienvenida más general:** textos nuevos de `welcome.*` con los tres puntos de Horacio (§4.8, §6).
2. **Diálogo previo a crear la tienda:** `StoreModelDialog`, interceptado en `CreateStoreFormDialog` (§2, §4.8, §5, §8, §10 T17), mismo patrón que `ProductModelDialog`; la bienvenida pasa por él.
3. **Contenido tienda → sucursal → caja** con frases de apoyo y caja opcional (§6), verificado en `CashRegisterMode`.
4. **Diagrama `storeBranch`** rehecho y compartido con el «?» (§4.8, T18).
5. **Zonas, tests, orden y estimación:** §9 (fila 3b), §11, `tasks.md` (etapa 3b, orden 1 → 2A → 3 → 2B → 4 → 3b → 5, estimación ~+1 jornada). Una pregunta de criterio abierta: Q-3b (§10).

## Cambios por revisión 4

Informe: `reviews/plan-review-4.md` (0 bloqueantes, 0 importantes, 4 menores). Sin decisiones de usuario nuevas; orden de etapas y D1 a D4 sin cambios.

1. **Menor, ref de «tour corriendo» desactualizado al consumir el pedido:** el ref se asigna en el cuerpo del render (o el pedido se consume cuando `isNextStepVisible` es verdadero); test «repetición en cuenta no reciente: el reclamo no se suelta al consumirse el pedido» (§4.3, §8, §9, etapa 2B de `tasks.md`).
2. **Menor, «Ir a mi tienda» tarda más de 10 s:** al cambiar `pathname` con `dashboard-tour` corriendo se llama a `closeNextStep()` (§4.3, §8, §9, etapa 2B, test).
3. **Menor, tres ajustes de redacción en `tasks.md`:** «ningún tour del dashboard» (no «ningún tour») arranca solo en la 2A; término unificado «montado y sin efecto» para `OnboardingAutoStart` en 2A y «activo» en 2B; el test de `use-onboarding-tour.test.tsx` de 2B **reemplaza** la aserción de 2A (ya no arranca desde otra ruta: navega y deja el pedido). Solo `tasks.md`.
4. **Menor, Strict Mode:** ref de «ya arrancado» en el efecto de arranque (§4.3, §8, §9, etapa 2B, test).

## Cambios por revisión 3

Informe: `reviews/plan-review-3.md`. Última vuelta de revisión. Sin decisiones de usuario nuevas.

1. **Importante, 2B sin la 3 reabre el tour sobre Operaciones:** se eligió la alternativa (a): orden **1 → 2A → 3 → 2B** (más limpia que (b): no mueve la reserva ni `releaseOnNavigation` a la 2B, que quedarían partidas en dos etapas). La 2B depende de la 3 y no se mergea sin ella. §11: corte «1 + 2A; 2B solo si ya está la 3»; §9: filas reordenadas y las pruebas «el tour espera a tienda lista» y «Ir a mi tienda» pasan a la 2B; §8: la verificación del re-render del layout pasa a la prueba manual de la 2B. `tasks.md`: «Orden y dependencias», bloque de la 2B movido después de la 3 (con sus dependencias, criterio, tests y pruebas manuales 5 y 6), etapa 3 sin pruebas que necesiten el tour, estimación y nota de corte.
2. **Menor, temporizador de 10 s y ruta de referencia:** a los 10 s se libera siempre; la liberación por ruta compara contra la ruta del momento del pedido (cubre la creación desde `/stores`); el temporizador se cancela al liberar y al desmontar (§4.3, etapa 3 de `tasks.md`, tests).
3. **Menor, pedido de repetición sin turno:** se consume solo cuando `activeId === 'dashboard-tour'` y el tour arranca; mientras tanto se conserva (§4.2, etapa 2B, un test).
4. **Menor, dos efectos y fuente de «tour corriendo»:** efecto de reclamo (depende de la condición) y efecto de arranque (depende de `activeId`); «tour corriendo» sale de `useNextStep()` (`isNextStepVisible`, `currentTour`), leído por ref (§4.3, etapa 2B, test).
5. **Menor, test de `OnboardingTourHost` en dos lugares:** una sola ubicación, la etapa 1 (`onboarding-provider.test.tsx`); quitado de la fila 2B de §9 (queda la aclaración).

## Cambios por revisión 2

Informe: `reviews/plan-review-2.md`. Sin decisiones de usuario nuevas.

1. **Importante, «Ir a mi tienda» libera el gestor antes de navegar:** liberación diferida (`releaseOnNavigation`): el gestor sigue reservado hasta que `pathname` deja de ser `/dashboard` (más red de seguridad de 10 s); la liberación inmediata queda solo para Esc/X/clic afuera. Cambios en §4.3, §4.4, §8 (fila nueva), §9 (etapa 3) y en `tasks.md` (etapa 3, tarea del proveedor, test y prueba manual 1).
2. **Menor, `finish` no puede leer el gestor que monta su propio componente:** `OnboardingProvider` se parte en un externo (gestor y proveedores) y un `OnboardingTourHost` interno que define `finish` y renderiza `NextStep` (§4.3, §5, tarea de la etapa 1).
3. **Menor, primera tienda con la marca `storeCreated` puesta:** se reserva siempre que `!hasOwnStore`; el camino corto libera al cambiar la ruta (§4.4, §8, §9, etapa 3).
4. **Menor, 2A deja «Repetir recorrido» roto con tienda:** los reintentos de selector del primer paso pasan de 2B a 2A (§5, §9, `tasks.md` 2A y 2B).
5. **Menor, `OnboardingAutoStart` no se desmonta:** el reclamo de `dashboard-tour` vive en un efecto con cleanup que libera al dejar de cumplirse la condición, salvo con el tour corriendo (§4.3, §5, §8, etapa 2B).
6. **Menor, re-render del layout tras la revalidación sin verificar:** marcado «a verificar» en §4.4 y en la tabla de §8; el paso 3 de la prueba manual de la etapa 3 dice qué mirar; arreglo previsto `router.refresh()` al cerrar.

## Cambios por revisión 1

Informe: `reviews/plan-review-1.md`. Decisiones del usuario del 2026-12-12 (D1 a D4) pasadas a ✅ en §10 y registradas en `planning/requirements.md` §7 (decisiones 12 a 15; D1 reinterpreta el punto 1).

1. **Importante, tour sobre "tienda lista":** "tienda lista" reclama el gestor con prioridad 5 y se reserva antes de llamar a `createStoreAction` (`reserveStoreCreated` / `cancelStoreCreated` / `showStoreCreated`); los tours no arrancan si no son la guía activa. Cambios en §4.3, §4.4, §5, §8 (fila nueva), §9 (etapas 2B y 3) y T12.
2. **Importante, error de carga pintado como "0 tiendas":** `StoreStatsContainer` pasa `loadFailed`; con error, estado de error y sin hero ni diálogo. Cambios en §2 (fila nueva), §4.5, §5, §6, §8 y §9 (etapa 2A) y T14.
3. **Importante, «Repetir recorrido» desde otra ruta:** pedido de repetición en el proveedor y arranque desde un efecto de `OnboardingAutoStart` al llegar a `/dashboard`; primer paso con reintentos de selector. Cambios en §4.2, §5, §8 y §9 (etapa 2B) y T13.
4. **Menor, D1 a D4 abiertas:** cerradas como ✅ (§10) y en requisitos; D1 declarada como reinterpretación del punto 1 de §7. D2: sin cambios en `store-header-toolbar` ni `getStoreLayoutDataAction`. D3: acción «Ver producto» en el toast del primer producto (§4.6, §5, §9). D4: sin repetición (§4.4).
5. **Menor, G3-D sin ventana de recencia:** se acepta y queda escrito en §4.6-D y §8.
6. **Menor, dependencias del `useCallback` de `handleComplete`:** anotado en §4.4, §5 y en la tarea de la etapa 3.
7. **Menor, auditoría manual fuera de alcance:** la etapa 1 conserva solo los puntos que resuelven un "a verificar" de G1 a G4 (puntos 2 a 8 y 10 del original); se quitan el alta de cuenta (G16) y los vacíos de nueve pantallas (G14); no condiciona el cierre de la etapa 1; no se crea archivo de auditoría obligatorio (§12).
8. **Menor, Markdown en `storeBranch.note`:** `t.rich` con `<b>` en `es` y `en` (§6, T16).
9. **Menor, tamaño de la etapa 2:** partida en 2A (hero, diálogo, esqueleto, `FirstStoreCTA`, `loadFailed`, pasos del tour sin `intro` ni `firstStore`, `startTour` sin tienda) y 2B (auto-inicio con gestor, tour de operaciones, `startTour` con tienda y repetición). Entre 2A y 2B el tour **no arranca solo** (el auto-inicio queda desactivado en 2A para que no choque con el diálogo); la app queda consistente. Corte mínimo de §11 actualizado.
10. **Menor, `ConceptExplainer` sin consumidor:** se crea en la etapa 3 (`storeBranch`, con `ConceptHelpButton`) y la 4 le suma `productVariants` (§4.6, T15). Quien llegue primero lo crea.

Etapa 5 (revisión de código 1, 2026-12-12; informe `reviews/stage-5-code-review-1.md`):

- `ConceptExplainer` ya no tiene la prop `size` (`full`/`compact`): las dos variantes se dibujaban igual, así que se quitó junto con sus usos en `concept-help-button.tsx` y `product-model-explainer.tsx`. Los tests existentes que la pasan quedan para la etapa de tests (errores de tipos, no de ejecución).
- La tarjeta de G4 es un `Item` con `suffix` (como las líneas del checklist), con `rounded="none"`, y el texto es «Cargá tu primer producto» + «Todavía no cargaste productos, y es lo que le falta a tu tienda para empezar a vender» (el spec decía «Es lo que falta para vender»).
