# Revisión del plan de cajas, vuelta 3 (2026-11-10)

Revisé `planning/requirements.md` (con §13.4), `spec.md` y `tasks.md` corregidos, y `reviews/plan-review-2.md`, contra el
código de `feature/v-checkout-counter` (v0.105.97) y contra `agent-os/standards/feature-pipeline.md`. Es la última vuelta
automática.

## Resultado: CON OBSERVACIONES

No hay bloqueantes ni importantes. Los 14 hallazgos de la vuelta 2 están resueltos.

Lo nuevo de esta vuelta también está bien:
- **El aporte con la caja libre**, con su `CHECK` y el orden sucursal → caja.
- **El rechazo de la invitación aceptada por un empleado activo (T27)**, con su orden de bloqueos dentro de la transacción de hoy.

Quedan cuatro hallazgos menores. El escritor los puede corregir sin consultar al usuario:
- la partición de la etapa 14, que ya decidí (hallazgo 1);
- la base de pruebas, que ya existe (hallazgo 2);
- dos detalles de T27 (hallazgos 3 y 4).

---

## 1. Hallazgos de la vuelta 2: verificación

| # | Estado | Cómo lo verifiqué |
|---|---|---|
| 1. Invitación de un empleado activo | Resuelto | 4.0 (`lockStoreEmployeeByUserForCashData`, fila de la tabla), 4.12, 5.2, 8, 9, 9.1, T27, 11.1 (fila propia, "cambio para todas las tiendas") y etapa 14. Comparé el orden con `invitation-acceptance.service.ts:57-78`: ver la sección 3. Quedan dos detalles (hallazgos 3 y 4) |
| 2. Aporte con la caja libre | Resuelto | 4.8, 4.17, el `CHECK` de 3.4 y 3.6.6, la tabla de 4.0, 8, 9.1 y las etapas 1, 5, 6 y 16. Ver la sección 3 |
| 3. Etapa 9 fuera de la ventana | Resuelto | `tasks.md:17`, encabezado de la etapa 9, spec 12 y T31 |
| 4. Leer el modo después de la tienda | Resuelto | Regla en 4.0, aplicada en 4.3, 4.8 (con aporte), 4.16 y 4.17. Test de orden de la etapa 3 |
| 5. Cosas de cajas visibles sin cajas | Resuelto | 6.1, 6.2, 4.18, sección 8, etapa 9 (`useMyCashShift`, prueba manual 7) y etapa 11 (criterio y prueba 9) |
| 6. Redacción del orden de bloqueos | Resuelto | Punto 1 con `create-branch.service.ts:62` (verificado: `FOR UPDATE` sobre `stores`). 4.12 y 4.17 explican por qué el retiro no toma la sucursal. "Sobre filas de cajas ni de `store_employees`" en 4.0 y T22. La cita `process-mp-refund.service.ts:185-200` coincide con el código |
| 7. Últimas órdenes en "Sin cajas" | Resuelto | Coincide con §13.4: sin turno, toda la tienda; con turno, solo el turno. Está en 2, 5.2, 6.1, 11.2 y la etapa 12 (tests y prueba manual 2) |
| 8. Sacar una tienda de la lista de prueba | Resuelto | Última fila de la sección 8 y tarea de la etapa 20 |
| 9. Gastos en la tabla de bloqueos | Resuelto | 4.0 (crear y anular), 4.15, 8, 9.1 y etapa 18 |
| 10. `Decimal(14, 2)` | Resuelto | Todas las columnas de dinero de 3.2. `CASH_AMOUNT_MAX = 99_999_999_999.99` entra en `Decimal(14, 2)` y en un `number` sin perder precisión |
| 11. Base de pruebas | Resuelto, con texto viejo | T28 y la etapa 3 la exigen, pero hablan de una base que "se evalúa". Ya existe: hallazgo 2 |
| 12. Prueba manual que escribía en producción | Resuelto | 4.13: `notifyStaleCashShifts({ now, staleAfterMs })`. Etapa 15: `dbtest` con umbral corto y prueba manual 5 sin SQL |
| 13. Tamaño y dependencias | Resuelto | 8a y 8b. La 13 depende de 6, 8a y 10; la 16, de 12. La 14 sigue grande: hallazgo 1 |
| 14. `isMain` | Resuelto | No queda en el modelo, el índice, el relleno, 4.0, 4.2 ni los tests. Solo lo nombran T30 y las notas de cambios |

