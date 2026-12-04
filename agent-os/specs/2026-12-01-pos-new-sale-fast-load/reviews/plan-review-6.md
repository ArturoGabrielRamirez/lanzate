# Revisión del plan, vuelta 6 (acotada a la etapa 9: precarga de los datos del cobro, Q12 y Q13)

Alcance: solo la etapa 9 de `spec.md` (4.7, 5, 6.6, 8.1, 9, D17 a D23, Q14 y Q15, «Cambios por revisión 7») y de `tasks.md`, contra el requisito 14 y el código de la rama. Las etapas 1 a 8b y la 5 no se revisan salvo en lo que la 9 depende de ellas.

## Cobertura del requisito 14

| Requisito 14 | Spec | Etapa | Estado |
|---|---|---|---|
| Medios pedidos una vez en inactividad, reusados en cada apertura mientras no cambie tienda ni sucursal | 4.7 (proveedor, `useDeferredReady`, clave), 8.1 filas 1 y 2 | 9 | Cubierto |
| Se piden de nuevo al cambiar tienda o sucursal | 4.7 (clave), 8.1 filas 7 y 8 | 9 | Cubierto, con el hallazgo 2 (par tienda nueva y sucursal vieja) |
| Se piden de nuevo ante rechazo de un medio (la recarga que ya existe) | 4.7 `reloadMethods`, 8.1 fila 12 | 9 | Cubierto (`methodsReloadKey` hoy lo dispara solo `:439` y `:576`; los dos pasan a `reloadMethods`) |
| «Reintentar» | 4.7 punto 3 | 9 | Cubierto |
| Precarga fallida: reintento solo al abrir | 4.7 `ensureFresh` con `error`/`offline` | 9 | Cubierto |
| Frescura de 10 minutos, en segundo plano y sin mostrar nada (Q12) | 4.7 `load('quiet')`, `isPosCheckoutDataStale` | 9 | Cubierto |
| Ajustes y número salen del arranque, con respaldo (Q13) | 4.7 `usePosCheckoutData`, `refreshCheckoutData` | 9 | Cubierto (desvío D21 aceptable, ver 4) |
| Cero pedidos al abrir | 6.6, 8.1 | 9 | Cubierto |
| El número sigue subiendo tras cada cobro | 4.7 último párrafo, 8.1 fila 13 | 9 | Cubierto: `onSuccess` llama `fetchNextSaleNumber` (= `refreshSaleNumber`, `use-pos-sale-number.ts:15`) |
| Servidor autoridad, `loading` no bloquea, `error`/`offline` como en 8b | 4.7 «Estados de 8b» | 9 | Con la salvedad D20 (hallazgo 5) |
| Corrección de filas al montar con datos cargados, leyendo `paymentsRef`, sin pisar la seña | 4.7 punto 4 | 9 | **No se cumple tal como está diseñado** (hallazgo 1) |

## Hallazgos

### 1. bloqueante. La reconciliación de filas al montar la deshace `handleCheckout` cuando termina de re-preciar
`features/sales/components/pos-page-content.tsx:269-284`. `handleCheckout` arma `payments = [{ method: existingMethod, amount }]` (casi siempre `CASH`, `:264`), abre el diálogo y, con `pricing.refresh()`, escribe **siempre** `setValues({ payments: resyncOpeningPaymentRow(payments, ...) })` cuando `fresh` existe. El arreglo es el **capturado** al abrir, no las filas vigentes, y `resyncSinglePaymentRow` devuelve esas mismas filas (con el método viejo) si el monto no cambió.

- Hoy funciona por orden de llegada: el re-precio sale antes del montaje y los medios se piden después de montar, así que la reconciliación cae después y gana.
- Con la etapa 9 el orden se invierte de forma determinista: la reconciliación corre al **montar** (datos ya cargados) y el re-precio llega después con el método viejo. Si el dueño apagó efectivo, la fila vuelve a `CASH` y nada la corrige, porque el efecto del plan solo depende de `[branchPaymentMethods, fiadoEnabled, setValues]`. El servidor rechaza el cobro.
- El caso es el más común, no un borde: la fila de apertura es siempre un solo `CASH`. Es justo lo que pide el requisito 14 («tiene que correr también cuando los datos ya estaban cargados al montar») y el plan lo da por resuelto («el formulario conserva sus valores al cerrar»; no menciona `handleCheckout`).
- Un segundo choque, más raro: dentro de un mismo commit, el efecto del hijo (`useDepositPrefill`, que sí escribe con `totalChanged`) corre antes que el del padre. `paymentsRef.current` todavía no ve esa escritura, así que la reconciliación calculada con filas viejas la pisa. Pasa si una lista nueva y un cambio de total caen en el mismo render.

