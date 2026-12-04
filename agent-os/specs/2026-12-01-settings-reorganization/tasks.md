# Reorganizar la configuración de la tienda: etapas

Plan aprobado: 2026-12-03

Leer primero `spec.md` de esta carpeta (diseño, anclas de archivo:línea, decisiones) y `agent-os/standards/feature-pipeline.md`. Sin migraciones ni cambios en `prisma/schema.prisma`. Cada etapa se puede mergear sola y deja la app funcionando.

**`Store.isEnabled` se conserva** y solo se renombra en la interfaz ("Pausar operaciones del equipo", etapa 2). No hay etapa de borrado ni consulta a la base de producción.

Orden recomendado: 1 → 2 → 3 → 4 → 5 → 6a → 6b → 7 → 8 → 9. Las etapas 1, 2, 3, 4 y 8 son independientes entre sí; la 7 va después de la 2 (comparten `general-settings-skeleton.tsx` y `messages`); 5, 6a y 6b van en ese orden (la tarjeta de MP tiene que estar en Cobros antes de sacar "Cuenta MP" del sidebar, y la ruta `shipping` tiene que existir antes de sacar envío de Cobros y de poner "Envíos y límites" en el menú).

**Avisos previos a Arturo (zonas compartidas, antes de empezar la etapa):** 2 (cambia el texto que ven sus empleados), 4 (componente global), 5 (R-15), 6b (atajos R-32 y menú R-33), **7 (permisos de empleados: primera acción de ajustes con `can_manage_store`)** y 8 (Navi/WhatsApp). Detalle por archivo: `spec.md` sección 11.

**Orden con el plan de carga rápida del POS** (`agent-os/specs/2026-12-01-pos-new-sale-fast-load/`): ya no hay choque por "tienda deshabilitada" (el bloqueo se conserva). La etapa 3 de esta obra y ese plan comparten `checkout-single-step.tsx` y `pos-page-content.tsx` (y también `pos-checkout-form-content.tsx`, que la etapa 3 edita en pocas líneas: ese plan lo toca en las etapas 8b, tasks `:306` y `:347`; orden de merge fijado en spec 11): el que se mergee segundo rebasa sobre el primero y no se hacen en paralelo.

---

## Etapa 1: Limpieza de código muerto

**Estado:** hecha (2026-12-03, 456cbf184)
**Depende de:** nada
**Objetivo:** borrar los cuatro componentes sin uso y sus tipos, sin tocar nada que se use.

**Tareas**
- [x] 1.1 Confirmar con `Grep` (nombre del componente, nombre del archivo y nombre del tipo) que `TaxRateCard`, `LimitToggleRow`, `PaymentsBranchesSection` y `AlertCard` no tienen importadores fuera de su propio archivo y de `features/stores/types/components.ts`.
- [x] 1.2 Borrar `features/stores/components/settings/payments/tax-rate-card.tsx`, `limit-toggle-row.tsx`, `payments-branches-section.tsx` y `features/stores/components/settings/alerts/alert-card.tsx`.
- [x] 1.3 En `features/stores/types/components.ts`: borrar `TaxRateCardProps` (`:395-398`), `AlertCardProps` (`:411-422`), `LimitToggleRowProps` (`:432-443`) y `PaymentsBranchesSectionProps` (`:458-461`); en `MinimumsTaxesCardProps` (`:400-404`) cambiar `initialTaxRate: TaxRateCardProps['initialTaxRate']` por `initialTaxRate: number`.
- [x] 1.4 Reescribir los comentarios que nombran `TaxRateCard`: `features/stores/services/create-store.service.ts:70` y `features/stores/types/create-store-form.types.ts:35` ("igual que `MinimumsTaxesCard`").
- [x] 1.5 `BranchPaymentCard` **se queda** (lo usa `payment-settings-card.tsx:28`). No borrar claves de `messages` en esta etapa: anotar en el informe cuáles quedaron sin uso (se revisan en la etapa 9).
- [x] 1.6 `bunx tsc --noEmit` y `bunx eslint` sobre los archivos tocados.

**Criterio de terminado:** compila sin errores nuevos, `Grep` de los cuatro nombres no devuelve nada en `features/` ni `app/`, las pantallas Pagos y Alertas se ven igual.

**Tests de la etapa:** ninguno nuevo. Correr `bun run test stores` **solo después** de listar los archivos que agarra el filtro (regla del estándar) y confirmar que no aparece ningún `.integration.`.

**Prueba manual**
1. Abrir Configuración → Pagos: se ven medios de pago, envío, mínimos con impuesto y plazos de reserva como antes.
2. Abrir Configuración → Alertas: se ve la pantalla "Próximamente" como antes.

---

## Etapa 2: Renombrar "Tienda habilitada" como "Pausar operaciones del equipo"

**Estado:** hecha (2026-12-03, 6dbb39bea)
**Depende de:** nada. **Aviso previo a Arturo** (cambia lo que ven sus empleados: el mensaje de error y la insignia).
**Objetivo:** que el interruptor que hoy se llama "Tienda habilitada" (`Store.isEnabled`, el freno de emergencia del equipo) se llame y se lea como lo que hace, sin tocar la columna ni el servidor.

**Tareas**
- [x] 2.1 `features/stores/components/settings/general/general-settings-content.tsx:59-76`: el ítem pasa a `t("pauseTeam.label")` / `t("pauseTeam.description")`; **polaridad invertida (spec D1):** `checked={!settings.isEnabled}` y `onCheckedChange={(paused) => handleToggle("isEnabled", !paused)}`. El estado del formulario sigue siendo `isEnabled`; no se cambia `handleToggle`, ni la acción, ni los tipos. Si el guardado falla, el interruptor vuelve a su estado anterior (ya lo hace `setSettings(settings)`).
- [x] 2.2 `.../general/general-settings-skeleton.tsx:32`: `t("isEnabled.label")` → `t("pauseTeam.label")`.
- [x] 2.3 `features/stores/components/store-card.tsx`: en el **código vivo** únicamente, `:195-199` (compacta: tooltip `t("pausedTooltip")`, letra visible `t("pausedBadge").charAt(0).toUpperCase()`) y `:287-291` (completa: `t("pausedBadge")`). La condición `!store.isEnabled` no cambia. **No tocar el bloque comentado `:205-234`** (código muerto fuera del pedido; seguirá nombrando `disabledBadge`).
- [x] 2.4 `features/stores/components/store-header-visual.tsx:154-160`: `t("disabledTooltip")` → `t("pausedTooltip")` y `t("disabledBadge")` → `t("pausedBadge")`. Condición sin cambios (`isOwner && !store.isEnabled`).
- [x] 2.5 `messages/es.json` y `messages/en.json`, **por ruta completa** (spec 2.2 y 6.2; hay otras claves "disabled" que no son de esta obra y no se tocan: `storefront.checkout.branch.disabledTooltip`, `errors.cashRegisters.disabled`, `shortcuts.hintModes.disabled`):
  - renombrar `store.settings.general.isEnabled.{label,description}` → `store.settings.general.pauseTeam.{label,description}` con los textos de la tabla de spec 6.2;
  - reescribir `store.settings.general.description` y `store.settings.general.access.description` (tabla de spec 6.2);
  - renombrar `store.header.disabledTooltip|disabledBadge` → `store.header.pausedTooltip|pausedBadge`;
  - renombrar `store.storeCard.disabledBadge` → `store.storeCard.pausedBadge` y agregar `store.storeCard.pausedTooltip`;
  - cambiar **solo el texto** de `errors.store.disabled` (`es.json:898`, `en.json:894`): la clave no se renombra.
  Antes de borrar las claves viejas, `Grep` por la ruta completa y por `t("disabledBadge")` / `t("disabledTooltip")` / `t("isEnabled.` en `features/`; solo deben quedar los del bloque comentado de `store-card.tsx`.