---

## 2. Cobertura de requisitos

| Requisito | Spec | Etapa |
|---|---|---|
| §2 Modo opcional; tres modos; R1 "Sin cajas" | 3.1, 3.2, 4.1, T17 | 1, 5, 6 |
| §3 Cajas con nombre; "Caja principal" sola; las demás, quien configura | 3.2, 4.2, T10, T30 | 1, 5, 6 |
| §3 Varios turnos por sucursal; Q4 uno por persona y tienda | 3.4, T19 | 1, 3 |
| §3 Turno atado a la persona; no se reabre; sin cierre automático | 4.3, 4.4, 4.5 | 3, 4 |
| §3 POS fijo en la sucursal del turno; sin turno, la última (R-12) | 4.0, 6.1 | 7, 9 |
| §3 Solo cajas libres; pase de caja con diferencia visible | 4.3 (`previousShiftId`), 4.13 | 3, 9, 15 |
| §4 "Quedaron $X", conteo, motivo y aviso | 4.3, 6.1 | 3, 9, 15 |
| §5 Tabla de casos; MP verificado | 4.0, 4.9, 5.1, `mpVerified` | 7, 9 |
| §5 + P3 (b) Efectivo sin turno fuera del POS | 4.0, 4.9, 6.2 | 7, 11 |
| §5 Arqueo de todos los métodos | 4.5, `CashShiftMethodTotal` | 4, 10 |
| §6 Reembolso con dos opciones; seña; MP nunca; R4 | 4.10, 4.11, 6.2 | 8a, 8b, 11 |
| §7 Turno congelado, ajustes, tres números, correcciones; P6; P7 | 3.2, 4.6, 4.9, 4.11, T6 | 4, 7, 8a, 8b, 13 |
| §7 R6 | 4.9, 7 | 8a, 11 |
| §8 Movimientos, categorías, proveedor con autocompletado | 4.7 | 4, 10 |
| §8 + R3 Pagos a proveedor con plata asignada | 4.8 | 16 |
| §13.4 Aporte del dueño sin turno | 4.17, 4.8, 3.4 (`CHECK`) | 1, 5, 6, 16 |
| §8 "Al cerrar" y "registrado al cierre" | 4.5, 4.7 | 4, 10 |
| §9 Conteo, retiro, lo que queda; cierre ciego; tolerancia; quién cierra | 4.5 | 4, 10, 13 |
| §9 Ticket y mail | 4.13, 6.3 | 12, 15 |
| §10 Desactivar o renunciar cierra el turno | 4.12 | 14 |
| §10 No archivar ni cerrar la tienda con turnos; Q3 | 4.12 | 14 |
| §10 Sin conexión con choques (P2 (a)) | 4.16 | 19 |
| §11 Cinco permisos; P5 (a) | 3.3, 7 | 2 |
| §11 Historial solo para dueño y supervisor | 7, 6.3 | 13 |
| §12 Balance, chips, CSV, día argentino; P4 (a) discriminado | 4.14 | 17 |
| §12 Avisos (✅ y 💡) | 4.13 | 3 a 14 (enganche), 15 |
| §12 Límite por plan y bajada de plan | 4.2, T11 | 1, 5 |
| R7 y S5 Gastos fuera de caja con foto | 4.15 | 18 |
| R8 y R9 | 3.2 | 1, 6 |
| S1 y S2 + Q1 | 4.4, 4.5, 6.1 | 3, 10, 12 |
| §13.4 Últimas órdenes: toda la tienda sin turno, solo el turno con turno | 6.1, 11.2 | 12 |
| S3 y S4 | 4.7, 4.8 | 4, 8a, 16 |
| S6 | 4.0, 4.1, 4.3 | 3, 5 |
| S7 | 4.2, 4.12 | 5, 14 |
| S8 | 4.12 | 14 |
| §13.4 Rechazar la aceptación de un empleado activo | 4.12, T27, 11.1 | 14 |
| S9 y S10 | 4.14 | 17 |
| S11 | 4.13 | 13, 15 |
| S12 | 4.13, 6.3 | 12, 16 |
| Q2 "Retirar efectivo" | 4.17 | 5, 6 |
| P1 (c) Bandera | 4.18, 12 | 1 a 20 |
| §13.4 Base de pruebas | T28, 9 | 3 (texto viejo: hallazgo 2) |
| 13.2 R-11, R-12 y zonas de Arturo | 11 | 9, 12 |

