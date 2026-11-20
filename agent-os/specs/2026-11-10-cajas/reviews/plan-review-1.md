# Revisión del plan de cajas, vuelta 1 (2026-11-10)

Revisado: `planning/requirements.md`, `spec.md` y `tasks.md` (primera versión), contra el código de
`feature/v-checkout-counter` (v0.105.97). No hay revisiones anteriores.

## Resultado: BLOQUEADO

Hay 3 bloqueantes:
- el orden de bloqueos de 4.0 tiene ciclos por las claves foráneas;
- un valor por defecto contradice §11;
- una excepción al cierre ciego contradice S2.

Los tres se arreglan en el plan sin rediseñar nada. El resto del plan está bien armado:
- la tabla 5.1 está casi completa;
- la migración es aditiva;
- los hallazgos 1, 3 y 4 del escritor son correctos (los verifiqué).

---

## 1. Cobertura de requisitos

| Requisito (✅ o 💡 adoptado) | Spec | Etapa |
|---|---|---|
| §2 Cajas opcionales, tres modos, R1 "Sin cajas" por defecto | 3.1 `CashRegisterMode`, 3.2 `StoreCashSettings`, 4.1, T17 | 1, 2, 10 |
| §3 Cajas con nombre por sucursal; "Caja principal" sola; las demás, quien configura | 4.2, T10, 3.6 punto 7 | 1, 10 |
| §3 Varios turnos por sucursal, uno por caja | 3.4 `one_open_per_register` | 1, 2 |
| §3 Una persona, un turno abierto | 3.4 `one_open_per_user` (por tienda, T19, ver hallazgo 14) | 1, 2 |
| §3 Turno atado a la persona, no al dispositivo | 4.4 (`getMyCashShiftAction` por usuario) | 2, 6 |
| §3 Sin cierre automático | Nada lo cierra salvo 4.12 | — |
| §3 POS fijo en la sucursal del turno; para cambiar, cerrar | 4.0 `CASH_SHIFT_OTHER_BRANCH`, 6.1 | 4, 6 |
| §3 💡 Sin turno, recuerda la última sucursal (R-12) | 6.1 | 6 |
| §3 💡 Al abrir, solo cajas libres | 6.1 `OpenCashShiftDialog` | 2, 6 |
| §3 La caja libre recuerda el efectivo; pase de caja con diferencia visible | `lastClosedCash`, `previousShiftId`, 4.3, 4.13 | 2, 13 |
| §3 No se reabre un turno cerrado | 4.5 (no hay acción de reabrir) | 3 |
| §4 "En el cierre anterior quedaron $X", contar, motivo y aviso | 4.3, 6.1 | 2, 6, 13 |
| §5 Regla del pago y tabla de casos | 4.0, 4.9, 5.1 | 4, 6 |
| §5 Efectivo fuera del POS sin turno (empleado no; dueño sí) | 4.0 `COUNTER`, P3 | 4, 8 |
| §5 Arqueo de todos los métodos; efectivo siempre, los demás opcionales | 4.5 `declared`, `CashShiftMethodTotal` | 3, 7 |
| §6 Reembolso local con las dos opciones; seña igual; MP nunca toca la caja; R4 | 4.10, 4.11, 6.2 | 5, 8 |
| §7 Turno cerrado congelado; ajustes posteriores; tres números; correcciones | 3.2, 4.6, 4.9, 4.11, T6 | 3, 5, 11 |
| §7 R6 | 4.9 | 5, 8 |
| §8 Movimientos con categoría y motivo, sin aprobación | 4.7 | 3, 7 |
| §8 Proveedor con autocompletado | 4.7 | 3, 7 |
| §8 Pagos a proveedor con plata asignada (R3) | 4.8 | 14 (después del lanzamiento) |
| §8 "Al cerrar" y "registrado al cierre" | 4.5, 4.7, 6.1 | 3, 7 |
| §9 Conteo, retiro, lo que queda; cierre ciego; tolerancia; quién cierra | 4.5 | 3, 7, 11 |
| §9 Comprobante en ticket y mail | 4.13, 6.3 | 9, 13 |
| §10 Desactivar cierra el turno; "sin conteo" | 4.12, 4.5 | 12 |
| §10 No archivar sucursal ni cerrar tienda con turnos | 4.12 | 12 |
| §10 Sin conexión: abrir y cerrar; choques | 4.16, P2 | 17 (después del lanzamiento) |
| §11 Cinco permisos y valores por defecto | 3.3, 7 | 1 (ver hallazgo 2) |
| §11 Historial solo para el dueño y quien supervisa | 6.3, 7 | 11 |
| §12 Balance desde Analíticas, bloques, chips, CSV, día argentino | 4.14 | 15 (después del lanzamiento) |
| §12 Avisos (los ✅ y los 💡) | 4.13 | 13 |
| §12 Límite por plan y bajada de plan | 4.2, T11 | 1, 10 |
| R7 Gastos fuera de caja en la v1 | 4.15 | 16 (después del lanzamiento; ver hallazgo 9) |
| R8 Umbral por tienda | `largeExpenseThreshold` | 2, 10, 13 |
| R9 Tolerancia $0 y cierre ciego prendido por defecto | 3.2 | 1 |
| QR tardío y contracargo como ajustes | 4.11, P6 | 5 |
| S1 Cierre ciego en el POS (cantidad sí, sumas no) | 4.4, 6.1 | 2, 7, 9 |
| S2 Supervisor que cierra un turno ajeno ve el esperado | 4.4, 4.5 (ver hallazgo 3) | 3, 11 |
| S3 Movimientos se anulan, no se editan | 4.7 | 3, 5 |
| S4 Corregir un pendiente | 4.8 | 14 |
| S5 Gastos fuera de caja con foto | 4.15 | 16 |
| S6 No pasar a "Sin cajas" con turnos | 4.1 | 2 |
| S7 Archivar caja o sucursal: primero retirar y resolver pendientes | 4.2, 4.12 (ver hallazgo 8) | 10, 12 |
| S8 Quitar "Operar caja" cierra el turno | 4.12 | 12 |
| S9 Sin comisiones de MP, con aclaración | 4.14 | 15 |
| S10 Fórmula del resultado; costos estimados | 4.14, P4 | 15 |
| S11 Aviso de 24 h por cron y al entrar | 4.13 (ver hallazgo 7) | 13 |
| S12 Contenido del ticket | 4.13, 6.3 | 9, 13, 14 |
| 13.2 R-11 y R-12 | 11.2 | 6, 9 |
| 13.2 Zonas de Arturo listadas | 11.1 | — |
| 13.2 Qué etapas llegan al lanzamiento | 12 | — (ver hallazgo 9) |