- [x] 2.6 **No se modifican** (verificar en el diff): `require-store-access.service.ts`, `constants/messages.ts`, `delete-store.data.ts`, `delete-store.service.ts`, `get-store-layout-data.action.ts`, `types/store.ts`, `types/general-settings.types.ts`, `get-store-general-settings.data.ts`, `update-store-general-settings.action.ts`, `docs/`, `prisma/`.
- [x] 2.7 `bunx tsc --noEmit`, `bun lint`.

**Criterio de terminado:** en Configuración → General el interruptor dice "Pausar operaciones del equipo", está **apagado** en una tienda normal y **encendido** en una pausada; no hay ningún texto "Tienda habilitada" ni "Deshabilitada" en pantalla; `prisma/` y el servidor sin cambios; los tests existentes de `check-store-access` siguen igual.

**Tests de la etapa** (los escribe `feature-tester`)
- `GeneralSettingsContent` con `render-with-intl` y la acción mockeada: `isEnabled: true` → interruptor apagado; `isEnabled: false` → encendido; encender llama a la acción con `isEnabled: false` y `storefrontEnabled` intacto; apagar, con `isEnabled: true`; si la acción falla vuelve al estado anterior y sale el aviso de error; el interruptor del storefront no cambia `isEnabled`; el label es el de `messages` en es y en.
- `StoreCard`: con `isEnabled: false` muestra "Pausada" (completa y compacta, con la letra "P"); con `true` no. `StoreHeaderVisual`: la insignia solo para el dueño.
- Claves (es y en): existen `store.settings.general.pauseTeam.*`, `store.header.pausedBadge|pausedTooltip`, `store.storeCard.pausedBadge|pausedTooltip`; ya no existen `store.settings.general.isEnabled`, `store.header.disabledBadge|disabledTooltip`, `store.storeCard.disabledBadge`; `errors.store.disabled` existe y no dice "deshabilitada".
- **Siguen pasando sin modificar:** `__tests__/features/stores/check-store-access.test.ts` (caso `DISABLED` incluido), `activate-expiry-with-lots.action.test.ts`, `get-expiry-activation-preview.action.test.ts`, `__tests__/features/stores/components/store-card-hint.test.tsx`. Listar antes el filtro de `stores` (regla del estándar).

**Prueba manual**
1. Configuración → General: la tarjeta "Acceso" muestra "Pausar operaciones del equipo" (apagado) y "Storefront habilitado". Leer la descripción: aclara que el dueño y la tienda online no se ven afectados.
2. Encender "Pausar operaciones del equipo": aviso de guardado; en el encabezado de la tienda y en la lista "Tus tiendas" aparece la insignia "Pausada" (el tooltip explica qué significa). En la lista, la tarjeta compacta muestra una "P".
3. Con la tienda en pausa y un empleado: cualquier acción (por ejemplo crear una sucursal) falla con "Las operaciones del equipo están en pausa en esta tienda…". Con el dueño: todo anda igual.
4. Con la tienda en pausa, abrir la tienda online (storefront): sigue abierta y se puede comprar.
5. Apagar el interruptor: el empleado vuelve a poder operar; desaparece la insignia.
6. Cambiar el idioma a inglés (Perfil) y repetir 1 a 3: "Pause team operations", "Paused", mensaje en inglés.

---

## Etapa 3: Seña por defecto en el cobro del POS

**Estado:** hecha (2026-12-03, 2374d48fc)
**Depende de:** nada. **Zona de Horacio** (POS). Comparte `checkout-single-step.tsx` y `pos-page-content.tsx` con el plan de carga rápida del POS (y posiblemente `pos-checkout-form-content.tsx`): no en paralelo (ver el encabezado). Archivos de código existentes que toca: `use-surcharged-payment-rows.ts`, `checkout-single-step.tsx`, `pos-page-content.tsx`, `pos-checkout-form-content.tsx`; nuevos: `calculate-deposit-prefill.ts` y `use-deposit-prefill.ts` (seis en total, bien por debajo del límite de 15).
**Objetivo:** al elegir "Reservar" en el cobro, el monto se precarga con `total × % / 100` (editable); con % = 0 no cambia nada.