Todo ✅ y todo 💡 adoptado está en el spec y en una etapa.

No encontré contradicciones con el usuario. El aporte agrega dos condiciones que "igual que Retirar efectivo" no dice: un
modo distinto de "Sin cajas" y que la caja no esté bloqueada por el plan. Las dos están justificadas (nadie podría abrir
un turno para usar esa plata), no impiden el caso que pidió el usuario y se corrigen con un retiro.

---

## 3. Verificación de lo nuevo

### Aporte con la caja libre (4.8, 4.17, `CHECK`)

**`CHECK`.** `shift_id IS NOT NULL OR category IN ('OWNER_WITHDRAWAL', 'OWNER_CONTRIBUTION')`:
- es válido en Postgres y la migración todavía no se aplicó;
- el tipo de cada categoría lo chequea el servicio, como el resto;
- el `onDelete: Cascade` del turno no lo afecta.

**Orden: tienda `KEY SHARE` → modo → sucursal `KEY SHARE` → caja `NO KEY UPDATE` → insert → caja.** Lo comparé con cada camino que toma la sucursal o la caja:
- **Archivar sucursal** (tienda `KEY SHARE` → sucursal `FOR UPDATE` → cajas `NO KEY UPDATE`). Los dos se ordenan en la sucursal y no hay ciclo.
  - Era la razón para tomarla: aparte de cerrar y del cierre sin conteo, que necesitan un turno abierto (y el archivado los rechaza), los únicos caminos que **suben** `lastClosedCash` son aportar y asignar con aporte. Los dos toman la sucursal antes.
  - El razonamiento de 4.17 es correcto.
- **Archivar caja** (tienda → sucursal `KEY SHARE` → advisory → caja). Se ordenan en la caja, y el archivado lee `lastClosedCash` después del bloqueo.
- **Abrir** (tienda → empleado → sucursal → caja). Es el mismo orden. Una de las dos ve a la otra: el aporte ve el turno, o la apertura ve el efectivo ya sumado.
- **Cerrar y cierre sin conteo** (tienda → caja → turno). No toman la sucursal y sus inserts (`cash_movements`, `cash_shift_method_totals`) no llevan `branch_id`. No hay ciclo.
- **Cambiar sucursal principal y crear sucursal** (tienda `FOR UPDATE`). Se ordenan en la tienda.
- **Pasar a "Sin cajas"** (tienda `FOR UPDATE`). El aporte lee el modo con la tienda ya en `KEY SHARE`, así que no puede colarse en el medio del cambio.

**Asignar con aporte:**
- Con turno abierto: tienda → sucursal → caja `NO KEY UPDATE` → turno `SHARE`. Es el mismo orden que el cierre (caja antes que el turno). La lectura del turno abierto es estable, porque abrir y cerrar pasan por la caja.
- Con la caja libre: llama a `recordRegisterCashBetweenShiftsData`, que no toma bloqueos propios. Correcto.

### T27: orden de bloqueos en `invitation-acceptance.service.ts`