Todos los requisitos están en el spec y en alguna etapa. Lo que se corre a después del lanzamiento son decisiones ✅ (R3, R7, el balance de §12 y los turnos sin conexión de §10). Está bien planteado como pregunta (P1), pero ver el hallazgo 9.

---

## 2. Hallazgos

### Bloqueantes

**1. (bloqueante) El orden de bloqueos de 4.0 tiene ciclos por las claves foráneas.**
- **Dónde:** `spec.md:565-582` (4.0), 4.5, 4.7, 4.8, 4.12.
- **Qué está mal.** El spec dice que "ningún camino de caja toma órdenes, stock ni lotes" y que "no hay ciclo". No cuenta los bloqueos que Postgres toma solo al insertar una fila con clave foránea: `FOR KEY SHARE` sobre la fila referenciada. `agent-os/audits/sales-bajo-stock-lock-order.md:20` documenta esta misma trampa ("la receta del deadlock"). Casos concretos:
  - **Movimiento contra cierre.** `createCashMovement` toma el turno `KEY SHARE` y después inserta en `cash_movements`. Esa tabla tiene clave foránea `register_id` hacia `cash_registers`, así que el insert pide la caja `KEY SHARE`. El cierre tiene la caja `FOR UPDATE` y espera el turno `FOR UPDATE`. Eso es un ciclo. Pasa lo mismo con revelar (4.5: caja `UPDATE` → turno `UPDATE`), con el cierre sin conteo y con `paySupplierPayment` (turno → pendiente → insert del egreso, que pide la caja).
  - **Cierre contra el cierre automático de tiendas abandonadas.** El cierre normal tiene caja y turno, e inserta el egreso `CLOSING_WITHDRAWAL`. Ese insert pide la tienda `KEY SHARE` (por `cash_movements.store_id`). `forceCloseAbandonedStoresService` tiene la tienda `FOR UPDATE` (`force-close-abandoned-stores.service.ts:83`) y, con 4.12, pide la caja. Eso es otro ciclo.
  - **Quitar empleado.** 4.12 dice "turno abierto del empleado → `autoCloseCashShift` (caja → turno)". Si el primer paso usa `lockOpenShiftOfUserData`, que hace `FOR KEY SHARE` del turno, queda turno → caja → turno. Eso es el orden inverso al de un supervisor que cierra el mismo turno a la vez.
