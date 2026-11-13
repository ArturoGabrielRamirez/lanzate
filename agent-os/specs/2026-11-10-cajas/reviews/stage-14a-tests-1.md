# Etapa 14a, tests vuelta 1 (2026-11-12)

Resultado: LISTO. Todos los tests nuevos pasan, la regresión de empleados pasa, tsc y eslint limpios. Sin hallazgos bloqueantes ni importantes.

Rama `feature/cash-employee-lifecycle`, cambios sin commitear. No se tocó código de la app. Solo se tocó el `Estado:` de la etapa en `tasks.md` (ahora `lista para QA manual`).

## Tests escritos

### 1. `__tests__/features/cash-registers/lock-order/lifecycle-lock-order.test.ts` (19 casos, transacción falsa)

`@/lib/prisma` simulado (global y `tx`), más `getShiftMoneyLinesData`, `notifyCashEvent`, mail y log. Los servicios, los bloqueos y `autoCloseCashShiftService` son los reales. Solo etapa 14a (nada de sucursal ni tienda).

- Quitar empleado:
  - sin turno: `SET LOCAL` → tienda KEY SHARE → empleado NO KEY UPDATE por id → lectura del turno → update;
  - con turno: el empleado va antes que caja y turno; después, totales → cierre → caja → update; no hay egreso de cierre;
  - avisa `SHIFT_AUTO_CLOSED` con el actor, el cajero y el esperado;
  - turno que ya estaba `CLOSED` al releerlo: no cierra ni avisa;
  - empleado de otra tienda: `notFound` justo después del bloqueo, sin leer turnos;
  - la limpieza de invitaciones pendientes corre después de la transacción.
- Renunciar: con y sin turno (con quien renuncia como actor).
- Quitar "Operar caja" (editar): `true → false` con turno; `true → false` sin turno; el permiso queda prendido (no lee turnos); `false → false` (no cierra); empleado de otra tienda.
- Aceptar invitación: sin fila, fila inactiva (tienda → advisory → empleado por usuario → upsert → invitación ACCEPTED); activo (rechaza justo después del bloqueo, sin upsert); el advisory va antes del `SELECT` y la tienda antes del advisory; la cancelación corre después de la transacción y no adentro.
- Ninguna consulta usa `FOR UPDATE` (y ninguna toma `FOR SHARE` sobre `store_employees`).

### 2. `__tests__/features/employees/accept-invitation.service.test.ts` (11 casos, `tx` falso)

`prisma.$transaction` simulada; bloqueos y lecturas simulados a nivel `*.data`.

- Empleado activo: `alreadyMember`, sin `insertStoreEmployeeData` ni `acceptStoreInvitationData`; `cancelPendingStoreInvitationData` una vez con el id, después de `tx:end`; si la cancelación falla, sale `alreadyMember` y se llama a `console.error`.
- Fila inactiva y sin fila: upsert con los permisos de la invitación, con el `tx`, e invitación ACCEPTED; ninguna cancelación.
- Otros errores de la transacción (el insert, un bloqueo vencido): sale el mismo error, no se cancela.
- Validaciones previas (ya procesada, vencida, el dueño, mail distinto): no abren transacción ni cancelan.

### 3. `__tests__/features/cash-registers/employee-lifecycle-blockers.dbtest.ts` (23 casos, base real de pruebas)

Dueño y mail propios, tienda propia (id de la lista de preview, como las otras `dbtest` de cajas), limpieza siempre por tienda/dueño. Mail simulado. `Promise.allSettled` de los servicios reales.

- Quitar empleado (6): con un cobro en efectivo queda `CLOSED / AUTO_EMPLOYEE_DEACTIVATED`, `closedByUserId`, `closingCountedCash` y diferencia nulos, `leftInRegister` y `lastClosedCash` = esperado (1500), sin egreso, totales sin `declared`, empleado inactivo con `fired_at`; el turno siguiente abre con ese monto como esperado; sin turno; no toca el turno de otro empleado; empleado de otra tienda → `notFound` y el turno sigue abierto; el quitado no puede abrir (FORBIDDEN).
- Renunciar (2): con y sin turno.
- Quitar "Operar caja" (4): `true → false` cierra `AUTO_PERMISSION_REMOVED` y el empleado sigue activo; editar otra cosa o quitar "movimientos" no cierra; sin turno.
- Apertura y baja a la vez (3):
  - 6 rondas abrir vs quitar;
  - 6 rondas abrir vs quitar "Operar caja";
  - 5 rondas cerrar con conteo vs quitar.

  En todas: sin deadlock, un solo cierre, y nunca un turno abierto de alguien dado de baja.