Propone, para el plan (sin tocar `pos-page-content.tsx`, que la sección 5 dice que no se modifica):
- Que el efecto de reconciliación **también corra cuando cambian las filas** (dependencia `values.payments`, o mejor `paymentsRef` más una dependencia de `values.payments`). Es idempotente (con las filas ya ofrecidas devuelve `null`, sin lazo) y se corrige solo, llegue en el orden que llegue el re-precio. Hay que volver a razonar «no pisa la seña»: solo cambia el **medio** de una fila cuyo medio no se ofrece, nunca el monto, y el hijo recalcula con la fila ya correcta.
- Alternativa: arreglar el `.then` de `handleCheckout` para que lea las filas vigentes. Obliga a quitar `pos-page-content.tsx` de «No se modifica» y a avisar a quien tome R-15.
- Cualquiera de las dos necesita un test: ver hallazgo 8.

### 2. importante. Al cambiar de tienda, la clave queda en «tienda nueva : sucursal vieja» y se pide una combinación inválida
`features/sales/hooks/use-pos-selection-sync.ts:51-55`: mientras llegan los datos de la tienda nueva, el hook solo hace `setIsLoadingBranch(true)` y **no** limpia `selectedBranch`. `setSelectedStore` ya cambió la tienda, por lo que durante un pedido completo `selectedStore.id` es la tienda nueva y `selectedBranch.id` es la sucursal de la anterior.

- Con el candado de `useDeferredReady` en `true`, el proveedor (4.7: «un cambio de tienda pide de inmediato») pide `getPosPaymentMethodsAction({ storeId: nueva, branchId: vieja })`. El servidor rechaza esa combinación (`get-pos-payment-methods.action.ts:40-42`, `BRANCH_ERROR_MESSAGES.NOT_FOUND`), así que se publica `error`.
- Pasa antes que el pedido de la tienda nueva: los efectos corren hijo primero, y el proveedor de medios es hijo de `PosStartupProvider`. Con las acciones serializadas, el pedido inválido va delante de `getPosStoreDataAction` del cambio de tienda y lo demora.
- Después llega la sucursal buena, la clave cambia y se pide otra vez. Pero se gastaron un pedido y un `error` transitorio, y la tienda nueva espera detrás.
- Propone: que la clave solo exista si la sucursal pertenece a la tienda. Es decir, `storeData.storeId === storeId && storeData.status === 'ready'` y `storeData.branches` incluye `selectedBranch.id`. El tipo `PosBranch` no trae `storeId`, así que la prueba es por pertenencia a `storeData.branches`. Agregar la fila a 8.1 y un test (cambio de tienda: ningún pedido con la combinación mezclada).

### 3. importante. Estado `loading` sin pedido en vuelo queda trabado
`spec.md` 4.7, precarga y `ensureFresh`. Si la clave pasa a `null` con un pedido en vuelo, el efecto de limpieza hace `inFlightRef = null` y `requestRef++`, pero el estado publicado `{ key: A, status: 'loading' }` queda. Cuando la clave vuelve a A, el efecto de precarga ve «ya hay estado para esa clave» y no pide, y `ensureFresh` no tiene rama para `loading` sin pedido: no se vuelve a pedir nunca.
- Propone: la guarda «ya hay estado» del efecto y de `ensureFresh` pasa a «hay estado **no** `loading`, o hay pedido en vuelo»; `loading` sin pedido en vuelo → `load('blocking')`. Y escribir que `inFlightRef` se limpia al terminar **cada** respuesta (también la descartada y la silenciosa que no se publica), porque la regla 5 de `load` tiene una rama que sale sin publicar y es fácil olvidar ahí el limpiado.

