# Etapa 18 (Gastos fuera de caja): revisión de código, vuelta 1

Fecha: 2026-11-15. Rama `feature/cash-store-expenses` desde `dev` v0.107.15, sin commits: la etapa es el diff del
working tree (sin contar las notas del coordinador en `REPARTO.md` y `tasks.md`, ni `supabase/.temp/`).

## Resultado

**LISTO.** No hay hallazgos bloqueantes ni importantes. Quedan cinco menores, que pueden ir en esta misma rama o
anotarse para después. La etapa pasa a `en tests`.

## Verificación

- `bunx tsc --noEmit`: 0 errores en todo el repo, contando `__tests__/`.
- `bunx eslint` sobre los 21 archivos de la app y los 4 tests tocados: sin errores ni advertencias.
- `bun test`, archivo por archivo: `balance-components` 20/20, `balance-filters` 22/22, `balance-page-guard` 9/9 y
  `build-balance-csv` 13/13.
- `__tests__/features/global/utils/can-manage-media.test.ts:64` falla, como se esperaba: describe la regla vieja de
  `receipt` (`'unchecked'`). Ya está anotado en el spec. Lo actualiza el tester, no el implementador.
- **Los cuatro tests de media que fallan con "multiple elements" no tienen que ver con esta etapa.** Armé un
  `git worktree` de `dev` (587b79903) en el scratchpad, con `node_modules` enlazado, y los corrí ahí. Fallan igual y
  con los mismos números: `media-manager-dialogs` 2 pasan y 3 fallan, `use-discard-unsaved-media-on-close` falla,
  `use-media-manager` 1 pasa y 2 fallan, y `use-store-media-slot` falla. Después borré el worktree.
- **Mocks del balance.** Los únicos tests unitarios que llegan a `getBalanceReportService` son `balance-filters.test.ts`
  (lo importa directo) y `balance-page-guard.test.tsx` (por la página). Los dos ahora mockean
  `list-balance-store-expenses.data`, así que ningún unitario lee la base. `balance-components.test.tsx` y
  `build-balance-csv.test.ts` no llaman al servicio: solo completaron fixtures. `balance.dbtest.ts` usa la base de
  pruebas a propósito.

## Lo revisado

1. **Orden de bloqueos (4.0).**
   - **Crear** (`create-store-expense.service.ts:33-56`): primero la bandera, fuera de la transacción. Después
     `lock_timeout`, tienda `KEY SHARE` (`lockStoreForCashData`), y si viene `branchId`, sucursal `KEY SHARE`
     (`lockOpenBranchForStockData`) y luego `isBranchOfStoreData`, bajo ese mismo bloqueo. Al final, el insert.
     Coincide con la fila de 4.0 y con el JSDoc de `cash-locks.data.ts:52`.
     - Una sucursal de otra tienda queda bloqueada en `KEY SHARE` hasta el rechazo. No hace daño: es una lectura
       compartida y la transacción se cae enseguida.
   - **Anular** (`void-store-expense.service.ts:25-43`): tienda `KEY SHARE`, y después un `updateMany` condicionado a
     `id`, `storeId` y `voidedAt: null`.
     - Con dos anulaciones a la vez, la segunda espera el bloqueo de fila del `UPDATE` y Postgres vuelve a evaluar el
       `WHERE`: cambia 0 filas y devuelve `STORE_EXPENSE_ALREADY_VOIDED`.
     - Si el gasto es de otra tienda, también cambia 0 filas, y `storeExpenseExistsData` devuelve `storeExpenseNotFound`.
   - No hay ningún `FOR UPDATE` y no se toca ninguna fila de cajas. Usa `STOCK_TRANSACTION_OPTIONS`, como los otros 14
     servicios de cajas.
2. **La regla `receipt: 'store'`.** `canManageMedia` la usa en los dos caminos: `upload-media.action.ts:45` (con el
   `entityId` del formulario) y `delete-media.action.ts:37` (con la primera carpeta de la URL). Así que cubre subir y
   borrar.
   - Busqué con `Grep` todos los usos de `'receipt'`, `receipts` y `MEDIA_CONFIGS.receipt` en `features/`, `app/`,
     `lib/` y `__tests__/`. Fuera de esta etapa solo aparece en las tablas de configuración (`media.types.ts:18,86`,
     `storage-paths.ts:16` y `media-validators.ts:37`) y en el test de la regla vieja.
   - La tienda pública no sube comprobantes de pago a este bucket, ni con este ni con otro nombre. Nada se rompe.
   - El QR de pago sigue `'unchecked'`.