- **Qué propongo.**
  1. Todo camino de caja que inserte filas con `register_id` o `store_id` toma **tienda `KEY SHARE` → caja → turno**, en ese orden, antes de escribir. Esto incluye: abrir, cerrar, revelar, cerrar sin conteo, movimientos, anular movimientos, pagar, asignar y cancelar pendientes.
  2. Otra opción es que abrir, cerrar y revelar tomen la caja `FOR NO KEY UPDATE`. Ese modo no choca con el `KEY SHARE` de las claves foráneas y sigue serializando dos aperturas entre sí.
  3. En las bajas, encontrar el turno con una lectura simple, tomar caja → turno y volver a leer el estado.
  4. Corregir el párrafo "Por qué no hay ciclo".
  5. En las etapas 2 y 3, agregar tests de orden con transacción falsa que incluyan los inserts.

**2. (bloqueante) `tasks.md` implementa P5 (a) por defecto, y eso contradice §11.**
- **Dónde:** `tasks.md:31`, `spec.md:1052-1055`.
- **Qué está mal.** §11 dice "Supervisar cajas: empleado nuevo ✅ apagado", sin distinguir rol. La etapa 1 pone "Encargado según P5 (por defecto, opción (a))", o sea, supervisar prendido para el Encargado antes de que el usuario responda. Además, los Encargados que ya existen en la base toman el valor por defecto de la columna (`false`). Con (a), un Encargado nuevo y uno viejo quedarían distintos.
- **Qué propongo.** El valor por defecto de la etapa 1 tiene que ser el de los requisitos (supervisar apagado para todos los roles) hasta que P5 tenga respuesta. Mi opinión sobre P5: (b). Los preajustes de rol se pueden editar, y "Supervisar cajas" es el permiso que cambia pagos de turnos cerrados y ve el esperado: conviene darlo a mano.

**3. (bloqueante) Dueño y supervisores quedan fuera del cierre ciego también en su propio turno, y S2 no dice eso.**
- **Dónde:** `spec.md:660` (4.4) y `spec.md:674-675` (4.5).
- **Qué está mal.** S2 dice "el cierre ciego aplica solo al cajero del turno. El dueño y los supervisores, **cuando cierran un turno ajeno**, ven el esperado". El plan exime a dueño y supervisores siempre ("si quien mira es el cajero del turno (no dueño ni supervisor)"). Un supervisor que trabaja como cajero ve el esperado en vivo en su propio turno. Es una reinterpretación de una decisión ✅.
- **Qué propongo.** Hay dos caminos, y conviene preguntarle al usuario:
  - (a) Aplicar S2 al pie de la letra: ciego para quien abrió el turno, sea quien sea. Hay que contar con que un supervisor igual puede ver su turno en el detalle (6.3), o sea que para él el ciego sería solo cosmético.
  - (b) Dejar la excepción, pero como decisión explícita del usuario.

  Recomiendo (b) por esa razón, pero la tiene que decidir el usuario.

