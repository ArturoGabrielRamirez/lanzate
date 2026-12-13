# Tareas: guía para usuarios nuevos (G1 a G4)

Plan aprobado: 2026-12-12

Leé `spec.md` de esta carpeta primero: tiene el diseño, las reglas y las decisiones. Este archivo tiene las etapas. Rama: `feature/first-time-guidance`. Estados y reglas de trabajo: `agent-os/standards/feature-pipeline.md`.

Reglas para todas las etapas:
- Imports con `@/`. Archivos en kebab-case. Textos en `messages/es.json` y `messages/en.json` a la vez, al lado de la clave hermana.
- Interfaz con los globales del catálogo de `agent-os/refactor-log.md` §2 (`Dialog`, `Item`, `ListBanner`, `EmptyState`, `Badge`, `Text`, `PopoverDrawer`, `Button`). Sin `<button>` a mano ni CSS propio más allá de layout.
- No hay migración ni cambios en Prisma en ninguna etapa. No se toca `features/storefront`, `app/[locale]/s/`, `features/sales` ni `features/cash-registers`.
- Antes de cualquier filtro de tests, listar qué archivos agarra (ver `feature-pipeline.md` §4). Nunca un `*.integration.test.ts`.
- Cada etapa termina con `bunx tsc --noEmit` y `bunx eslint <archivos tocados>` sin errores nuevos.

Decisiones del usuario (2026-12-12), ya cerradas: **D1** el tour de Navi / Nueva venta / atajos arranca solo únicamente en cuentas de menos de 14 días con tienda propia y sin la marca; **D2** NO se agrega la tarjeta de G3-B al botón de la barra de la tienda (no se toca `getStoreLayoutDataAction` ni `store-header-toolbar`); **D3** el toast del primer producto lleva la acción «Ver producto»; **D4** NO hay forma de volver a ver «tienda lista». Detalle en `spec.md` §10.

**Tabla de etapas** (orden de trabajo: **1 → 2A → 3 → 2B → 4 → 3b → 5**):

| Etapa | Qué | Estado |
|---|---|---|
| 1 | Base común y fila legal | hecha |
| 2A | G1: hero y diálogo de bienvenida | hecha |
| 3 | G2 y G7: crear tienda y «tienda lista» | hecha |
| 2B | G1: tour de las funciones | hecha |
| 4 | G3: crear producto (B, C, D, E) | hecha (2026-12-12, d90a51eaa) |
| 3b | Bienvenida general y diálogo previo a crear la tienda (decisión 16) | hecha (2026-12-12, d90a51eaa) |
| 5 | G4: «cargá tu primer producto» y cierre | hecha (2026-12-12, 2862ccd35) |

Orden y dependencias (revisión 3, hallazgo 1; sumada la 3b): **1 → 2A → 3 → 2B → 4 → 3b → 5**. La **3b** depende de la 3 (diagrama `storeBranch` y «?») y de la 4 (`ConceptExplainer`, `GuideDialog` y el patrón `ProductModelDialog`, con cambios de la 4 todavía sin commitear): se implementa **después de commitear la 4**, y antes de la 5 porque el recorrido completo de la 5 (prueba manual 5) pasa por el diálogo nuevo. Orden previo: **1 → 2A → 3 → 2B**. La 2B va **después** de la 3 porque reactiva el auto-inicio del tour para cuentas recientes con tienda propia: sin la reserva del gestor de la etapa 3, una cuenta que crea su primera tienda recibiría el tour sobre Operaciones. Mientras la 2B no esté, el tour no arranca solo (la 2A deja el auto-inicio desactivado) y la 3 funciona igual; el hecho de que el tour **espera** a «tienda lista» se prueba en la 2B. **Regla de corte: la 2B no se mergea si la 3 no está.** Las etapas 3 y 4 dependen de la 1 y comparten `ConceptExplainer` / `ConceptHelpButton`: quien llega primero los crea y el otro suma su variante. La 5 depende de la 4. Los bloques de abajo están escritos en ese orden (la 2B aparece después de la 3, pero conserva su nombre).

---

## Etapa 1: base común y fila legal

Estado: hecha (2026-12-12, 121909f77) (tests de la etapa escritos y pasando; ver `reviews/stage-1-tests-1.md`)
Depende de: nada
Objetivo: dejar listos el hook de "primera vez", el gestor de una guía a la vez y el diálogo común, sin cambiar nada de lo que ve el usuario.

Tareas:
- [x] `features/onboarding/utils/onboarding-storage.ts`: agregar `clearOnboardingCompleted(tourId, userId)` y `subscribeOnboardingCompleted(listener)` (evento propio en `window` + evento `storage`); hacer que `markOnboardingCompleted` y `clearOnboardingCompleted` notifiquen. No cambiar el formato de la clave ni las firmas existentes.
- [x] `features/onboarding/guides/constants/guide-ids.constants.ts`: `GUIDE_IDS` (`welcomeDialog`, `storeCreated`, `productModelDialog`, `productCreatedCallout`) y `GUIDE_PRIORITY` (`storeCreated: 5`, `welcomeDialog: 10`, `dashboardTour: 20`, `operationsTour: 30`); helper `guideStorageId(id)` que devuelve `guide-<id>`.
- [x] `features/onboarding/guides/types/guides.types.ts`: tipos del hook (`UseFirstTimeGuideArgs`, `UseFirstTimeGuideResult`), del gestor (`GuideManagerContextValue`) y del diálogo.
- [x] `features/onboarding/guides/hooks/use-first-time-guide.ts`: hook con `useSyncExternalStore` (snapshot del servidor = "ya visto"), `{ shouldShow, dismiss, reset, isReady }` y la regla del spec §4.1. `dismiss` es lo único que escribe la marca.
- [x] `features/onboarding/guides/providers/guide-manager-provider.tsx`: `GuideManagerProvider` y `useGuideManager` (`claim`, `release`, `activeId`) según el spec §4.3. Si se usa fuera del proveedor, devuelve un valor inocuo (sin guía activa) para no romper tests de componentes sueltos.
- [x] `features/onboarding/guides/components/guide-dialog.tsx`: `GuideDialog` sobre el `Dialog` global (título, descripción, cuerpo, acción principal opcional, «Ahora no»). Cierra con Esc, X y clic afuera y en todos los casos llama a `dismiss`. Acepta `onCloseAutoFocus` para que quien llama lo frene.
- [x] `features/onboarding/components/onboarding-provider.tsx` y `contexts/onboarding-user-context.ts` y `types/onboarding.types.ts`: montar `GuideManagerProvider`; agregar `hasAnyStore`, `hasOwnStore`, `isRecentAccount` al contexto y a los props (con valores por defecto en falso para no romper). **`finish` no puede leer el gestor que monta su mismo componente** (hallazgo 2 de la revisión 2): partir `OnboardingProvider` en un externo (gestor, contexto de usuario) y un `OnboardingTourHost` interno que llama a `useGuideManager()`, define `finish` (marca el tour y libera la guía en el gestor) y renderiza `NextStep` con `onComplete`/`onSkip`. **Sin cambiar todavía el comportamiento del tour.**
- [x] `features/layout/components/private-shell.tsx`: pasar `hasAnyStore` (ya existe), `hasOwnStore = !!defaultStoreId` e `isRecentAccount` (cuenta creada hace menos de 14 días según `dbUser.createdAt`, decisión D1; constante `GUIDE_NEW_ACCOUNT_WINDOW_MS` = 14 días en `guide-ids.constants.ts`) al proveedor. Mantener `OnboardingAutoStart` y `buildOnboardingSteps` como hoy.
- [x] `messages/es.json` y `messages/en.json`: solo si `GuideDialog` necesita textos comunes (por ejemplo «Ahora no»); el resto de los textos se agrega en la etapa de cada guía.
- [x] `agent-os/legal/06-propuesta-de-cambios-en-la-app.md`: fila nueva en el Registro (fecha de hoy, `2026-12-08-first-time-guidance` / `feature/first-time-guidance`, «Marcas de "ya vi esta guía" en `localStorage` (almacenamiento del navegador, por usuario, sin datos personales más que el id de cuenta en el nombre de la clave)», «Cookies/almacenamiento (doc. 03) y Privacidad», estado «anotado») apuntando a la sección 15 que ya describe el almacenamiento local. No tocar `01` a `05` ni `provisional/`.
- [x] Verificar (leyendo el código de la limpieza de cuenta de offline) que las claves `onboarding-tour-completed-*` se borran al eliminar la cuenta; anotar el resultado en la fila legal.
- [x] Verificar el orden de imports y que nada de la etapa cambia lo que ve el usuario.