**Tareas**
- [x] 3.1 Nuevo `features/sales/utils/calculate-deposit-prefill.ts` (funciones puras, con sus tipos de entrada): (a) `depositAmount(total, percent)` (`%` acotado a 0-100, redondeo a 2 decimales, `null` si `%` ≤ 0, indefinido o la seña < 0,01); (b) `calculateDepositPrefill(...)`: recibe modo anterior, modo actual, filas de pago, total, `%`, la función que arma una fila por un `base` (con recargo), la última propuesta y la marca `pendingEntry`; devuelve las filas nuevas, la nueva propuesta y la nueva marca, o `null` si no hay que tocar nada. **Comparación de montos (spec 4.4, "Regla de comparación"):** todo "igual al total completo", "igual a la seña" e "igual a la última propuesta" se compara **con tolerancia de 0,005 contra el monto sin recargo y contra el monto con el recargo del método de la fila** (`amountToCover(key, base)`; alcanza una de las dos); lo que el hook escribe lleva siempre el recargo (`singlePaymentRow(key, base)`). Reglas de `spec.md` 4.4 (incluye el **caso B**: al entrar a `RESERVED` con cero filas no escribe y enciende `pendingEntry`; con la marca, una sola fila igual al total completo se reemplaza por la seña y la marca se apaga; cualquier otra cosa apaga la marca sin tocar; salir de `RESERVED` apaga la marca) y de la tabla de la sección 8: solo con una fila; solo si la fila está en el valor completo (al entrar) o en la última propuesta (al re-proponer o al salir). **Primera corrida** con modo `RESERVED` y sin modo anterior: no escribe; adopta la fila actual como última propuesta si es igual a `depositAmount(total, %)`. **Corridas que no son la primera:** si el total cambió y la fila ya es igual a `depositAmount(total vigente, %)` (con tolerancia, con o sin recargo), el hook la **adopta** como última propuesta y no escribe (cubre el caso A cuando el `.then` de `handleCheckout` corre antes que el hook; test: fila 330 plana, total 1100, última propuesta 300: no escribe y la propuesta pasa a 330); (c) `resyncOpeningPaymentRow(payments, oldTotal, newTotal, { mode, percent })` (**caso A**): si el modo inicial es `RESERVED` y hay seña válida, mueve la fila solo si estaba en la seña del total viejo (a la seña del nuevo); en cualquier otro caso devuelve `resyncSinglePaymentRow(payments, oldTotal, newTotal)` sin cambios.
- [x] 3.2 `features/sales/hooks/use-surcharged-payment-rows.ts:67-74`: `singlePaymentRow(key, base = orderTotal)` (amount = `amountToCover(key, base)`). Sin otro cambio de comportamiento.
- [x] 3.3 Nuevo `features/sales/hooks/use-deposit-prefill.ts`: efecto que, cuando cambian `values.checkoutMode`, el total o las filas, llama a la función pura y, si devuelve filas, hace `setValues({ payments })`. Guarda en refs el modo anterior y la última propuesta.
- [x] 3.4 `features/sales/components/checkout-form/steps/checkout-single-step.tsx` (cerca de `:94-102`): llamar al hook con `selectedStore?.depositDefaultPercent`, `orderTotal` y `singlePaymentRow`. No tocar `:328-333` (la fila automática; el hook la espera con `pendingEntry`) ni los cuatro lugares que cambian el modo (`:498` y `pos-checkout-form-content.tsx:493-495`).
- [x] 3.4b `features/sales/components/pos-page-content.tsx:272-287` (`handleCheckout`; **zona de Horacio**): si el modo inicial (`selectedStore.defaultCheckoutMode`) es `RESERVED` y `depositAmount(total, selectedStore.depositDefaultPercent)` no es `null`, la fila de apertura nace con ese monto en lugar del total; el `.then` del `pricing.refresh()` llama a `resyncOpeningPaymentRow(payments, total, fresh.totals.total, { mode, percent })` en lugar de `resyncSinglePaymentRow`. No cambiar `resyncSinglePaymentRow` ni `resolve-pos-order-error.ts`. Con modo inicial distinto de `RESERVED` o con `%` 0, el comportamiento es idéntico al de hoy.
- [x] 3.4c `features/sales/components/checkout-form/pos-checkout-form-content.tsx:405-419` (**zona de Horacio**; spec 4.4 "Otros escritores" (a), D16): agregar `const paymentsRef = useRef(values.payments)` (arriba, con los otros hooks) y **actualizarla en un `useEffect` (o `useLayoutEffect`) sin lista de dependencias o con `[values.payments]`**, nunca escribiéndola en el render (la regla `react-hooks/refs` de `bun lint` lo marca; no usar `eslint-disable`). La continuación corre después de una llamada de red, así que el efecto ya se ejecutó y, en la continuación de `await pricing.refresh()`, leer `const currentRows = paymentsRef.current` para (1) la fila que da el recargo (`row = currentRows[0]`) y (2) `resyncSinglePaymentRow(currentRows, orderTotal + surchargeTotal, fresh.totals.total + surcharge)`. El total viejo sigue siendo el capturado. Extraer ese cálculo a una función pura chica (`resyncRowsAfterRefresh`, en `calculate-deposit-prefill.ts`, usando `resyncSinglePaymentRow` sin cambiarla) para poder probarla. No tocar nada más del archivo; sin cambios de comportamiento en `PAID`. **Anotar (c):** el efecto de recarga de métodos de `:146-189` (`setValues({ payments: values.payments.map(...) })` con las filas del render en que arrancó; se repite con `methodsReloadKey`) también escribe filas; no se arregla acá. Antes de empezar, mirar qué hace con ese efecto el plan `2026-12-01-pos-new-sale-fast-load` (etapa 8b lo reescribe; tasks `:306` y `:347`) y, si lo reescribe, leer `paymentsRef.current` ahí también.
- [x] 3.4d **Solo documentar, no cambiar:** `item-suffixes/payment-item.tsx:131-136,243-247` ("Un solo método" y elegir método con varias filas dejan una fila por el total completo, también en `RESERVED`). Verificar que el hook no reacciona (solo actúa por cambio de modo, de total o con `pendingEntry`) y dejar un comentario de una línea en `use-deposit-prefill.ts` que lo diga.
- [x] 3.5 `messages` es/en: `store.settings.pos.checkout.depositPercent.description` → "Porcentaje del total que se propone como seña al reservar. Se puede cambiar en cada venta." (y su par en inglés).
- [x] 3.6 Verificar a mano en el código que no hace falta nada más: servidor (`create-order-transaction.service.ts:491-509`), `check-pay-later-allowed.ts`, `order-creation.schema.ts` y `map-checkout-form-to-order-input.ts` quedan intactos.
- [ ] 3.7 **Plan B (solo si 3.1-3.4 se complican: hay que tocar el servidor, el esquema o más archivos de los de esta lista):** frenar, devolver `CON OBSERVACIONES`, y en su lugar ocultar el `Item` de la seña en `features/stores/components/settings/pos/pos-checkout-card.tsx:104-121` (y `depositDefaultPercent` del estado local y del `isDirty`), sin tocar la columna ni el dato. Anotarlo en "Pendiente" del spec.
- [x] 3.8 `bunx tsc --noEmit`, `bun lint`.

**Criterio de terminado:** (incluye los casos A, B, C y D del paso manual 9; tras un rechazo por cambio de precios con la seña puesta, la seña queda en el % del total nuevo) con 30 % y un total de 1000, al elegir "Reservar" la fila queda en 300,00; al volver a "Pagar" vuelve a 1000,00; si el cajero editó el monto, no se pisa; con 0 % todo queda como hoy; con "Pagar después" apagado la reserva con la seña precargada se puede confirmar.

**Tests de la etapa**
- `__tests__/features/sales/calculate-deposit-prefill.test.ts` (puro): todos los casos de la tabla de la sección 8 del spec (entrar, salir, total que cambia, fila editada, varias filas, recargo, `%` 0, `%` fuera de rango, primera corrida en `RESERVED` que solo adopta la fila). **Caso A:** `resyncOpeningPaymentRow` mueve la seña del total viejo a la del nuevo; no mueve una seña editada; con modo inicial `PAID` o `%` 0 devuelve lo mismo que `resyncSinglePaymentRow`. **Caso B:** cero filas al entrar → no escribe; llega una fila por el total completo → seña; llega otro monto o dos filas → no se toca; salir de `RESERVED` apaga la marca. **Recargo:** primera corrida con la fila de apertura plana y un método con recargo → se adopta; caso B con la fila automática (`total + recargo`) → se reemplaza por la seña con recargo; salir de `RESERVED` con la fila de seña con recargo → vuelve al total con recargo; tolerancia (0,004 de diferencia cuenta, 0,006 no).
- `use-deposit-prefill` (con `renderHook` y un estado de formulario de prueba): **remonte en `RESERVED` con seña** (desmontar y volver a montar con la fila en la seña: no escribe y adopta); **total que cambia tras el remonte** (1000 → 1100 con 30 %: la fila pasa a 330); remonte con la fila editada (450): no se adopta y no se toca cuando cambia el total; **(b)** una fila en el total completo en `RESERVED` (como la deja "Un solo método"): el hook no escribe al re-renderizar, no la toca al volver a `PAID` y la reemplaza por la seña al volver a `RESERVED`.
- `resyncRowsAfterRefresh` (puro, 3.4c): secuencia del rechazo (remonte, total nuevo, continuación): con las filas **vigentes** (330) no pisa nada; con las capturadas (300) pisaría; con una fila que todavía vale el total viejo (modo `PAID`) la mueve al total nuevo, como hoy.
- `useSurchargedPaymentRows`: `singlePaymentRow(key, base)` con y sin recargo.
- Siguen pasando: `__tests__/features/sales/pos-screen-pricing.test.ts`, `features/sales/__tests__/checkout-payment-step-pos-config.test.ts`, `features/sales/__tests__/payment-collection-card.test.ts` y los tests del cobro que existan (listar con el filtro seguro antes).