### Importantes

**4. (importante) El ajuste `MP_REVERSAL` se puede escribir dos veces, o ninguna, según quién registre primero el reembolso.**
- **Dónde:** `spec.md:755-762` (4.11), filas 12-13 de 5.1.
- **Qué está mal.** El enganche "después de `recordMpRefundsData` con `recordedCents > 0`" y el de "paso 3, cuando la fila pasa a `SUCCEEDED` o se adopta la del webhook" no son idempotentes:
  - **Webhook primero, por el paso 2.** `record-mp-refunds.data.ts:63-92` registra el reembolso en una fila propia. `recordedCents > 0`, así que se escribe el ajuste. Después, `process-mp-refund.service.ts:232-236` adopta esa fila y escribe otro ajuste.
  - **Webhook primero, por el paso 1.** `record-mp-refunds.data.ts:46-61` cierra la reserva `PENDING`: `closedPending = true`, `recordedCents = 0`, no hay ajuste. Después, `process-mp-refund.service.ts:237` ve la fila ya `SUCCEEDED`: no es transición ni adopción. Nadie escribe el ajuste.
  - **Reembolso total desde el panel de MP.** `process-mp-refund.service.ts:193-196` (`MP_REFUND_ALREADY_REFUNDED`) pasa la reserva a `SUCCEEDED` y no figura en el plan.
  - La tabla 5.1 tampoco lista `create-pending-mp-api-refund.data.ts:15` (llamado en `process-mp-refund.service.ts:162`) ni `record-mp-refunds.data.ts:51`.
- **Qué propongo.**
  1. Sumar `orderRefundId String? @unique` a `CashShiftAdjustment`.
  2. Escribir un único helper, `recordMpReversalAdjustmentData(tx, refundId)`, que inserte solo si no existe. Se llama en cada lugar donde un `OrderRefund` de MP queda `SUCCEEDED`: pasos 1 y 2 de `recordMpRefundsData`, las dos ramas del paso 3 y el camino `ALREADY_REFUNDED`.
  3. Agregar esas filas a 5.1 y un test por cada orden de llegada en la etapa 5.

**5. (importante) Ninguna etapa impide que una tienda real active cajas a medio construir.**
- **Dónde:** `tasks.md:586` (orden 8, 9 y 10 en paralelo), etapas 10, 12 y 13.
- **Qué está mal.** La base es la de producción y cada etapa se despliega. Apenas se mergea el panel de ajustes (etapa 10), cualquier dueño puede pasar su tienda a "Opcional". Si la 10 entra antes que la 8, el servidor de la etapa 5 exige `cashSource` y el diálogo viejo no lo manda: los reembolsos de esa tienda fallan. Si entra antes que la 12, quitar un empleado deja su turno abierto. Si entra antes que la 13, no hay avisos ni mail. "Cada etapa deja la app andando" se cumple solo mientras nadie active cajas.
- **Qué propongo.**
  1. Esconder el selector de modo detrás de una bandera (por ejemplo, una constante en `features/cash-registers/constants`), o mergear el panel de ajustes último, después de la 12 y la 13.
  2. Mientras tanto, poner el modo de las tiendas de prueba con la acción de la etapa 2, no con SQL a mano.
  3. Dejarlo escrito como regla en `tasks.md`.

