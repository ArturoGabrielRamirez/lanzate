# Revisión del plan de cajas, vuelta 2 (2026-11-10)

Revisado: `planning/requirements.md` (con §13.3), `spec.md` y `tasks.md` reescritos, y `reviews/plan-review-1.md`, contra el
código de `feature/v-checkout-counter` (v0.105.97).

## Resultado: BLOQUEADO

No hay bloqueantes. Hay **3 importantes**, y la escala no deja otra categoría. Los tres se arreglan con pocas líneas en el
plan, sin rediseñar nada:
- un camino que cambia permisos de un empleado activo y saltea S8;
- el "Aporte del dueño" de R3 no se puede registrar con la caja libre;
- la etapa 9 falta en la ventana de cuidado del lanzamiento.

Lo central de esta vuelta está bien:
- **Orden de bloqueos.** Lo verifiqué contra la tabla de compatibilidad de Postgres y contra todos los caminos del repo que toman tienda, sucursal, orden y stock. No encontré ciclos.
- **Bandera.** Cubre los caminos de servidor.
- **Hallazgos de la vuelta 1.** Los 25 están resueltos.

---

## 1. Hallazgos de la vuelta 1: verificación

| # | Estado | Cómo lo verifiqué |
|---|---|---|
| 1 Ciclos por claves foráneas | Resuelto | Ver la sección 3. Movimiento ↔ cierre: el `INSERT` pide la caja `KEY SHARE`, que no choca con el `NO KEY UPDATE` del cierre. Cierre ↔ cierre automático: los turnos se cierran antes del `FOR UPDATE` (`force-close-abandoned-stores.service.ts:82-83`). Bajas: leen el turno sin bloquear y siguen caja → turno |
| 2 Valor por defecto de supervisar | Resuelto | P5 (a). Sección 7 y etapa 2 coinciden. La diferencia con los Encargados que ya existen quedó escrita |
| 3 Cierre ciego de supervisores | Resuelto | Q1, en 4.4, 4.5, 6.1 y en los tests de las etapas 3, 4 y 10 |
| 4 `MP_REVERSAL` doble o ausente | Resuelto | Revisé `record-mp-refunds.data.ts:46-61` y `:63-92`, y `process-mp-refund.service.ts:162`, `:185-200`, `:232` y `:237`. Las seis llamadas, con `orderRefundId @unique` y `ON CONFLICT DO NOTHING`, cubren todos los órdenes de llegada |
| 5 Tiendas reales a medio construir | Resuelto | Ver la sección 4 (quedan detalles: hallazgos 3 y 5) |
| 6 Apertura contra baja | Resuelto | `FOR SHARE` contra `FOR NO KEY UPDATE` sobre `store_employees`. Cuando la baja confirma primero, el `WHERE is_active` se vuelve a evaluar y la apertura no encuentra la fila |
| 7 Supervisor sin acceso a Cajas | Resuelto | Bien corregido: la barra que se usa es `StoreSideNav` (`layout.tsx:117`), y el filtro por índice está en `store-side-nav.tsx:91-96` |
| 8 Efectivo que no se puede retirar | Resuelto | 4.17 y T24 |
| 9 Corte del lanzamiento | Resuelto | P1 (c). Ver el hallazgo 3 sobre la ventana |
| 10 a 25 | Resueltos | Cada uno está en el lugar que dice "Cambios por revisión 1". El 24: no queda `LATE_MP_CONFIRMATION` ni el atajo `K` |

---

## 2. Cobertura de requisitos