Criterio de terminado:
- La app se ve y se comporta igual que antes (mismo tour, mismos auto-inicios).
- Hook, gestor y `GuideDialog` existen con sus tests; `tsc` y `eslint` limpios.
- La fila legal está en el Registro.
- La auditoría manual de abajo es **opcional y no condiciona el cierre** de la etapa: sus resultados se usan para afinar las etapas 2 a 4, no para aprobar esta.

Tests de la etapa (los escribe `feature-tester`): `__tests__/features/onboarding/guides/`
- `onboarding-storage.test.ts`: poner, leer, borrar, notificar a un suscriptor, `localStorage` que lanza.
- `use-first-time-guide.test.tsx`: elegible/no elegible, marca puesta, `dismiss`, `reset`, `isReady` falso antes de montar, dos instancias del mismo guía que se sincronizan, respeta el gestor cuando `overlay`.
- `guide-manager-provider.test.tsx`: gana la menor prioridad (incluida la 5 de `storeCreated`), `release` pasa al siguiente, un reclamo que se desmonta se retira.
- `guide-dialog.test.tsx`: Esc, X y «Ahora no» llaman a `dismiss`.
- `onboarding-provider.test.tsx`: `onComplete` y `onSkip` de `NextStep` marcan el tour y liberan la guía en el gestor.
- Siguen pasando: `__tests__/features/layout/private-shell.test.tsx`.

Prueba manual (la hace el usuario; ningún agente maneja el navegador). **Auditoría breve con cuenta nueva, opcional** — objetivo: resolver solo los "a verificar" de G1 a G4. No se crea un archivo de auditoría obligatorio: las respuestas se pasan al coordinador en el chat (una línea por punto, con captura si algo se ve mal). El alta de cuenta (G16) y los vacíos de las nueve pantallas (G14) **no** se auditan acá: son de la rama de G5 a G16.
1. En escritorio y en celular (o DevTools en modo móvil), en el primer ingreso con una cuenta sin tienda: ¿arranca el tour? ¿en qué paso? ¿se ve el botón «Crear tienda» y la tarjeta al 50 %? ¿la tarjeta de Navi aparece sin tienda?
2. Con la cuenta FREE sin tienda: ¿el botón «Crear tienda» se ve habilitado?
3. Entrar con una cuenta que solo es **empleado** (sin tienda propia): ¿ve algún recorrido o tarjeta de «crear tu primera tienda»?
4. Crear una tienda con solo el nombre. Anotar qué se ve entre «Crear» y la llegada a Operaciones y si en algún momento aparece la palabra «sucursal» antes del paso Entrega.
5. En Operaciones: ¿qué dice el checklist? ¿aparece algo que invite a cargar productos?
6. Abrir «Crear producto»: probar los cuatro métodos (código de barras, escanear, IA, manual) y anotar si todos llegan a los 4 pasos y si el paso 3 se ve en todos. Probar «Importar desde archivo».
7. Crear un producto simple y abrir su detalle: ¿cómo se ve la lista de variantes? ¿un producto simple muestra una variante?
8. En la lista de sucursales: ¿se nota cuál es la principal?

---

## Etapa 2A: G1, hero y diálogo de bienvenida

Estado: hecha (2026-12-12, dec2b36e5)
Depende de: Etapa 1
Objetivo: una cuenta sin tienda ve un hero con botón destacado y un diálogo de bienvenida la primera vez; el tour pierde los pasos de "crear tienda" y deja de arrancar solo hasta la etapa 2B. (Primera mitad de la antigua etapa 2, partida por el hallazgo 9 de la revisión 1.)

Tareas:
- [x] `features/dashboard/components/dashboard-first-step-hero.tsx`: `DashboardFirstStepHero` (título, tres pasos numerados con `Item`, `CreateStoreButtonGate` con `id={ONBOARDING_IDS.firstStoreButton}`, `currentStoreCount={0}` y el `accountType`); entrada con `framer-motion` respetando `useReducedMotion`. Monta `DashboardWelcomeDialog`.
- [x] `features/dashboard/components/dashboard-welcome-dialog.tsx`: `DashboardWelcomeDialog` sobre `GuideDialog` (`overlay`, `GUIDE_IDS.welcomeDialog`, prioridad 10). «Crear mi tienda»: cierra (marca) y hace `click()` sobre `#onboarding-first-store-button` después del cierre, con `onCloseAutoFocus` frenado. «Ahora no» solo cierra.
- [x] `features/dashboard/components/store-stats-container.tsx`: pasar `loadFailed` (`result.hasError || !result.payload`) a `StoreStats` (hallazgo 2).
- [x] `features/dashboard/components/store-stats.tsx`: prop `loadFailed`; con error renderiza el estado de error de la página (`dashboard.errors.loadingError`) en lugar de la grilla vacía; si `!loadFailed && !hasStores` renderiza el hero en lugar de `StoresGrid`. **Sin hero ni diálogo si falló la carga.**
- [x] `features/dashboard/components/index.ts`: exportar los dos componentes nuevos.
- [x] `features/dashboard/components/store-stats-skeleton.tsx` y `features/stores/components/store-cards-skeleton.tsx`: la variante `firstStore` toma la forma del hero.
- [x] `features/stores/components/first-store-cta.tsx`: quitar `opacity-50 group-hover:opacity-100` del `Item` y del contenedor del botón.
- [x] `features/onboarding/constants/build-onboarding-steps.ts`: quitar `introStep`, `firstStoreStep` y el parámetro `hasAnyStore`; escritorio = Navi, Nueva venta, atajos; móvil = Navi, Nueva venta. Actualizar el comentario del archivo. **El primer paso (`naviCard`) lleva `selectorRetryAttempts: 5` y `selectorRetryDelay: 250` ya acá** (como `firstStoreStep`, `build-onboarding-steps.ts:61-62`; hallazgo 4 de la revisión 2), para que «Repetir recorrido» con tienda desde otra ruta siga andando aunque 2A se despliegue sola.
- [x] `features/onboarding/types/onboarding.types.ts`: quitar `intro` y `firstStore` de `OnboardingCopy`.
- [x] `features/layout/components/private-shell.tsx`: quitar `intro` y `firstStore` del copy y `hasAnyStore` de `buildOnboardingSteps`. Dejar `OnboardingAutoStart` **montado y sin efecto** hasta la 2B (que no arranque ningún tour del dashboard solo), para que no choque con el diálogo de bienvenida.
- [x] `features/onboarding/components/onboarding-auto-start.tsx`: dejarlo montado y sin efecto (no arranca el tour del dashboard) con un comentario que apunte a la etapa 2B. El auto-inicio del tour de operaciones no se toca en esta etapa.
- [x] `features/onboarding/hooks/use-onboarding-tour.ts`: `startTour` sin tienda (`!hasAnyStore`): `clearOnboardingCompleted` del guía de bienvenida y navegar a `/dashboard`. Con tienda: como hoy (navega y arranca; ahora con el primer paso con reintentos de selector). La mejora de repetición por `replayRequested` es de la 2B.
- [x] `messages/es.json` y `messages/en.json`: `onboarding.guides.welcome.*` y `onboarding.guides.hero.*` (ver textos base en `spec.md` §6); quitar `onboarding.intro` y `onboarding.firstStore` si nada más los usa (buscar antes con Grep, también en `__tests__`).
- [x] `__tests__/features/layout/private-shell.test.tsx` (líneas 53, 91-97, 313-331): adaptar al shell nuevo (ver tests). (no se hizo en la implementación: la escribe `feature-tester`; hoy fallan 3 tests de «PrivateShell onboarding signal»)

