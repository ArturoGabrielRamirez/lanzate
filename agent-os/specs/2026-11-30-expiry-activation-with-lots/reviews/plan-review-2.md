# Revisión del plan, vuelta 2

Carpeta: `agent-os/specs/2026-11-30-expiry-activation-with-lots/`. Revisado: `planning/requirements.md`, `spec.md`, `tasks.md`, `reviews/plan-review-1.md`, contra el código de la rama `refactor/some-fixes`.

## 1. Resultado

**CON OBSERVACIONES.** Los 13 hallazgos de la vuelta 1 están resueltos de verdad en `spec.md` y `tasks.md`. No hay bloqueantes ni importantes nuevos. Quedan 6 observaciones `menor`, ninguna obliga a rehacer etapas.

## 2. Hallazgos de la vuelta 1: verificación

| # | Gravedad | Resuelto en | Veredicto |
|---|---|---|---|
| 1 | importante | spec 4.1, 6.2, 7, D-14; tasks 3, 5a, 5b | Resuelto. La vista previa acepta cualquiera de los dos permisos; `directPermission` por punto de entrada; tests de «solo `can_manage_stock` en la fila» (5a) y de la acción de vista previa (3) |
| 2 | importante | spec 4.2 «Limitación conocida», 8, 12, P1 | Resuelto como documentación (opción a, la recomendada). El `dbtest` anota que no prueba ese caso. Coherente: no se toca `features/sales` |
| 3 | importante | spec 6.1, 6.4 (`ordersPoint5`), 8 (dos filas), P2; tasks 4 | Resuelto |
| 4 | importante | spec 4.0 `computeBlockingCause`, 4.1 `gaps`/`blockingGaps`, 6.1 modo aviso, D-15; tasks 2b, 4 (test de componente) | Resuelto |
| 5 | importante | spec 2 y 9; tasks etapa 1 | Resuelto. Test nuevo `enable-expiry-tracking.service.test.ts` y los tests que sí existen. Verificado con `Glob`: no existían |
| 6 | menor | tasks etapa 0, spec 11 | Resuelto (aviso a Arturo antes de la etapa 1) |
| 7 | menor | tasks etapa 0 tarea 24 | Resuelto («nunca con un script `bun run`») |
| 8 | menor | spec 5, 6.3, D1; tasks 5b | Resuelto. Ver observación 3 |
| 9 | menor | spec 4.1, 4.2, 4.3 | Resuelto (`Number()`, un solo nombre `getOpenOrdersSummaryData`, topes 1000, regex de fecha, caso `trackInventory = false`). Ver observación 4 sobre el tope |
| 10 | menor | tasks 2a/2b, 5a/5b | Resuelto. Dependencias 1 → 2a → 2b → 3 → 4 → 5a → 5b → 6 correctas; cada etapa deja la app andando (hasta 4 sin cambio visible) |
| 11 | menor | spec D-2 provisional, P4 | Resuelto |
| 12 | menor | spec 6.4 (una sola clave `activation.noPermission`) | Resuelto |
| 13 | menor | spec 4.1, D-13 | Resuelto |

## 3. Cobertura de requisitos (sin cambios respecto a la vuelta 1)

Todas las decisiones ✅ de `requirements.md` siguen cubiertas y ninguna fue cambiada:

| Decisión ✅ | Estado |
|---|---|
| Permisos dobles al activar con lotes + dueño con eliminación pendiente | Intacto: la acción de activar pide los dos (spec 4.2); el permiso doble solo se relajó en la vista previa (solo lectura), no en la activación |
| Fechas pasadas bloqueadas, día de Argentina | Intacto (4.0 regla 5, esquema `matches` + función pura) |
| Aviso solo `OPEN`, sin `QUOTE`, sin clientes ni importes, hasta 5 | Intacto (4.1). El quinto punto del texto es una **ampliación** marcada P2, no una contradicción |
| Paso de aviso antes de las tarjetas | Intacto (6.1) |
| Atomicidad, autoverificación, `STOCK_LOT_GAP_CHANGED` | Intactos |
| Guard del servidor se mantiene | Intacto: solo comentarios y texto del mensaje |
| `dbtest` escritos y no corridos | Intacto (tasks cabecera, 2a, 2b) |
| Prisma sin cambios, sin migraciones, sin índice nuevo | Intacto |

Las ampliaciones que tocan decisiones del usuario están todas marcadas como provisionales y listadas en las preguntas abiertas: D-2 (P4), quinto punto del aviso (P2), formulario de edición (P3). Eso es correcto: no se esconden.

## 4. Verificación de lo nuevo