### 4. menor (aceptable). D21 y las dos acciones sin llamadores
`refreshCheckoutData` respeta las reglas de la etapa 1 y no pisa nada: `reloadSections` (`pos-startup-context.tsx:171-193`) deja `branches`, `shiftSeed` y el resto con `...prev` y no pone el turno en `pending`. Una parte que falla conserva la anterior, y se descarta por tienda, contador de pedidos y marca de sección (`:187-189`).
- Con `status: 'error'` de la tienda también funciona: `reloadSections` solo exige `storeDataRef.current` no nulo, y `emptyStoreData` lo es. Pero el `status` se queda en `error` aunque el respaldo salga bien; lo único que se lee de él en este hook es esperar `loading`, así que no molesta. Anotarlo.
- Las marcas de sección se comparten con `refreshSaleNumber`: un `refreshCheckoutData` solapado con el `refreshSaleNumber` de `onSuccess` se descarta **entero** (también los ajustes). Raro y sin daño. Pero `askedStartupRef` ya se consumió, así que esa apertura no refresca los ajustes. Aceptable.
- Confirmé con `Grep` que el diálogo es el único llamador de cliente de `getLastSaleNumberAction` y `getPosCheckoutSettingsAction` (más el re-export de `features/sales/actions/index.ts:2`, y sus tests de acceso `pos-read-actions-access.test.ts` y `get-pos-checkout-settings.action.test.ts`). Quedan sin llamadores de cliente pero con tests y son la superficie pública de acceso: dejarlas es aceptable. Sugiero anotar en «Fuera de alcance» una tarea de limpieza y corregir el comentario de `get-last-sale-number.action.ts:14` («Called client-side by PosSaleNumber», ya falso desde la etapa 2).

### 5. importante. D20 cambia lo que el usuario fijó como «`offline` sigue como en 8b»
El requisito 14 dice: «`error` y `offline` siguen como en la etapa 8b». Q11 (i) fijó «sin conexión = seis medios + aviso». D20 hace que, con una lista `ready` cargada, un refresco silencioso que falla conserve la última lista real, **sin aviso**. Es una mejora razonable (más fiel al servidor que los seis medios) y no rompe `canSubmit`, pero es una reinterpretación de una decisión de producto, y el propio plan la llama «mejora».
- También queda una incoherencia interna: un refresco **bloqueante** que falla (rechazo de un medio con la red cortada, «Reintentar») sí termina en `offline` con los seis medios, y uno silencioso conserva la lista. Dos comportamientos para el mismo corte de red.
- Propone: no resolverlo en el plan. Dejar D20 como **Q16** para Horacio con recomendación de mantenerlo (la lista vieja es más segura que los seis, y el servidor valida al sincronizar la venta en cola), y anotar la incoherencia con el refresco bloqueante. Si dice que no, la regla 5 de `load` se borra y es solo `publicar siempre`.

### 6. menor. Edad de ajustes y número atada a la edad de los medios
`staleAtOpenRef` (4.7) usa `methods.loadedAt`, que es solo de los medios. Si los medios estaban en `error` u `offline` y se recuperan con el reintento silencioso al abrir, `loadedAt` es de ahora, pero los ajustes y el número siguen siendo los del arranque (posiblemente de horas) y no se refrescan (`staleAtOpenRef` ya se calculó con `null`, y no faltan partes). Q14 (i) no cubre este caso.
- Propone: que `ensureFresh` devuelva si lanzó un pedido (o que el hook calcule «hay que refrescar» como `stale || estaba en error/offline`), y que en ese caso también pida `refreshCheckoutData`. Se resuelve con una línea.

### 7. menor. Detalles de implementación con riesgo de lint o de tests
- `useRef(isPosCheckoutDataStale(methods.loadedAt, Date.now()))` (4.7) llama a una función impura en el render; con `babel-plugin-react-compiler` 1.0 y las reglas de hooks recientes puede marcarlo (`react-hooks/purity`). Mejor `useState(() => ...)` como inicializador perezoso.
- `usePosCheckoutData({ storeId, branchId })` recibe `branchId` y no lo usa (los medios salen del proveedor, que lee la sucursal de los contextos). Sacarlo del contrato o usarlo para comprobar que coincide con la clave.
- La sección 5 dice «`use-deposit-prefill.ts`, `calculate-deposit-prefill.ts` no se modifican»: correcto, pero ver hallazgo 1 sobre `pos-page-content.tsx`.