Criterio de terminado:
- Cuenta sin tienda en `/dashboard` con carga correcta: hero visible, botón a opacidad plena, diálogo de bienvenida la primera vez; cerrarlo (de cualquier forma) no lo vuelve a mostrar; «Crear mi tienda» abre el formulario de tienda.
- Con error al cargar las tiendas: estado de error, sin hero ni diálogo.
- «Repetir recorrido» sin tienda reabre el diálogo; con tienda, desde otra pantalla, navega y arranca el tour con el destino presente (reintentos de selector). Ningún tour del dashboard arranca solo en esta etapa (queda para la 2B); el tour de operaciones sigue arrancando solo como hoy.
- Un empleado sin tienda propia no recibe recorridos ni se lo lleva a `/dashboard`.
- El esqueleto del dashboard no salta al cargar.

Tests de la etapa (los escribe `feature-tester`):
- `__tests__/features/onboarding/build-onboarding-steps.test.ts`: sin `intro` ni `firstStore`, móvil y escritorio; **el primer paso lleva reintentos de selector**.
- `__tests__/features/onboarding/use-onboarding-tour.test.tsx`: `startTour` sin tienda reabre el diálogo; **con tienda desde otra ruta navega y arranca el tour**.
- `__tests__/features/dashboard/store-stats.test.tsx`: 0 tiendas con carga correcta → hero; con tiendas → grilla; **`loadFailed` → error, sin hero ni diálogo**. `store-stats-container` pasa `loadFailed`.
- `__tests__/features/dashboard/dashboard-first-step-hero.test.tsx` y `dashboard-welcome-dialog.test.tsx`: botón con el id, marca al cerrar con botón, Esc y «Ahora no», «Crear mi tienda» hace clic en el botón y lo deja sin efecto si está deshabilitado.
- `__tests__/features/stores/components/first-store-cta.test.tsx`: sin clases de opacidad.
- `__tests__/features/layout/private-shell.test.tsx` actualizado. Siguen pasando: `user-avatar-menu-logout.test.tsx`, `stale-shifts-home-card.test.tsx`.

Prueba manual (la hace el usuario), cuenta nueva sin tienda, en `es` y `en`:
1. Entrar al dashboard en escritorio: ver el hero y el diálogo de bienvenida. Cerrar con Esc; recargar: no vuelve el diálogo; el hero sigue.
2. Borrar la marca (`localStorage` → clave `onboarding-tour-completed-guide-welcome-dialog-<id>`), recargar, apretar «Crear mi tienda»: se abre el formulario.
3. Repetir en móvil: ver que el diálogo y el hero entran bien y que el botón se ve.
4. Menú del avatar → «Repetir recorrido»: reabre el diálogo.
5. Con la cuenta de empleado sin tienda propia: no aparece nada y no se lo lleva al dashboard.
6. Con una cuenta con datos: confirmar que no aparece hero ni diálogo.
7. Con una cuenta con tienda, desde otra pantalla (la lista de tiendas): menú del avatar → «Repetir recorrido»: va al dashboard y el tour arranca con la tarjeta de Navi resaltada (sin quedar sin destino).

---

## Etapa 3: G2 y G7, crear tienda y "tienda lista"

Estado: hecha (2026-12-12, 9666c0c4d)
Depende de: Etapa 2A (orden 1 → 2A → 3 → 2B, revisión 3). No necesita la 2B para andar: el auto-inicio del tour está desactivado desde la 2A, así que en esta etapa la reserva del gestor no tiene un tour al que frenar; **que el tour espera a «tienda lista» se prueba en la 2B**, que es la que lo reactiva.
Objetivo: el formulario de tienda explica la sucursal principal, y la primera vez termina en una pantalla que cuenta lo que se creó (sucursal, caja, dirección pública) sin redirigir sola.

Tareas:
- [x] `features/onboarding/guides/components/concept-explainer.tsx`: `ConceptExplainer` con `variant` (por ahora `storeBranch`; la etapa 4 suma `productVariants`) y `size` (`full` | `compact`), armado con `BaseSurface`, `Badge`, `Text` e íconos; sin animaciones. Si la etapa 4 ya lo creó, solo sumar la variante `storeBranch`.
- [x] `features/onboarding/guides/components/concept-help-button.tsx`: `ConceptHelpButton` (botón de ícono con `aria-label` + `PopoverDrawer` con `ConceptExplainer size="compact"`). Recibe `variant` y el texto de la etiqueta. (Misma regla: si ya existe, reutilizarlo.)
- [x] `features/onboarding/guides/providers/store-created-guide-provider.tsx`: `StoreCreatedGuideProvider` y `useStoreCreatedGuide()` con `reserveStoreCreated()`, `cancelStoreCreated()` y `showStoreCreated({ name, subdomain })`; **reclama el gestor con `GUIDE_PRIORITY.storeCreated` (5)** (reserva antes de la acción, libera al cerrar con Esc/X/clic afuera o al cancelar, para que el tour del dashboard no arranque encima, hallazgo 1 de la revisión 1); renderiza el `Dialog` global de la pantalla (título, qué se creó, dirección con «Ver tienda online» y `CopyButton`, siguiente paso, «Administrar mi tienda»). Marca `GUIDE_IDS.storeCreated` al cerrar. **«Administrar mi tienda» (hallazgo 1 de la revisión 2):** marca, cierra el diálogo, `router.push('/{locale}/stores/{subdomain}')` y **no libera**: expone `releaseOnNavigation()`. **Precisiones de la revisión 3 (hallazgo 2):** al pedirlo guarda la ruta del momento del pedido (por ref, `usePathname()`) y un efecto libera cuando `usePathname()` **cambia respecto de esa ruta** (no se compara contra el literal `/dashboard`: la primera tienda también se crea desde `/stores`, con `FirstStoreCTA`); además arma un temporizador de 10 s que **libera siempre**, sin mirar la ruta (si el `router.push` falla desde cualquier pantalla, la reserva no queda colgada). El temporizador se cancela al liberar por cualquier camino (Esc/X/clic afuera, cambio de ruta, `cancelStoreCreated`) y al desmontar el proveedor.
- [x] `features/onboarding/components/onboarding-provider.tsx`: montar `StoreCreatedGuideProvider` dentro del proveedor.
- [x] `features/stores/components/create-store-form/create-store-form-content.tsx`: capturar `isFirstStore = !hasOwnStore` del contexto y `showScreen = isFirstStore && marca storeCreated no puesta` antes de llamar a la acción (**sumar `hasOwnStore` y las funciones del proveedor a las dependencias del `useCallback` de `handleComplete`, o leerlos por ref**, para no capturar un valor viejo; hallazgo 6); si es primera tienda (`!hasOwnStore`, **con o sin marca**, hallazgo 3 de la revisión 2), `reserveStoreCreated()` antes de la acción y `cancelStoreCreated()` si devuelve error o lanza; en el éxito, `showScreen` → `onCreated()`, `reset()`, `closeDialog()` y `showStoreCreated(...)`; primera tienda con marca puesta → camino corto (`router.push`) más `releaseOnNavigation()`; segunda tienda en adelante → como hoy, sin reserva, con `store.create.form.messages.createdWithBranch` en lugar del toast actual. **A verificar (hallazgo 6):** que tras la revalidación el layout del shell se re-renderiza y `hasOwnStore` pasa a verdadero; si no, `router.refresh()` al cerrar «tienda lista» con Esc/X/clic afuera. Esto solo se nota con el tour reactivado, así que se comprueba en la prueba manual de la **2B** y el arreglo, si hace falta, se aplica en `store-created-guide-provider.tsx`.
- [x] `features/stores/components/create-store-form/steps/store-basic-info-step.tsx`: nota fija bajo el campo nombre (texto `storeBranch.note`, renderizado con `t.rich` y la etiqueta `<b>` para la negrita, sin Markdown) con `ConceptHelpButton variant="storeBranch"`; sin cambiar la validación ni el `useFormStepSync`.
- [x] `features/stores/components/create-store-form/steps/store-fulfillment-step.tsx`: sumar `branchSetupHint` como texto de ayuda.
- [x] `features/stores/components/branch-card-row.tsx`: `Badge` «Principal» junto al nombre cuando `branch.isMain` (clave nueva en `store.branches` o la que ya usa `mainBranchBadge`; reutilizar el texto del detalle si es el mismo).
- [x] `messages/es.json` y `messages/en.json`: `onboarding.guides.storeBranch.*` (incluida la nota con `<b>…</b>` en es y en), los textos de `ConceptExplainer` (`storeBranch`) y la etiqueta de `ConceptHelpButton`, `onboarding.guides.storeCreated.*`, `store.create.form.messages.createdWithBranch`; **corregir `branchSetupHint`** en los dos idiomas (en `es` hoy dice "direccion" y "mas" sin tilde).
- [x] Verificar con Grep que `store.create.form.messages.success` y `redirecting` siguen usándose donde corresponde y no dejar claves huérfanas.