- **Vista previa con dos permisos.** `requireStoreAccessForActionBySubdomain` (`features/stores/services/require-store-access.service.ts:105-133`) **lanza** `new Error(STORE_ERROR_MESSAGES.NO_PERMISSION)` (`'errors.store.noPermission'`, `features/stores/constants/messages.ts:49`), y la tienda inexistente lanza `NOT_FOUND`, tienda cerrada `CLOSED`, deshabilitada `DISABLED`. Se puede distinguir por `error.message`. El diseño es viable. Ver observación 1 (hay una forma más simple).
- **`computeBlockingCause` pura compartida.** Coherente con la capa `data` (lee `deleted_at`/`track_inventory` y estado de sucursales en ambos lados). Ver observación 2.
- **Etapas 2a/2b/5a/5b y «mínimo para la beta».** Consistente en spec 11 y tasks (0, 1, 2a, 2b, 3, 4, 5a ≈ 4,9 días: 0,25+0,6+0,75+0,6+0,5+1,6+0,6 = 4,9). La suma total 5,85 coincide con la tabla.
- **Topes de 1000 y test contra `IMPORT_MAX_VARIANTS_PER_PRODUCT`.** La constante existe (`features/product-import/constants/product-import.constants.ts:30` = 250). Ver observación 4.
- **Regex de fecha.** Está en el esquema (spec 4.2) y en tasks etapa 1; el día de calendario lo valida la función pura. Correcto.
- **Opción (b) de D1: `hasStockWithoutLots`.** `Grep` sobre todo `features/`, `lib/`, `app/`, `__tests__/`: **no existe ningún consumidor** (el nombre no aparece en el código). Eliminar su cableado no deja nada huérfano. La condición «el producto no controla hoy» se apoya en `values.basicInfo.tracksExpiry`, sembrado una sola vez desde la base (`map-product-to-form-state.ts:169`; el comentario de `edit-product-form-content.tsx:95-101` lo confirma) mientras el switch vivo es `values.configurations.tracksExpiry` (`:102`, `options-variants-step.tsx:196`). El plan ya distingue las dos copias. Ver observación 5.
- **Nombres nuevos.** `Grep` de `computeBlockingCause`, `validateInitialLots`, `getOpenOrdersSummary*`, `EXPIRY_ACTIVATION_MAX*`, `useExpiryActivation`, `auto-batch-code`, `buildStockLotGapRows`, `BlockingGapCause`, `tooManyGaps`: ninguna colisión. `features/product-expiry/hooks/` existe (`index.ts`, `use-expiry-permissions.ts`, `use-report-row-actions.tsx`): los hooks nuevos van ahí sin conflicto. Existen tal como se citan: `LIVE_RESERVATION_SQL`, `ORDER_PAYMENT_STATUS_TONE`, `formatDateInTimeZone`, `describeGapTarget`, `handle-enable-expiry-tracking.action.ts:18` (`can_manage_stock`).
- **P1 a P4.** Bien planteadas: cada una tiene opciones, provisional y recomendación, y cambiar de opción es acotado: P1(b) es un ítem aparte fuera del alcance; P2(b) cambia un filtro del `data` y quita el quinto punto; P3 tiene la variante A pura descrita en spec 5 y tasks 5b (no obliga a rehacer etapas); P4(b) es una línea en la función pura. Ninguna obliga a rehacer el plan.

## 5. Observaciones (todas `menor`)

### 1. `menor`: la vista previa puede evitar el `try/catch` de `NO_PERMISSION`
- `spec.md` 4.1 («Permisos») y `tasks.md` etapa 3.
- `requireStoreAccessForActionBySubdomain(subdomain, userId)` **sin** permiso devuelve el `StoreAccessContext` con `isOwner` y `permissions`. Con una sola llamada se pueden calcular `canActivateDirect = isOwner || permissions.can_update_products` y `canDeclareLots = isOwner || permissions.can_manage_stock`, y lanzar `NO_PERMISSION` si ninguno. Evita dos consultas (`getStoreAccessContextData` se llama por cada intento) y la comparación frágil de `error.message`.
- Propuesta: usar el contexto sin permiso y calcular las banderas. Si se mantiene el `try/catch`, el spec debe decir que se compara contra `STORE_ERROR_MESSAGES.NO_PERMISSION` (no contra otro error) y el test de «tienda inexistente se relanza» ya lo cubre.

