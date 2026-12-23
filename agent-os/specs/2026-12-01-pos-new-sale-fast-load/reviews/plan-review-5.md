# Revisión del plan, vuelta 5 (acotada a Q10 y Q11: etapa 8b, spec 4.6 y 6.5, «Cambios por decisión Q10»)

## Cobertura (requisito 13, Q10, Q11)

| Requisito | Spec | Etapa |
|---|---|---|
| 13: el empleado con `can_create_orders` recibe los medios habilitados de la sucursal (o de la principal) | 4.6, 7 | 8b |
| 13: decide el servidor como el cobro (`perBranchPaymentMethods ? sucursal de la caja : principal`) | 4.6 | 8b |
| 13: sin cruce de tiendas ni sucursales archivadas | 4.6 (pasos 3 y 4), 8 | 8b (tests de acción y dbtest) |
| 13: sin tocar las acciones de `stores` | 4.6, 11 | 8b («No tocar») |
| Q11 error del servidor: sin medios, aviso con «Reintentar», no se confirma un cobro con pago | 4.6, 6.5, 8 | 8b (`canSubmit`, `payment-item`) |
| Q11 sin conexión: seis medios, cobro a la cola, aviso | 4.6, 6.5, 8 | 8b |

## Verificado contra el código real

- `getPosOrderContextData` (`get-pos-order-context.data.ts:26-28`) decide por `settings.perBranchPaymentMethods ? getBranchPaymentMethodsData(branchId) : getMainBranchPaymentMethodsData(storeId)`. Ese `branchId` es el de la caja. `findPosPaymentMethodsData` reproduce lo mismo y no usa `pickupBranchId`. Correcto.
- `findActiveStoreBranchData` (`sales/data/find-active-store-branch.data.ts:14-15`) filtra por `{ id, storeId, deletedAt: null }`. Con `requireStoreAccessForAction(..., 'can_create_orders')` antes, no se cruzan tiendas ni se leen sucursales archivadas.
- Los dos datos de `stores` solo hacen `findMany`/`findFirst` con `isEnabled: true`, sin escritura. Se importan sin editar. `BranchPaymentMethodRow.internalNote` es `string | null`, así que poner `null` no rompe el tipo. El diálogo ya descarta la nota en `toPosPaymentMethods` (`checkout-single-step.tsx:307-310`).
- Los únicos llamadores de las dos acciones de `stores` son `pos-checkout-form-content.tsx`, `order-detail-payments-fetcher.tsx` y un comentario de `get-pos-stores.action.ts`. Quedan intactas.
- Las dos fallas se distinguen bien: `actionWrapper` devuelve `hasError` cuando el servidor falla, y una promesa rechazada es una falla de transporte. Hoy el efecto (`:149`) no tiene `catch`, así que `Promise.allSettled` o un `catch` por pedido mejora lo actual. El efecto no toca la cola offline (`use-offline-order-sync` no se modifica).
- No existe un tope de archivos por etapa en `feature-pipeline.md`. La 8b tiene unos 11 archivos de producción (4 nuevos, 5 de cliente y tipos, 2 de mensajes), comparable a la etapa 2 (12). No hay hallazgo.

## Hallazgos

### 1. [importante] El aviso de error con «Reintentar» queda en un menú que no se puede abrir

- **Dónde:** spec 4.6 («el menú muestra un aviso con "Reintentar"»), 6.5; tasks 8b, tarea de `checkout-single-step.tsx`/`payment-item.tsx`.
- **Qué pasa:** el plan hace `activeMethods` vacío en `error`. En `payment-item.tsx`, el botón de edición y el `DropDrawer` solo se renderizan con `activeMethods.length > 0` (`:94-95`, `:99`). Con la lista vacía:
  - no hay forma de abrir el menú, ni en escritorio ni en teléfono, así que el aviso y «Reintentar» no se ven nunca;
  - la descripción de la fila dice «noPaymentMethodsConfigured» (`:73-74`), que es incorrecta para un error de carga.
  El cajero queda con el confirmar deshabilitado, sin motivo visible y sin reintento. Es exactamente el estado que Q11 quiere evitar.