Criterio de terminado:
- Primera tienda de una cuenta: al crear, se cierra el formulario y se abre la pantalla «Tu tienda … está lista» **y sigue abierta aunque el dashboard se refresque**; no redirige sola. La reserva del gestor queda hecha y se libera por todos sus caminos (Esc/X/clic afuera, cambio de ruta, 10 s, error de la acción).
- Segunda tienda: toast «…con su sucursal principal» y redirección como siempre.
- El paso 1 muestra la nota con el "?"; el paso Entrega muestra el texto corregido.
- La lista de sucursales marca la principal con texto.
- El flujo de error (subdominio repetido, límite) no cambió y no deja el gestor reservado.
- El gestor queda listo para frenar al tour: la reserva (prioridad 5) impide que un reclamo de prioridad 20 gane el turno, y «Administrar mi tienda» la mantiene hasta que cambia la ruta. (La prueba con el tour real, que no arranca solo hasta la 2B, es criterio de la 2B.)
- Sin forma de volver a ver «tienda lista» (D4).

Tests de la etapa (los escribe `feature-tester`):
- `__tests__/features/onboarding/guides/concept-explainer.test.tsx` y `concept-help-button.test.tsx`: se dibujan en español con `render-with-intl`; el botón abre el panel.
- `__tests__/features/onboarding/store-created-guide-provider.test.tsx`: muestra el nombre y la dirección, «Administrar mi tienda» navega, cerrar marca y no navega, sobrevive a que se desmonte quien lo llamó; **reclama el gestor con prioridad 5 (a nivel gestor: un reclamo de prioridad 20 no gana mientras está abierta o reservada, y sí al cerrarla con Esc/X/clic afuera)**; `cancelStoreCreated` libera; **«Administrar mi tienda»: el gestor sigue reservado tras el clic, se libera cuando `pathname` cambia respecto de la ruta del momento del pedido (probar desde `/dashboard` y desde `/stores`) y, si no cambia, a los 10 s siempre (con temporizadores simulados); el temporizador se cancela al liberar y al desmontar el proveedor**. La parte con el tour real va en la 2B.
- `__tests__/features/stores/create-store-form-content.test.tsx`: primera tienda → reserva, pantalla y sin `router.push`; falla la acción → libera la reserva; segunda → `router.push`, toast nuevo y sin reserva; **primera tienda con marca puesta → reserva, camino corto y `releaseOnNavigation`**; error de subdominio vuelve al paso 1.
- `__tests__/features/stores/components/store-basic-info-step.test.tsx` y `store-fulfillment-step.test.tsx`: nota y `branchSetupHint` presentes.
- `__tests__/features/stores/components/branch-card-row.test.tsx`: Badge «Principal» solo si `isMain`.
- Paridad de claves `es`/`en` de lo nuevo.

Prueba manual (la hace el usuario):
1. Con cuenta nueva sin tienda: crear una tienda solo con el nombre. Ver la pantalla «Tu tienda … está lista» con sucursal, caja y dirección; probar «Copiar enlace» y «Ver tienda online»; esperar unos segundos: **no** debe redirigir sola; apretar «Administrar mi tienda»: llega a la tienda. (Que el tour de Navi no aparezca encima ni en el camino se prueba en la 2B: hasta entonces no arranca solo.)
2. Repetir en una cuenta que ya tiene tienda: crear otra y ver el toast con «sucursal principal» y la redirección de siempre.
3. Crear una tienda y cerrar la pantalla con Esc: no navega y el dashboard muestra la tienda nueva **sin recargar**. No hay forma de volver a ver la pantalla (D4). (La comprobación de que el layout se re-renderiza, hallazgo 6, se hace en la 2B.)
4. En el paso 1, abrir el "?": ver el diagrama. En el paso Entrega: leer el texto de la sucursal.
5. En la lista de sucursales de una tienda: ver el «Principal».
6. En móvil: probar la pantalla y el "?" (se abre como hoja inferior).
7. Probar con `en`.

---

## Etapa 2B: G1, tour de las funciones (Navi, Nueva venta, atajos)

Estado: hecha (2026-12-12, e8f5b51dd)
Prueba manual: verificados por el usuario el auto-inicio en cuenta reciente con tienda, «Repetir recorrido» y que el tour arranca al cerrar «Tu tienda está lista» sin recargar ni encima de ella. **Pendientes de prueba manual** (cubiertos por tests unitarios, los hace el usuario después): c (cuenta de más de 14 días), d (marca dashboard puesta), g (empleado sin tienda propia: no arranca solo y «Repetir recorrido» no queda mudo), h (tour de operaciones una sola vez), i (pedido colgado). Pasos en reviews/stage-2b-tests-1.md.
Depende de: Etapa 2A **y Etapa 3** (revisión 3, hallazgo 1: no se mergea sin la reserva del gestor de la 3)
Objetivo: el tour de Navi / Nueva venta / atajos arranca solo, una vez, a cuentas de menos de 14 días con tienda propia (decisión D1), nunca encima de otra guía (incluida «tienda lista»), y «Repetir recorrido» funciona desde cualquier pantalla.

Tareas:
- [x] `features/onboarding/components/onboarding-provider.tsx`: estado `replayRequested` (con setter en el contexto del proveedor) para el pedido de repetición.
- [x] `features/onboarding/components/onboarding-auto-start.tsx`: reescribir. **Dos efectos separados** (revisión 3, hallazgo 4; si el mismo efecto reclamara y arrancara, al pasar `activeId` a `dashboard-tour` correría su cleanup y soltaría el reclamo recién ganado):
  - **Efecto de reclamo** (depende solo de la condición): reclama `dashboard-tour` (prioridad 20) si `pathname === '/dashboard'` y (`replayRequested`, **o** `hasOwnStore` + `isRecentAccount` (menos de 14 días, D1) + marca `dashboard` no puesta). Su cleanup hace `release('dashboard-tour')` al dejar de cumplirse la condición, **salvo si el tour corre**: «tour corriendo» sale de `useNextStep()` de `nextstepjs` (`isNextStepVisible` y `currentTour`, `node_modules/nextstepjs/dist/types/index.d.ts:5,9`), leídos por ref para no meterlos en las dependencias; **el ref se asigna en el cuerpo del render (`runningRef.current = isNextStepVisible`), no en un `useEffect`** (revisión 4, hallazgo 1: al consumirse `replayRequested` la condición pasa a falsa en el mismo render en que arranca el tour, y un ref desactualizado soltaría el reclamo; alternativa de refuerzo: consumir el pedido recién cuando `isNextStepVisible` es verdadero); con el tour corriendo lo libera `finish` en `OnboardingTourHost`. **El componente no se desmonta al navegar** (hallazgo 5 de la revisión 2), por eso el reclamo no depende del desmontaje.
  - **Efecto de arranque** (depende de `activeId`): si `activeId === 'dashboard-tour'` y el tour no corre, llama a `startNextStep` (tour de escritorio o móvil, como hoy) y, si el arranque venía de `replayRequested`, **consume el pedido recién ahí** (revisión 3, hallazgo 3: mientras `store-created` o la bienvenida tengan el turno, el pedido se conserva). **Ref de «ya arrancado»** (revisión 4, hallazgo 4, Strict Mode: el efecto puede correr dos veces antes de que `isNextStepVisible` cambie): se pone antes de llamar a `startNextStep` y se limpia cuando `activeId` deja de ser `dashboard-tour`. Espera si otra guía tiene el turno. **No navega.**
  - **Navegación tardía** (revisión 4, hallazgo 2): un tercer efecto, que depende de `pathname`, llama a `closeNextStep()` (del mismo `useNextStep()`, `index.d.ts:7`) si `pathname` cambia con `dashboard-tour` corriendo (caso «Administrar mi tienda» que tarda más de 10 s y el tour ya arrancó en `/dashboard`). No marca la guía como vista. La repetición no exige cuenta reciente ni la marca (es una acción explícita).