**6. (importante) Carrera entre abrir un turno y quitar el empleado o su permiso "Operar caja" (§10 y S8).**
- **Dónde:** 4.3 y 4.12.
- **Qué está mal.** `openCashShiftAction` chequea el permiso con `requireStoreAccessForAction` **fuera** de la transacción. `editEmployeeService` y `removeEmployeeService` cierran el turno abierto que encuentran. Si la baja se confirma primero y la apertura inserta después, queda un turno abierto de alguien sin permiso o dado de baja. Justo lo que §10 y S8 quieren evitar.
- **Qué propongo.**
  - Dentro de la transacción de apertura, releer la fila de `store_employees` con `FOR SHARE` y volver a chequear `is_active` y `can_operate_cash_register` (el dueño no tiene fila).
  - El `UPDATE` de la baja o de la edición toma `FOR NO KEY UPDATE`, que choca con `FOR SHARE`. Así una de las dos espera a la otra.
  - Lugar en el orden: tienda → empleado → sucursal → caja.

**7. (importante) Un supervisor sin "Gestionar sucursales" ni "Gestionar empleados" no llega a Cajas, y la tarjeta de 24 h está en una página solo del dueño.**
- **Dónde:** `spec.md:877` y `spec.md:911-912`; `tasks.md:433`.
- **Qué está mal.**
  - `store-admin-sidebar.tsx:128-131` muestra Operaciones solo con `can_manage_branches` o `can_manage_employees`.
  - `operations/(home)/page.tsx` es solo del dueño: los empleados se redirigen a Sucursales (líneas 26-28 y el `redirect`). La tarjeta "para el dueño y los supervisores" no la ve ningún supervisor.
  - El spec tampoco dice qué permiso protege la ruta `operations/cash-registers`. La prueba manual 5 de la etapa 10 dice que un empleado sin "Gestionar sucursales" "ve las cajas", sin definir quién.
- **Qué propongo.**
  1. Definir el guard de la página: dueño, `can_manage_branches` o `can_supervise_cash_registers`.
  2. Sumar `can_supervise_cash_registers` a `showOperations` y al filtro del submenú.
  3. Mostrar la tarjeta de 24 h a los supervisores en la pantalla de Cajas.
  4. Listar estos cambios en 11.1 (zona de Arturo).

**8. (importante) Efectivo que no se puede retirar, y eso bloquea archivar para siempre (S7).**
- **Dónde:** 4.2 (bajar de plan) y 4.12.
- **Qué está mal.** La única forma de dejar `lastClosedCash = 0` es abrir un turno y cerrarlo retirando todo. Hay dos casos en los que no se puede abrir:
  - **Una caja bloqueada por plan** (4.2: "no se puede abrir un turno en ellas"). Si quedó con efectivo, no se puede archivar (`CASH_REGISTER_HAS_CASH`), y tampoco la sucursal (`BRANCH_HAS_CASH_IN_REGISTERS`).
  - **Una tienda que pasó a "Sin cajas"** con efectivo en las cajas: S6 lo permite, pero abrir devuelve `CASH_REGISTERS_DISABLED`.
- **Qué propongo.** Elegir una de estas dos:
  - (a) Permitir abrir en una caja bloqueada o con la tienda en "Sin cajas" solo para retirar: un turno sin ventas, que cierra con retiro total.
  - (b) Una acción de supervisor "Retirar efectivo de una caja libre", que crea un turno técnico ya cerrado y el egreso. Así queda el rastro.

  También hay que decir en el mensaje de error cómo se resuelve.