Hoy la transacción (`:57-78`) hace el `upsert` del empleado y después `acceptStoreInvitationData`, que es un `UPDATE` condicionado a `PENDING`. El plan antepone tienda `KEY SHARE` → `store_employees` `NO KEY UPDATE` por `(store_id, user_id)` → rechazo si `is_active`.

- **Contra quitar empleado, renunciar y editar permisos** (tienda `KEY SHARE` → empleado `NO KEY UPDATE`). Es el mismo orden. La aceptación espera a la baja, ve la fila inactiva y la reactiva. El turno ya lo cerró la baja.
- **Contra cerrar la tienda y el cierre automático** (tienda `FOR UPDATE` → `deactivateStoreEmployeesByStoreData`, `deactivate-store-employees.data.ts:20`). La aceptación espera en la tienda, antes de tocar el empleado. Con el orden de hoy, la aceptación tomaba primero la fila del empleado. El cambio también ordena ese cruce.
- **Contra una apertura.** No hay apertura posible sin una fila activa, y una fila activa hace que la aceptación rechace.
- **Otros caminos.** Ninguno que tome la invitación pide después la fila del empleado. `insertInvitationAtomicData` (`insert-store-invitation.data.ts:33-41`) solo cuenta, bajo un advisory propio.
- **Rechazo.** Se lanza antes del `upsert` y de `acceptStoreInvitationData`, así que todo se revierte y no hay efectos posteriores.
- **Todas las escrituras de `store_employees`.** Son el `upsert` de `insert-store-employee.data.ts:40`, `update-store-employee.data.ts:17` y `:41`, y `deactivate-store-employees.data.ts:20`. Todas están en 4.12.

Quedan dos detalles (hallazgos 3 y 4).

---

## 4. Hallazgos

### Menores

**1. (menor) La etapa 14 pasa los ~15 archivos y junta tres temas. Decisión: partirla en 14a y 14b.**
- **Dónde:** `tasks.md:488-526`; la estimación (`tasks.md:724`); los "Depende de" de las etapas 15 y 16.
- **Qué está mal.**
  - La propia guía del escritor (`.claude/agents/feature-plan-writer.md:66`) dice: "si una etapa supera unos 15 archivos de código, partila".
  - La 14 toca unos 24 archivos, casi todos existentes y de zonas de Arturo:
    - 2 de empleados (`data/`), el servicio de gestión, un servicio nuevo para renunciar y 2 acciones;
    - la aceptación de invitaciones;
    - 2 servicios de archivar sucursal, cerrar tienda (servicio y acción) y el cierre automático;
    - 4 archivos de datos nuevos;
    - el aviso previo de archivar (acción y diálogo);
    - los mensajes.
  - Mezcla tres temas que no dependen entre sí: las bajas de empleados (§10, S8), la aceptación de invitaciones (T27) y el archivado o cierre de sucursales y tiendas (S7, Q3, T16).
  - Además, "Depende de: 4 y 5" no alcanza para la prueba manual. La prueba 1 abre caja desde el POS (etapa 9) y mira el historial (etapa 13); la 3 usa "Retirar efectivo" desde la pantalla (etapa 6). Como las etapas van en orden, no rompe nada, pero tiene que estar escrito.
