# Revisión del plan, vuelta 2: reorganizar la configuración de la tienda

Revisado: `spec.md` y `tasks.md` (con la sección "Cambios por revisión 1") contra `planning/requirements.md`, `reviews/plan-review-1.md` y el código de la rama `perf/pos-new-sale-fast-load`.

## 1. Resultado

**BLOQUEADO** por un hallazgo importante (el 1, un camino de escritura de las filas de pago de la seña que el plan no cubre). Los otros seis son menores. Los 9 hallazgos de la vuelta 1 quedaron resueltos, salvo un detalle chico del 5 (hallazgo 3 de esta vuelta). No hay contradicciones con el usuario ni hallazgos bloqueantes duros.

## 2. Verificación de los 9 hallazgos de la vuelta 1

| # | Hallazgo anterior | Estado | Dónde |
|---|---|---|---|
| 1 | D1 sobre premisa falsa (`isEnabled`) | Resuelto: el usuario decidió conservarlo y renombrarlo. Verifiqué que los lectores son los de la tabla 2.2 (`require-store-access.service.ts:121`, `store-card.tsx:195,287`, `store-header-visual.tsx:155`) y que no hay otro. La polaridad quedó decidida (D1) y con test | spec 2.2, 4.1, D1; tasks etapa 2 |
| 2 | Seña vs `handleCheckout` y lista vacía | Resuelto en el diseño (casos A y B), con huecos nuevos: ver hallazgos 1 y 2 de esta vuelta | spec 4.4, D14; tasks 3.1, 3.4b |
| 3 | Zonas ajenas incompletas | Resuelto: la tabla 11 está por etapa, con negrita y avisos. Cotejé etapas 1 a 8 contra la lista de archivos de la sección 5: coincide | spec 11; tasks encabezado |
| 4 | Choque con el POS | Resuelto: ya no hay choque por "deshabilitada" (el bloqueo se conserva) y quedó el orden por archivos compartidos | tasks encabezado; spec 11 |
| 5 | Atajos: objeto nuevo | Resuelto (D7: sin objeto, test contra lista fija). Queda una ambigüedad: hallazgo 3 de esta vuelta | spec 6.1; tasks 6b.6 |
| 6 | Etapa 6 ancha | Resuelto: 6a y 6b, ambas dejan la app andando | tasks 6a, 6b |
| 7 | Nombres viejos "Caja / POS" | Resuelto: verifiqué `es.json:2629,2953,2645,2774` (y los pares en `en.json`) | spec 6.2; tasks 6b.10 |
| 8 | Claves de insignia por ruta completa | Resuelto: spec 2.2 lista las rutas y las que no se tocan. Verifiqué `es.json:1756-1757`, `:2729`, `:7507` | spec 2.2; tasks 2.5 |
| 9 | Bloque comentado de `store-card.tsx` | Resuelto: solo `:195` y `:287`. Verifiqué que `:205-234` es un comentario | spec 2.2; tasks 2.3 |

## 3. Tabla de cobertura (requisito, spec, etapa)

| # | Requisito | Spec | Etapa | Estado |
|---|---|---|---|---|
| 1 | Borrar código muerto | 2.5 | 1 | Cubierto |
| 2 | Conservar `isEnabled` y renombrarlo (insignias, mensaje), sin migraciones | 2.2, 4.1, 6.2, D1, D2 | 2 | Cubierto; polaridad invertida decidida. Ver hallazgos 6 y 7 |
| 3 | Seña por defecto al POS (o plan B) | 2.4, 4.4, D4-D6, D14 | 3 | Cubierto; ver hallazgos 1, 2, 7 |
| 4 | `NavBtn.group`, encabezado, riel, barra móvil lo ignora | 6.1, D3 | 4 | Cubierto |
| 5 | Orden, nombres y atajos en las copias; `SHIPPING`; fuente única | 2.1, 6.1, D7 | 6a, 6b | Cubierto; ver hallazgo 3 |
| 6 | Página `shipping` con permisos | 2.3, 6.2 | 6a | Cubierto |
| 7 | Tarjeta MP en Cobros; `mp-account` solo saldo y pagos, con acceso a Cobros | 2.3, 6.2, D8 | 5 | Cubierto |
| 8 | `settings/page.tsx` con redirección | 2.3 | 6a | Cubierto |
| 9 | Nombre y descripción en General (`actionWrapper`, Yup, revalidación) | 4.3, D12, D13 | 7 | Cubierto; ver hallazgo 4 |
| 10 | Textos a mano a `messages` (Apariencia, WhatsApp; Legales ya está) | 2.5, D11 | 8 | Cubierto |
| 11 | Enlaces a pantallas movidas | 2.3 | 5 (5.3, 5.4), 6b (6b.9, 6b.11) | Cubierto. Verifiqué con `Grep` todos los `settings/payments`: callback, banner, mail, home de operaciones, tarjeta, diálogo, guía |
| 12 | Tests | 9 | 2 a 8 | Cubierto |
| 13 | Documentación | 5 | 9 | Cubierto |
| Decisión | Sin migraciones ni cambios de Prisma | 3, 12 | todas | Cumplido: ninguna tarea toca `schema.prisma` |
| Decisión | Alertas y 🚧 del POS sin cambios | 12 | n/a | Cumplido |
| Decisión | Mapa del sidebar, `/settings` redirige, Cuenta MP fuera del sidebar | 6.1 | 6a, 6b | Cumplido, igual a la tabla de requisitos |