**9. (importante) El corte para el lanzamiento no entra con los números del propio plan, y deja fuera decisiones ✅ sin que el usuario lo haya aceptado.**
- **Dónde:** `spec.md:1093-1107` (12); `tasks.md:560-594`.
- **Qué está mal.**
  - Las etapas 1 a 13 suman 20,5 días. El plan cuenta unos 19 días productivos hasta el 14/12, compartidos con la beta del 30/11. A eso se suman la prueba manual diaria del usuario y la coordinación con Arturo (avisos en las etapas 1, 10, 12 y 13).
  - El hito "6 a 9 mergeadas el 8/12" son 7 días de trabajo en una semana de 4 días productivos. Con estos números, la opción (a) lleva el lanzamiento con caja a alrededor del 22/12.
  - La opción (a) corre a después del lanzamiento cuatro decisiones ✅: R3, R7 ("la v1 incluye gastos fuera de caja"), el balance de §12 y abrir y cerrar sin conexión (§10). R7 dice "v1" en forma literal.
  - `tasks.md:593` deja P1 para "antes de terminar la 13", que es demasiado tarde para decidir si se corre la fecha.
- **Qué propongo.**
  1. Pedir la respuesta a P1 **antes de la etapa 1**.
  2. Que la pregunta diga con claridad que (a) también corre el lanzamiento unos días, salvo que se trabaje en paralelo.
  3. Que el usuario acepte en forma explícita que R7, R3, el balance y los turnos sin conexión no estarán el día del lanzamiento.
  4. Mientras se decide, una opción más acotada para ofrecerle: 1-8 + 10 + 12 el día del lanzamiento, y 9 (ticket y cajón), 11 y 13 la semana siguiente. Choca con S12 y con los avisos ✅, así que es él quien decide.
  5. El paralelo de 3 y 4 en el mismo checkout comparte `messages/*.json` y `activity-log.constants.ts`. Con el índice de git compartido conviene una sola sesión por vez, o worktrees.

### Menores

**10. (menor) Avisos de los ajustes por cambiar o anular pagos.** 4.9 no dice que cambiar o anular un pago de un turno cerrado dispara `LATE_ADJUSTMENT`, y §7 lo pide ("le avisa al dueño"). Agregarlo en 4.9 y en las tareas de la etapa 5, con el enganche `notify-cash-event`.

**11. (menor) Etapas 3 a 5 y el enganche de avisos.** Las tareas de las etapas 3 a 5 no dicen que llamen a `notifyCashEvent` en cada punto. Si no lo hacen, la etapa 13 ("enganchar en todos los puntos de 4.3 a 4.11") vuelve a tocar los servicios de ventas y de MP. Propongo que cada etapa llame al enganche y que la 13 solo lo complete.

**12. (menor) Permisos de las acciones de lectura sin definir.** No figuran en 4.x ni en la sección 7 los de `getRefundCashCheckAction`, `listCashSupplierNamesAction`, `listOpenableRegistersAction`, `list-store-cash-registers`, `list-cash-shifts` y `get-cash-shift-detail`. Propongo:
- `can_process_refunds` o `can_update_orders` para el chequeo R4;
- `can_record_cash_movements` para los proveedores;
- `can_operate_cash_register` para las cajas abribles;
- la regla de la sección 7 para historial y detalle.

**13. (menor) Mercado Pago en el conteo del cierre.** §5 pide "verificado por MP, sin conteo manual". 4.5 deja `declared` para "los métodos que no son efectivo", MP incluido. Propongo excluir MP de lo declarado y mostrarlo como "verificado por MP". Ojo: una transferencia por alias confirmada sin número (`add-order-payment.data.ts:71-74`) no está verificada.

**14. (menor) T19: un turno por persona y por tienda.** Es razonable (todo el documento de requisitos habla de una tienda), pero es una lectura de "una persona no puede tener dos turnos abiertos". Conviene mencionárselo al usuario en una línea, no como ✅ técnico.

**15. (menor) El primer conteo del cierre ciego no se ve en ningún lado.** `revealedCountedCash` se guarda, pero ni el detalle (6.3) ni el ticket lo muestran. Es justo el dato que le sirve al dueño cuando el cajero recuenta después de ver el esperado. Mostrarlo en el detalle del turno si difiere del conteo final.