**Prueba manual** (con la caja o sin ella, tienda con 30 % configurado en Configuración → Punto de venta)
1. Agregar productos por 1000 y abrir el cobro: modo "Pagar", monto 1000.
2. Elegir "Reservar" con el menú y con la tecla `3`: el monto pasa a 300.
3. Volver a "Pagar" con la tecla `1`: el monto vuelve a 1000.
4. En "Reservar", cambiar a 450 a mano, pasar a "Pagar" y volver: queda 450 (no se pisa).
5. Con un método con recargo (si hay): la seña muestra la seña más su recargo.
6. Poner la seña por defecto en 0 y repetir: no cambia nada respecto a hoy.
7. Con "Pagar después" apagado: reservar con la seña precargada se confirma; con la seña borrada, el botón pide la seña.
8. Poner "Reservar" como modo por defecto y abrir el cobro: ya viene con el monto de la seña.
9. **Casos límite** (con "Reservar" por defecto y 30 %):
   - (a) *El total cambia al abrir el cobro:* agregar productos al carrito, y antes de abrir el cobro cambiar en otra pestaña el precio de un producto del carrito o activar una campaña que lo afecte; abrir el cobro: el monto debe quedar en el 30 % del total **nuevo** (no en el total completo).
   - (c) *Rechazo del servidor con una seña puesta (remonte del paso):* con 30 %, en "Reservar" con la seña de 300 sobre un total de 1000, cambiar en otra pestaña el precio de un producto del carrito para que el total pase a 1100; confirmar: el servidor rechaza con el aviso de precios cambiados y vuelve al formulario. El monto debe quedar en **330** (30 % del total nuevo) y no en 300; el botón de confirmar debe seguir habilitado. Repetir editando antes el monto a 450: debe quedar en 450.
   - (d) *"Un solo método" estando en Reservar:* con la seña de 300 y dos filas de pago (agregar una), tocar "Un solo método": queda una fila por el total completo (1000). Pasar a "Pagar" con la tecla `1`: queda 1000 (balanceada). Volver a "Reservar" con `3`: la fila pasa a la seña (300).
   - (b) *Lista de pagos vacía al entrar a Reservar:* poner "Pagar después" como modo (o "Pagar"), borrar la fila de pago, y cambiar a "Reservar" con el menú o la tecla `3`: la fila que aparece debe traer la seña (no el total completo). Repetir con la página recién cargada, abriendo el cobro rápido antes de que carguen los medios de pago, si se puede.

---

## Etapa 4: `NavBtn.group` y encabezados de grupo en el sidebar

**Estado:** hecha (2026-12-03, ef874374b)
**Depende de:** nada. (Sin consumidores todavía: nadie pasa `group`; la app queda igual.)
**Objetivo:** que `SectionSideNav` sepa dibujar encabezados de grupo y separadores, sin desplegables.

**Tareas**
- [x] 4.1 Leer `agent-os/refactor-log.md` (catálogo de `SectionSideNav`) y `features/global/constants/section-layout.constants.ts` (constantes de fila, fade y ancho mínimo que el encabezado debe reutilizar).
- [x] 4.2 `features/global/types/sidebar-nav.types.ts`: agregar `group?: string` a `NavBtn` con el comentario de la regla (se dibuja al cambiar; `''` = solo separador; `undefined` = sin grupos).
- [x] 4.3 Nuevo `features/global/components/section-side-nav/section-side-nav-group-heading.tsx` (componente chico): expandido, rótulo en `Text` global (tamaño `caption`/`xs`, tono apagado); con cadena vacía, solo una línea fina; colapsado, solo una línea fina. Sin CSS propio más allá de las constantes del layout; sin `<button>` ni elementos de estilo a mano.
- [x] 4.4 `features/global/components/section-side-nav/section-side-nav.tsx:66-72`: al recorrer `sectionItems`, comparar `item.group` con el de la fila anterior y renderizar el encabezado antes de la fila cuando cambia y no es `undefined`. El primer grupo no lleva línea arriba. La `key` de las filas no cambia.
- [x] 4.5 `features/global/types/section-side-nav.types.ts`: tipo de props del encabezado.
- [x] 4.6 `bunx tsc --noEmit`, `bun lint`.

**Criterio de terminado:** `ProfileSideNav` y `StoreSideNav` se ven idénticos a hoy (no pasan `group`); un `SectionSideNav` de prueba con grupos muestra encabezados, y en el riel muestra líneas.

**Tests de la etapa**
- Con `__tests__/helpers/render-with-intl.tsx`: encabezado visible en expandido; en riel (`collapsed`) sin texto y con separador; `group: ''` solo separador; sin `group` no hay encabezados; un filtro que quita la primera entrada de un grupo deja el encabezado en la siguiente; el primer grupo no tiene separador arriba.
- Siguen pasando: `__tests__/features/global/section-sidebar-collapse.test.tsx`, `__tests__/features/global/components/section-page-frame-and-header.test.tsx`, `__tests__/features/stores/store-floating-nav-config.test.tsx`.

**Prueba manual**
1. Mi tienda, Productos, Perfil: los sidebars se ven igual que antes, expandidos y colapsados.
2. (Se ve recién en la etapa 6.)

---

## Etapa 5: Tarjeta de Mercado Pago en Cobros

**Estado:** hecha (2026-12-03, 5918385c9)
**Depende de:** nada. (Va antes de la 6b.)
**Objetivo:** que la conexión con Mercado Pago viva en "Pagos/Cobros" y `mp-account` quede solo con saldo y pagos recientes.

**Tareas**
- [x] 5.1 `app/[locale]/(private)/stores/[subdomain]/settings/payments/page.tsx:39-58`: poner arriba, antes de `PaymentsPaymentSettingsSection`, `<Suspense fallback={<MercadoPagoConnectSkeleton />}><PaymentsMercadoPagoConnectSection storeId subdomain locale isOwner={accessContext.isOwner} /></Suspense>`. (Hoy esa página no tiene `isOwner` armado: usar `accessContext.isOwner`.) Para quien no es dueño, la sección ya devuelve el aviso "solo dueño".
- [x] 5.2 `.../settings/payments/mp-account/page.tsx:25-70`: sacar la tarjeta de conexión (`:46-53`) y el `getStoreMpConnectionData` que ya se calcula se sigue usando para `isConnected`. Agregar arriba un `Button asChild variant="link"` con `Link` "Volver a Cobros" (`/${locale}/stores/${subdomain}/settings/payments`). Si no está conectado: `BaseSurface variant="warning"` con el texto y un enlace a Cobros (en lugar del saldo y los pagos).
- [x] 5.3 `features/stores/components/create-branch-form/payment-method-config-dialog.tsx:161`: el enlace "Conectar" va a `.../settings/payments`.
- [x] 5.4 Verificar sin cambiar (solo leer): `mercadopago-connect-card.tsx:173` ("Ver cuenta" → `mp-account`, sigue válido), `mp-reauth-alert-banner.tsx:37`, `notify-mp-needs-reauth.service.ts:11`, `app/api/marketplace/mercadopago/callback/route.ts:27` y `operations/(home)/page.tsx:56-59`: todos ya apuntan a `payments` (donde ahora está la tarjeta) o a `mp-account` solo cuando hay conexión.
- [x] 5.5 `messages` es/en: `store.marketplace.accountDashboard.backToPayments`, `notConnected`, `goToPayments`.
- [x] 5.6 `bunx tsc --noEmit`, `bun lint`.