| Requisito | Spec | Etapa |
|---|---|---|
| §2 Modo opcional; tres modos; R1 "Sin cajas" | 3.1, 3.2, 4.1, T17 | 1, 5, 6 |
| §3 Cajas con nombre; "Caja principal" sola; las demás, quien configura | 3.2, 4.2, T10 | 1, 5, 6 |
| §3 Varios turnos por sucursal; Q4: uno por persona y por tienda | 3.4 | 1, 3 |
| §3 Turno atado a la persona; no se reabre; no se cierra solo | 4.3, 4.4, 4.5 | 3, 4 |
| §3 POS fijo en la sucursal del turno; sin turno, recuerda la última (R-12) | 4.0 `CASH_SHIFT_OTHER_BRANCH`, 6.1 | 7, 9 |
| §3 Solo cajas libres; pase de caja con diferencia visible | 4.3, `previousShiftId` | 3, 9, 15 |
| §4 "Quedaron $X", conteo, motivo y aviso | 4.3, 6.1 | 3, 9, 15 |
| §5 Tabla de casos; MP verificado | 4.0, 4.9, 5.1, `mpVerified` | 7, 9 |
| §5 + P3 (b) Efectivo sin turno fuera del POS | 4.0, 4.9, 6.2 | 7, 11 |
| §5 Arqueo de todos los métodos | 4.5, `CashShiftMethodTotal` | 4, 10 |
| §6 Reembolso con dos opciones; seña; MP nunca; R4 | 4.10, 4.11, 6.2 | 8, 11 |
| §7 Turno congelado, ajustes, tres números, correcciones; P6 sin "QR tarde"; P7 | 3.2, 4.6, 4.9, 4.11, T6 | 4, 7, 8, 13 |
| §7 R6 | 4.9, 7 | 8, 11 |
| §8 Movimientos, categorías, proveedor con autocompletado | 4.7 | 4, 10 |
| §8 + R3 Pagos a proveedor con plata asignada | 4.8 | 16 (ver hallazgo 2) |
| §8 "Al cerrar" y "registrado al cierre" | 4.5, 4.7 | 4, 10 |
| §9 Conteo, retiro, lo que queda; cierre ciego; tolerancia; quién cierra | 4.5 | 4, 10, 13 |
| §9 Ticket y mail | 4.13, 6.3 | 12, 15 |
| §10 Desactivar o renunciar cierra el turno | 4.12 | 14 |
| §10 No archivar ni cerrar la tienda con turnos; Q3 | 4.12 | 14 |
| §10 Sin conexión, con choques (P2 (a)) | 4.16 | 19 |
| §11 Cinco permisos y P5 (a) | 3.3, 7 | 2 |
| §11 Historial solo para dueño y supervisor | 7, 6.3 | 13 |
| §12 Balance, chips, CSV, día argentino; P4 (a) discriminado | 4.14 | 17 |
| §12 Avisos (✅ y 💡) | 4.13 | 3 a 14 (enganche), 15 |
| §12 Límite por plan y bajada de plan | 4.2, T11 | 1, 5 |
| R7 y S5 Gastos fuera de caja con foto | 4.15 | 18 |
| R8 y R9 | 3.2 | 1, 6 |
| S1 y S2 + Q1 | 4.4, 4.5, 6.1 | 3, 10, 12 |
| S3 y S4 | 4.7, 4.8 | 4, 8, 16 |
| S6 | 4.1 | 5 (ver hallazgo 4) |
| S7 | 4.2, 4.12 | 5, 14 |
| S8 | 4.12 | 14 (ver hallazgo 1) |
| S9 y S10 | 4.14 | 17 |
| S11 | 4.13 | 13, 15 |
| S12 | 4.13, 6.3 | 12, 16 |
| Q2 "Retirar efectivo" | 4.17 | 5, 6 |
| P1 (c) Bandera | 4.18, 12 | 1 a 20 |
| 13.2 R-11, R-12 y zonas de Arturo | 11 | 9, 12 |

Todo ✅ y todo 💡 adoptado figura en el spec y en una etapa. Hay dos con huecos, que van en los hallazgos 1 y 2.

---

## 3. Orden de bloqueos (4.0): verificación

**Compatibilidad de bloqueos de fila en Postgres** (de más débil a más fuerte: `KEY SHARE`, `SHARE`, `NO KEY UPDATE`,
`UPDATE`):
- `KEY SHARE` choca solo con `UPDATE`.
- `SHARE` choca con `NO KEY UPDATE` y con `UPDATE`.
- `NO KEY UPDATE` choca con `SHARE`, con `NO KEY UPDATE` y con `UPDATE`.