- [x] `features/onboarding/components/operations-onboarding-auto-start.tsx`: reclamar `operations-tour` (30) antes de arrancar y liberar al terminar (`onComplete`/`onSkip` en el proveedor).
- [x] `features/onboarding/hooks/use-onboarding-tour.ts`: `startTour` con tienda: si ya está en `/dashboard`, arranca el tour de escritorio o móvil; si está en otra ruta, `router.push('/dashboard')` y marca `replayRequested` (el efecto de `OnboardingAutoStart` arranca al llegar). Ya no arranca junto con la navegación.
- [x] `features/layout/components/private-shell.tsx`: `OnboardingAutoStart` sigue montado (desde la 2A): devolverle su efecto, ya reescrito, y no pasarle `hasAnyStore`.

Criterio de terminado:
- Cuenta con tienda propia de menos de 14 días y sin la marca `dashboard`: el tour arranca solo una vez en `/dashboard`. Cuenta vieja: nada solo.
- «Repetir recorrido» con tienda desde `/dashboard` arranca el tour; **desde otra pantalla navega y arranca con el destino ya presente**, en escritorio y en móvil.
- El tour de operaciones sigue funcionando y no se apila con otra guía; un tour no arranca si hay otra guía activa.
- **El tour no arranca encima de «tienda lista»** (abierta o reservada); arranca recién al cerrarla sin navegar. **Con «Administrar mi tienda» no arranca nunca en el dashboard** (lo que la etapa 3 no podía probar sin auto-inicio).
- Un empleado sin tienda propia no recibe el tour ni se lo lleva a `/dashboard`.
- (Revisión 4) «Repetir recorrido» en una cuenta no reciente no suelta el reclamo al arrancar; el tour no arranca dos veces en Strict Mode; si la navegación llega con el tour ya corriendo, el tour se cierra sin marcarse como visto.

Tests de la etapa (los escribe `feature-tester`):
- `__tests__/features/onboarding/onboarding-auto-start.test.tsx`: solo `/dashboard`, solo dueño, solo cuenta reciente, no navega, respeta el gestor (espera el turno), **libera el reclamo al salir de `/dashboard` sin tour corriendo y no lo libera con el tour corriendo**, **el reclamo ganado no se suelta al pasar `activeId` a `dashboard-tour` (dos efectos)**, **repetición pedida desde otra ruta arranca al llegar a `/dashboard`**, **el pedido de repetición se conserva mientras `store-created` o la bienvenida tienen el turno y se consume solo cuando `activeId === 'dashboard-tour'`**, **repetición en cuenta no reciente (o con la marca puesta): el reclamo no se suelta al consumirse el pedido** (hallazgo 1, rev. 4), **con `dashboard-tour` corriendo, un cambio de `pathname` llama a `closeNextStep()`** (hallazgo 2, rev. 4), **en Strict Mode (render con `<StrictMode>`) `startNextStep` se llama una sola vez** (hallazgo 4, rev. 4).
- Con el proveedor real de «tienda lista» (etapa 3): **el tour no arranca mientras está abierta ni reservada y sí al cerrarla con Esc/X/clic afuera; con «Administrar mi tienda» no arranca (reservado hasta que cambia `pathname`, y se libera a los 10 s si no cambia)**.
- `__tests__/features/onboarding/use-onboarding-tour.test.tsx`: con tienda desde `/dashboard` arranca; desde otra ruta navega y deja el pedido (**reemplaza la aserción de 2A** «con tienda desde otra ruta navega y arranca el tour»: desde la 2B ya no arranca, navega y deja el pedido; revisión 4, hallazgo 3).
- Tour de operaciones por el gestor (reclama y libera). Siguen pasando: `private-shell.test.tsx`, `user-avatar-menu-logout.test.tsx`, `stale-shifts-home-card.test.tsx`, `onboarding-provider.test.tsx` (de la etapa 1, que ya prueba que `OnboardingTourHost` libera en `onComplete` y `onSkip`).

Prueba manual (la hace el usuario):
1. Con una cuenta con tienda creada hace menos de 14 días y sin la marca `dashboard` (borrar `onboarding-tour-completed-dashboard-<id>`): entrar al dashboard, ver el tour (Navi, Nueva venta, atajos) y terminarlo; recargar: no vuelve. Con una cuenta vieja: no aparece nada solo.
2. Desde otra pantalla (por ejemplo la lista de tiendas), menú del avatar → «Repetir recorrido»: va al dashboard y el tour arranca con la tarjeta de Navi resaltada, en escritorio y en móvil.
3. Con la cuenta de empleado sin tienda propia: no aparece el tour.
4. Entrar a Operaciones por primera vez: el tour de operaciones sigue arrancando y no coincide con otra guía.
5. Con cuenta nueva sin tienda: crear la tienda y ver «Tu tienda … está lista» **sin que el tour de Navi aparezca encima**; cerrarla con Esc (no navega): la grilla ya muestra la tienda nueva y el tour arranca **sin recargar a mano**. **Qué mirar (a verificar, hallazgo 6 de la revisión 2):** si la grilla se actualiza pero el tour no arranca hasta recargar, el layout del shell no se re-renderiza: agregar `router.refresh()` al cerrar en `store-created-guide-provider.tsx` (archivo de la etapa 3) y avisar.
6. Repetir con «Administrar mi tienda»: mientras navega y al llegar a Operaciones **no** debe arrancar el tour sobre el dashboard (si arranca, es el hallazgo 1 de la revisión 2 sin resolver); en Operaciones sí arranca el tour de operaciones.

---

## Etapa 4: G3, crear producto (B, C, D y E)

Estado: hecha (2026-12-12, d90a51eaa) (tests de la vuelta 3 (ajuste del cartel y del toast) escritos y pasando; ver `reviews/stage-4-tests-3.md`)
Depende de: Etapa 1 y de la 3 por `ConceptExplainer` / `ConceptHelpButton` (si se hace antes que la 3, esta etapa los crea con `productVariants` y la 3 suma `storeBranch`)
Objetivo: el usuario entiende que el producto es la ficha y la variante lo que se vende, desde el diálogo de método, el paso 3, el detalle del producto y los rótulos.