**Criterio de terminado:** Pagos muestra la tarjeta de MP arriba; `mp-account` no repite la tarjeta; el aviso del OAuth (`?mp_connected=1`) aparece en Pagos; el enlace del diálogo de medios de pago llega a la tarjeta.

**Tests de la etapa**
- `mp-account/page`: conectado muestra saldo y pagos recientes y el enlace "Volver a Cobros"; no conectado muestra el aviso con enlace; un no dueño recibe `StoreAccessDenied`; no monta `PaymentsMercadoPagoConnectSection`.
- `payments/page`: monta la tarjeta de MP (con `isOwner` verdadero y falso).
- Siguen pasando: `__tests__/features/marketplace/components/mp-account-dashboard.test.tsx`.

**Prueba manual** (cuenta de prueba de Mercado Pago)
1. Configuración → Pagos: arriba aparece la tarjeta de Mercado Pago. Conectar: vuelve a Pagos con el aviso "Conectado".
2. "Ver cuenta" abre `mp-account` con saldo y pagos recientes, **sin** la tarjeta; "Volver a Cobros" regresa.
3. Desconectar y abrir `mp-account` a mano: aviso con enlace a Pagos.
4. Con un empleado con permiso de configuración: en Pagos ve el aviso "solo dueño" en lugar de la conexión.
5. Crear/editar una sucursal, elegir Mercado Pago sin conexión: el enlace del aviso lleva a Pagos.

---

## Etapa 6a: Ruta `shipping` y redirección de `/settings`

**Estado:** hecha (2026-12-03, e2e6beadd)
**Depende de:** nada (se puede hacer antes que 5). **Aviso a Arturo.**
**Objetivo:** que existan la pantalla "Envíos y límites" (por URL) y la redirección de `/settings`, sin sacar nada de Cobros todavía. La app anda: durante esta etapa envío y mínimos/impuesto viven en las dos pantallas y guardan los mismos datos.

**Tareas**
- [x] 6a.1 `features/stores/constants/routes.ts:4-12`: `SHIPPING: 'shipping'` en `STORE_SETTINGS_SECTIONS`. **No** se crea `STORE_SETTINGS_SHORTCUTS` ni otro objeto (spec D7).
- [x] 6a.2 `features/stores/providers/payments-accordion-provider.tsx:8-13`: prop `initialSection?: PaymentsAccordionSection` (por defecto `"payment"`).
- [x] 6a.3 Nuevo `app/[locale]/(private)/stores/[subdomain]/settings/page.tsx`: `redirect(\`/${locale}/stores/${subdomain}/settings/general\`)` (patrón de `stores/[subdomain]/page.tsx:24-28`).
- [x] 6a.4 Nuevo `.../settings/shipping/page.tsx`: mismo chequeo que `payments/page.tsx:25-35` (`requireAuth`, `getStoreAccessContextData`, `notFound`, `StoreAccessDenied` sin `can_manage_store`), `generateMetadata` con `store.settings.shipping`, y dentro de `PaymentsAccordionProvider initialSection="shipping"`: `PaymentsShippingSettingsSection` y `PaymentsMinimumsTaxesSection` con sus skeletons. `payments/page.tsx` **no se toca** en esta etapa.
- [x] 6a.5 `messages` es/en: `store.settings.shipping.title` ("Envíos y límites" / "Shipping and limits") y `description`.
- [x] 6a.6 `bunx tsc --noEmit`, `bun lint`.

**Criterio de terminado:** `/settings` va a General; `/settings/shipping` muestra las dos tarjetas y guardan; Cobros sigue igual que antes.

**Tests de la etapa**
- `settings/page` redirige a `settings/general`; `settings/shipping` da `StoreAccessDenied` sin permiso y monta las dos tarjetas con permiso, dentro del proveedor con `initialSection="shipping"`; el proveedor sin `initialSection` abre `"payment"`.
- Siguen pasando: los tests de las tarjetas de Pagos que existan, `payments/page` (sigue con envío y mínimos).

**Prueba manual**
1. Escribir a mano `/es/stores/<tienda>/settings`: va a General.
2. Escribir `.../settings/shipping`: se ve envío fijo, envío gratis, mínimo, máximo e impuesto, y guardan. Con un empleado sin permiso de configuración: acceso denegado.
3. Configuración → Pagos: sigue con todo (todavía no se saca nada).

---

## Etapa 6b: Mapa nuevo del sidebar, nombres, atajos y recorte de Cobros

**Estado:** hecha (2026-12-03, 4bc38485f)
**Depende de:** 4, 5 y 6a. **Aviso previo a Arturo** (atajos R-32, menú R-33).
**Objetivo:** el sidebar de Configuración con los tres grupos, los nombres y atajos nuevos en **todas** las copias, y "Envíos y límites" fuera de Cobros.

Las copias del menú y las derivadas cambian en esta etapa (si no, atajos y nombres quedan desfasados): unos 13 archivos de código más `messages`. El corte permitido, si hiciera falta, es sacar 6b.8 y 6b.9 (títulos y guía), nunca el menú.