No hay contradicciones con decisiones del usuario. La inversión de polaridad la dejaba abierta el requisito ("el plan debe decidir"), así que no reinterpreta nada.

## 4. Hallazgos

### 1. importante: la seña tiene otros escritores de las filas de pago que el plan no analiza

- `features/sales/components/checkout-form/pos-checkout-form-content.tsx:405-419` (y `:521-548`), `features/sales/components/checkout-form/item-suffixes/payment-item.tsx:131-136,243-247`; spec 2.4 y 4.4; tasks 3.1 a 3.4b.
- El spec enumera como escritores de `payments` a `handleCheckout`, el auto-init de `checkout-single-step.tsx:328-333` y el hook nuevo. En el código hay dos caminos más.
- (a) **Resincronizado tras un rechazo del servidor** (`pos-checkout-form-content.tsx:409-418`). Si el servidor devuelve `PRICES_CHANGED` o `PROMO_ENDED`, el código hace `setShowConfirm(false)`, espera `pricing.refresh()` y escribe `resyncSinglePaymentRow(values.payments, ...)`. Ese `values.payments` es el que quedó capturado al confirmar: es viejo. `CheckoutSingleStep` está desmontado mientras se muestra la confirmación (`:521` es un ternario), así que al volver se **remonta** y el hook arranca de cero. Orden probable: el hook adopta la seña vieja, el total nuevo llega y el hook propone la seña nueva; después la continuación del `await` escribe las filas viejas (la fila de seña no coincide con el total viejo, así que `resyncSinglePaymentRow` las devuelve tal cual). Como el total ya no cambia, el hook no vuelve a proponer y queda la seña vieja sobre un total nuevo. El monto es válido para el servidor, así que nadie lo frena. Spec 4.4 y la sección 8 no lo mencionan, ni hay test.
- (b) `payment-item.tsx:134-136` (elegir un método cuando hay varias filas) y `:243-247` ("Un solo método") reemplazan las filas por una fila por el **total completo** estando en `RESERVED`. Es una acción explícita del cajero y no hay que pelearla, pero hay que dejar escrito que el hook no la re-propone (solo actúa cuando cambian el modo, el total o la marca `pendingEntry`) y que volver a "Pagar" la deja como está.
- Propone:
  - Agregar (a) y (b) a 4.4 y a la sección 8 del spec.
  - Para (a): que `pos-checkout-form-content.tsx:416-418` use las filas vigentes en lugar de las capturadas, o que `resyncOpeningPaymentRow` también se use ahí con el modo vigente. Si se prefiere no tocar ese archivo, que el hook también re-proponga cuando el total cambia y la fila "es una seña vieja" (la que adoptó como última propuesta), sin depender del orden de las escrituras.
  - Sumar tests: remonte en `RESERVED` con seña, y total que cambia después del remonte.
  - Listar `pos-checkout-form-content.tsx` en la tabla de la etapa 3 si se toca (zona de Horacio).

### 2. menor: la fila de apertura no lleva recargo y las filas del hook sí