- **Qué propongo:**
  - **14a. Empleados: bajas, quitar "Operar caja" e invitaciones.**
    - Archivos: `cash-locks.data.ts` (las dos funciones de empleado), `update-store-employee.data.ts`, `get-employee-diff-snapshot.data.ts`, `employee-management.service.ts`, el servicio nuevo de renunciar, `leave-store.action.ts`, `edit-employee.action.ts`, `invitation-acceptance.service.ts` y los mensajes.
    - Tests: los casos de empleado e invitación de `lifecycle-lock-order.test.ts`, el unitario de la aceptación y un `dbtest` con la carrera apertura ↔ baja.
    - Depende de 4. Para la prueba manual, también de 9 y 13.
  - **14b. Sucursales y tienda: archivar, cerrar y cierre automático.**
    - Archivos: `delete-branch`, `transfer-main-and-delete-branch`, `delete-store` (servicio y acción), `force-close-abandoned-stores`, los cuatro archivos de datos nuevos, `features/stores/constants/messages.ts`, el aviso previo de archivar y los mensajes.
    - Tests: los casos de sucursal y tienda del test de orden, y su `dbtest`.
    - Depende de 5. Para la prueba manual, también de 6.
  - Las dos van en la ventana de cuidado, y cada una tiene su aviso a Arturo. La 15 pasa a depender de 14a y 14b; la 16, de 14b (el archivado bloquea por pendientes).
  - La estimación sigue en unos 2,5 días: 1,25 cada una.
  - **Otras etapas grandes.** Por la misma cuenta, las etapas 3, 4 y 5 tienen entre 19 y 23 archivos cada una. No propongo partirlas: son archivos nuevos de una feature aislada, detrás de la bandera, sin llamadores existentes, y casi la mitad son acciones y esquemas de pocas líneas. Si el escritor quiere, la 5 se parte barato en 5a (ajustes y cajas) y 5b (retirar y aportar), porque el aporte se sumó recién.

**2. (menor) El plan sigue tratando la base de pruebas como algo por armar, y ninguna etapa le aplica la migración.**
- **Dónde:**
  - `spec.md:1360` (T28: "El plan no elige proveedor: el usuario evalúa Supabase en local");
  - `spec.md:1377` ("Queda una tarea del usuario antes de la etapa 3");
  - `spec.md:1426` ("hacia el ~17/11");
  - `spec.md:1514` y la sección 9 (los `dbtest` de la etapa 1 "corren al empezar la 3");
  - `tasks.md:51`; `tasks.md:96` ("El proveedor lo elige el usuario (se evalúa Supabase en local)");
  - `tasks.md:747-748` ("hacia el ~17/11… es R-02, del usuario").
- **Qué está mal.**
  - La base existe desde hoy: Supabase local, `lanzate_test` en `127.0.0.1:54322`, con las 100 migraciones (§13.4 y `feature-pipeline.md` §4 y §5).
  - Además, no es R-02. R-02 es separar la base de desarrollo de la de producción, y eso sigue sin hacerse (`feature-pipeline.md:61`).
  - Falta una tarea: la etapa 1 aplica `add_cash_registers` a la base real, pero ninguna etapa la aplica a la base de pruebas. La etapa 3 exige esa base "con las migraciones aplicadas (incluida la de la etapa 1)" y nadie lo hace.
- **Qué propongo:**
  - **Etapa 1.** Después de `migrate deploy` sobre la base real, aplicar la migración a la base de pruebas con el comando de `feature-pipeline.md` §4 (`PRISMA_DIRECT_URL="…127.0.0.1:54322/lanzate_test" bunx prisma migrate deploy`), y leer que Prisma diga `127.0.0.1:54322` antes de seguir. `main-register-on-branch.dbtest.ts` se corre en la misma etapa 1, no en la 3.
  - **T28, etapa 3 y sección 9.** La base es requisito desde la etapa 1 y ya existe. Si `test:db` no conecta, se devuelve `BLOQUEADO` pidiendo que se levante con `start-test-db.ps1` (`feature-pipeline.md` §5); nunca se usa otra base. Remitir a `feature-pipeline.md` §4 y §5 en vez de `agent-os/test-database.md`.
  - **Spec 12 y supuestos de `tasks.md`.** Sacar "hacia el ~17/11", "si no está, la etapa 3 espera" y "es R-02". Si eso adelanta la etapa 3, recalcular los hitos de 12.
  - **Notas de cambios.** En la nota 11 de "Cambios por revisión 2", sacar "sin elegir proveedor".