Un `UPDATE` toma `UPDATE` solo si cambia una columna con un índice único, ni parcial ni por expresión, que pueda servir de
clave foránea. Si no, toma `NO KEY UPDATE`. Lo revisé así:
- **`cash_registers`.** Los índices de nombre y de principal son parciales o por expresión: renombrar, archivar y cambiar `is_main` toman `NO KEY UPDATE`.
- **`cash_shifts`.** El índice `[storeId, clientReferenceId]` es completo, pero ningún camino cambia esas columnas.
- **`cash_movements`.** `supplier_payment_id` no se actualiza.
- **`store_employees`.** Las bajas y la edición no tocan `store_id` ni `user_id`.

El razonamiento de T22 es correcto.

**Contra los caminos reales del repo:**
- **Tienda.** La toman `FOR UPDATE`:
  - `delete-store.service.ts:99`;
  - `force-close-abandoned-stores.service.ts:83`;
  - `set-main-branch.service.ts:33`;
  - `create-branch.service.ts:62`, que el punto 1 de 4.0 no lista (hallazgo 6);
  - y, ahora, los ajustes al pasar a "Sin cajas".

  Ninguno de ellos espera después una caja, un turno ni una fila de empleado tomada por un camino de caja que ya tenga la tienda. `create-branch` inserta la caja de una sucursal recién creada, que nadie más ve. Nadie más usa `FOR SHARE` sobre `stores`, así que el `NO KEY UPDATE` de los ajustes solo se ordena con otras ediciones de la tienda.
- **Sucursal.** La toman `FOR UPDATE`:
  - `lockBranchesForUpdate`, en `delete-branch.service.ts:69` y `transfer-main-and-delete-branch.service.ts:57`;
  - la transferencia de stock.

  Todo camino de caja que toca una sucursal la toma antes que la caja. Los que no la toman (cierre, retiro, movimientos, pagar) no insertan filas con `branch_id`. Archivar la sucursal puede esperar una caja tomada por un cierre o un retiro, y ninguno de los dos pide después la sucursal: no hay ciclo.
- **T26.** Tomar la tienda `KEY SHARE` antes de `lockBranchesForUpdate` es correcto. Además cierra un ciclo que ya existía: archivar sucursal (sucursal `UPDATE` → inserts con `store_id`) contra "Cambiar sucursal principal" o el cierre automático (tienda `UPDATE` → `UPDATE` de sucursales).
- **Orden y stock.** Los caminos de ventas toman el turno `SHARE` después de la orden y, en el reembolso con devolución, antes del stock. Quien tiene un turno en `NO KEY UPDATE` (cerrar, revelar, corregir, cerrar sin conteo) solo pide después filas de caja, y la tienda ya la tiene. El punto 3 se sostiene: no hay ciclo con `variant_inventory` ni con lotes.
- **4.11.** El razonamiento del `SHARE` también se sostiene en READ COMMITTED: el cierre calcula el esperado en sentencias posteriores a tomar el turno, así que ve el reembolso confirmado por quien lo hizo esperar.
- **T16.** Es correcto:
  - un turno por transacción, antes del `FOR UPDATE`;
  - adentro, se vuelve a mirar si quedó alguno abierto;
  - y `getStoresOfAnonymizedOwnersData` vuelve a traer la tienda en la próxima corrida, porque sigue con `deletedAt` nulo.

  La desactivación de empleados de la transacción de hoy queda bajo la tienda `FOR UPDATE`, y toda apertura entra antes por la tienda.

Quedan detalles de redacción (hallazgo 6) y un caso de concurrencia (hallazgo 4). Ninguno es un ciclo.

---

## 4. Bandera: qué puede ver una tienda real con la bandera apagada

- **Servidor.** `getStoreCashSettingsData` es el único lugar que lee el modo y devuelve `DISABLED`. Con eso, ningún camino de las etapas 7 y 8 hace nada nuevo:
  - `resolvePaymentCashShift` devuelve `null`;
  - `cashSource` se ignora;
  - `reason` solo se pide con un turno cerrado;
  - el helper de MP no encuentra turno.

  En la 14, los bloqueos nuevos no encuentran turnos ni efectivo, porque toda caja de una tienda real tiene `lastClosedCash = 0`. Las acciones que escriben rechazan con `CASH_REGISTERS_NOT_AVAILABLE`. Bien.