- spec 4.4 (casos A y B), tasks 3.1; `pos-page-content.tsx:276` (`amount: total.toFixed(2)`), `use-surcharged-payment-rows.ts:67-74`.
- La fila que arma `handleCheckout` vale el total plano. La fila automática de `checkout-single-step.tsx:328-333` y `singlePaymentRow` valen `total + recargo del método`. El spec compara contra "el total completo" (caso B) y contra `depositAmount(total, %)` (primera corrida, caso A) sin decir con o sin recargo. Con un método con recargo (por ejemplo `existingMethod` o `activeMethods[0]`), la fila de apertura no es igual a lo que el hook espera: no se adopta, no se re-propone y no se restaura al volver a "Pagar". No rompe nada (cae al comportamiento de hoy), pero el caso B y el 3.1 quedan ambiguos.
- Propone: en 3.1, definir que "igual al total completo" y "igual a la seña" se comparan con tolerancia de 0,005 contra el monto con y sin recargo del método de la fila, y agregar un test con recargo para la primera corrida y para el caso B.

### 3. menor: la lista de ayuda de atajos no se reordena en las tareas, y el test lo exige

- tasks 6b.6 y test de coincidencia; `features/global/constants/keyboard-shortcuts.ts:637-685` (orden hoy: `G, C, K, O, Q, V, L, Z`).
- 6b.6 dice que la barra de abajo pasa a `['G','V','L','C','E','O','Q','Z']`, pero para la lista de ayuda solo dice "sale `K`, entra `E`". El test compara las tres listas "en ese orden". Si el implementador solo reemplaza `K` por `E`, el orden queda `G, C, E, O, Q, V, L, Z` y el test falla.
- Propone: en 6b.6, decir que la lista de ayuda también se reordena a `G, V, L, C, E, O, Q, Z`. Sacar además `shortcuts.store.settingsMpAccount` de `messages` (ya está en la limpieza de 6b.10, pero conviene nombrarla).

### 4. menor: 7.5 deja ambiguo el tipo que devuelve `getStoreGeneralSettingsData`

- tasks 7.5; `features/stores/data/get-store-general-settings.data.ts:5-17` (devuelve `GeneralSettingsFormState`), `general-settings-content.tsx:34-39`.
- La tarea dice sumar `name` y `description` "al dato de la pantalla" y también que `GeneralSettingsFormState` no cambia. Si el `data` devuelve un objeto con más campos y el fetcher se lo pasa entero a `GeneralSettingsContent`, `handleToggle` hace `{ storeId, ...next }` y el objeto que se manda a la acción lleva `name` y `description` (inofensivo, pero ensucia el contrato de `UpdateGeneralSettingsInput`).
- Propone: que el `data` devuelva un tipo nuevo (`StoreGeneralSettingsData = GeneralSettingsFormState & { name; description }`) y que el fetcher pase a `GeneralSettingsContent` solo `{ isEnabled, storefrontEnabled }` y a la tarjeta nueva solo `{ name, description }`.

### 5. menor: el encabezado de `tasks.md` contradice la dependencia de la etapa 7

- tasks línea 7 ("Las etapas 1, 2, 3, 4, 7 y 8 son independientes entre sí") y etapa 7 ("Depende de: 2").
- Propone: sacar la 7 de esa lista o decir "7 después de 2 (comparten `general-settings-skeleton.tsx` y `messages`)".

### 6. menor: la pausa se puede soltar por accidente desde una pestaña vieja

- `features/stores/actions/update-store-general-settings.action.ts:29-32`, `general-settings-content.tsx:30-48`; spec 4.2 ("último escribe gana, igual que hoy").
- Cada interruptor manda **los dos** valores (`{ ...next }`). Si el dueño pausa al equipo en una pestaña y otra pestaña, abierta antes, cambia "Storefront habilitado", esa pestaña envía `isEnabled: true` y reactiva al equipo sin avisar. Ya pasaba, pero antes era "habilitada" y ahora es un freno de emergencia, donde soltarlo en silencio importa más.
- Propone: anotarlo en "Pendiente" (en una pasada futura, que la acción reciba solo el campo que cambió). No hace falta tocar la acción ahora; el plan dice explícitamente que no se toca.

### 7. menor: cosas chicas de textos y simplicidad

- `messages/es.json:1759-1763` (`store.disabledScreen`, "Esta tienda está deshabilitada") y `features/stores/components/store-disabled-screen.tsx`: el componente no tiene ningún importador (verificado con `Grep`), así que ese texto no se ve y el criterio "no hay ningún texto Deshabilitada en pantalla" se cumple. Propone anotarlo en las tareas 9.2 y 9.3 como código y texto muertos con el nombre viejo, sin tocarlos.
- Simplicidad de la seña: el requisito pide precargar al elegir "Reservar". El plan suma, además, volver al total al salir de "Reservar" y re-proponer cuando cambia el total, lo que motiva el hook con tres refs, la marca `pendingEntry`, `resyncOpeningPaymentRow` y un cambio en `pos-page-content.tsx`. Es coherente, pero crece y agrega superficie en un archivo que comparte con el plan de carga rápida del POS. Ver pregunta 1.