- Aceptar siendo activo (2): `alreadyMember`, permisos y `hired_at` intactos, invitación `CANCELLED` sin `acceptedAt`; con el límite FREE justo (3 = 2 activos + 1 pendiente) el dueño es rechazado antes, y después de la cancelación puede invitar. El plan se restaura en `finally`.
- Inactivo o sin fila (3): inactivo vuelve en la misma fila con los permisos de la invitación y `fired_at` limpio; nunca fue empleado; dos invitaciones, la segunda es `alreadyMember`.
- Carreras de aceptación (3):
  - dos invitaciones `PENDING` al mismo mail de alguien que nunca fue empleado, a la vez (4 rondas, con permisos distintos): una entra y la otra es `alreadyMember` y queda `CANCELLED`; los permisos son los de la que entró; una sola fila de empleado;
  - la misma invitación aceptada dos veces a la vez (4 rondas): termina `ACCEPTED` con `acceptedAt`, una sola fila, la cancelación no la pisa;
  - aceptar mientras lo quitan: la fila queda coherente.

## Corridas

| Corrida | Resultado |
|---|---|
| `bun test .../lifecycle-lock-order.test.ts` | 19 pasan, 0 fallan |
| `bun test .../accept-invitation.service.test.ts` | 11 pasan, 0 fallan |
| `bun run test employees` (lista previa: ningún `.integration.`) | 11 archivos, 73 tests, 0 fallan. Incluye `features/employees/__tests__/*.test.ts` (regresión) y los dos unitarios nuevos |
| `bun run test cash-registers` (lista previa: ningún `.integration.`) | 23 archivos, 281 pasan, 1 falla por tiempo (ver "Otras observaciones"); repetido solo después, 5/5 pasan |
| `TEST_DATABASE_URL=...127.0.0.1:54322/lanzate_test bun run test:db employee-lifecycle-blockers` (el script imprimió `127.0.0.1/lanzate_test`) | 23 pasan, 0 fallan. Repetido 4 veces en total: siempre verde |
| `bun run test:db cash-registers` (mismo destino) | 8/8 archivos pasan (las `dbtest` de cajas existentes siguen verdes) |
| `bunx tsc --noEmit` | 0 errores en todo el proyecto |
| `bunx eslint` sobre los tres archivos nuevos | limpio |

Dos ajustes que fueron del test, no del código (corregidos): el primer intento de la `dbtest` creaba una caja por caso y superó el límite de cajas del plan (`registerUnavailable`); ahora reutiliza cajas libres. Y el caso del límite contaba empleados de casos anteriores; ahora parte de un equipo vacío (filtrando por tienda).

## Hallazgos

Ninguno bloqueante ni importante.

1. **menor**, `features/employees/actions/{remove-employee,edit-employee,leave-store}.action.ts`: el `revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page')` agregado en la revisión de código 1 no tiene test automático (las acciones piden sesión y no hay tests de acción de empleados que las llamen). Se cubre en la prueba manual (punto A.4). Propuesta: un test de acción por mocks si se quiere cerrar el hueco; no es necesario para esta etapa.
2. **menor, ajeno a la etapa**, `__tests__/features/cash-registers/cash-registers-menu-visibility.test.tsx`: en la primera corrida de `bun run test cash-registers` y en una corrida suelta, el caso "shows the mobile entry only..." dio tiempo agotado (5 s, es un `import()` dinámico en frío); a la tercera corrida pasó en 1,2 s. No lo toca la etapa (los cambios de mensajes son una línea por idioma). Es lento en frío, no un error del código.

Orden de bloqueos, rechazo de activos, cancelación posterior y carreras: se comportan como dice el spec 4.0/4.12. En las `dbtest` todas las rondas de carrera dieron el resultado esperado; no hay un caso que muestre un error de la app.

## Preguntas para el usuario

Ninguna.

## Prueba manual (para Arturo)

Tienda de prueba: `test` ("Maxikiosco El Rincón"); también sirve `lo-de-mauri` (según HANDOFF). Ruta de empleados: `/es/stores/test/operations/employees`. Ruta de cajas: `/es/stores/test/operations/cash-registers`. La bandera de cajas tiene que estar prendida para la tienda (están en la lista de preview). Hace falta un segundo usuario de prueba (el empleado), con su propio navegador o ventana privada, y un mail real al que pueda llegar la invitación.

### A. Lo que se puede ver hoy

**A.1. Quitar a un empleado sin turno funciona como antes** (punto 3 del plan).
1. Entrá como el dueño a `/es/stores/test/operations/employees`.
2. Invitá a un mail de prueba con permisos de empleado común. Con la cuenta del empleado (ventana privada), abrí el link del mail `/invite/<token>` y aceptá.
3. Como dueño, en la fila de ese empleado, "Quitar". Confirmá.
4. Tiene que ver: mensaje de éxito, la fila desaparece de activos, al empleado le llega el mail "Ya sos parte del equipo..." (el de baja) y en el registro de actividad figura la baja. La pantalla de Cajas (`/es/stores/test/operations/cash-registers`) carga sin errores.