Tareas:
- [x] `features/onboarding/guides/components/concept-explainer.tsx`: sumar la variante `productVariants` (Remera → «S · Rojo / M · Rojo / M · Azul», cada una con precio y stock) y el tamaño `full` si hace falta. `concept-help-button.tsx` se reutiliza (crearlo si la etapa 3 no se hizo).
- [x] `features/products/types/create-product-form.types.ts`: prop `isFirstProduct?: boolean` en `CreateProductFormProps` (línea ~219), `CreateProductFormDialogProps` (~229), `CreateProductMethodSelectionContentProps` (~263) y las props de `CreateProductFormContent`.
- [x] `features/products/components/create-form/create-product-form.tsx` y `create-product-form-dialog.tsx`: pasar `isFirstProduct` hasta `CreateProductMethodSelectionContent` y `CreateProductFormContent`.
- [x] ~~`product-model-card.tsx`~~ (reemplazada el 2026-12-12, la tarjeta era «mucha info»): `features/products/components/guides/product-model-dialog.tsx` (`ProductModelDialog` sobre `GuideDialog`) + `features/onboarding/guides/components/product-model-explainer.tsx` (`ProductModelExplainer`: `Tabs` global con «Producto simple» y «Con variantes»); `ConceptExplainer` suma `productSimple`. `concept-help-button.tsx` pasa a `ConceptHelpToggle` + `ConceptHelpPanel` en línea (`Collapsible`), usado por el paso 3 y por el paso 1 de crear tienda.
- [x] `features/products/components/create-form/create-product-form-dialog.tsx`: al apretar el trigger, si `isFirstProduct`, la marca `GUIDE_IDS.productModelDialog` no está y no hay un borrador empezado, abre primero `ProductModelDialog` (no el diálogo de crear); «Crear mi primer producto» abre el de crear, la marca se escribe al cerrar de cualquier forma. `create-product-method-selection-content.tsx` vuelve a no tener nada de la guía.
- [x] `features/products/components/create-form/create-product-dialog-header.tsx`: título del paso 3 «¿Cómo lo vendés?» y `ConceptHelpToggle` + `ConceptHelpPanel variant="productModel"` (en línea) solo cuando `step === 3`. El estado abierto/cerrado del "?" vive en `create-product-form-content.tsx` (se cierra al cambiar de paso): con el panel abierto, Esc cierra solo el panel (`onEscapeKeyDown` del `DialogContent` + `disabled` del hook de teclado) y no retrocede de paso; con el panel cerrado, Esc retrocede o, en el paso 1, cierra el diálogo. El paso 1 de crear tienda no usa el atajo de Esc por paso, así que no cambia.
- [x] `features/products/components/add-product-button-gate.tsx`: pasar `isFirstProduct={currentProductCount === 0}`.
- [x] `features/products/components/product-list-container.tsx`: pasar `isFirstProduct` al `CreateProductForm` del estado vacío cuando no hay filtros y `_total === 0`. (El texto del vacío se cambia en la etapa 5.)
- [x] `features/products/components/guides/product-created-callout.tsx`: `ProductCreatedCallout` sobre `ListBanner` (`variant="info"`, `onDismiss`) con `useFirstTimeGuide({ guideId: productCreatedCallout, eligible })`. Ajuste 2026-12-12: acción «Agregar variantes» (`productCreated.addVariantsAction`) que abre el paso 3 de `EditProductForm` por un disparador oculto; solo con permiso de editar (`canEdit`, `canManageStock` bajan desde `product-admin-detail-page-fetcher.tsx`). El botón «Ver producto» del toast pasó a `variant="ghost"` con borde del toast.
- [x] `features/products/components/admin-detail/product-admin-detail-page-fetcher.tsx` y `product-admin-detail-content.tsx`: el fetcher llama a `countStoreProductsData(storeId)` (de `@/features/stores/data`) y pasa `isFirstProduct = count === 1`; el contenido monta el banner arriba del `DetailPageLayout`. No tocar el resto del fetcher.
- [x] `features/products/components/admin-detail/product-admin-variants-list.tsx`: título nuevo `products.cardRow.variantsSellTitle` («Variantes (lo que se vende)»); `products.cardRow.variantsTitle` y `product-card-row.tsx:438` no cambian.
- [x] `features/products/components/create-form/custom-step-indicator.tsx` (solo textos): etiqueta del paso 3 acorde al título nuevo, vía la clave de `messages`.
- [x] `messages/es.json` y `messages/en.json`: `onboarding.guides.productModel.*`, `onboarding.guides.productCreated.*` (con `viewAction`), `products.create.dialogHeader.3` (título y subtítulo), `products.create.stepIndicator.optionsVariants`, `products.cardRow.variantsSellTitle`.
- [x] **D3 (decidida):** en `features/products/components/create-form/create-product-form-content.tsx`, si `isFirstProduct`, el toast de éxito lleva la acción «Ver producto» (`toast.success(msg, { action })` de sonner) que hace `router.push` al detalle con `result.payload.id`; el `subdomain` sale de `useParams()` (sin `subdomain`, el toast sale sin acción). Confirmar la ruta del detalle leyendo `app/[locale]/(private)/stores/[subdomain]/products/`. Texto `onboarding.guides.productCreated.viewAction`. Sin cambios en la acción del servidor ni en la carga masiva.
- [x] No tocar `options-variants-step.tsx`, `duplicate-name-notice.tsx` ni `store-header-toolbar.tsx` / `getStoreLayoutDataAction` (D2: sin tarjeta B en el botón de la barra de la tienda).

Criterio de terminado:
- Una tienda con 0 productos ve el primer diálogo (con pestañas) al apretar «Crear producto» desde la lista, el estado vacío o el botón de la lista; con productos, no.
- El paso 3 se llama «¿Cómo lo vendés?» y su "?" abre el diagrama, en los cuatro métodos que llegan al formulario.
- El toast del primer producto (creado desde la lista, el vacío o el botón de la lista) trae «Ver producto» y lleva al detalle.
- El detalle del primer producto muestra el banner, que se puede descartar; con 2 o más productos no aparece.
- La lista de variantes del detalle dice «Variantes (lo que se vende)»; la lista de productos sigue diciendo lo de antes.
- Importar productos y editar un producto no cambiaron.

Tests de la etapa (los escribe `feature-tester`):
- `__tests__/features/onboarding/guides/concept-explainer.test.tsx`: variante `productVariants`.
- `__tests__/features/products/components/product-model-dialog.test.tsx` (reemplaza a `product-model-card.test.tsx`): dos pestañas, «Crear mi primer producto» abre el diálogo de crear, «Ahora no»/Esc/X no abren nada, la marca se escribe al cerrar, no aparece con marca puesta, con borrador ni sin `isFirstProduct`.
- `__tests__/features/products/components/create-product-form-content.test.tsx`: con `isFirstProduct` el toast lleva la acción «Ver producto» que navega al detalle; sin `isFirstProduct` o sin `subdomain`, sin acción.
- `__tests__/features/products/components/create-product-method-selection-content.test.tsx`: sin tarjeta ni marca; las 5 opciones siguen.
- `__tests__/features/products/components/create-product-dialog-header.test.tsx`: título del paso 3 y "?" solo en el 3.
- `__tests__/features/products/components/add-product-button-gate.test.tsx`: `isFirstProduct` con 0 y con 1 producto.
- `__tests__/features/products/components/product-created-callout.test.tsx`: único producto, descartable, ausente con 2.
- `__tests__/features/products/components/product-admin-variants-list.test.tsx`: título nuevo; `product-card-row` conserva el suyo.
- Siguen pasando los tests existentes de `features/products/components/create-form` y `edit-form` (el título de edición no cambia).

Prueba manual (la hace el usuario), tienda con 0 productos:
1. Desde la lista de productos: apretar «Crear producto» y ver el diálogo «Antes de empezar» con las dos pestañas; «Crear mi primer producto» abre el diálogo de crear; cancelar y reabrir: ya no sale el primero. Repetir con «Ahora no» (no abre nada, y la próxima vez ya no sale) y con Esc.
2. Pasar por «Ingresar manualmente», «Escanear producto», «Crear con IA» y «Código de barras» y comprobar que el paso 3 se llama «¿Cómo lo vendés?» y que el "?" abre el diagrama.
3. Crear el producto: en el toast, apretar «Ver producto»; ver el banner en el detalle; descartarlo; recargar: no vuelve.
4. Crear un segundo producto y abrir su detalle: sin banner.
5. En el detalle, ver «Variantes (lo que se vende)»; en la lista de productos, la fila expandida sigue con su título.
6. Importar desde archivo: sin cambios.
7. Móvil: el diálogo entra bien como hoja inferior; el "?" del paso 3 se abre en línea bajo el título (también en el paso 1 de crear tienda) y no se corta.
8. Probar con `en`.