**Tareas**
- [x] 6b.1 `features/stores/types/sidebar.types.ts:38-45`: `SubNavLabels` sin `mpAccount`, con `shipping`, `groupStore`, `groupSales`, `groupNotices`.
- [x] 6b.2 `features/stores/constants/store-admin-sidebar.constants.tsx:272-282`: reescribir el caso `settings` con el mapa de la sección 6.1 del spec (orden, `group`, íconos, atajos a mano); Cobros `active` con `subsegment === PAYMENTS` (también en `mp-account`); sacar la entrada de Cuenta MP y el import de `SiMercadopago` si queda sin uso.
- [x] 6b.3 `features/stores/components/store-side-nav.tsx:28-53`, `store-floating-nav-registrar.tsx:39-64` y `store-admin-sidebar.tsx:147-166`: actualizar los objetos de etiquetas (sale `mpAccount`; entran `shipping` y los tres rótulos). `store-admin-sidebar.tsx` está sin uso (comentado en `layout.tsx`): solo que compile.
- [x] 6b.4 `features/stores/utils/store-section-nav.ts:119-122` y `features/stores/constants/floating-nav-store.config.tsx:127-134`: **no cambian**; confirmar con tests que el filtro de "Zona de peligro" sigue funcionando y que la barra móvil no copia `group`.
- [x] 6b.5 `features/stores/components/store-keyboard-shortcuts-provider.tsx:72-122`: quitar el `useHotkeys('k')`; agregar `useHotkeys('e')` para Configuración (`activeTab === 1`, a `settings/shipping`), con la misma forma que las otras letras (a mano); actualizar los comentarios del encabezado (`:26`) y de `:72`.
- [x] 6b.6 `features/global/constants/keyboard-shortcuts.ts:141-148` (barra de abajo: `['G','V','L','C','E','O','Q','Z']`, mismo orden que el sidebar) y `:637-685` (lista de ayuda: sale `K`, entra `E` con `descriptionKey: 'shortcuts.store.settingsShipping'`, **y se reordena también a `G, V, L, C, E, O, Q, Z`**: hoy el orden es `G, C, K, O, Q, V, L, Z` y el test de coincidencia compara el orden), **a mano, sin importar nada de `features/stores`**. La entrada de `K` usa `descriptionKey: 'shortcuts.store.settingsMpAccount'` (`:652`): al sacarla, **se borra también la clave `shortcuts.store.settingsMpAccount`** de `messages` (es `:8078`, en `:8074`; ver 6b.10) y el texto de `E` lo da `shortcuts.store.settingsShipping`.
- [x] 6b.7 `.../settings/payments/page.tsx`: sacar envío y mínimos/impuesto (quedan MP, medios de pago y plazos de reserva). El acordeón de esa página sigue abriendo `"payment"`.
- [x] 6b.8 `features/stores/constants/store-page-header.constants.ts:30-41`: agregar `shipping` y `legal` (hoy faltan); títulos con los nombres nuevos (`store.storePageHeader.*`); revisar `features/stores/hooks/use-store-page-header-data.ts:91-103` por si necesita las dos secciones nuevas.
- [x] 6b.9 `features/guide/constants/guide-content.ts:192-193`: "Andá a Configuración → Cobros → MercadoPago…" y la etiqueta del enlace ("Ir a Cobros").
- [x] 6b.10 `messages` es/en (junto a la clave hermana de cada una, spec 6.2):
  - `store.sidebar`: `payments` → "Cobros"/"Payments", `pos` → "Punto de venta"/"Point of sale", `legal` → "Legales"/"Legal", `danger` → "Zona de peligro"/"Danger zone"; nuevas `shipping`, `groupStore`, `groupSales`, `groupNotices`; sale `mpAccount`;
  - `store.storePageHeader.settingsPayments|settingsPos|settingsShipping|settingsLegal`;
  - `shortcuts.store.settings*` (`es.json:8076-8084`, `en.json:8072-8080`);
  - `store.settings.payments.title|description` ("Cobros");
  - **limpieza de "Caja / POS"** (`es.json` / `en.json`): `store.settings.pos.title` (`:2953` / `:2944`) y `store.cashRegisters.list.mode.configuredIn` (`:2629` / `:2625`: "…Configuración › Punto de venta…" / "…Settings › Point of sale…"), además de `store.sidebar.pos` y `store.storePageHeader.settingsPos`. **No** tocar `store.analytics.channels.POS` (es el canal de venta en analíticas).
  Después, `Grep` de las claves viejas por ruta completa y borrar las que queden sin uso: `store.sidebar.mpAccount`, `store.storePageHeader.settingsMpAccount` (`es.json:2773`, `en.json:2764`) y **`shortcuts.store.settingsMpAccount`** (`es.json:8078`, `en.json:8074`; solo la usa `keyboard-shortcuts.ts:652`, que 6b.6 reescribe).
- [x] 6b.11 Revisar los enlaces de entrada a Configuración, que apuntan a `settings/general` y no cambian: `store-top-nav.tsx:65`, `store-side-nav.tsx:102`, `employee-store-home.tsx:91`, `store-card.tsx:122,324`, `store-header-toolbar.tsx:242,296` (todos pasan por `getStoreSettingsPath` o por `GENERAL`). Solo verificar.
- [x] 6b.12 `bunx tsc --noEmit`, `bun lint`.

**Criterio de terminado:** el sidebar de Configuración muestra Tienda (General, Apariencia, Legales), Ventas (Cobros, Envíos y límites, Punto de venta), Avisos (Alertas) y, separada, Zona de peligro (solo dueño); los atajos G, V, L, C, E, O, Q, Z funcionan solo dentro de Configuración; `K` ya no hace nada; la barra móvil lista lo mismo sin encabezados; Cobros ya no tiene envío ni mínimos; las migas de pan y la ayuda de atajos dicen lo mismo que el menú; no queda "Caja / POS" en pantalla.

**Tests de la etapa**
- Nuevo `__tests__/features/stores/store-settings-subnav.test.tsx`: `getSubNavButtons(…, 'settings', …)` devuelve el orden y los `group` del spec; atajos únicos y todos presentes; Cobros activo con `subsubsegment === 'mp-account'`; no aparece `mpAccount`.
- **Test de coincidencia** contra una **lista fija escrita en el test** (`['G','V','L','C','E','O','Q','Z']`): los atajos de `getSubNavButtons`, los de `storeSettingsShortcuts` (barra) y los de la lista de ayuda con `conditionText: 'conditions.tabSettings'` son esos, en ese orden. En la lista de ayuda se comparan **solo las entradas de una letra** (filtrar con `/^[A-Z]$/`): con ese mismo `conditionText` también están `Ctrl+S` y `settingsSave` (`keyboard-shortcuts.ts:686-691`), que no entran en la comparación.
- Barra móvil (`store-floating-nav-config.test.tsx`): el panel de Configuración sigue el orden nuevo, no trae `group`, y un empleado con `can_manage_store` no ve "danger".
- Atajos: con un montaje del proveedor como en `store-keyboard-shortcuts-ctrl-s.test.ts`, `E` en Configuración navega a `settings/shipping` y en Productos sigue yendo a vencimientos.
- `payments/page` ya no monta envío ni mínimos. Claves: ya no dice "Caja / POS" en `store.sidebar.pos`, `store.storePageHeader.settingsPos`, `store.settings.pos.title` ni `store.cashRegisters.list.mode.configuredIn` (es y en).
- Siguen pasando: `resolve-shortcuts.test.ts`, `store-keyboard-shortcuts-ctrl-s.test.ts`, `sidebar-products-subnav.test.tsx`, `cash-registers-menu-visibility.test.tsx`, `cash-registers-screen.test.tsx`, `legal-settings-page.test.tsx` (se verifica; se actualiza solo lo que falle de verdad).

**Prueba manual**
1. Entrar a Configuración desde la barra superior, desde la lista de tiendas y desde el ícono de ajustes del encabezado: cae en General.
2. Ver el sidebar expandido: encabezados "Tienda", "Ventas", "Avisos" y Zona de peligro separada, con los nombres nuevos. Colapsarlo: solo íconos con líneas finas entre grupos. Con el cursor sobre un ícono sale el nombre.
3. Probar cada atajo (G, V, L, C, E, O, Q, Z) estando en Configuración; probar `K` (nada) y `E` en Productos (vencimientos).
4. Abrir la ayuda de atajos (la tecla `H` o el botón de la barra de abajo) y comprobar que lista los mismos atajos.
5. Cobros: ya no tiene envío ni mínimos. Envíos y límites: tiene envío fijo, envío gratis, mínimo, máximo e impuesto, y guardan.
6. `.../settings/payments/mp-account` sigue abriendo (dueño) y el menú marca "Cobros".
7. Pantalla angosta (móvil): el menú de Configuración muestra el mismo orden, sin encabezados.
8. Con un empleado con permiso de configuración: no ve Zona de peligro.
9. Migas de pan y títulos de cada pantalla con el nombre nuevo (Cobros, Envíos y límites, Punto de venta, Legales). La pantalla de cajas dice "Configuración › Punto de venta".