- **Lo que sí se filtra o cambia para tiendas reales,** además de lo que 4.18 ya acepta (`paidAt`, "Caja principal", R-12):
  - la línea "Sin caja" en cada pago del detalle (etapa 11): hallazgo 5;
  - el alcance por sucursal del cajón y del widget de últimas órdenes (etapa 12): hallazgo 7;
  - la etapa 9, que cambia el checkout y la cola del POS de todas las tiendas y no está en la ventana: hallazgo 3.
- **Otras pantallas.** Revisé dónde se recorren los permisos y los límites: `PERMISSION_KEYS` y `PERMISSION_LABELS` solo los usan los dos diálogos, y `plan-card.tsx` y `get-plan-limit-overages.service.ts` leen campos sueltos de `ACCOUNT_LIMITS`. Las casillas y el límite nuevo no aparecen en ninguna otra pantalla.

---

## 5. Hallazgos

### Importantes

**1. (importante) Aceptar una invitación pisa los permisos de un empleado activo, y puede quitarle "Operar caja" con el turno abierto (S8).**
- **Dónde:**
  - `features/employees/services/invitation-acceptance.service.ts:58`;
  - `features/employees/data/insert-store-employee.data.ts:40-53`;
  - spec 4.12 y 11.1; tasks, etapa 14.
- **Qué está mal.**
  - `insertStoreEmployeeData` es un `upsert` por `[storeId, userId]`, y su rama `update` copia los permisos de la invitación.
  - Ni `sendInvitationService` ni `inviteEmployeeAction` ni la aceptación chequean que la persona ya sea empleada activa.
  - Entonces, si el dueño invita el mail de un empleado que ya trabaja ahí y este acepta, sus permisos se reemplazan sin pasar por `editEmployeeService`.
  - Si la invitación trae "Operar caja" apagado, queda un turno abierto de alguien sin el permiso. Es justo lo que S8 prohíbe, y el camino no figura en 4.12.
- **Qué propongo** (zona de Arturo: sumarlo a 11.1 y a la etapa 14). Una de dos:
  - (a) La aceptación rechaza si ya hay una fila activa (`errors.employees.alreadyMember`). Es lo más simple y además arregla el problema de fondo: permisos cambiados sin dejar rastro en el historial.
  - (b) La aceptación sigue el camino de S8: tienda → empleado `NO KEY UPDATE` → cierre sin conteo, en la misma transacción.

  Recomiendo (a).

**2. (importante) El "Aporte del dueño" de R3 no se puede registrar con la caja libre, que es el caso típico.**
- **Dónde:** spec 4.8 ("sin turno abierto → `CASH_SHIFT_REQUIRED_FOR_CONTRIBUTION`"), 3.4 (el `CHECK`), 4.17.
- **Qué está mal.**
  - §8, confirmado en R3, dice: "Si la plata entra en ese momento, se registra además un ingreso 'Aporte del dueño'".
  - El ejemplo del usuario (el dueño deja $90.000 para Arcor, y Arcor viene en otro turno) ocurre casi siempre entre turnos, con la caja libre. El plan lo rechaza.
  - Si el dueño asigna sin aporte y mete la plata igual, el próximo turno cuenta $90.000 de más. Eso genera una "diferencia de apertura" con motivo obligatorio y aviso, cuando no hubo ningún error.
  - La única salida es que el dueño abra un turno, cargue el aporte y lo cierre.
- **Qué propongo.** El simétrico de 4.17: un ingreso sin turno.
  - Mismo orden: tienda → caja `NO KEY UPDATE` → sin turno abierto.
  - Inserta `INCOME / OWNER_CONTRIBUTION` con `shiftId = null` y hace `lastClosedCash += amount`.
  - Lo usa `assignSupplierPayment` con `contributeNow` cuando la caja está libre. Con turno abierto, sigue el camino actual.
  - El `CHECK` pasa a `shift_id IS NOT NULL OR category IN ('OWNER_WITHDRAWAL', 'OWNER_CONTRIBUTION')`. La migración todavía no se aplicó, así que no cuesta nada.
  - El detalle del turno siguiente ya muestra los "Retiros entre turnos": renombrarlos "Movimientos entre turnos".
  - Etapas 1 (el `CHECK`) y 16.