3. **Permisos.** Las dos acciones llaman a `requireStoreAccessForAction(storeId, userId, 'can_view_reports')`.
   - El dueño siempre pasa.
   - Rechaza a un empleado sin el permiso, a uno de una tienda deshabilitada (si no es el dueño) y a cualquiera en una
     tienda cerrada.
   - Al anular, la tienda sale de una lectura sin bloqueo del gasto. El `updateMany` la vuelve a exigir, así que el id
     de otra tienda no sirve.
   - La URL de la foto se valida en el esquema (`isStoreReceiptUrl`): tiene que ser del bucket `receipts` y su primera
     carpeta tiene que ser la tienda (ver el hallazgo 1).
4. **`fireLog` en lugar de `notifyCashEvent`.** Es correcto. 4.15 no está entre los puntos que usan `notifyCashEvent`,
   y así la etapa no choca con el PR #545. Los dos logs se escriben después del commit, como en 4.1 y 4.2. Las dos
   acciones y la entidad nueva tienen textos en es y en en (revisé que estén las mismas claves en los dos archivos).
5. **Lista y totales.**
   - `listBalanceStoreExpensesData` usa el mismo filtro de tienda, período (`spentAt`) y sucursal que
     `getBalanceStoreExpensesData`, pero sin `voidedAt: null`.
   - Los totales y el resultado no cambian (anulados fuera). La lista muestra los anulados tachados y con su motivo.
   - Con filtro de caja o de cajero se oculta (`!report.hasCashScope`), igual que los totales.
   - Si en el período solo hay gastos anulados, `isEmpty` sigue en verdadero y la lista aparece debajo del
     `EmptyState`. Es razonable.
6. **Foto al cerrar sin registrar** (`store-expense-dialog.tsx:87-94`).
   - Cancelar, Escape o un clic afuera borran la foto con estado `uploaded`.
   - No deja cerrar mientras se registra el gasto.
   - Si el registro sale bien, el diálogo se cierra con `onOpenChange` directo y la foto se conserva.
   - Si el registro falla, la foto queda hasta que el usuario cierra, y ahí se borra.
   - Quitar la foto desde el campo la borra en el momento (`useMediaManager.removeItem`, modo inmediato).
   - El caso que queda sin cubrir es el hallazgo 2.
7. **Casos borde.**
   - Monto 0 o negativo: lo rechaza `moreThan(0)`, y también los montos con más de dos decimales o por encima de
     `ORDER_MAX_TOTAL`.
   - Categoría `CLOSING_WITHDRAWAL` o una de ingreso: se rechaza (`STORE_EXPENSE_CATEGORIES`).
   - Fecha inexistente (`2026-02-31`): se rechaza (`isCalendarDay`).
   - Sucursal archivada a la vez que se registra: la toma `KEY SHARE`, como dice la sección 8.
   - Sucursal de otra tienda: `errors.branch.notFound`.
   - Bandera apagada: `CASH_REGISTERS_NOT_AVAILABLE` al crear y al anular, y la página responde `notFound()`.
   - Fecha futura: la pregunta sigue abierta para Horacio; no la decidí.
8. **Todos los caminos de escritura.** `storeExpense.create` y `storeExpense.updateMany` solo aparecen en
   `data/store-expense.data.ts`. No hay otros caminos.
9. **Convenciones.**
   - Prisma solo en `*.data.ts`. Los servicios abren la transacción y ponen `lock_timeout`, igual que los otros 14
     servicios de cajas (la práctica anotada en `feature-pipeline.md` §4).
   - Imports con `@/`, acciones con `actionWrapper`, validación con Yup y tipos en `types/`.
   - Solo componentes globales: `Dialog`, `SelectField`, `NumberField`, `InputField`, `MediaField`, `IndustrialCard`,
     `Badge`, `Button` e `ImageLightbox`. No hay un `<button>` hecho a mano.
10. **Fidelidad al plan.** Las diferencias están todas en "Lo que cambió al implementar", etapa 18. La más sensible:
    se tocó `media.constants.ts` y no las dos acciones que nombra 11.1. Es el mismo subsistema y la tarea autorizaba
    sumar el chequeo; está anotado con "avisar a Arturo". No encontré cambios sin anotar.

## Hallazgos