---

## Etapa 7: Editar nombre y descripción de la tienda

**Estado:** hecha (2026-12-03, 1da367d28)
**Depende de:** 2 (comparte archivos de General: `general-settings-skeleton.tsx` y `messages`). Puede ir antes si se resuelven los conflictos. **Aviso previo obligatorio a Arturo: permisos de empleados (zona compartida).** Es la primera acción de ajustes de tienda que admite a un empleado con `can_manage_store`; las otras 11 siguen solo-dueño y ese desfasaje queda anotado como pendiente (spec D13).
**Objetivo:** una tarjeta en "General" para cambiar el nombre y la descripción (el subdominio no se edita), con permiso `can_manage_store` (dueño o empleado con ese permiso).

**Tareas**
- [x] 7.1 Nuevo `features/stores/schemas/update-store-basic-info.schema.ts` (spec 4.3: `storeId`, `name`, `description`, reutilizando `storeBasicInfoSchema.fields`); tipo inferido.
- [x] 7.2 Nuevo `features/stores/data/update-store-basic-info.data.ts`: `updateMany` con `where: { id, deletedAt: null }`; si `count === 0` lanza `STORE_ERROR_MESSAGES.CLOSED`; exportar en `features/stores/data/index.ts`.
- [x] 7.3 Nuevo `features/stores/actions/update-store-basic-info.action.ts` con `actionWrapper`: validar con Yup (`stripUnknown`), `requireAuth`, `requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_store')`, comparar con el valor actual (si no cambió, devolver éxito sin escribir), descripción vacía → `null`, escribir, `fireLog` con `STORE_UPDATED` y `metadata.changed`, `revalidatePath` de `STORES_REVALIDATE_PATH` (`'layout'`), `STORES_REVALIDATE_DASHBOARD_PATH` y `/s/${subdomain}` (`'layout'`).
- [x] 7.4 `features/stores/constants/messages.ts`: `STORE_SUCCESS_MESSAGES.BASIC_INFO_UPDATED = 'success.store.basicInfoUpdated'` y su texto en `messages` es/en.
- [x] 7.5 `features/stores/data/get-store-general-settings.data.ts` y `features/stores/types/general-settings.types.ts`: sumar `name` y `description` al `select` (se mantienen `isEnabled` y `storefrontEnabled`). Tipos nuevos: `StoreGeneralSettingsData = GeneralSettingsFormState & { name: string; description: string | null }` (lo que devuelve el `data`) y `StoreBasicInfoFormState = { name; description }` (para la tarjeta); `GeneralSettingsFormState` (los dos interruptores) **no cambia**. El fetcher (7.7) pasa a `GeneralSettingsContent` solo `{ isEnabled, storefrontEnabled }` y a la tarjeta nueva solo `{ name, description }`, para que `handleToggle` nunca mande `name` ni `description` a la acción de interruptores.
- [x] 7.6 Nuevo `features/stores/components/settings/general/store-basic-info-card.tsx` (cliente): `BaseCard` + `InputField` para el nombre y `InputField as="textarea"` para la descripción (patrón de `create-store-form/steps/store-basic-info-step.tsx`), botón guardar solo si hay cambios con `data-settings-save`, `toast` de éxito y error, errores de validación con las claves existentes `validation.store.*`.
- [x] 7.7 `features/stores/components/settings/general/general-settings-fetcher.tsx` (desarma `StoreGeneralSettingsData`: a cada componente solo lo suyo; agrega la tarjeta arriba de "Acceso a la tienda") y `general-settings-skeleton.tsx` (esqueleto de la tarjeta nueva).
- [x] 7.8 `messages` es/en: `store.settings.general.basicInfo.*` (título, bajada, etiquetas, contador de caracteres si se usa, `save`, `saveSuccess`, `saveError`).
- [x] 7.9 `bunx tsc --noEmit`, `bun lint`.

**Criterio de terminado:** el dueño y un empleado con `can_manage_store` cambian nombre y descripción; el encabezado, la lista de tiendas y la tienda pública muestran el valor nuevo después de guardar; el subdominio no se puede editar.

**Tests de la etapa**
- Esquema: recorta espacios, rechaza nombre vacío y de más de 100, descripción de más de 500; una descripción vacía no falla.
- Acción: sin sesión; extraño → `NOT_FOUND`; empleado sin permiso → `NO_PERMISSION`; empleado con `can_manage_store` → guarda; tienda cerrada → `CLOSED`; sin cambios no escribe; registra `STORE_UPDATED` con los campos cambiados; revalida las tres rutas; ignora un `subdomain` enviado.
- Fetcher/contenido: `GeneralSettingsContent` recibe solo `{ isEnabled, storefrontEnabled }` y la acción de interruptores se llama sin `name` ni `description`.
- Componente (con `render-with-intl`): el botón aparece solo con cambios; muestra el error del servidor; deshabilitado mientras guarda.
- Opcional: `update-store-basic-info.dbtest.ts` (un `updateMany` contra una tienda cerrada no la modifica). Si se escribe, correrlo solo con `TEST_DATABASE_URL`.
- Siguen pasando: `__tests__/features/stores/` (listar antes el filtro).

**Prueba manual**
1. General: cambiar el nombre y la descripción; guardar; el encabezado de la tienda los muestra sin recargar; la lista "Tus tiendas" y la tienda pública también (recargando).
2. Borrar la descripción: el encabezado vuelve a decir "Sin descripción".
3. Nombre vacío o de 101 caracteres: no guarda y marca el error.
4. Con un empleado con `can_manage_store`: puede guardar. Sin ese permiso: ni ve la pantalla.
5. `Ctrl+S` con el botón visible guarda.

---

## Etapa 8: Textos a mano a `messages`

**Estado:** hecha (2026-12-03, 15e7c6689)
**Depende de:** nada. **Aviso a Arturo** (zona Navi/WhatsApp).
**Objetivo:** que Apariencia y la tarjeta de WhatsApp muestren textos de `messages` (es y en). Legales ya los usa y quedó fuera de esta etapa por decisión del usuario.

**Tareas**
- [x] 8.1 `features/stores/components/settings/appearance/appearance-page-content.tsx:58,74,83`: "Nuevo tema", "Escritorio", "Móvil" → `t(...)` (namespace `store.settings.appearance`, que ya existe).
- [x] 8.2 `features/stores/components/settings/appearance/store-themes-manager.tsx:70,77,96,100,111,121,132`: los toasts y "Temas guardados" → `useTranslations` (ya lo importa). Revisar a ojo `store-theme-card.tsx`, `store-theme-editor-dialog.tsx` y `store-theme-empty-state.tsx` (usan `useTranslations`; confirmar que no queda ningún literal en JSX, `aria-label`, `placeholder` ni toast).
- [x] 8.3 `app/.../settings/appearance/page.tsx:14-17`: `metadata` fijo → `generateMetadata` con `getTranslations` (como `legal/page.tsx:16-19`).
- [x] 8.4 `features/whatsapp-bot/components/whatsapp-connect-card.tsx:57-110`: título, bajada, "Link directo", "Copiar link", "¡Copiado!", el `aria-label` del botón y del QR (con `{subdomain}`) y el contador (`{count}` con plural ICU: "1 mensaje restante este mes" / "{n} mensajes restantes este mes") → `useTranslations`. Namespace nuevo `store.settings.general.whatsapp`.
- [x] 8.5 `messages` es/en, junto a la clave hermana más cercana, con el mismo contenido en español y su traducción al inglés.
- [x] 8.6 `Grep` en `features/stores/components/settings/` de literales en español restantes (patrón en el spec 2.5) y anotar en el informe lo que se encuentre sin arreglarlo si no es de esta lista.
- [x] 8.7 `bunx tsc --noEmit`, `bun lint`.