**A.2. Renunciar.** Repetí 1 y 2 con otro empleado; con su cuenta, desde su vista de la tienda, usá "Renunciar al equipo" (o como se llame el botón de salir). Tiene que ver: éxito, deja de ver la tienda, al dueño le llega el mail de renuncia, y en Empleados ya no figura activo.

**A.3. Editar permisos sigue guardando.** Como dueño, "Editar" a un empleado activo, cambiá un permiso cualquiera (por ejemplo "Ver reportes") y guardá. Tiene que ver: éxito y el permiso nuevo al reabrir. Sacale "Operar caja" a un empleado sin turno: guarda sin errores.

**A.4. La pantalla de Cajas se actualiza tras una baja.** Dejá abierta `/es/stores/test/operations/cash-registers` en una pestaña. En otra, quitá o editá un empleado (A.1 o A.3). Volvé a la primera y recargá o navegá hacia ella: tiene que cargar sin error (el contenido de turnos abiertos solo cambia con turnos reales, ver B).

**A.5. Aceptar una invitación siendo ya empleado activo** (punto 4 del plan).
1. Tené un empleado de prueba activo, por ejemplo con "Ver reportes" y sin "Supervisar cajas". Anotá sus permisos (Editar, sin guardar).
2. Como dueño, invitá otra vez al mismo mail, con permisos distintos (activá "Supervisar cajas" y "Administrar empleados"). Sale éxito. Tiene que ver: la invitación pendiente aparece en la lista.
3. Con la cuenta del empleado, abrí el link del mail y aceptá. Tiene que ver: el mensaje "Ya sos parte del equipo de esta tienda. Pedile al dueño que cambie tus permisos desde Empleados." (y no una pantalla de éxito).
4. Como dueño, recargá Empleados. Tiene que ver: esa invitación ya no figura como pendiente, y los permisos del empleado siguen siendo los del paso 1 (Editar, sin guardar).
5. Quitá a ese empleado, invitalo de nuevo con permisos nuevos y aceptá con su cuenta. Tiene que ver: vuelve a entrar al equipo con los permisos de la invitación nueva.
6. Con el plan FREE (límite de 3 entre activos y pendientes), si tenés una cuenta FREE a mano: con el equipo justo en el límite por una invitación pendiente de un activo, el dueño no puede invitar a otro; después de que el activo acepta y recibe "Ya sos parte...", el dueño sí puede.

**A.6. Invitación a una persona que nunca fue empleada** (camino normal): invitá, aceptá, queda activa con los permisos de la invitación. Tiene que ver: éxito y que la tienda aparece en su lista.

### B. No se puede ver todavía a mano (dependen de la etapa 9)

Necesitan abrir un turno desde el POS (etapa 9, todavía no hecha) y ver el historial de turnos (etapa 13). Los tests automáticos ya cubren estos casos (ver arriba), pero hasta la etapa 9 no hay forma de verlos en pantalla:

- **B.1 (punto 1 del plan).** Con un empleado con un turno abierto desde el POS, quitarlo del equipo: en el historial de Cajas su turno aparece "cerrado al desactivar, sin conteo". Al abrir esa caja, el monto anterior es el esperado.
- **B.2 (punto 2 del plan).** Sacarle "Operar caja" a otro empleado con turno: igual ("cerrado al sacar el permiso", sin conteo), y el empleado sigue en el equipo.
- **B.3.** Renunciar con un turno abierto: igual que B.1.
- **B.4.** La pantalla de Cajas de otra pestaña, ya abierta, deja de mostrar el turno como abierto tras la baja (revalidación).

### C. Lo que los tests no cubren

- Mails: baja ("Ya sos parte del equipo de ... " al removido), renuncia (al dueño) y aviso de aceptación al dueño. Verificá asunto y que lleguen una sola vez.
- Visual: el mensaje "Ya sos parte del equipo..." en la pantalla de aceptación (`/invite/<token>`) en es y en en (cambiar idioma desde la URL: `/en/invite/<token>`).
- Varios dispositivos: aceptar la invitación desde el celular con el empleado y ver Empleados desde la computadora del dueño.
- Sin conexión (modo avión del navegador): con el dueño en Empleados, activar modo avión y pulsar "Quitar": tiene que mostrar un error de red y la fila sigue activa; al volver la conexión y reintentar, funciona. (Esta etapa no cambia nada offline; es una verificación de que no se rompe.)

## Archivos tocados

- `__tests__/features/cash-registers/lock-order/lifecycle-lock-order.test.ts` (nuevo)
- `__tests__/features/employees/accept-invitation.service.test.ts` (nuevo)
- `__tests__/features/cash-registers/employee-lifecycle-blockers.dbtest.ts` (nuevo)
- `agent-os/specs/2026-11-10-cajas/reviews/stage-14a-tests-1.md` (este informe)
- `agent-os/specs/2026-11-10-cajas/tasks.md` (solo la línea `Estado:` de la etapa 14a)
