# Etapa 14a, revisión de código 1

Resultado: CON OBSERVACIONES. Un hallazgo importante (falta revalidar la pantalla de cajas en las tres acciones de empleados) y cuatro menores. Sin bloqueantes.

`bunx tsc --noEmit`: sin errores (salida vacía, código 0). `bunx eslint` sobre los nueve archivos `.ts` de la etapa: limpio. No se corrieron tests (ni unitarios ni `dbtest`): son del tester.

Rama `feature/cash-employee-lifecycle`, cambios sin commitear. Se revisaron los 12 archivos informados y lo que importan (`cash-locks.data.ts`, `auto-close-cash-shift.service.ts`, `insert-store-employee.data.ts`, las tres acciones de empleados, `accept-invitation.action.ts`, `invitation-accept-form.tsx`).

## Verificado

### 1. Orden de bloqueos (4.0)

- **Quitar y renunciar** (`deactivateEmployeeClosingShift`, `employee-management.service.ts:99-120`): `SET LOCAL lock_timeout` → `lockStoreForCashData` (tienda `KEY SHARE`) → `lockStoreEmployeeForCashData` (empleado `NO KEY UPDATE`, por id) → `getOpenCashShiftIdOfUserData` (lectura sin bloqueo) → `autoCloseCashShiftService` (caja `NO KEY UPDATE` → turno `NO KEY UPDATE` → relee el estado → totales → turno → caja) → `softDeleteStoreEmployeeData(tx)`. Es la fila "Quitar empleado, renunciar, quitar 'Operar caja'" de la tabla.
- **Editar permisos** (`editEmployeeService`, `:128-143`): los mismos dos bloqueos, después el "antes" del historial leído con `tx`, el cierre solo si "Operar caja" pasa de `true` a `false` (`AUTO_PERMISSION_REMOVED`) y el `update` con `tx`.
- **Aceptar invitación** (`acceptInvitationTransaction`, `invitation-acceptance.service.ts:142-174`): `SET LOCAL` → tienda `KEY SHARE` → advisory `employee_accept:<storeId>:<userId>` → empleado `NO KEY UPDATE` por tienda y usuario → rechazo o `upsert` → invitación `ACCEPTED`. El advisory va antes del `SELECT`.
- Nada se bloquea antes de la tienda: lo que corre antes de cada transacción (en las acciones y al principio de `acceptInvitationService`) son lecturas simples. `SET LOCAL` no es un bloqueo.
- Ningún `FOR UPDATE` sobre `store_employees` ni sobre filas de cajas. Ningún camino toma la sucursal.
- Contra los demás caminos: abrir (tienda → empleado `SHARE` → sucursal → caja) y cerrar (tienda → caja → turno) van en el mismo sentido. Cerrar tienda y el cierre automático toman la tienda `FOR UPDATE` y después actualizan empleados: la baja ya tiene la tienda `KEY SHARE` o espera en ella, sin ciclo.
- La lectura sin bloqueo del turno es estable: toda apertura de esa persona espera en la fila del empleado (`lockActiveCashOperatorData`, `SHARE`), y la lectura es una sentencia nueva en READ COMMITTED, así que ve una apertura que confirmó justo antes.

### 2. Aceptar invitación (4.12, T27, hallazgo 3 de la revisión 3)

- Empleado activo: `throw` en `:149`, antes de `insertStoreEmployeeData` (`:151`) y de `acceptStoreInvitationData` (`:172`). Ninguno de los dos corre.
- La cancelación (`cancelPendingStoreInvitationData`, `:91`) está en el `catch` de afuera, después de que la transacción revirtió, solo si `error.message` es `alreadyMember`, con el cliente global (sentencia aparte). Si falla: `console.error` y se relanza el error original (`:96`). Cualquier otro error de la transacción no cancela nada.
- Fila inactiva o sin fila: `existing?.isActive` es falso y sigue el `upsert` con los permisos de la invitación, igual que antes (el bloque del `upsert` es el mismo, movido de lugar).
- Misma invitación aceptada dos veces: la segunda espera en el advisory, ve la fila activa, rechaza, y `cancelPendingStoreInvitationData` no cambia nada porque la invitación ya no está `PENDING` (`updateMany` con `where: { id, status: PENDING }`, devuelve 0). Queda `ACCEPTED`.
- Dos invitaciones al mismo mail: la segunda espera en el advisory, ve la fila que dejó la primera, rechaza y su propia invitación (todavía `PENDING`) pasa a `CANCELLED`.
- Contra una baja en curso: la aceptación espera en la fila del empleado; al soltarse, Postgres devuelve la versión nueva (`is_active = false`) y la reactiva.
- Único llamador de `insertStoreEmployeeData` y de `acceptStoreInvitationData`: este servicio. No hay otro camino que acepte invitaciones.
- El texto se ve: `invitation-accept-form.tsx:36` traduce la clave con `translateMessageKey`. Las claves están en `messages/es.json` y `en.json` al lado de `cannotInviteSelf`, con el texto del spec.