### 2. `menor`: la firma de `validateInitialLots` no puede producir las causas de sucursal y variante
- `spec.md` 4.0 (el comentario de `GAP_NOT_DECLARABLE` lista «sucursal cerrada, variante archivada o sin control de stock», pero `validateInitialLots(gaps, lots, today)` no recibe esos estados) y 4.2.1 punto 5.
- En la práctica el servicio chequea esos estados con `computeBlockingCause` antes y mapea a `BATCH_BRANCH_CLOSED` / `BATCH_TARGET_DELETED` / `GAP_NOT_DECLARABLE`; `validateInitialLots` solo detecta stock ≤ 0 y lotes > stock. Funciona, pero un implementador puede intentar meter los estados en la función pura.
- Propuesta: acotar el comentario de `InitialLotsError` a «stock ≤ 0 o lotes > stock» y aclarar en 4.2.1 que los otros tres casos salen de `computeBlockingCause` en el paso 7 (antes de `validateInitialLots`).

### 3. `menor`: la matriz de permisos dice que el asistente solo se abre con los dos permisos, y el modo aviso se abre sin ellos
- `spec.md` sección 7 («Asistente: solo se abre con `canDeclareLots` y `canActivateDirect`») contra 6.2 paso 5 (`blockingGaps`/`tooManyGaps` abre el asistente en modo aviso, sin chequear banderas; la vista previa devuelve `blockingGaps` a quien tenga cualquiera de los dos).
- No es un problema de seguridad (solo se muestran variante, sucursal y causa), pero la tabla y el hook se contradicen.
- Propuesta: escribir en la sección 7 «las tarjetas solo con los dos permisos; el modo aviso se ve con cualquiera de los dos».

### 4. `menor`: el tope de 1000 desfases se prueba contra variantes, pero los desfases son variante × sucursal
- `spec.md` 4.1 («Topes») y `tasks.md` etapa 1 (test `MAX_GAPS >= IMPORT_MAX_VARIANTS_PER_PRODUCT`).
- 250 variantes con stock en 5 sucursales dan 1250 desfases: el test pasa y el producto igual cae en `tooManyGaps` sin salida desde el asistente. Es raro y está avisado, pero el test da una garantía que no es la que el comentario promete.
- Propuesta: dejar el test y aclarar en el comentario de la constante que el tope cubre 250 variantes en hasta 4 sucursales; o derivar `MAX_GAPS` de `IMPORT_MAX_VARIANTS_PER_PRODUCT × 4`. La consulta 4 de la etapa 0 ya mide el caso real.

### 5. `menor`: el aviso del formulario de edición y el switch del tercer paso
- `spec.md` 6.3 y `tasks.md` 5b.
- La condición usa `values.basicInfo.tracksExpiry` (valor de la base) y `configurations.tracksExpiry` (switch). `options-variants-step.tsx` hoy no lee `basicInfo`; el plan no dice de dónde lo obtiene (¿`useFormContext().getValues('basicInfo')` o una prop?). Si el implementador decide pasar una prop nueva, reaparece el cableado que se quiso evitar.
- Propuesta: anotar en 6.3 que se lee con el mismo `useFormContext` que ya usa el paso para `configurations`, sin prop nueva. Además, el spec dice «~9 archivos» para la variante A pura en la sección 5 y `tasks.md` dice «unos 6 archivos»: unificar.

### 6. `menor`: `noPermission` figura en la lista de claves de la etapa 4 y se crea en la 5a
- `spec.md` 6.4 lista `store.productExpiry.activation.noPermission` dentro de `store.productExpiry.activation.*` (etapa 4 en tasks), y tasks 5a la agrega. Inocuo (la misma clave), pero un implementador puede crearla dos veces.
- Propuesta: decir en tasks etapa 4 «todas menos `noPermission` (5a)».

## 6. Casos borde y concurrencia

Sin cambios respecto a la vuelta 1: el orden de locks (sucursales → producto NO KEY UPDATE → variantes KEY SHARE → filas de stock → lotes) sigue siendo el estándar y no hay ciclos. La comparación `expectedGaps` (solo desfases declarables) contra los desfases releídos es consistente: si aparece un desfase bloqueante entre medio, el resultado es `STOCK_LOT_GAP_CHANGED`, el asistente recarga y muestra el modo aviso. La limitación de `tracksExpiry` quedó documentada (P1).

## 7. Preguntas para el usuario

Las cuatro (P1 a P4) ya están en el spec con provisional y recomendación; no hay preguntas nuevas. Conviene llevarlas al punto de control con Horacio tal como están.

## 8. Conclusión

**CON OBSERVACIONES.** Sin bloqueantes ni importantes. Las 6 observaciones son menores y se pueden resolver al implementar o con una edición de una línea cada una. El plan puede pasar a implementación.

## 9. Archivos tocados

- `C:\dev\lanzate\agent-os\specs\2026-11-30-expiry-activation-with-lots\reviews\plan-review-2.md` (este informe, nuevo).
- No se editó `spec.md`, `tasks.md` ni código.