**3. (importante) La etapa 9 cambia el POS de todas las tiendas y no está en la ventana de cuidado del lanzamiento.**
- **Dónde:** `tasks.md:17`, la etapa 9 y la sección 12 del spec.
- **Qué está mal.** La etapa 9 toca, para toda tienda, aunque la bandera esté apagada:
  - `pos-checkout-form-content.tsx`: el `cashShiftId` en la venta y en la cola sin conexión, y los errores nuevos;
  - `pos-branch-selector.tsx`: la sucursal recordada, visible a propósito (R-12);
  - `pos-page-content.tsx` y `pos-header.tsx`;
  - `classify-sync-error.ts`.

  Son las pantallas más usadas el día del lanzamiento. Con la estimación del propio plan, las etapas 1 a 8 suman 11 días a 3 por semana, así que la 9 cae entre el ~7/12 y el ~11/12, justo en el borde de la ventana. Basta con un día de atraso para mergearla en la semana del lanzamiento sin que ninguna regla lo impida.
- **Qué propongo.** Sumar la etapa 9 a la ventana (`tasks.md:17`, la 9 y la sección 12). Si el lanzamiento necesita R-12 antes, ya está previsto sacarlo como PR chico.

### Menores

**4. (menor) La apertura tiene que leer el modo adentro de la transacción, después de tomar la tienda (S6).**
- **Dónde:** spec 4.3, "Validaciones" y "Transacción y bloqueos".
- **Qué está mal.** 4.1 toma la tienda `FOR UPDATE` al pasar a "Sin cajas", para que una apertura en curso lo haga esperar. Eso sirve solo si la apertura lee el modo **después** de su `KEY SHARE`. Si lo lee en la acción, antes de la transacción (el patrón habitual), puede abrir un turno en una tienda que se pasó a "Sin cajas" en el medio.
- **Qué propongo.** Escribir en 4.3 que `getStoreCashSettingsData(tx)` va después de la tienda. Pasa lo mismo con la apertura sin conexión (etapa 19).

**5. (menor) Cosas de cajas que se ven en tiendas sin cajas o fuera de la bandera.**
- **Dónde:** spec 6.2 ("Cada pago: … o 'Sin caja'") y 6.1; tasks, etapas 9 y 11.
- **Qué está mal.**
  - **La línea "Sin caja" de cada pago.** No dice que se oculte en `DISABLED`, y el criterio de la etapa 11 habla solo de "los diálogos". Desde la etapa 11, toda tienda real vería "Sin caja" en cada pago, contra §2 ("no se ve nada de cajas") y 4.18.
  - **La barra del POS.** `getMyCashShiftAction` se llamaría en cada carga del POS de todas las tiendas, y un error de red mostraría el `ErrorState` del panel aunque la tienda no use cajas.
- **Qué propongo.**
  - Ocultar la línea en `DISABLED`.
  - En el cliente, no llamar a la acción si `!isCashRegistersAvailable(storeId)`.
  - Si la carga falla y no se conoce el modo, no mostrar nada.

**6. (menor) Detalles de redacción en el orden de bloqueos.**
- **Dónde:** spec 4.0 y 4.12; 5.1 fila 12d.
- **Qué está mal:**
  - El punto 1 de "Por qué no hay ciclo" no lista `create-branch.service.ts:62` entre los que toman la tienda `FOR UPDATE`, y ahora ese camino inserta una caja. No hay ciclo (la sucursal es nueva), pero conviene nombrarlo.
  - 4.12 (archivar sucursal) dice que "toda apertura, asignación o retiro de esa sucursal espera en la sucursal". El retiro (4.17) no toma la sucursal. No hay problema: el retiro solo baja el efectivo y vuelve a leer `deletedAt` bajo el bloqueo de la caja. Pero hay que escribirlo así.
  - "Ningún camino de caja toma `FOR UPDATE`" convive con los ajustes, que toman la **tienda** `FOR UPDATE`. Aclarar: "sobre filas de cajas", como dice el test de 9.1.
  - `process-mp-refund.service.ts:190-201` es en realidad `:185-200`.
- **Qué propongo:** corregir esas cuatro frases.

