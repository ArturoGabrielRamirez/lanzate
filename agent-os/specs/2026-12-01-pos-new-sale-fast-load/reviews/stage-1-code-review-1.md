# Etapa 1: revisión de código, vuelta 1 (2026-12-04)

**Resultado: CON OBSERVACIONES.** La etapa queda `en revisión`. No hay bloqueantes; hay 1 importante y 2 menores.

Verificado: `bunx tsc --noEmit` sin errores en los archivos de la etapa; `bunx eslint` sobre los 11 archivos, limpio.

## Lo que se comprobó contra el spec (3.1, 4.1, 4.2, 4.4)

- `getMyCashShiftService` es el cuerpo de la acción movido sin cambios (`git diff`): mismo orden de lecturas, mismo `isValidSync` de la referencia, mismo objeto de respuesta. La acción conserva `requireAuth` + `requireStoreAccessForAction` (sin permiso) y solo cambia el armado. Prisma solo en `*.data.ts`, salvo el `prisma` del servicio de cajas, que es el patrón de cajas ya aceptado (se pasa a `getStoreCashSettingsData(prisma, ...)` como antes).
- `resolvePosStoreAccess` devuelve `null` solo con los cuatro mensajes (`NOT_FOUND`, `DISABLED`, `NO_PERMISSION`, `CLOSED`) y relanza lo demás.
- `loadPosStoreSections`: `Promise.allSettled` por parte, con `console.error` del motivo; `cashShift` solo con `isCashRegistersAvailable` (ausente si no); `checkoutSettings` con `findPosCheckoutSettingsData`, sin `upsert` ni rama de dueño; `nextSaleNumber` con `getLastSaleNumberData`; `branches` con la consulta propia de cinco campos (mismo `where` y `orderBy` que `getStoreBranchesData`, sin `Decimal`).
- Arranque: sin tiendas devuelve `{ stores: [], storeId: null, data: null }`; prueba la candidata y luego el resto en el orden de la lista; `localShiftReference` solo si la tienda usada es la recordada; si ninguna da acceso, `dataError: true` con `data: null` y `storeId` de la candidata. Un error que no es de acceso hace fallar la acción.
- Cambio de tienda (`getPosStoreDataAction`): falla entero sin acceso (`can_create_orders`), como pide el spec.
- Q2: `getTopProductsAction` con `requireAuth` + acceso cualquiera; `getLastSaleNumberAction` con `can_create_orders`. `getStoreBranchesAction` sin tocar.
- Todos los caminos de escritura: la etapa no escribe nada (lecturas puras). Los dos llamadores de `getLastSaleNumberAction` (checkout y hooks viejos) pasan por quien ya vende. `Grep` confirma que nadie usa todavía las acciones nuevas (como pide el criterio de terminado).
- Entrada nula: probado con Yup real: `{}` y `{ localShiftReference: null }` dan `null`; el `.nullable()` encadenado después de `.required()` funciona, no hace falta el respaldo del spec.

## Hallazgos

### 1. importante: una referencia local que no es uuid tira todo el arranque
`features/sales/schemas/pos-startup.schema.ts:18` y `:28`. Probado con el esquema real: `{ localShiftReference: 'abc' }` falla con `errors.cashRegisters.invalidReference` (y `''` con dos errores). `getMyCashShiftAction` y el servicio, en cambio, ignoran una referencia inválida (`isValidSync ? ref : null`, el comentario de la etapa 19 de cajas: "con una inválida el campo no se manda"). El valor sale de `localStorage` del dispositivo (`readLocalShift(...)?.clientReferenceId`, `use-my-cash-shift.ts:118`): un dato viejo o corrupto dejaría `startup = 'error'` en cada carga (el cliente cae en "Crear tienda"), sin forma de salir salvo borrar el almacenamiento. Hoy ese mismo valor solo hace que el turno local no se reconcilie.

**No es bloqueante** porque la etapa 1 no la llama nadie y el valor real lo genera la app (uuid). Pero es un cambio de comportamiento respecto de hoy y se arregla mejor ahora, en el servidor, que en cada llamador. **Qué cambiar (decisión del revisor: resolverlo en el esquema ahora, no en el cliente de la etapa 2):** en los dos esquemas, reemplazar `localCashShiftReferenceSchema.nullable().default(null)` por un campo que convierta lo inválido en `null`, por ejemplo `yup.string().nullable().default(null).transform((value) => (localCashShiftReferenceSchema.isValidSync(value) ? value : null))` (el `transform` corre antes de las pruebas; `isValidSync(null)` es `false` con `.required()`, así que `null` sigue siendo `null`). Se sigue usando `localCashShiftReferenceSchema` sin tocarlo. Después se agregan dos casos de test (el tester): referencia `'abc'` y `''` pasan la validación con `null` en las dos acciones, y la tienda recordada se usa igual. Así el servidor y `getMyCashShiftAction` se comportan igual. Si se prefiere el cliente, la etapa 2 tendría que validar el uuid antes de mandar: es una segunda copia de la regla y no protege a otros llamadores; por eso no se recomienda.

### 2. menor: la tarea de `HALLAZGOS.md` figura hecha y no hay nota escrita
`tasks.md` etapa 1, última tarea (`[x]`): "Anotar el hallazgo de `getStoreBranchesAction`... (`HALLAZGOS.md`)". `agent-os/specs/2026-11-10-cajas/HALLAZGOS.md` no menciona `getStoreBranchesAction` y el texto de la tarea dice "no se escribe fuera de la etapa 7". Se interpreta como diferida: la nota se escribe en la etapa 7 junto con los demás hallazgos (esa tarea ya está en la etapa 7). **Qué hacer:** nada ahora; el coordinador/etapa 7 lo escribe. **Zona de cajas, aviso a Horacio:** esta etapa agrega `features/cash-registers/services/get-my-cash-shift.service.ts` y cambia `features/cash-registers/actions/get-my-cash-shift.action.ts` (la lógica se movió sin cambios) en la zona de cajas; avisarle antes de mergear.

### 3. menor: `Promise.allSettled([x]).then(...)` por cada parte
`get-pos-store-data.service.ts:65, 74, 82, 90`. Funciona, y cada parte registra su error. Pero `Promise.allSettled` de una lista de un solo elemento es un rodeo: el spec dice que las cuatro partes se piden en paralelo con `Promise.allSettled` y acá cada parte lo hace por su lado (da lo mismo). Sin cambio exigido; si se toca el archivo, simplificar a `x.then(ok, fail)` o juntar las partes en un solo `allSettled`.

## Preguntas para el usuario
Ninguna. (La decisión pedida, hallazgo 4 del implementador, se resolvió arriba: importante, en el esquema, ahora.)

## Documentación puesta al día
- `tasks.md`: casillas verificadas (todas correctas; la de `HALLAZGOS.md` queda como diferida a la etapa 7) y `Estado: en revisión`.
- `spec.md`: sección "Lo que cambió al implementar" con las diferencias de la etapa 1 y la propuesta pendiente.
- `refactor-log.md`: sin cambios (no hay UI). `audits/*.md` y `docs/*.md`: sin notas que esta etapa cierre (`Grep` de `getMyCashShiftAction` sin resultados en `agent-os/audits`).

## Archivos tocados por esta revisión
- `agent-os/specs/2026-12-01-pos-new-sale-fast-load/reviews/stage-1-code-review-1.md`
- `agent-os/specs/2026-12-01-pos-new-sale-fast-load/tasks.md`
- `agent-os/specs/2026-12-01-pos-new-sale-fast-load/spec.md`