---

## Etapa 3b: bienvenida general y diálogo previo a crear la tienda

Estado: hecha (2026-12-12, d90a51eaa)
Depende de: Etapa 3 (diagrama `storeBranch`, `ConceptExplainer`) y **Etapa 4 commiteada** (`concept-explainer.tsx`, `guide-dialog.tsx` y el patrón `ProductModelDialog` tienen cambios de la 4 sin commitear; no se implementa encima de un árbol sin commitear). Decisión 16 de `planning/requirements.md` §7 (Horacio, 2026-12-12). Diseño: `spec.md` §4.8, §6 («Etapa 3b: textos nuevos y cambiados»).
Objetivo: la bienvenida cuenta qué es Lanzate en general y, antes del formulario de crear tienda, un diálogo explica tienda → sucursal → caja (caja opcional) con el mismo patrón que el primer diálogo de «Crear producto».

Reglas de esta etapa: componentes globales y CSS propio mínimo (solo layout); esquinas rectas; **no tocar el componente global `Item`**; diálogos con `description`; foco inicial en el botón principal (`GuideDialog` ya pone `autoFocus`); `t.rich` sin Markdown; sin claves huérfanas; sin servidor, sin migración, sin Prisma; no se toca el contenido de la etapa 4.

Tareas:
- [x] `features/onboarding/guides/constants/guide-ids.constants.ts`: `GUIDE_IDS.storeModelDialog = 'store-model-dialog'` (marca `guide-store-model-dialog` por `guideStorageId`).
- [x] `features/stores/types/components.ts`: `StoreModelDialogProps` (`open`, `onDismiss`, `onStart`), junto a `CreateStoreFormDialogProps` (línea ~242), igual que `ProductModelDialogProps`.
- [x] `features/stores/components/guides/store-model-dialog.tsx` (nuevo): `StoreModelDialog` sobre `GuideDialog` (título `storeModel.title`, `description` `storeModel.intro`, `primaryAction` `storeModel.cta` → `onStart`), cuerpo `ConceptExplainer variant="storeBranch"`. Clon de `features/products/components/guides/product-model-dialog.tsx`.
- [x] `features/stores/components/create-store-form/create-store-form-dialog.tsx`: `handleOpenChange` (reemplaza el `onOpenChange` inline de la línea 43). Al abrir: si `shouldShow` de `useFirstTimeGuide({ guideId: GUIDE_IDS.storeModelDialog, eligible: !hasOwnStore })` (**sin** `overlay`: no pasa por el gestor), no hay borrador (`values.basicInfo.name.trim() === ''`) → `setGuideOpen(true)` y **no** `openDialog()`; si no, `openDialog()`. Al cerrar: `closeDialog()` como hoy. `hasOwnStore` sale de `OnboardingUserContext`. `guideOpen` local; `handleGuideDismiss` = `setGuideOpen(false)` + `dismiss()` (la marca se escribe al cerrar de cualquier forma). `onStart` = `openDialog()` (acción diferida de `GuideDialog`: una sola vez, sin apilar). Montar `StoreModelDialog` junto al `Dialog` del formulario. No tocar `useDiscardUnsavedMediaOnClose`, `CreateStoreFormContent` ni `create-store-form.tsx`.
- [x] `features/onboarding/guides/components/concept-explainer.tsx`: rehacer `StoreBranchDiagram` en tres cajas en columna con flechas (Tienda → Sucursal → Caja), una frase de apoyo por caja, `BaseSurface rounded="none"`, `Badge` «Principal» en la sucursal y `Badge` «Opcional» en la caja; sin la grilla de dos columnas. No tocar `ProductVariantsDiagram` ni `ProductSimpleDiagram` (etapa 4).
- [x] `features/dashboard/components/dashboard-welcome-dialog.tsx`: solo los íconos de los tres puntos si el texto nuevo lo pide (por ejemplo `Store`, `ShoppingBag`, `LayoutDashboard` de `lucide-react`); la lógica (`click()` diferido, `onCloseAutoFocus`, marca, gestor) **no cambia**. Con la interceptación, ese `click()` abre el diálogo nuevo.
- [x] `messages/es.json` y `messages/en.json`, al lado de las claves hermanas: `onboarding.guides.welcome.body` y `point1Title`/`point1`…`point3Title`/`point3` (textos de `spec.md` §6; los tres títulos son de Horacio: «Una tienda online para tus clientes», «Un lugar para vender en el mostrador», «Todo tu negocio ordenado en un solo panel»); `onboarding.guides.storeModel.{title,intro,cta}`; `onboarding.guides.concept.storeBranch.*` (`store`, `storeHint`, `branch`, `branchHint`, `register`, `registerHint`, `mainBadge`, nueva `optionalBadge`). Textos del diagrama: Tienda «Tu negocio en Lanzate: tu marca y tu tienda online.»; Sucursal «La parte operativa de tu tienda y su cara visible: la dirección, los horarios, el delivery y el retiro que ven tus clientes. Tu tienda arranca con una sucursal principal.»; Caja «Donde cobrás en el mostrador. Es opcional: podés vender sin caja y activarla cuando quieras.»
- [x] Grep de claves huérfanas: ninguna clave de `welcome.*`, `concept.storeBranch.*` ni `storeModel.*` sin uso, en `es` y `en`.
- [x] Si la pregunta Q-3b (spec §10) se resuelve con (b): `onboarding.guides.storeBranch.note` suma «(opcional)» tras «caja principal», en `es` y `en`. Sin respuesta, no se toca.
- [x] `agent-os/legal/06-propuesta-de-cambios-en-la-app.md`: nombrar la marca nueva (`guide-store-model-dialog`) en la fila existente de marcas de `localStorage`, si esa fila las lista (mismo tipo de dato, sin texto legal nuevo).

Criterio de terminado:
- Cuenta sin tienda: bienvenida → «Crear mi tienda» → diálogo «Antes de crear tu tienda» → «Crear mi tienda» → formulario → «Tu tienda está lista». El formulario se abre una sola vez y nunca encima del diálogo.
- «Ahora no», Esc, X y clic afuera del diálogo nuevo cierran sin abrir el formulario; la marca queda escrita y el próximo botón abre el formulario directo.
- Los cuatro puntos de entrada (hero, `FirstStoreCTA` en `/stores`, tarjeta «Crear tienda» de la grilla y atajo N) pasan por el diálogo la primera vez.
- No aparece con marca puesta, con un borrador empezado ni con tienda propia (segunda tienda en adelante).
- La bienvenida muestra el texto general con los tres puntos nuevos, en es y en.
- El diagrama es el mismo en el diálogo y en el «?» del paso 1, con la caja marcada como opcional.
- `tsc` y `eslint` limpios; el contenido de la etapa 4 no cambió.

Tests de la etapa (los escribe `feature-tester`):
- `__tests__/features/stores/components/store-model-dialog.test.tsx` (mismos casos que `product-model-dialog.test.tsx`, adaptados a tienda): se abre al abrir el formulario solo con `!hasOwnStore`, sin marca y sin borrador; «Crear mi tienda» cierra la guía y abre el formulario **una sola vez**; «Ahora no», Esc, X y clic afuera no abren el formulario; la marca se escribe al cerrar de cualquier forma; no aparece con marca puesta, con borrador, con `hasOwnStore` ni sin usuario (`userId` vacío); no reclama el gestor (`activeId` sigue sin cambiar).
- `__tests__/features/dashboard/welcome-to-store-model.test.tsx`: con `DashboardWelcomeDialog` y `CreateStoreForm` reales (un botón con el id `ONBOARDING_IDS.firstStoreButton` como trigger) **«Crear mi tienda» de la bienvenida abre el diálogo nuevo y no el formulario**; el segundo «Crear mi tienda» abre el formulario; con la marca puesta, la bienvenida lleva directo al formulario. Mocks de barrel con `__tests__/helpers/mock-barrel-exports.ts` si hacen falta.
- `__tests__/features/dashboard/dashboard-welcome-dialog.test.tsx` (existente): textos nuevos de la bienvenida; los casos de marca, Esc y `click()` siguen.
- `__tests__/features/onboarding/guides/concept-explainer.test.tsx`, `concept-help-button.test.tsx` y `__tests__/features/stores/create-store-steps-guidance.test.tsx` (existentes): textos y estructura nuevos de `storeBranch` (tres cajas, `Badge` «Opcional»).
- Paridad de claves `es`/`en` de lo nuevo.
- Siguen pasando: `create-store-form-content.test.tsx`, `store-basic-info-step.test.tsx`, `product-model-dialog.test.tsx` y los tests de las etapas 3 y 4.

