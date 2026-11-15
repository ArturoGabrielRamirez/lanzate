# Etapa 18 (Gastos fuera de caja): revisión de código, vuelta 2

Fecha: 2026-11-15. Rama `feature/cash-store-expenses`, sin commits. Esta vuelta revisa la corrección de
`reviews/stage-18-code-review-1.md` (menores 1, 2 y 4) y dos decisiones de Horacio: se rechazan las fechas futuras
(en hora argentina, en el servidor y con `max` en el campo), y el bucket `receipts` queda público.

Archivos: `utils/is-store-receipt-url.ts`, `schemas/store-expense.schema.ts`,
`components/balance/store-expense-dialog.tsx`, `data/balance/get-balance-store-expenses.data.ts`,
`constants/messages.ts`, `features/global/components/form/input-field.tsx`, `features/global/types/form.ts`,
`messages/*.json`, más la documentación (`spec.md`, `tasks.md`, `HALLAZGOS.md`).

## Resultado

**LISTO.** No hay bloqueantes ni importantes. Quedan dos menores nuevos, que se pueden anotar o corregir en esta
rama. La etapa pasa a `en tests`.

## Verificación

- `bunx tsc --noEmit`: 0 errores en todo el repo.
- `bunx eslint` sobre los 7 archivos de código de esta vuelta: sin errores ni advertencias.
- Probé `isStoreReceiptUrl` con `bun -e`, con URLs armadas a mano (sin base de datos). Los resultados están en el
  punto 2.

## Lo revisado

1. **"Hoy" en el rechazo de fechas futuras.**
   - En el servidor, el test `not-future` de `spentAtField` (`store-expense.schema.ts:50-54`) llama a
     `formatDateInTimeZone(new Date())` **dentro del callback**. Así, "hoy" se calcula en cada validación y no una sola
     vez al cargar el módulo. Un servidor que corre varios días no se queda con un "hoy" viejo.
   - La zona horaria es `DEFAULT_TIME_ZONE` (`America/Argentina/Buenos_Aires`), y el reloj del servidor es el que
     manda. Es el mismo día que después guarda el servicio con `startOfDayInTimeZone`.
   - El orden de los tests está bien: una fecha inválida no llega a la comparación (`!isCalendarDay(value)`), así que
     sale un solo error.
   - Como los dos formatos son `YYYY-MM-DD`, comparar los textos equivale a comparar los días.
   - El esquema del diálogo usa el mismo campo y también calcula "hoy" en cada validación. En cambio, el `max` del
     input se calcula una sola vez al montar el diálogo (`useState`, línea 59). Ver el hallazgo 2.
2. **`isStoreReceiptUrl` frente a lo que sube `uploadMediaAction`.**
   - **Cómo se arma la URL que se sube:**
     - La ruta la arma `buildStoragePath(entityId, file)`: `<storeId>/<timestamp>-<nanoid8>.<ext>`.
     - La URL pública la arma `getPublicUrl` de storage-js:
       `encodeURI(`${storageUrl}/object/public/${bucket}/${path}`)`, con `storageUrl = new URL('storage/v1', NEXT_PUBLIC_SUPABASE_URL)`.
     - El cliente de servidor (`lib/supabase/server.ts:33`) usa la misma variable que lee la validación.
     - El cambio de host a `*.storage.supabase.co` (`useNewHostname`) es optativo y solo afecta a `StorageBucketApi`. No
       toca las URLs de archivos.
     - Conclusión: la URL real es `https://<ref>.supabase.co/storage/v1/object/public/receipts/<storeId>/<archivo>`.
       Pasa la validación, incluso si el `nanoid` trae `_` o `-`. Lo probé.
   - **Lo que rechaza** (probado):
     - `http:`;
     - otro host, incluido `https://<ref>.supabase.co.evil.com/...`;
     - la carpeta de otra tienda;
     - una tienda cuyo id empieza igual (`st10` frente a `st1`), gracias a la `/` final del prefijo;
     - la carpeta sola, sin archivo;
     - `../` y `%2e%2e/`, porque `new URL` resuelve esos segmentos antes de comparar.
   - **Lo que acepta:**
     - una query (`?a=1`). No hace daño.
     - `.../receipts/<storeId>/..%2Fst2%2Fx.jpg`. Ver el hallazgo 1.
   - **Duplicación:** repite el armado de `isOwnStorageUrl` (`features/global/utils/media/is-own-storage-url.ts`): la
     constante `PUBLIC_STORAGE_PATH` y la comparación de origen. Son 15 líneas y suman el chequeo de bucket y carpeta.
     No lo marco como hallazgo.