**7. (menor) El cajón y el widget filtran por sucursal también en "Sin cajas".**
- **Dónde:** spec 6.1 y 11.2; tasks, etapa 12 ("El día argentino y el alcance por sucursal no dependen de la bandera").
- **Qué está mal.**
  - R-11 pide que la lista se actualice y cargue, y S1 habla del cierre ciego.
  - Pasar de "todas las sucursales" a "la sucursal elegida" en tiendas sin cajas es un cambio de producto que ningún requisito pide, y §2 dice que en "Sin cajas" el POS funciona como hoy.
- **Qué propongo.** En `DISABLED`, mantener toda la tienda y corregir solo el día argentino y la recarga. O, si no, que el usuario lo confirme (pregunta 1).

**8. (menor) Una tienda que sale de la lista de prueba con efectivo o pagos pendientes no puede archivar sus sucursales.**
- **Dónde:** spec 4.18 y la última fila de la sección 8.
- **Qué está mal.** Las reglas de S7 (4.12) corren sin mirar la bandera, y "Retirar efectivo" exige la bandera. La fila de la sección 8 solo dice "cerrar sus turnos".
- **Qué propongo.** Que esa fila, y la tarea de la etapa 20 que la revisa, digan: cerrar turnos, retirar el efectivo y resolver los pendientes antes de sacar una tienda de la lista.

**9. (menor) Los gastos fuera de caja no figuran en la tabla de bloqueos.**
- **Dónde:** spec 4.15 y la tabla de 4.0.
- **Qué está mal.** `StoreExpense.branchId` tiene clave foránea. Sin tomar la sucursal, un gasto puede quedar en una sucursal que se archivó en el medio.
- **Qué propongo.** Agregar la fila "tienda → sucursal `KEY SHARE` (`lockOpenBranchForStockData`, si viene) → insert". No hay ciclo: es igual que asignar.

**10. (menor) Los totales del turno con `Decimal(10, 2)` se pueden desbordar.**
- **Dónde:** spec 3.2: `CashShiftMethodTotal.collected`, `expected` y `declared`, y `CashShift.closingExpectedCash`.
- **Qué está mal.**
  - `Decimal(10, 2)` llega a $99.999.999,99, que es `ORDER_MAX_TOTAL`, el tope de **una** venta.
  - Un turno no tiene cierre automático (§3) y puede quedar abierto semanas. Un total por método de un turno largo puede pasar ese número.
  - Si pasa, el cierre falla por desborde y el turno queda trabado: no se puede cerrar, ni pasar a "Sin cajas", ni archivar.
- **Qué propongo.** `Decimal(14, 2)` en las columnas que suman: los totales por método, el esperado y los montos de los ajustes de grupo. Son tablas nuevas, así que no cuesta nada.

**11. (menor) Las etapas 3 a 5 no se pueden verificar contra una base.**
- **Dónde:** tasks, etapas 3 a 5 (sin prueba manual) y los supuestos.
- **Qué está mal.** Sin `TEST_DATABASE_URL` (`agent-os/test-database.md`: hoy no corren), nada ejecuta antes de la etapa 9, que es la primera con pantalla:
  - los índices parciales;
  - los dos `CHECK`;
  - la traducción del `P2002`;
  - la carrera apertura ↔ baja;
  - el cierre contra un movimiento.
- **Qué propongo.** Armar la base local de la opción A de `test-database.md` (gratis y sin riesgo) antes de la etapa 3. Si no, que el usuario acepte en forma explícita que el servidor de cajas se prueba recién desde la etapa 9.

**12. (menor) La prueba manual 5 de la etapa 15 escribe en la base de producción.**
- **Dónde:** `tasks.md:516`.
- **Qué está mal.** "Un script acotado" que cambia `opened_at` va contra la regla del propio plan: nada de SQL a mano, porque la base es la de producción.
- **Qué propongo.** Que `notifyStaleCashShifts` reciba el umbral como parámetro y se pruebe con el `dbtest`. En la prueba manual, alcanza con dejar un turno de prueba abierto de un día para el otro.