### 3. Tiendas sin cajas

Lo que cambia para una tienda con la bandera apagada, completo:
1. Las cuatro transacciones pasan a `STOCK_TRANSACTION_OPTIONS` (20 s de tiempo máximo en vez de 5 s; 5 s de espera por conexión en vez de 2 s).
2. Quitar, renunciar y editar toman la tienda `KEY SHARE` y la fila del empleado: pueden esperar hasta 10 s si justo se cierra la tienda, se crea una sucursal o se cambia la principal (tienda `FOR UPDATE`).
3. Quitar y renunciar hacen una lectura más (turno abierto: no hay). Editar la hace solo si "Operar caja" pasa de prendido a apagado.
4. Fila inexistente o de otra tienda: `errors.employees.notFound` desde el servicio, en vez del error crudo de Prisma. Las acciones ya lo chequeaban.
5. El "antes" del historial de una edición se lee bajo el bloqueo.
6. `alreadyMember` (T27), ya declarado en el plan.

No hay otra diferencia: mails, invitaciones canceladas, historial y `revalidatePath` de Empleados quedaron donde estaban. El cierre del turno no mira la bandera, y está bien: si hay un turno abierto, tiene que cerrarse igual. Quedó anotado en `spec.md`.

### 4. `SET LOCAL lock_timeout = '10s'` y `STOCK_TRANSACTION_OPTIONS`

Corresponde, no se pasa del alcance. 4.0 dice "Todas estas transacciones usan `SET LOCAL lock_timeout = '10s'` y `STOCK_TRANSACTION_OPTIONS`" (`spec.md:724`, repetido en el JSDoc de `cash-locks.data.ts:79-81`), y las dos filas de empleados están en esa tabla. Es lo mismo que hacen las otras 14 transacciones de cajas. En la práctica el `SET LOCAL` no cambia nada (`lib/prisma.ts:16` ya pone `lock_timeout=10000ms` en toda conexión); el cambio real es el punto 1 de arriba, que es necesario: con el tiempo por defecto de 5 s, una baja que espera un turno con una venta en curso moriría antes de que venza su propio bloqueo.

### 5. Zonas ajenas

Todos los archivos de empleados tocados están en 11.1 (filas "Desactivar empleados" y "Aceptar invitaciones"). Los tres de `features/cash-registers` son de la zona propia. No hay archivos nuevos. `cash-locks.data.ts` no se tocó: las tres funciones de la primera tarea ya existían desde la etapa 3.

### Otros caminos de escritura

- `store_employees`: los únicos que la escriben son `updateStoreEmployeeData`, `softDeleteStoreEmployeeData`, `insertStoreEmployeeData` (los tres, en esta etapa) y `deactivateStoreEmployeesByStoreData` (cerrar tienda y cierre automático: etapa 14b). No hay SQL crudo que la escriba.
- Permisos y pertenencia: las acciones siguen con `requireStoreAccessForAction`; el servicio suma `employee.storeId !== storeId` bajo el bloqueo.
- `notifyCashEvent` (`SHIFT_AUTO_CLOSED`) se llama después del commit en los tres caminos, con el actor correcto (quien quita, quien edita, quien renuncia).

## Hallazgos

