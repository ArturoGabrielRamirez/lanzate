# Etapa 14b · tests, vuelta 1

Fecha: 2026-11-13. Rama `feature/cash-branch-store-lifecycle`, cambios sin commitear.

## Resultado

**LISTO.** Todo pasa, incluida la base de pruebas local (`127.0.0.1/lanzate_test`). La forma real del error de bloqueo vencido coincide con `isLockTimeoutError`. La etapa pasa a `lista para QA manual`.

## Tests escritos

| Archivo | Casos |
|---|---|
| `__tests__/features/cash-registers/lock-order/lifecycle-lock-order.test.ts` (ampliado, 43 en total, 20 nuevos) | Archivar sucursal: secuencia exacta (tienda KEY SHARE, ramas FOR UPDATE, pedidos, tres lecturas de caja, dueño, stock, archivo, UPDATE de cajas); lecturas después del bloqueo de la rama; transferencia de stock bloquea las dos ramas; rechazo con turno / efectivo / pagos (y prioridad); sin bandera no lee caja y archiva cajas igual. Transferir la principal: secuencia exacta, rechazo antes de promover la otra, mismos rechazos, sin bandera. Cerrar tienda: FOR UPDATE primero y solo lecturas simples; rechazo con turno; devuelve efectivo y pendientes; sin bandera sin lecturas ni campos de caja. Cierre automático: una transacción por turno (SET LOCAL, tienda KEY SHARE, caja, turno, cierre) y después la de la tienda que relee; commit del turno antes del FOR UPDATE; aviso SHIFT_AUTO_CLOSED; metadata del STORE_DELETED; sin turnos; turno abierto al releer (no cierra la tienda); cierre de turno que falla y lectura que falla (se registra, no tira); tienda sin bandera. Invariante: FOR UPDATE solo sobre `stores` y `branches`. |
| `__tests__/features/cash-registers/branch-store-lifecycle-blockers.dbtest.ts` (24, base) | Archivar: rechaza con turno, con efectivo, con pagos pendientes (mensajes con cómo resolverlo; se archiva al resolver), prioridad del turno, pago pendiente de otra sucursal no bloquea, archiva todas las cajas y deja las de otra sucursal, turno cerrado no bloquea, la principal no se archiva directo. Transferir la principal: rechazos sin promover la otra, camino feliz. Carrera archivar vs abrir turno (4 rondas, invariante). Cerrar tienda: rechaza con turno, cierra y devuelve efectivo y pendientes, listas vacías, turno cerrado no bloquea. Cierre automático: AUTO_STORE_CLOSED sin conteo y caja con el esperado, dos turnos, metadata del log con efectivo y pendientes, sin turnos. Tienda SIN bandera: archivar, transferir, cerrar y cierre automático como antes (cajas archivadas igual, sin campos de caja, turno sin tocar). |
| `__tests__/features/cash-registers/lock-timeout-real-error.dbtest.ts` (5, base) | Bloqueo vencido real con `SET LOCAL lock_timeout = '300ms'`: consulta cruda y `update` de modelo (ambos reconocidos y traducidos a `busy` por `actionWrapper`), de punta a punta, un error de otra clase (42P01) no se confunde, sin retención no vence. |
| `__tests__/features/global/utils/lock-timeout-error.test.ts` (21, nuevo) | Todas las formas del JSDoc (P2010, `meta.code`, `cause.originalCode`/`code`, `code` directo, solo texto) y los negativos (null, string, deadlock 40P01, statement_timeout 57014, P2002, texto sin comillas). |
| `__tests__/features/global/utils/action-wrapper.test.ts` (ampliado, 20 en total, 6 nuevos) | Bloqueo vencido en P2010, en error de adaptador y solo texto devuelve `errors.cashRegisters.busy`; P2010 con otro SQLSTATE y deadlock siguen como antes; los demás errores de Prisma y de negocio quedan igual. |
| `__tests__/features/stores/components/delete-branch-dialog-cash-blockers.test.tsx` (11, nuevo) | Paso `hasCashBlockers`: los tres en el orden de `BRANCH_CASH_BLOCKER_ITEMS`, solo uno, salta el del medio, solo "Cerrar", sin bloqueos sigue al flujo normal, principal con bloqueos va antes de elegir nueva principal, prioridad (una sola sucursal y pedidos en curso ganan), el aviso que no carga no frena el flujo. |
| `__tests__/features/stores/branch-store-lifecycle-actions.test.ts` (11, nuevo; no pedido, cubre cambios sin test) | `deleteStoreAction`: metadata con efectivo y pendientes, convive con lotes, sin metadata si no hay nada. `deleteBranchAction` y `transferMainAndDeleteBranchAction`: revalidan Cajas con patrón y `'page'`, y no revalidan si el servicio rechaza. `getBranchCashBlockersAction`: pide `can_manage_branches`, sin permiso no lee, sucursal de otra tienda, con y sin bandera. |