**13. (menor) Tamaño y dependencias de algunas etapas.**
- **Dónde:** tasks, etapas 8, 13 y 16.
- **Qué está mal.**
  - La etapa 8 junta tres temas en 2 días: R6 con sus ajustes, el reembolso local y la seña, y el helper de MP en seis lugares con su `dbtest` de órdenes de llegada.
  - Las dependencias declaradas no alcanzan:
    - la 13 usa el diálogo de cierre de la 10 para cerrar turnos ajenos;
    - la 16 suma los pendientes al ticket de la 12.

  Como el orden es secuencial, no rompe nada.
- **Qué propongo.**
  - Partir la 8 en dos: 8a, cambios y reembolsos locales; 8b, MP.
  - Corregir los "Depende de".

**14. (menor, simplicidad) `CashRegister.isMain` no lo pide ningún requisito.**
- **Dónde:** spec 3.2, 3.4 y 4.2.
- **Qué está mal.** "Caja principal" es solo el nombre de la primera caja. La marca suma:
  - un índice parcial;
  - la lógica de "pasar la marca" al archivar (la única transacción con dos cajas, punto 5 de 4.0);
  - un caso de test.

  T21 ya impide archivar la última caja.
- **Qué propongo.** Sacar `isMain`. `ensureMainCashRegisterData` pasa a "crear 'Caja principal' si la sucursal no tiene ninguna caja activa", bajo el mismo advisory.

### Verificaciones que dieron bien
- **Citas.** Coinciden:
  - `create-order-transaction.service.ts:180`;
  - `delete-branch.service.ts:69,78`;
  - `transfer-main-and-delete-branch.service.ts:57,73`;
  - `delete-store.service.ts:99,105` y `delete-store.action.ts:65`;
  - `force-close-abandoned-stores.service.ts:82-104`;
  - `record-mp-refunds.data.ts:46-92`;
  - `process-mp-refund.service.ts:162,232,237`;
  - `create-pending-mp-api-refund.data.ts:13`;
  - `time-zone.ts:58,67`;
  - `get-last-orders-for-drawer.data.ts:6-10`;
  - `operations/(home)/page.tsx:40`;
  - `store-side-nav.tsx:91-96`;
  - `layout.tsx:116-117`;
  - `employee-management.service.ts:32,57`;
  - `update-store-employee.data.ts:40`.

  Existen todos los archivos que la sección 5.2 modifica.
- **Bajas.** Los caminos que escriben `store_employees` son:
  - `softDeleteStoreEmployeeData`;
  - `updateStoreEmployeeData`;
  - `deactivateStoreEmployeesByStoreData`;
  - el `upsert` de la aceptación (hallazgo 1).

  No hay traspaso de dueño.
- **Migración.** Sigue siendo aditiva.
  - El `CHECK` sobre una columna de enum con un literal es válido en Postgres.
  - Los índices parciales a mano tienen precedente (`20261007150000_branch_one_main_per_store`), y ninguna migración posterior los borró.
- **Estimación.** La suma da 34. Las cuentas de la sección 12 (unos 16 días hasta el 18/12 y unos 18 después) son coherentes con 3 y 4 días por semana. El encendido a fines de enero es razonable, si se tiene en cuenta que la prueba manual de 20 etapas queda fuera de la cuenta.

---

## 6. Preguntas para el usuario

1. **Últimas órdenes en tiendas sin cajas (hallazgo 7).** Con el modo "Sin cajas", el cajón y el widget del POS:
   - (a) muestran solo la sucursal elegida (como propone el plan);
   - (b) siguen mostrando toda la tienda, con el día argentino y la recarga corregidos.

   Recomiendo (b): no cambia nada para quien no usa cajas.
2. **Aporte con la caja libre (hallazgo 2).** Cuando el dueño deja plata para un proveedor entre turnos:
   - (a) se registra un ingreso sin turno, simétrico de "Retirar efectivo";
   - (b) se obliga a abrir un turno para registrarlo.

   Recomiendo (a).
3. **Empleado ya activo que acepta otra invitación (hallazgo 1):**
   - (a) se rechaza;
   - (b) se aplican los permisos nuevos y, si pierde "Operar caja", se le cierra el turno.

   Recomiendo (a). Es zona de Arturo: conviene avisarle.

---

## 7. Archivos tocados

- `agent-os/specs/2026-11-10-cajas/reviews/plan-review-2.md` (este informe).