Prueba manual (la hace el usuario), en `es` y `en`, claro y oscuro:
1. Cuenta nueva sin tienda: entrar al dashboard; ver la bienvenida con el texto general y los tres puntos nuevos. «Crear mi tienda»: aparece el diálogo «Antes de crear tu tienda» (tienda → sucursal → caja, con la caja opcional). Su «Crear mi tienda» abre el formulario; crear la tienda y llegar a «Tu tienda está lista».
2. Repetir con otra cuenta sin tienda (o borrando las marcas `guide-welcome-dialog` y `guide-store-model-dialog` en `localStorage`): en el diálogo de la tienda apretar «Ahora no»: no abre el formulario; apretar de nuevo el botón del hero: abre el formulario directo, sin diálogo. Repetir con Esc, X y clic afuera.
3. Los cuatro puntos de entrada, cada uno con la marca borrada: botón del hero, `FirstStoreCTA` en `/stores`, tarjeta «Crear tienda» de la grilla y atajo N (con una cuenta que no tenga tienda propia: un empleado sin tienda propia, por ejemplo). En todos, el diálogo y después el formulario.
4. Cuenta con tienda propia: crear otra tienda desde `/stores` o el atajo N: abre el formulario directo, sin diálogo.
5. Escribir el nombre en el formulario sin crear, cerrarlo y reabrirlo (con la marca borrada): va directo al formulario con el borrador, sin diálogo.
6. En el paso 1 del formulario abrir el «?»: es el mismo diagrama (tienda → sucursal → caja opcional).
7. Móvil (o DevTools): la bienvenida y el diálogo de la tienda entran bien (hoja inferior), el diagrama no se corta y «Crear mi tienda» queda visible.
8. Tema claro y oscuro: esquinas rectas y contraste del diagrama; en `en`, textos completos sin cortes.

---

## Etapa 5: G4, "cargá tu primer producto" y cierre

Estado: hecha (2026-12-13, ver commits de la etapa 5)
Depende de: Etapa 4
Objetivo: una tienda sin productos le dice a su dueño que lo siguiente es cargar el primero, en Operaciones y en la lista vacía.

Tareas:
- [x] `features/stores/components/first-product-callout.tsx`: `FirstProductCallout` (cliente) con `Item` informativo y `CreateProductForm` con `isFirstProduct` y un `Button` «Crear producto». Props: `storeId`, `productCount`. No se dibuja con `productCount > 0`. Sin descarte.
- [x] `app/[locale]/(private)/stores/[subdomain]/operations/(home)/page.tsx`: montar `FirstProductCallout` a todo el ancho entre `StaleShiftsHomeCard` y la fila principal, con `store.id` y `productCount` (ya disponibles en la línea 51).
- [x] `features/products/components/product-list-container.tsx`: texto nuevo del estado vacío cuando no hay filtros, con una clave nueva en `products.ui` (no cambiar `products.ui.noProducts`, que usa también `product-data-table.tsx:95`).
- [x] `features/products/constants/messages.ts`: constante de la clave nueva en `PRODUCT_UI_MESSAGES`.
- [x] `messages/es.json` y `messages/en.json`: `onboarding.guides.firstProduct.*` y la clave nueva del vacío.
- [x] Revisión de cierre: Grep de claves huérfanas (`onboarding.intro`, `onboarding.firstStore`), consistencia `es`/`en` de todo `onboarding.guides`, y actualizar `agent-os/legal/06` si algún dato de la fila cambió durante el trabajo.
- [x] En el informe de cierre, anotar qué quedó resuelto y qué pasa a las ramas siguientes (G5 a G16, incluidos el alta de cuenta G16 y los vacíos de las nueve pantallas G14, que ya no se auditan en la etapa 1).

Criterio de terminado:
- Tienda con 0 productos: tarjeta visible en Operaciones; al crear el primer producto desaparece sola (sin recargar a mano).
- Lista de productos vacía: texto nuevo y botón; con filtros sin resultados, el texto de siempre.
- `product-data-table` conserva su mensaje.

Tests de la etapa (los escribe `feature-tester`):
- `__tests__/features/stores/components/first-product-callout.test.tsx`: se dibuja con 0, no con 1 o más; el botón abre el diálogo con `isFirstProduct`.
- `__tests__/features/products/components/product-list-container-empty.test.tsx`: texto nuevo sin filtros, texto de filtros con filtros.
- `__tests__/features/onboarding/guides-messages.test.ts`: paridad de claves `es`/`en` bajo `onboarding.guides`.
- Siguen pasando todos los tests de las etapas anteriores.

Prueba manual (la hace el usuario):
1. Tienda recién creada: en Operaciones ver la tarjeta; «Crear producto» abre el diálogo con la tarjeta B.
2. Crear el primer producto: volver a Operaciones y ver que la tarjeta ya no está.
3. En una tienda sin productos, abrir la lista: ver el texto nuevo.
4. En una tienda con productos, buscar algo que no existe: el vacío de filtros no cambió.
5. **Recorrido completo con cuenta nueva** (escritorio y móvil, `es` y `en`): G1 → G2 → G3 → G4 en ese orden y, después, repetir con una cuenta con datos para comprobar que **no** aparece ninguna guía.
6. Probar sin conexión en la página guardada del dashboard: el hero y el diálogo se ven; el botón de crear tienda está deshabilitado.

---

## Estimación

Supuestos: una etapa por sesión de trabajo; revisión de código y de tests en la sesión siguiente; la prueba manual la hace el usuario en paralelo; la rama se rebasa sobre `main` con offline ya mergeado. D1 a D4 ya están decididas.

| Etapa | Implementación | Revisión y tests | Total aproximado |
|---|---|---|---|
| 1. Base y fila legal (auditoría opcional del usuario, ~30 min, no bloquea) | 1 jornada | 0,5 | 1,5 |
| 2A. G1: hero, diálogo, esqueleto, `loadFailed` | 1 jornada | 0,5 | 1,5 |
| 3. G2 y G7 (incluye `ConceptExplainer` / `ConceptHelpButton`) | 1,25 jornadas | 0,5 | 1,75 |
| 2B. G1: tour con gestor y «Repetir recorrido» desde otra ruta (va después de la 3) | 0,75 jornada | 0,5 | 1,25 |
| 4. G3 (incluye acción «Ver producto» del toast) | 1,5 jornadas | 0,5 | 2 |
| 3b. Bienvenida general y diálogo previo a crear la tienda (después de la 4; ~7 archivos de código más mensajes y tests) | 1 jornada | 0,5 | 1,5 |
| 5. G4 y cierre | 0,5 jornada | 0,5 | 1 |
| **Total** | **~7 jornadas** | **~3,5** | **~10,5 jornadas** (unos 12 a 13 días corridos con prueba manual y rebotes de revisión) |

Si hay que recortar para el lanzamiento: etapas 1 y 2A; **la 2B solo si ya está la 3** (sin ella reabre el tour sobre Operaciones al crear la primera tienda); más los textos de C y E de la etapa 4 (ver `spec.md` §11). La 3b (solo cliente, riesgo bajo) se corta antes que la 5 si hace falta: ninguna otra etapa depende de ella.