1. **importante** — `features/employees/actions/remove-employee.action.ts:49`, `edit-employee.action.ts:51`, `leave-store.action.ts:60`. Las tres acciones ahora pueden cerrar un turno y no revalidan la pantalla de cajas, que muestra los turnos abiertos y su cajero: puede seguir mostrando abierto un turno que la baja cerró. La nota de la etapa 6 lo dejaba "para la etapa que los conecta", que es esta (decisión del coordinador). **Cambio exacto**, en los tres archivos:
   - sumar el import, después del de `@/features/auth/utils` (orden de ESLint):
     `import { CASH_REGISTERS_SCREEN_ROUTE_PATTERN } from '@/features/cash-registers/constants/cash-registers-routes.constants';`
   - sumar, al lado del `revalidatePath` de Empleados que ya está, después de que el servicio volvió:
     `revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');`

   Sin condición (las ocho acciones de cajas lo hacen igual y los servicios de quitar y renunciar devuelven `void`), siempre con el tipo `'page'`. No cambia ninguna firma. `remove-employee.action.ts` se sumó a 11.1; `edit-employee.action.ts` ya estaba.

2. **menor** — `features/employees/services/invitation-acceptance.service.ts:29` y `:139`. La constante `EMPLOYEE_ALREADY_MEMBER_ERROR` y el tipo en línea `NonNullable<Awaited<ReturnType<typeof getStoreInvitationByTokenData>>>` viven en el servicio; la guía pide constantes en `constants/` y tipos en `types/`. Propone: opcional, moverlos a `features/employees/constants/` y `features/employees/types/` si se vuelve a tocar el archivo. El resto de las claves de error de empleados también son literales en los servicios.

3. **menor** — `features/employees/services/employee-management.service.ts:135`. El cierre por quitar "Operar caja" exige que la fila tuviera el permiso prendido. Un turno abierto de alguien que ya estaba sin el permiso (solo en tiendas de prueba, por ediciones anteriores a esta etapa) no se cierra al volver a editar. Es lo que dice 4.12 ("si pasa de `true` a `false`"). Sin cambios; anotado en `spec.md`.

4. **menor** — `employee-management.service.ts:50`, `invitation-acceptance.service.ts:143`. Si la espera de un bloqueo vence, estos caminos devuelven el error crudo por `actionWrapper` (mensaje genérico). Es el hueco conocido de `errors.cashRegisters.busy` (etapa 3), que ahora alcanza también a pantallas de empleados de todas las tiendas. Sin cambios en esta etapa; queda con el hueco general.

5. **menor, ajeno a la etapa** — `features/employees/data/get-store-employee-by-id.data.ts`. No filtra `is_active`: se puede quitar o editar a un empleado ya inactivo (quitarlo de nuevo le pisa `fired_at`), y el servicio nuevo tampoco lo rechaza aunque el bloqueo ya trae `isActive`. Es el comportamiento de antes y un inactivo no puede tener turno. Zona de Arturo; no se pide cambio acá.

## Para el tester

- Ningún test existente llama a `editEmployeeService`, `removeEmployeeService`, `leaveStoreAction` ni `acceptInvitationService` (búsqueda por nombre en `features/` y `__tests__/`). Los unitarios nuevos tienen que simular `prisma.$transaction`: sin eso, estos servicios abren una transacción contra la base real.
- En el test de orden con transacción falsa, la primera consulta de cada camino es `SET LOCAL lock_timeout` (`$executeRaw`), antes del bloqueo de la tienda.
- `getShiftMoneyLinesData` (llamada por `autoCloseCashShiftService`) lee con el cliente global, no con `tx` (viene de la etapa 4): en un test con `tx` falso hay que simularla aparte.

## Documentación

- `tasks.md`: las siete casillas marcadas, verificadas. Sumada una tarea sin marcar para el hallazgo 1. `Estado: en revisión`, con el resultado de esta vuelta.
- `spec.md`: "Lo que cambió al implementar", etapa 14a (8 líneas); `remove-employee.action.ts` sumado a la fila "Desactivar empleados" de 11.1.
- `HALLAZGOS.md`: cinco entradas (una importante abierta, cuatro menores).
- `agent-os/audits/employee-lifecycle.md`: notas fechadas en tres filas (re-contratación, soft delete, edición de permisos), con enlace al spec y marcadas "en revisión" porque la rama no está mergeada.
- `agent-os/refactor-log.md`: sin cambios (no hay interfaz).

## Preguntas para el usuario

Ninguna.

## Archivos tocados

- `agent-os/specs/2026-11-10-cajas/reviews/stage-14a-code-review-1.md` (nuevo)
- `agent-os/specs/2026-11-10-cajas/tasks.md`
- `agent-os/specs/2026-11-10-cajas/spec.md`
- `agent-os/specs/2026-11-10-cajas/HALLAZGOS.md`
- `agent-os/audits/employee-lifecycle.md`