### 8. importante. Lo delicado de la etapa no tiene test automático
`pos-checkout-form-content.tsx` nunca se monta en los tests: todos mockean `PosCheckoutFormDialog` (`pos-page-content-*.test.tsx`) y `checkout-methods-status.test.tsx` se limitó a `CheckoutSingleStep`. El plan lo prevé («si se puede montar…») y cae a pruebas manuales 8 y 9, pero lo que más puede romperse (reconciliación al montar, orden de efectos, `paymentsRef`, seña por defecto) queda solo en prueba manual.
- Propone: sacar el efecto de reconciliación a un hook chico (`use-reconcile-payment-rows.ts`, que lee `usePosCheckoutContext` y recibe `methods` y `fiadoEnabled`) y probarlo montado con el `PosCheckoutProvider` real **junto con `useDepositPrefill`**, como ya hace `use-deposit-prefill.test.tsx`. Los casos: fila `CASH` con efectivo apagado al montar → cambia el medio y no el monto; modo «Reservar» con seña → el monto no cambia; una escritura posterior con la fila vieja (simulando el `.then` del hallazgo 1) → se corrige sola. Sin esto el hallazgo 1 pasa los tests y rompe en uso.

## Verificaciones pedidas (resultado)

1. **Efecto de ajustes y medios y efecto del número.** Existen como describe el plan (`:145-152` y `:154-200`; `methodsReloadKey` solo lo mueven `:439` y `:576`). Reemplazarlos por contexto conserva `paymentsRef` (`:111-114`) y no rompe «Reintentar» ni la recarga tras rechazo, que pasan a `reloadMethods` (hecho: pide medios bloqueante y `refreshCheckoutData`, que cubre los ajustes que el efecto viejo también recargaba). Seña por defecto, leyendo `use-deposit-prefill.ts` y `calculate-deposit-prefill.ts:47-113`: es cierto que la primera corrida nunca escribe (`previousMode === null` devuelve `payments: null` en todas las ramas, `:56-73`), y que sin cambio de modo, de total ni `pendingEntry` no hay rama que escriba (`:113` devuelve `null`). Pero el cambio de total sí escribe, y `handleCheckout` siempre re-precia al abrir (hallazgo 1): la afirmación vale solo si el total no cambia en el mismo render.
2. **Orden de proveedores.** `pos-page.tsx:11-18`: `SelectedStoreProvider` > `SelectedBranchProvider` > `PosStartupProvider` > `PosCheckoutProvider`. Poner el nuevo entre `PosStartupProvider` y `PosCheckoutProvider` le permite leer tienda y sucursal y sobrevive al cierre del diálogo. Correcto. Pero la sucursal que lee puede ser la de la tienda anterior (hallazgo 2).
3. **`useDeferredReady` como segunda instancia.** No hay riesgo de pedido duplicado: la deduplicación por `inFlightRef` y `stateRef` del diseño cubre la precarga contra la apertura, y StrictMode. Cola de acciones de Next: la precarga se registra en inactividad cuando hay tienda **y sucursal**, y los widgets cuando hay tienda (`pos-page-content.tsx:90`), antes. Así los widgets piden primero y los medios van detrás; el cajero que abre el cobro en esa ventana espera en `loading`, lo mismo que antes (antes esperaba tres pedidos, ahora uno). No es un retroceso. Aceptable; si la medición muestra que molesta, la precarga puede salir sin esperar inactividad (no es el requisito: el usuario pidió inactividad).
4. **`refreshCheckoutData` y D21.** Ver hallazgo 4. No pisa `branches` ni `cashShift`; la semilla del turno no se ve afectada; `getPosStoreDataAction` acepta `sections` (`get-pos-store-data.service.ts:80-94`).
5. **Número de venta.** Mientras el diálogo está abierto el número no cambia salvo que llegue una respuesta; lo trae `refreshSaleNumber` de `onSuccess` (`pos-page-content.tsx:590-593`), que corre después de que `createPosOrderAction` volvió, con la orden confirmada: trae el siguiente. Sin red (Q15): el número no sube y el próximo cobro muestra el mismo. Es solo para mostrar.
6. **Cambio de tienda o sucursal con el cobro abierto.** Los medios pasan a `loading` por la lectura derivada y nunca se ofrecen los de la clave anterior; correcto. Con la salvedad del hallazgo 2 (clave inválida transitoria).
7. **Estados de 8b y Q11.** Sin cambios en la vista (`checkout-single-step.tsx:309`, `:398-412`). `canSubmit` sigue bloqueando solo en `error` (`:281`) y `loading` no bloquea. Correcto. Nota: con la lista precargada, la fila automática (`checkout-single-step.tsx:334-339`) ya nace con el primer medio ofrecido y con el recargo correcto, en vez de `CASH` sin recargo y corregida después. Es una mejora, no un riesgo.
8. **D20 contra Q11 (i).** Ver hallazgo 5.
9. **Tests, estimación, zonas ajenas.** Los cinco fixtures de la sección 5 son exactamente los que arman `PosStartupContext.Provider` con un valor literal (también `pos-startup-context.test.tsx` y `use-my-cash-shift-seed.test.tsx` usan el proveedor real, correcto que no estén). Ningún archivo de `features/stores/`, `cash-registers/`, `prisma/` ni `messages/` se toca; zonas ajenas: ninguna. La nota de que no es requisito de ningún hito está en la sección 11 (`:859`). Estimación 1,25 días: justa para un proveedor con máquina de estados, un hook, dos utilidades y cuatro archivos de test nuevos más uno ampliado; con los hallazgos 1, 2, 3 y 8 sube a 1,5 días.