## Corridas

- `bun test` de los archivos nuevos o ampliados: todos en verde (43, 21 + 20, 11, 11).
- `bun run test cash-registers`: 31 archivos, 502 tests, 0 fallas. `employees`: 11 archivos, 73 tests. `action-wrapper`: 20. `delete-store` (service, action y button): 15. Antes de usar los filtros se listaron los archivos: ninguno `.integration.`.
- `test:db` (el script imprimió `127.0.0.1/lanzate_test`): `branch-limits` y `branch.data.dbtest` pasan; `branch-store-lifecycle-blockers` 24/24; `lock-timeout-real-error` 5/5; filtro `cash-registers` 11/11 archivos (incluye empleados 14a y las etapas 5 a 10). `employees` no tiene dbtests (el script dice "No database tests matched").
- `bunx tsc --noEmit`: ningún error en los archivos tocados. `bunx eslint` sobre los 7 archivos: limpio.

## Forma real del error de bloqueo vencido (confirmada contra la base)

- Consulta cruda (`$queryRaw ... FOR KEY SHARE`): `PrismaClientKnownRequestError`, `code: 'P2010'`, mensaje "Raw query failed. Code: `55P03`. Message: `canceling statement due to lock timeout`", `meta.driverAdapterError.cause = { originalCode: '55P03', originalMessage, kind: 'postgres', code: '55P03', severity: 'ERROR', message }`.
- `update` de modelo: NO es un error de Prisma; es `DriverAdapterError` con `message: 'canceling statement due to lock timeout'` y `cause` con los mismos campos (`originalCode: '55P03'`, `code: '55P03'`).

Las dos formas las reconoce `isLockTimeoutError` y `actionWrapper` devuelve `errors.cashRegisters.busy`. No hay diferencias con lo que dedujo el implementador.

## Hallazgos

Ninguno bloqueante ni importante. Menores:

1. **menor** · `agent-os/specs/2026-11-10-cajas/tasks.md:558` · la tarea "Corrección de la revisión de código 1 (hallazgo 1)" sigue con `[ ]`, aunque la revisión 2 verificó que el `revalidatePath` está en las dos acciones (y ahora hay un test que lo cubre). Propone marcarla `[x]`.
2. **menor** · `features/stores/components/delete-branch-dialog.tsx:214` · en el paso `loading` el diálogo no tiene `DialogTitle`, y Radix escribe un aviso de accesibilidad en la consola (visto en el test, no nuevo de la etapa). Propone, en otra rama, un título oculto para el paso de carga.
3. **menor** · el cierre automático cierra las tiendas de TODOS los dueños anonimizados de la base. El `dbtest` marca al dueño de prueba como anonimizado un instante; en la base de pruebas no debería haber otros. No correr ese archivo contra una base con datos reales (ya lo impide `test:db`).

## Preguntas para el usuario

Ninguna.

## Pasos de prueba manual (para Arturo)