**16. (menor) Cerrar la tienda frente a S7.** `deleteStoreService` archiva las sucursales (`archiveStoreBranchesData`, `delete-store.service.ts:118`) y el plan solo rechaza con turnos abiertos. No exige retirar el efectivo ni resolver pendientes (S7 habla de "archivar una sucursal") y no archiva las cajas. Decidir si se aplica S7 o dejarlo escrito como excepción.

**17. (menor) Carrera de asignar un pendiente con archivar la sucursal (etapa 14).** `assignSupplierPayment` toma solo la caja `KEY SHARE`, y archivar la sucursal hace `UPDATE` de las cajas (`FOR NO KEY UPDATE`, que no choca). Puede quedar un pendiente en una caja archivada. Propongo tomar tienda → sucursal `KEY SHARE` → caja, como al abrir.

**18. (menor) Upsert de ajustes concurrente.** Dos primeros guardados de `StoreCashSettings` a la vez chocan en `storeId @unique` (`P2002`). Propongo tomar la tienda `FOR UPDATE` siempre, no solo al pasar a `DISABLED`, o reintentar.

**19. (menor) `isUniqueViolationOn` con el índice de nombre.** Con `@prisma/adapter-pg`, los campos salen del detalle de Postgres (`unique-violation.ts:14-23`). Para `cash_registers_name_per_branch_idx` serían algo como `branch_id, lower(name::text)` y no van a coincidir con `['branchId', 'name']`. El servicio ya chequea bajo el advisory lock, así que alcanza con no depender de esa traducción, o comparar por nombre de restricción.

**20. (menor) Venta sin conexión con un turno de otra sucursal.** No se chequea (tabla de 4.0, filas sin conexión). Está bien no rechazarla, pero conviene sumar un aviso como `CASH_SHIFT_UNKNOWN` o dejarlo escrito en la sección 8.

**21. (menor) Empleado que pide la baja de su cuenta con turno abierto.** El flujo de baja de cuenta no desactiva sus empleos (`features/profile/services/deletion.service.ts`), así que el turno queda abierto hasta que lo cierre un supervisor. Agregarlo a la sección 8.

**22. (menor) Sucursal recordada.** La sucursal guardada en `localStorage` (6.1) tiene que validarse contra las sucursales activas al cargar, porque pudo archivarse.

**23. (menor) Pruebas manuales de las etapas 6 a 9.** Piden cambiar el modo "por la base" (es la base de producción). Con el hallazgo 5, usar la acción de la etapa 2 desde una página de prueba, o adelantar el panel de ajustes detrás de la bandera.

**24. (menor, simplicidad) Cosas que ningún requisito pide.** Propongo sacar:
- el atajo `K` del panel (6.1, etapa 6), que suma tres archivos globales;
- `LATE_MP_CONFIRMATION`, un valor de enum sin camino. Si P6 queda en (a), sobra.

`CONFLICT` y `clientReferenceId` dependen de P2. Dejarlos en la migración única evita una segunda migración, y está bien, pero si P2 sale (b) o (c), `CONFLICT` sobra.

**25. (menor) Nombre de la columna de archivado.** `CashRegister.archivedAt` no sigue la convención del proyecto, que es `deletedAt` (`Branch`, `Store`). Usar `deletedAt` deja los filtros y los índices parciales iguales a los de sucursales.