## Preguntas abiertas del redactor

- **Q14 (¿el refresco y la recarga cubren también ajustes y número?).** Recomiendo **(i)**, como el redactor. Es lo que ya hacía el diálogo en cada apertura, cuesta un pedido más cada 10 minutos de uso y evita un monto mínimo o un «pagar después» desactualizados todo el turno. No hace falta preguntarle al usuario: el requisito 14 lo habla de «datos del cobro» y alcanza con anotarlo como decidido. Agregar la salvedad del hallazgo 6.
- **Q15 (número tras un cobro a la cola).** Recomiendo **(i)** (mostrar el último conocido): es solo para mostrar, es lo que ya hace el encabezado, y (ii) obligaría a leer el contador de la cola para un dato sin efecto en la venta. Tampoco hace falta preguntar.
- **Q16 (nueva, de producto): D20.** Ver hallazgo 5. Opciones: (i) mantener la última lista real al fallar un refresco silencioso (recomendada); (ii) volver a los seis medios con aviso, como dice 8b. Es una decisión de Horacio y de Arturo (Q11 fue de Arturo).

## ¿Cambia algo que las etapas 8b y 5 estén implementadas?
- **8b implementada:** los números de línea citados por la etapa 9 coinciden con el archivo real (`:86-95`, `:145-200`, `:439`, `:576`, `:276-288`), y `PosMethodsStatus`, `resolvePosMethodsLoad` y la guarda de respuesta vieja existen. Sin cambios en el plan.
- **5 implementada sin commitear:** el diálogo se monta con `useHasOpened(isCheckoutOpen)` (`pos-page-content.tsx:140`) y el contenido sigue montándose con `isOpen`. La etapa 9 **no reusa** la inactividad ni el montaje a demanda de la 5, como dice la fila de dependencias: usa su propia segunda instancia de `useDeferredReady`. Conviene corregir el texto («reusa» → «usa el mismo hook»). `preloadPosLazyDialogs` y la 9 son independientes. Un detalle de coordinación: `pos-page-content.tsx` y sus tests de página siguen sin commitear; la 9 debe arrancar después de ese commit para no mezclar los cambios de fixtures.

## Conclusión

**BLOQUEADO.** El hallazgo 1 (el re-precio de `handleCheckout` deshace la reconciliación al montar) hace que el requisito 14, punto de la corrección de filas, no se cumpla en el caso más común, y el plan no lo ve. Los hallazgos 2, 3, 5 y 8 son importantes. La arquitectura (un proveedor propio, clave derivada, `refreshCheckoutData`, un solo camino de pedido) es sólida y el resto de lo pedido está cubierto.

## Archivos tocados
- `C:\dev\lanzate\agent-os\specs\2026-12-01-pos-new-sale-fast-load\reviews\plan-review-6.md` (este informe). Código y plan, sin tocar.