3. **Cierre bloqueado con foto `local` o `uploading`** (`store-expense-dialog.tsx:90-104`). Seguí los cambios de estado
   en `use-media-manager.ts`:
   - Con `entityId`, que acá siempre es `storeId` y nunca está vacío, `addFiles` (línea 233) y `replaceItem`
     (línea 300) ponen el ítem en `local` y enseguida llaman a `uploadItemById`. Esa función lo pasa a `uploading`, y
     después a `uploaded` o a `error` (`failUpload`).
   - Si falla un reemplazo, el ítem vuelve a la imagen anterior, que estaba `uploaded`. La excepción también llega a
     `failUpload` (el `catch`).
   - Ningún camino deja un ítem en `local` o en `uploading` para siempre. Si la subida falla, el ítem queda en `error`,
     el diálogo se puede cerrar, y no hay nada que borrar porque el archivo nunca llegó al storage. **El diálogo no
     queda trabado.**
   - Que también bloquee con `local` está bien. Entre `setItems` y el `useEffect` de `MediaField` que copia los ítems
     al formulario, hay un momento en que el valor todavía muestra `local`.
   - Si se cierra a mitad de la subida, el diálogo sigue montado hasta que el usuario vuelve a cerrar. Para entonces
     la foto ya está `uploaded`, y se borra.
4. **`InputField` y la propiedad `max`.**
   - La propiedad es opcional. Se agregó a la desestructuración y a los dos `<input>`, el controlado y el de
     react-hook-form. El `textarea` no la recibe.
   - Si no se pasa, React no pone el atributo. Busqué con `Grep` los usos de `<InputField`: el único que pasa `max` es
     el diálogo nuevo, así que **los demás no cambian**.
   - El tipo es `string | number` y está documentado en `types/form.ts`.
5. **Menor 4 de la revisión 1:** el comentario de `get-balance-store-expenses.data.ts` ya no menciona la etapa 18.
6. **Textos:** `storeExpenseDateFuture` y `storeExpenseReceiptInvalid` están en es y en, al lado de sus claves hermanas.
   `receiptUploading` ya existía. Las constantes nuevas de `messages.ts` tienen su JSDoc.
7. **Documentación del implementador:**
   - `spec.md`, "Lo que cambió al implementar", etapa 18, registra las dos decisiones de Horacio, la URL validada, el
     bloqueo del cierre y el cambio en `InputField`, con el aviso a Arturo porque es un componente compartido.
   - `HALLAZGOS.md` recoge los menores 3 y 5 de la revisión 1.

## Hallazgos

1. **menor**, `features/cash-registers/utils/is-store-receipt-url.ts:28-33`. **Una barra codificada pasa la validación.**
   - **Qué pasa:** `new URL` resuelve `..` y `%2e%2e`, pero no decodifica `%2F`. Por eso
     `https://<ref>.supabase.co/storage/v1/object/public/receipts/<storeId>/..%2F<otraTienda>%2Fx.jpg` empieza con el
     prefijo correcto y pasa.
   - **Por qué es menor:**
     - Solo puede hacerlo alguien con `can_view_reports` en la tienda, mandando la URL directo a la acción.
     - Storage busca el objeto por su nombre literal, sin normalizar `..`, así que lo más probable es que la foto quede
       rota.
     - Aunque se resolviera, haría falta conocer el nombre de un archivo de otra tienda, que no se puede adivinar.
     - La URL guardada nunca se usa para borrar.
   - **Qué propongo:** rechazar la URL si `target.pathname` tiene `%` (las URLs que arma `buildStoragePath` nunca lo
     llevan), o comparar contra `decodeURIComponent(target.pathname)` y rechazar si aparece `/../` o `\`. Se puede
     anotar en `HALLAZGOS.md` en lugar de corregirlo ahora.
2. **menor**, `features/cash-registers/components/balance/store-expense-dialog.tsx:59,167`. **El `max` de la fecha se
   queda con el día en que se abrió el diálogo.**
   - **Qué pasa:** si el diálogo queda abierto pasada la medianoche, el selector no deja elegir el día nuevo. Si se
     escribe a mano, la validación nativa del navegador (el `form` no tiene `noValidate`) bloquea el envío con su
     propio mensaje. El valor por defecto también queda en el día anterior.
   - **Por qué es menor:** el caso es raro, el usuario lo resuelve cerrando y abriendo el diálogo, y el servidor valida
     con la fecha del momento. Nunca se acepta una fecha futura.
   - **Qué propongo:** dejarlo así y, a lo sumo, anotarlo. Si se quiere corregir, calcular `max` en cada render con
     `formatDateInTimeZone(new Date())`; es barato, y el valor por defecto puede quedar como está.

## Preguntas para el usuario

Ninguna.

## Documentación puesta al día

- `tasks.md`: las casillas de la etapa 18 siguen verificadas. Estado: `en tests`, con un enlace a este informe.
- `agent-os/refactor-log.md`: la fila de `feature/cash-store-expenses` (etapa 18) ahora anota la propiedad `max` nueva
  de `InputField`.
- `spec.md` y `HALLAZGOS.md`: el implementador ya los dejó al día; no hizo falta tocarlos. Si el coordinador no corrige
  los dos menores de arriba, conviene sumarlos a `HALLAZGOS.md`.
- `agent-os/audits/*.md` y `docs/*.md`: ninguna nota cita las fechas del gasto ni el bucket `receipts`.