**Preparación.** Las cajas solo están prendidas en `lo-de-mauri`. Dos opciones:
- Usar `lo-de-mauri` si tenés acceso (id `cmva86xjc001hbsj6uowcj0t2`).
- Probar en la tienda `test` ("Maxikiosco El Rincón"): en `features/cash-registers/constants/cash-registers-release.constants.ts` agregar el id de esa tienda (`stores.id`, copialo del dato de la tienda) a `CASH_REGISTERS_PREVIEW_STORE_IDS`, como cambio LOCAL sin commitear, y reiniciar el servidor si no recarga solo. Al terminar, quitarlo (`git diff` sobre ese archivo tiene que quedar vacío).

Ojo: cerrar una tienda es irreversible. Los pasos que cierran la tienda se hacen solo en una tienda descartable (crear una nueva, agregar su id a la lista, y cerrarla al final).

**Usuarios.** Dueño de la tienda, y un empleado de prueba con "Operar caja" y "Registrar movimientos de caja" (sin gestionar sucursales). Una segunda sucursal en la tienda (ver "Sucursales" en el panel). Un navegador normal y otro en ventana privada para el empleado.

### A. Archivar sucursal (ruta `/stores/<subdomain>/branches`, botón de borrar de la sucursal "Norte", como dueño)

1. Con la sucursal "Norte" sin cajas movidas: se abre el diálogo directo en "¿Borrar sucursal?" (sin aviso de cajas). Cancelar.
2. Desde el POS de "Norte" (ruta `/stores/<subdomain>/pos`, como empleado) abrir un turno. Como dueño, intentar borrar "Norte": el diálogo muestra "Hay cajas sin resolver" con "Hay turnos de caja abiertos. Cerralos desde el POS." y solo el botón "Cerrar". No hay campo para escribir el nombre.
3. Cerrar el turno desde el POS contando cuánto hay y dejando efectivo en la caja (sin retirarlo). Volver a intentar: aparece "Quedó efectivo en las cajas. Retiralo con "Retirar efectivo", en Cajas."
4. Ir a Cajas (`/stores/<subdomain>/operations/cash-registers`), "Retirar efectivo" por todo el monto, volver a intentar: pasa a "¿Borrar sucursal?" y se puede borrar escribiendo el nombre. Después: la pantalla de Cajas ya no muestra las cajas de "Norte" (se revalida sola, sin recargar a mano si está abierta en otra pestaña es posible que haya que recargar).
5. Pagos a proveedor: si la etapa 8 ya permite asignar un pago a una caja de la sucursal, dejarlo pendiente y verificar el aviso "Hay pagos pendientes a proveedor. Resolvelos o cancelalos."; cancelarlo y reintentar. **No se puede ver todavía a mano si la pantalla de pagos a proveedor no está en este build** (ver `tasks.md`, etapa 8b).
6. Con varios avisos a la vez (turno abierto + efectivo): salen en ese orden, turnos primero.
7. Sucursal principal: borrar la principal, elegir nueva principal. Con un turno abierto en la principal, el aviso de cajas sale antes de elegir la nueva.
8. Tienda real sin cajas prendidas (cualquier otra tienda): archivar una sucursal funciona como antes y no aparece ningún aviso de cajas.
9. Empleado con "Gestionar sucursales" abre el diálogo: ve los mismos avisos. Un empleado sin ese permiso no debería llegar al botón.

### B. Cerrar tienda (solo tienda descartable, ruta `/stores/<subdomain>/settings/danger` o donde esté "Cerrar tienda")

1. Con un turno abierto en el POS: cerrar la tienda muestra "Esta tienda tiene turnos de caja abiertos. Cerralos desde el POS antes de cerrar la tienda." y la tienda sigue abierta.
2. Cerrar el turno dejando efectivo. Cerrar la tienda: cierra (no pide retirar el efectivo). Mirar el log de actividad del dueño (o la tabla `activity_logs`, acción `STORE_DELETED`): la metadata trae `cashLeftInRegisters` con caja, sucursal y monto, y `pendingSupplierPaymentIds` si había pendientes.
3. Tienda sin cajas prendidas: cerrar funciona como antes.

### C. Cierre automático (tienda abandonada)