## 5. Revisado sin hallazgos

- **Etapa 2 (polaridad invertida).** El componente, el skeleton, las claves y las insignias están bien anclados. `handleToggle` ya revierte con `setSettings(settings)` si falla. Los tests existentes por constante (`check-store-access.test.ts` y otros) no se tocan. Solo `section-page-frame-and-header.test.tsx` tiene un literal "Deshabilitada", y es un `span` propio del test, no una clave.
- **Etapa 3 (casos A y B).** Verifiqué `handleCheckout` (`pos-page-content.tsx:261-288`), el auto-init (`checkout-single-step.tsx:328-333`) y los cuatro lugares que cambian el modo (`:498`, `pos-checkout-form-content.tsx:493-495`, el efecto `:228-233`). El efecto de `:232` que vuelve a "Pagar" cuando las reservas están apagadas es compatible: el hook adopta primero (los efectos de hijo corren antes) y después restaura. Servidor: no hace falta tocarlo (`order-creation.schema.ts`, `create-order-transaction.service.ts`).
- **Etapa 5 y 6a.** `payments/page.tsx` y `mp-account/page.tsx` leídos: `PaymentsMercadoPagoConnectSection` ya maneja no dueño; el OAuth ya vuelve a `settings/payments` (`callback/route.ts:27`); el diálogo de sucursal (`payment-method-config-dialog.tsx:161`) es el único enlace que hay que cambiar. `PaymentsAccordionSection` ya tiene `"shipping"`.
- **Etapa 6b.** Atajos: el `e` de vencimientos corta por `segment !== 'products' && !isOpsContext` (`isOpsContext` es `operations` o vacío), así que `E` en Configuración no choca. El filtro de `danger` en `store-section-nav.ts:119-122` y la copia de campos de `floating-nav-store.config.tsx:127-134` están como dice el spec. `use-store-page-header-data.test.tsx` no tiene aserciones de Configuración.
- **Etapa 7.** `requireStoreAccessForAction` devuelve el `store` completo (nombre, descripción, subdominio), así que comparar contra el valor vigente y armar `/s/${subdomain}` es posible sin otra consulta. `STORE_UPDATED` existe y tiene texto. `updateMany` con `deletedAt: null` es correcto. La validación Yup reutiliza `storeBasicInfoSchema.fields`. Un empleado con la tienda pausada recibe `DISABLED`, coherente con el resto.
- **Datos y concurrencia.** Sin cambios de esquema. La escritura nueva es un único `updateMany`. Ningún cambio toca `OrderPayment`, `OrderRefund` ni órdenes.
- **Convenciones.** Imports con `@/`, `*.data.ts` para Prisma, textos en es y en, componentes globales. Hay precedente para testear páginas del servidor (`danger-page.test.ts`).

## 6. Preguntas para el usuario

1. **¿Se mantiene "volver al total al salir de Reservar" y "re-proponer si cambia el total"?** El requisito solo pide precargar al elegir "Reservar".
   - (a) Mantenerlos (el plan actual): al volver a "Pagar" el monto regresa a 1000 y el cobro queda balanceado.
   - (b) Quitarlos: solo se precarga al entrar a "Reservar". Al volver a "Pagar" el cajero tiene que corregir el monto a mano y el botón se lo pide. Se van la restauración, la re-propuesta y casi todo el caso A; el caso B (lista vacía) se queda.
   - **Recomiendo (a).** Si se elige (a), resolver el hallazgo 1 antes de implementar.

## 7. Archivos tocados

- `C:\dev\lanzate\agent-os\specs\2026-12-01-settings-reorganization\reviews\plan-review-2.md` (nuevo, este informe).
- Ningún otro archivo (no se editaron `spec.md`, `tasks.md` ni código).

## 8. Conclusión

**BLOQUEADO** por el hallazgo 1 (escritores de filas de pago sin cubrir, en especial el resincronizado tras un rechazo del servidor con el remonte del paso). Con eso resuelto y los menores 2 a 5 incorporados en la misma vuelta de corrección, el plan queda `LISTO`. Los 9 hallazgos anteriores están resueltos.