**Criterio de terminado:** cambiar el idioma a inglés muestra Apariencia y la tarjeta de WhatsApp en inglés; en español se ven exactamente los textos de antes.

**Tests de la etapa**
- `whatsapp-connect-card.test.tsx` con `render-with-intl` (es y en): título, plural del contador (0, 1, 2), copiado, `aria-label`. (Sin la variable `NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER` la tarjeta no se muestra: el test la define.)
- Apariencia: `AppearancePageContent` con `render-with-intl` muestra los botones con los textos de `messages`.
- Siguen pasando: `__tests__/features/whatsapp-bot/components/whatsapp-connect-card-skeleton.test.tsx`.

**Prueba manual**
1. Apariencia en español: "Nuevo tema", "Escritorio", "Móvil" y los avisos al activar, duplicar y borrar un tema (los mismos textos de antes).
2. Cambiar el idioma a inglés (Perfil): lo mismo en inglés.
3. General: la tarjeta de WhatsApp (si hay número configurado) en los dos idiomas; "Copiar link" copia y muestra "¡Copiado!".

---

## Etapa 9: Documentación y cierre

**Estado:** hecha (2026-12-03, cb9bb4979)
**Depende de:** las etapas que se hayan hecho.
**Objetivo:** dejar la documentación al día y revisar lo que quedó sin uso.

**Tareas**
- [x] 9.1 `agent-os/refactor-log.md`: una fila en el historial (qué cambió: `NavBtn.group` y `SectionSideNavGroupHeading`), actualizar la entrada del catálogo de `SectionSideNav` con la opción `group`, y anotar en "Lo que viene" la columna sin uso `default_fulfillment_type`, los nombres de código desfasados (`isEnabled`, `STORE_ERROR_MESSAGES.DISABLED`) y el desfasaje de permisos de ajustes (spec D13).
- [x] 9.2 `Grep` en `docs/` y `agent-os/` de "Tienda habilitada", "Cuenta MP", "Caja / POS" y "Pagos" como nombre de pantalla de Configuración, y corregir lo vigente (sin reescribir historiales, por ejemplo `refactor-log.md:233`). `docs/store-delete.md`, `store-create.md` e `inventory-store-close.md` **no cambian**: `isEnabled` se conserva y el cierre sigue escribiéndolo. **Anotar sin tocar** `store.disabledScreen` (`es.json:1759-1763`, "Esta tienda está deshabilitada") y `features/stores/components/store-disabled-screen.tsx`: código y texto muertos con el nombre viejo (el componente no tiene importadores; verificar con `Grep` otra vez y dejarlo en "Lo que viene" del refactor-log).
- [x] 9.3 `Grep` por ruta completa de claves de `messages` sin uso que dejó esta obra (`mpAccount`, textos de Pagos que se mudaron, las rutas viejas de la etapa 2) y borrar solo las que tengan cero usos. No tocar `storefront.checkout.branch.disabledTooltip`, `errors.cashRegisters.disabled` ni `shortcuts.hintModes.disabled`. **Tampoco `store.disabledScreen`**: sin usos porque su componente está muerto, pero borrarlo es parte de otra pasada junto con `store-disabled-screen.tsx` y `StoreAdminSidebar` (spec, "Pendiente anotado"); solo se anota.
- [x] 9.4 Anotar en `spec.md` ("Pendiente anotado") lo que haya cambiado. Ya anotados desde la revisión 2: la pausa que puede soltar una pestaña vieja (la acción de interruptores manda los dos valores; pasada futura: solo el campo que cambió) y el código muerto `store-disabled-screen.tsx` / `store.disabledScreen`.
- [x] 9.5 (hecho por el coordinador el 2026-12-03: 677 archivos sin los 53 de integración, 662 pasan; los 15 que fallan: 13 ya fallaban en el commit base f1ca8c38f y 2 son timeouts bajo carga que pasan solos; tsc sin errores; bun lint no se corrió) Suite completa: `bun run test`, `bunx tsc --noEmit`, `bun lint`. **Cuidado (corregido el 2026-12-03):** el plan decía "no toca la base", y es falso: `scripts/run-unit-tests.ts` incluye los `*.integration.test.ts` y `*.pos-integration.test.ts`, que escriben en la base real. No correr `bun run test` sin lista; correr archivo por archivo con `bun test <archivo>`, sin ninguno con "integration" en el nombre.

**Criterio de terminado:** documentación al día; suite sin fallos nuevos.

**Tests de la etapa:** ninguno nuevo; correr la suite completa.

**Prueba manual:** recorrer Configuración de punta a punta una vez (todas las pantallas, todos los atajos, expandido y colapsado, escritorio y móvil, español e inglés).

---

## Estimación

| Etapa | Estimación | Notas |
|---|---|---|
| 1. Código muerto | 0,3 día | Mecánica |
| 2. Renombrar "Pausar operaciones del equipo" | 0,4 día | Textos, dos componentes y el interruptor invertido con su test; sin servidor |
| 3. Seña por defecto | 1,5 día | La parte difícil es el ida y vuelta entre modos, más los casos A y B (`pos-page-content.tsx` y la marca `pendingEntry`), el recargo y el remonte tras un rechazo (`pos-checkout-form-content.tsx`, tests de remonte) |
| 4. `NavBtn.group` | 0,5 día | |
| 5. MP en Cobros | 0,5 día | |
| 6a. Ruta `shipping` y redirección | 0,4 día | Cuatro archivos de código y `messages` |
| 6b. Mapa del sidebar, nombres, atajos, recorte de Cobros | 0,9 día | Unos 13 archivos, casi todos de una o dos líneas; las copias del menú tienen que cambiar juntas |
| 7. Nombre y descripción | 0,8 día | |
| 8. Textos a mano (Apariencia y WhatsApp) | 0,4 día | Legales ya no entra |
| 9. Documentación | 0,2 día | |
| **Total** | **~5,9 días** de trabajo | Más revisión de código, tests y prueba manual por etapa |

Supuestos: no hay preguntas abiertas para el usuario; la seña entra por el camino chico (si hay que ir al plan B, la etapa 3 baja a 0,3 día); la etapa 3 sube de 1,2 a 1,5 días por la revisión 2; no hay conflictos de merge fuertes en `messages/*.json` (se mergea etapa por etapa, el mismo día); 4 días productivos por semana, es decir 1,5 a 2 semanas calendario; las pruebas manuales las hace el usuario en una pasada por etapa. Mínimo para el lanzamiento público (~14/12): etapa 3 y, por barata, la 2. Si hay una semana más: 4, 5, 6a y 6b. Después: 1, 7, 8 y 9. Los avisos a Arturo (permisos de empleados en la etapa 7, atajos y menú en la 6b) hay que darlos antes de empezar cada una.