- **Qué hacer:** definir en el spec dónde vive el aviso. Opción mínima: renderizarlo **fuera del `suffix`**, como una fila `Item` con `role="alert"` debajo de `PaymentItem` en `checkout-single-step.tsx`, con «Reintentar» (`onRetryMethods`). Esa fila sirve para `error` y para `offline` (así el aviso informativo también se ve sin abrir el menú). En `payment-item.tsx`, cambiar `suffixLabel` para que en `error` use el texto de `methodsError` en vez de `noPaymentMethodsConfigured`. Corregir la 6.5 y la tarea de `payment-item.tsx`. Sumar al test de diálogo: «en `error` el aviso y «Reintentar» están visibles sin abrir el menú».

### 2. [menor] `error` tiene que limpiar la lista anterior y el pedido necesita guarda de respuesta vieja

- **Dónde:** spec 4.6 / tasks 8b, tarea del efecto de `pos-checkout-form-content.tsx`.
- **Qué pasa:** «Reintentar» y `reloadPaymentMethods` (`:421`) re-corren el efecto. Si el estado nuevo es `error` y `branchPaymentMethods` conserva la lista anterior, los recargos (`:205`, `useSurchargedPaymentRows`) y los datos de cobro siguen saliendo de una lista que ya no es válida. El efecto no tiene bandera de cancelación (`:146-189`), así que dos reintentos seguidos pueden resolverse en desorden.
- **Qué hacer:** que `resolvePosMethodsLoad` devuelva `methods: null` para `error` y `offline`, y que el efecto aplique el resultado solo si es el del último pedido (contador o `cancelled`). Un caso en `resolve-pos-methods-load.test.ts` y uno en el test del diálogo.

### 3. [menor] «Rechazo» no es solo «sin red»

- **Dónde:** spec 4.6 (falla 2), 8.
- **Qué pasa:** una acción de servidor también rechaza ante un 5xx fuera de `actionWrapper` o un despliegue nuevo con la página vieja abierta. Ese caso cae en `offline`: seis medios y cobro habilitado. No es peligroso (el servidor valida al cobrar o al sincronizar, `resolve-pos-order-error.ts`) y coincide con Q11, pero el aviso dice «Sin conexión».
- **Qué hacer:** redactar `methodsOffline` sin afirmar que no hay red (por ejemplo «No se pudieron consultar los medios: se muestran todos y se validan al cobrar») y anotar el caso en la 6.5. No cambia la lógica.

### 4. [menor] Q11 figura como pendiente en varios lugares aunque ya está decidida

- **Dónde:** spec 4.6 (título de «Qué pasa si falla»: «Q11 ❓ para confirmar»), línea de «Estado de las preguntas» (`:523`), «Cambios por decisión Q10» (`:695`, `:701`); `tasks.md:13` y `:336` («rige la recomendación (i) si no hay respuesta»).
- **Qué hacer:** pasar Q11 a ✅ (opción i, Arturo, 2026-12-01) y quitar «si no hay respuesta» en esos cinco lugares, para que el implementador no lea una decisión abierta.

### 5. [menor] Estado `loading` y `canSubmit`

- **Dónde:** tasks 8b, tarea del efecto.
- **Qué pasa:** el plan bloquea el confirmar solo en `error`. En `loading` no se bloquea, igual que hoy (con `null` no se bloqueaba). Es coherente con no empeorar el cobro sin red. Falta decir que no se bloquea a propósito: si no, alguien puede «arreglarlo» y trabar las ventas a la cola cuando la red es lenta.
- **Qué hacer:** una línea en 4.6 («`loading` no bloquea: el servidor valida al cobrar») y un caso de test.

## Conclusión: BLOQUEADO

Hay un hallazgo importante (1): como está escrito, el aviso de error y «Reintentar» no se pueden ver ni usar, y el cajero queda trabado sin explicación. Es una corrección de diseño chica (mover el aviso fuera del menú). Los demás hallazgos son menores. El lado del servidor (decisión de sucursal, control de acceso, aislamiento entre tiendas, lecturas sin escritura, `internalNote`) está correcto y verificado contra el código.