### Verificaciones que dieron bien
- **Tabla 5.1.** Además de lo del hallazgo 4, busqué todos los `orderPayment.create/update/updateMany` y `orderRefund.create/update/updateMany` de `features/` y `app/`. No falta ningún camino. `createOrderTransaction` lo llaman solo el POS y la tienda. `cancelOrderService` lo llaman solo la acción y el cron de reservas. Los diálogos del detalle son los únicos que llaman a las acciones de pago.
- **Bajas.** `softDeleteStoreEmployeeData` y `deactivateStoreEmployeesByStoreData` son los únicos caminos que desactivan empleados, y los dos están en 4.12. `createBranchData` solo se llama desde `create-store.service.ts:101` y `create-branch.service.ts:127`.
- **Migración (3.6).** Es aditiva.
  - `ALTER TYPE "NotificationType" ADD VALUE` tiene precedente (`ORPHAN_POS_PAYMENT`) y no se usa en la misma migración.
  - `gen_random_uuid()` está disponible en el Postgres de Supabase.
  - Las columnas `NOT NULL DEFAULT` son válidas.
  - Los índices parciales a mano siguen el precedente de `20261007150000_branch_one_main_per_store`.
  - El riesgo del enum está bien descripto. Agregaría solo que **nadie use una tienda real para probar avisos** antes de desplegar la etapa 13. `fireNotification` reparte al dueño y a los supervisores reales, y la campanita del código desplegado fallaría para ellos.
- **Citas archivo:línea.** Coinciden con el código: `create-order-transaction.service.ts:180`, `:495`, `:539`, `:602`, `:614`; `add-order-payment.data.ts:60`, `:70`; `void-order-payment.data.ts:34`, `:53`, `:72`; `delete-store.service.ts:99`; `pos-branch-selector.tsx:52`; `get-last-orders-for-drawer.data.ts:6-10`; `insert-store-invitation.data.ts:51-61` y `:85` (hallazgo 4 del escritor, confirmado); `employee-defaults.constants.ts:18`; `store-admin-sidebar.tsx:205`.
  - Única corrección: `confirm-storefront-mp-return.service.ts` está en `features/storefront/orders/services/`, no en `features/sales/services/`.
  - Sobre el widget: `use-pos-last-orders.ts` recarga solo al cambiar la tienda, pero ya tiene un botón manual de recarga (`pos-last-orders.tsx:129`).
- **Componentes globales.** Existen todos los que nombra la sección 6. `PrintPageShell` está en `features/sales/components/print/print-page-shell.tsx` (no es global).
- **Tests que tienen que seguir pasando.** Existen todos los archivos de la sección 9.

---

## 3. Preguntas para el usuario

Las P1 a P7 del spec siguen abiertas. Mi opinión, cuando la tengo fundada:
- **P1.** Ver el hallazgo 9: responderla antes de la etapa 1 y aceptar en forma explícita qué ✅ quedan para después.
- **P4.** De acuerdo con (a): restar "Pago a proveedor" cuenta la mercadería dos veces.
- **P5.** (b), ver el hallazgo 2.
- **P6.** De acuerdo con (a). Verifiqué que el QR del POS se guarda ya cobrado (`verify-pos-mp-payments.service.ts:49-89`) y que el webhook ignora los `pos:` sin venta (`apply-mp-payment-to-order.service.ts:96-105`).
- **P7.** El escritor tiene razón: una venta que llega tarde puso plata que el esperado no tenía, así que al cierre **sobraban** $20.000. La fórmula del plan lo deja en $0.

Preguntas nuevas:
- **Q1 (hallazgo 3).** ¿El cierre ciego aplica también al supervisor o al dueño cuando cierra **su propio** turno? Las opciones son (a) sí, como dice S2 al pie de la letra, o (b) no, porque igual puede ver el detalle de su turno. Recomiendo (b).
- **Q2 (hallazgo 8).** ¿Cómo se retira el efectivo de una caja bloqueada por plan o con la tienda en "Sin cajas"? Las opciones son (a) dejar abrir un turno solo para retirar, o (b) una acción de supervisor "Retirar efectivo" sin turno. Recomiendo (b).
- **Q3 (hallazgo 16).** ¿Cerrar la tienda exige retirar el efectivo y resolver los pagos pendientes a proveedor (S7)? Las opciones son (a) sí, o (b) no, porque la tienda desaparece igual. Recomiendo (b), con la excepción escrita en el plan.

---

## 4. Archivos tocados

- `agent-os/specs/2026-11-10-cajas/reviews/plan-review-1.md` (este informe).