**3. (menor) T27: dos invitaciones pendientes al mismo mail, aceptadas a la vez, se siguen pisando.**
- **Dónde:** spec 4.0 (`lockStoreEmployeeByUserForCashData`: "Sin fila → la persona nunca fue empleada"), 4.12; `insert-store-employee.data.ts:40-53`; `invitation.service.ts:27-53`.
- **Qué está mal.**
  - Nada impide dos invitaciones `PENDING` al mismo mail: `insertInvitationAtomicData` solo cuenta contra el límite.
  - Si la persona nunca fue empleada, el `SELECT … FOR NO KEY UPDATE` de las dos aceptaciones no encuentra fila y no bloquea nada. Las dos pasan el chequeo y hacen el `upsert`. Con el `upsert` nativo de Prisma (`INSERT … ON CONFLICT DO UPDATE`), la segunda espera a que la primera confirme y después pisa sus permisos.
  - Es lo que T27 quiere impedir, aunque la ventana sea mínima: la misma persona tiene que aceptar dos invitaciones en el mismo instante. No hay turno en juego: la fila recién creada no pudo abrir uno.
- **Qué propongo.** Antes del `SELECT`, tomar `pg_advisory_xact_lock(hashtext('employee_accept:' || storeId || ':' || userId))`. Otra opción es reusar el advisory `employee_limit:<storeId>` de `insert-store-invitation.data.ts:33`. Así la segunda aceptación ve la fila activa y rechaza. Un caso más en el test de orden de la etapa 14 (o 14a).
  - **Opcional.** Mover `lockStoreEmployeeByUserForCashData` a `features/employees/data/`: no es de cajas, corre en todas las tiendas y es de la zona de Arturo.

**4. (menor) T27: la invitación rechazada queda `PENDING` y ocupa un lugar del límite de empleados.**
- **Dónde:** spec 4.12 ("la invitación queda `PENDING` y el dueño la puede cancelar"); etapa 14, `dbtest` ("la invitación sigue `PENDING`"); `insert-store-invitation.data.ts:35-41`.
- **Qué está mal.**
  - `insertInvitationAtomicData` cuenta `activos + pendientes` contra el límite del plan. Una invitación que nunca se va a poder aceptar le ocupa un lugar al dueño hasta que la cancele o venza.
  - El dueño no se entera: el rechazo solo lo ve el invitado.
  - En FREE, con el límite justo, puede impedirle invitar a otra persona sin que sepa por qué.
- **Qué propongo:** una de dos, a criterio del escritor (no cambia la decisión del usuario, que es rechazar la aceptación):
  - (a) al rechazar, marcar la invitación `CANCELLED` en una sentencia aparte, después del `rollback`, como `declineInvitationService`;
  - (b) dejarla `PENDING`, pero escribir en 4.12 que ocupa un lugar y que el mensaje al invitado le sugiere rechazarla.

  Recomiendo (a). Ajustar el `dbtest` y la prueba manual 6.

### Verificaciones que dieron bien
- **Citas nuevas o tocadas.** Coinciden:
  - `invitation-acceptance.service.ts:57-78`;
  - `insert-store-employee.data.ts:40-53`;
  - `create-branch.service.ts:62`;
  - `process-mp-refund.service.ts:185-200`;
  - `insert-store-invitation.data.ts:33`.
- **Bandera.** Lo único nuevo que corre sin bandera es T27, y está marcado como cambio para todas las tiendas en 4.18, 11.1 y la etapa 14, con aviso explícito a Arturo.
- **Migración.** Sigue siendo aditiva. El `CHECK` nuevo va sobre una tabla nueva.
- **Estimación.** Suma 37,5. Los hitos de 12 son coherentes con 3 y 4 días por semana (salvo lo que cambie el hallazgo 2).

---

## 5. Preguntas para el usuario

Ninguna. Los cuatro hallazgos se resuelven en el plan sin decisiones de producto.

---

## 6. Archivos tocados

- `agent-os/specs/2026-11-10-cajas/reviews/plan-review-3.md` (este informe).