No se puede probar a mano sin anonimizar un dueño y llamar al cron. **No se puede ver todavía a mano**; lo cubren los tests (unitario de orden y dbtest). Si Horacio quiere verlo: con una cuenta de prueba cuya baja ya venció, llamar a `/api/stores/close-abandoned` con la clave del cron y revisar que el turno quede cerrado como "Cierre automático" y la tienda cerrada.

### D. Casos de turno abierto que quedaron pendientes de la 14a (tienda con cajas prendidas)

Ahora existen el POS con turnos y el historial de cierre. Empleado en ventana privada, dueño en el otro navegador.

1. **Quitar a un empleado con turno:** el empleado abre un turno en el POS (ruta `/stores/<subdomain>/pos`) y cobra algo en efectivo. El dueño va a Empleados (`/stores/<subdomain>/employees`) y lo quita. Ver: el turno queda cerrado sin conteo (en Cajas, historial de cierre: "Cierre automático" con el esperado), la caja queda con ese efectivo, el dueño recibe el aviso de cierre automático.
2. **Sacarle "Operar caja":** nuevo turno del empleado; el dueño edita sus permisos y desmarca "Operar caja". Ver: el turno se cierra solo (motivo permiso quitado), el empleado sigue activo sin ese permiso. Editar otro permiso (por ejemplo "Ver reportes") NO cierra el turno.
3. **Renunciar con turno:** el empleado abre turno y renuncia desde su perfil/tienda. Ver: el turno se cierra sin conteo, el actor del aviso es él mismo.
4. **Pantalla de Cajas ya abierta:** dueño con Cajas abierta mostrando el turno en curso; en otra pestaña se quita al empleado. Ver: al volver a la pantalla (o recargar) el turno ya no figura abierto. **Actualizar sola la pantalla sin recargar no se puede ver todavía**: depende de la revalidación del servidor, no hay tiempo real.
5. Quitar a un empleado sin turno: se da de baja sin tocar las cajas.

### E. Mensaje de "otra operación en curso" (bloqueo vencido)

No se puede provocar a mano de forma confiable (requiere dos operaciones pisándose más de 10 segundos). Lo cubren los dbtests con un bloqueo real. Si aparece alguna vez, el texto es "Hay otra operación en curso. Probá de nuevo en unos segundos." y reintentar funciona.

### F. Cosas que los tests no cubren

- Visual del diálogo de avisos (escritorio y celular, drawer inferior en móvil): los tres avisos con ícono de alerta y un solo botón "Cerrar".
- Mails: al archivar una sucursal el dueño recibe el mail de siempre; al cerrar la tienda, el de tienda cerrada. Sin cambios de texto.
- Varios dispositivos: dueño y empleado en dos navegadores (casos D).
- Sin conexión (modo avión): archivar o cerrar sin conexión muestra el error genérico de red y no cambia nada; al volver la conexión se puede reintentar. No debería quedar ninguna sucursal archivada a medias.
- Impresión del ticket: no aplica a esta etapa.

Al terminar, **quitar el id de `test` de `CASH_REGISTERS_PREVIEW_STORE_IDS`**.

## Archivos tocados

- `__tests__/features/cash-registers/lock-order/lifecycle-lock-order.test.ts` (ampliado)
- `__tests__/features/cash-registers/branch-store-lifecycle-blockers.dbtest.ts` (nuevo)
- `__tests__/features/cash-registers/lock-timeout-real-error.dbtest.ts` (nuevo)
- `__tests__/features/global/utils/lock-timeout-error.test.ts` (nuevo)
- `__tests__/features/global/utils/action-wrapper.test.ts` (ampliado)
- `__tests__/features/stores/components/delete-branch-dialog-cash-blockers.test.tsx` (nuevo)
- `__tests__/features/stores/branch-store-lifecycle-actions.test.ts` (nuevo)
- `agent-os/specs/2026-11-10-cajas/tasks.md` (línea `Estado` de la 14b)
- `agent-os/specs/2026-11-10-cajas/reviews/stage-14b-tests-1.md` (nuevo)