1. **menor**, `features/cash-registers/utils/is-store-receipt-url.ts:11-21`. **La validación de la URL no revisa el
   host.**
   - **Qué pasa:** `https://cualquier-sitio.com/x/receipts/<storeId>/a.jpg` pasa. Esto es porque `extractFilePathFromUrl`
     busca `/receipts/` en cualquier parte del path, incluso debajo de otro bucket. También acepta `http:`.
   - **Por qué importa:** la foto se muestra con `next/image` (`ImageLightbox`), que solo admite
     `https://*.supabase.co/storage/v1/object/**` (`next.config`). Una URL armada a mano, mandada directo a la acción
     por alguien con `can_view_reports`, deja la foto rota. En desarrollo hace fallar el lightbox.
   - **Qué propongo:** exigir `https:` y que `url` empiece con el origen del proyecto (`NEXT_PUBLIC_SUPABASE_URL`) más
     `/storage/v1/object/public/receipts/<storeId>/`.
2. **menor**, `features/cash-registers/components/balance/store-expense-dialog.tsx:87-94`. **Cerrar mientras la foto se
   sube deja un archivo huérfano.**
   - **Qué pasa:** al cerrar, solo se borran los ítems `uploaded`. Si la foto todavía está `uploading`, la subida
     termina después de desmontar el diálogo y el archivo queda en `receipts/<storeId>/` sin gasto.
   - **Qué propongo:** una de dos:
     - no dejar cerrar mientras haya un ítem `uploading`, con el mismo aviso `receiptUploading`;
     - o anotarlo como limitación conocida, porque `deleteMediaFiles` ya dice que un archivo que queda es inofensivo.
3. **menor**, `features/global/constants/media.constants.ts:112`. **`'store'` alcanza a cualquier empleado.**
   - **Qué pasa:** con esta regla, un empleado sin `can_view_reports` puede subir a la carpeta de comprobantes de su
     tienda, y borrar el comprobante de un gasto ya registrado si conoce la URL. Esa URL solo se ve en el Balance, que
     exige el permiso, y el nombre del archivo no se puede adivinar (marca de tiempo y `nanoid`).
   - **Por qué no es más grave:** cumple lo que pide 4.15 ("chequear el acceso a la tienda") y es la misma regla que
     tienen las fotos de producto. No hace falta cambiarlo en esta etapa.
   - **Qué propongo:** si más adelante el comprobante tiene que valer como prueba, que no se pueda borrar después de
     registrado: una regla con permiso, o borrado solo desde el servidor. Es para anotar, no para esta etapa.
4. **menor**, `features/cash-registers/data/balance/get-balance-store-expenses.data.ts:11-12`. **Comentario
   desactualizado.** Todavía dice "The table stays empty until stage 18 writes it". Propongo sacar esa oración.
5. **menor**, `features/cash-registers/schemas/store-expense.schema.ts:16-19`. **Octava copia de
   `hasAtMostTwoDecimals`.** Ya está, por ejemplo, en `schemas/cash-movement.schema.ts:12`, `close-cash-shift.schema.ts:8`
   y `register-cash-between-shifts.schema.ts:7`. Es deuda que ya existía; esta etapa sigue el patrón. Propongo, en otra
   rama, llevarla a `features/cash-registers/utils/`. No hace falta en esta etapa.

**Para el tester (no son hallazgos):**
- Actualizar `__tests__/features/global/utils/can-manage-media.test.ts:62-64` a la regla nueva: `receipt` exige ser
  miembro de la tienda; una persona ajena da `false` y un empleado da `true`.
- Escribir los tests de la etapa: esquema, `store-expense-lock-order.test.ts` y `store-expenses.dbtest.ts`.
- **Para la prueba manual:** confirmar que el bucket `receipts` existe en Supabase y es público. Desde el repo no se
  puede verificar (no hay migraciones de storage). Si no existe, la subida falla; si es privado, `getPublicUrl` da
  una URL que no carga.

## Preguntas para el usuario

Ninguna nueva. Sigue abierta la de las fechas futuras del gasto, que planteó el implementador.

## Documentación puesta al día

- `tasks.md`: casillas de la etapa 18 verificadas. Estado: `en tests`.
- `agent-os/refactor-log.md`:
  - una fila nueva en el historial para `feature/cash-store-expenses` (etapa 18);
  - una nota con fecha en la fila de v0.105.43 (`fix/media-actions-ownership`), que decía que los comprobantes
    quedaban "solo con sesión (pendiente)".
- `spec.md`: no hizo falta cambiarlo. "Lo que cambió al implementar", etapa 18, ya cubre todas las diferencias.
- `agent-os/audits/*.md` y `docs/*.md`: ninguna nota cita los gastos fuera de caja ni la regla de `receipt`.
