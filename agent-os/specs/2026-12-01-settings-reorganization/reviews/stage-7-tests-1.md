# Etapa 7, tests, vuelta 1 (2026-12-03)

**Resultado: LISTO.** 98 casos nuevos en 7 archivos, todos pasan. Sin hallazgos bloqueantes. Estado de la etapa: `lista para QA manual`.

## Tests escritos

Todos en `__tests__/features/stores/` (estilo de los vecinos: `bun:test`, `mock.module` de la capa de datos, `render-with-intl` con los textos reales de es.json; sin simular `next-intl` ni `nuqs`).

| Archivo | Casos | Qué cubre |
|---|---|---|
| `update-store-basic-info.schema.test.ts` | 14 | Recorta nombre y descripción; 100 y 500 exactos pasan; 101 y 501 fallan con `validation.store.name.max` / `description.max`; nombre vacío, solo espacios o ausente: `name.required`; descripción ausente, vacía o solo espacios no falla (queda `''`); falta `storeId` falla; `stripUnknown` descarta `subdomain`, `isEnabled`, `ownerId` y no valida un subdominio inválido. |
| `update-store-basic-info.action.test.ts` | 26 | La guardia real sobre un contexto de acceso simulado: dueño pasa; empleado con `can_manage_store` pasa; sin permiso `NO_PERMISSION`; extraño `NOT_FOUND`; tienda cerrada `CLOSED` (también al dueño); empleado con tienda pausada `DISABLED`; dueño con tienda pausada pasa; sin sesión `NOT_AUTHENTICATED` sin consultar la tienda. Validación (nombre vacío/101, descripción 501) corta antes de auth, guardia y data. Descripción vacía, nula o ausente a `null`; el `storeId` que se escribe y se registra es el de la guardia, no el del input; `subdomain` en el input se ignora (el `data` recibe solo `name` y `description`, y se revalida el subdominio propio de la tienda); error del data (`CLOSED`) sin log ni revalidación. Sin cambios (igual, con espacios, descripción vacía contra `null`): éxito sin escribir, sin log y sin revalidar. `fireLog` `STORE_UPDATED` con `metadata.changed` = `['name']`, `['description']` (también al vaciarla) o `['name','description']`, con el usuario que guardó. `revalidatePath`: `/[locale]/stores` layout, `/[locale]/dashboard` page, `/s/kiosco` layout. |
| `update-store-basic-info.data.test.ts` | 4 | `updateMany` con `where { id, deletedAt: null }` y `data` solo `name` y `description`; descripción `null`; `count 0` lanza `CLOSED`. Prisma simulado. |
| `components/settings/general-settings-fetcher.test.tsx` | 8 | `GeneralSettingsContent` recibe solo `{ isEnabled, storefrontEnabled }`; la tarjeta solo `{ name, description }` (también con descripción `null`); orden tarjeta, interruptores, WhatsApp; redirección a `/es/stores` sin ajustes. `getStoreGeneralSettingsData`: `select` con los cuatro campos, devuelve exactamente esos cuatro, `null` si no existe. |
| `components/settings/store-basic-info-card.test.tsx` | 20 | Título y bajada; valores iniciales; descripción `null` arranca vacía; sin campo subdominio; botón oculto sin cambios; aparece con `data-settings-save` al cambiar nombre o descripción; desaparece al deshacer; cambios de solo espacios no lo muestran; nombre vacío muestra `validation.store.name.required` y no llama a la acción; descripción de 501 muestra el error y no llama; `maxLength` 100 y 500; guardado exitoso llama a la acción con `storeId/name/description`, toast de éxito y oculta el botón; valores recortados; descripción vaciada manda `''`; tras guardar compara contra lo guardado; error del servidor (clave) `toast.error` con el texto traducido y conserva el botón; mensaje que no es clave se muestra tal cual y mensaje vacío cae en `basicInfo.saveError`; campos deshabilitados mientras guarda; inglés. |
| `components/settings/general-settings-skeleton.test.tsx` | 4 | Título y bajada de la tarjeta nueva; va antes que "Acceso a la tienda"; `pauseTeam` y `storefrontEnabled` intactos y sin "Tienda habilitada"; sin botón ni campos. |
| `store-basic-info-messages.test.ts` | 22 | es y en: las 7 claves de `store.settings.general.basicInfo.*` y `success.store.basicInfoUpdated` son texto no vacío; `pauseTeam` intacto; mismas claves en ambos idiomas; en no es copia de es; la constante apunta a la clave; claves `validation.store.*` existen. |

No se escribió `update-store-basic-info.dbtest.ts`: el `updateMany` con `deletedAt: null` queda cubierto con Prisma simulado (el `where` y el `CLOSED`), que es lo que el plan marcaba como opcional.

## Corridas

`TEST_DATABASE_URL` no está definida: **dbtests no escritos ni ejecutados** (no había ninguno que escribir, ver arriba). No se corrió `test:db`, ningún `*.integration.*` ni nada contra la base real.

Cada archivo en su proceso con `bun test <archivo>` (no se usó filtro):

| Archivo | Resultado |
|---|---|
| `update-store-basic-info.schema.test.ts` | 14 pass, 0 fail |
| `update-store-basic-info.data.test.ts` | 4 pass, 0 fail |
| `update-store-basic-info.action.test.ts` | 26 pass, 0 fail |
| `store-basic-info-messages.test.ts` | 22 pass, 0 fail |
| `general-settings-fetcher.test.tsx` | 8 pass, 0 fail |
| `general-settings-skeleton.test.tsx` | 4 pass, 0 fail |
| `store-basic-info-card.test.tsx` | 20 pass, 0 fail |
| Regresión `general-settings-content.test.tsx` | 8 pass, 0 fail |
| Regresión `store-paused-messages.test.ts` | 29 pass, 0 fail |
| Regresión `check-store-access.test.ts` | 15 pass, 0 fail |

Un fallo inicial en la tarjeta (un caso asumía que un mensaje de error que no es clave caía en `saveError`; `translateMessageKey` lo devuelve tal cual): error del test, corregido y dividido en dos casos. No era un fallo del código.

- `bunx tsc --noEmit`: sin errores en los archivos nuevos (filtrado por nombre; los errores preexistentes de `__tests__/` no se tocaron).
- `bunx eslint` sobre los 7 archivos: limpio (un `--fix` de orden de imports en el test del fetcher).

## Hallazgos

Ninguno bloqueante ni importante. Se confirman los menores de la revisión de código, que no son de tests y no se tocaron:

1. **menor (ya anotado en la revisión)** `store-basic-info-card.tsx:83,92`: los placeholders reusan los del alta ("Mi Tienda Increible", "Describe tu tienda..."), sin tilde ni voseo. Opcional: claves propias.
2. **menor, a confirmar a mano** `update-store-basic-info.action.ts:74`: `revalidatePath('/s/<subdominio>', 'layout')` con ruta literal sin `[locale]`. Los tests prueban que se llama con esos argumentos, no que Next refresque la tienda pública. Se confirma con el paso 8 de abajo.
3. **informativo** El comportamiento del dueño con la tienda pausada sí puede guardar, y el empleado no (`DISABLED`): es el comportamiento de la guardia ya existente, no cambia.

## Preguntas para el usuario

Ninguna.

## Prueba manual

Servidor ya levantado. Ruta de General: `/es/stores/<subdominio>/settings/general` (en inglés, `/en/...`). Hace falta: la tienda con un dueño, un empleado A con `can_manage_store` y un empleado B sin ese permiso (pero con acceso a algo más, por ejemplo sucursales).

**Dueño**
1. Entrá como dueño a General. Arriba aparece la tarjeta "Datos de la tienda" con el nombre y la descripción actuales, sin botón "Guardar". Debajo, "Acceso a la tienda". El campo de subdominio no existe.
2. Cambiá el nombre (por ejemplo agregá " 2"). Aparece el botón "Guardar" arriba a la derecha de la tarjeta. Si lo deshacés, desaparece.
3. Tocá "Guardar" (o `Ctrl+S` con el botón visible). Mientras guarda, los campos se deshabilitan. Sale el aviso "Datos de la tienda guardados" y el botón desaparece.
4. Sin recargar, el encabezado de la tienda ya muestra el nombre nuevo. Recargá (F5): sigue el nombre nuevo.
5. Andá a "Tus tiendas" (`/es/stores`): la tarjeta de la tienda muestra el nombre nuevo.
6. Cambiá la descripción, guardá y recargá: queda guardada. Borrala por completo, guardá: el encabezado vuelve a decir "Sin descripción".
7. Pegá espacios al principio y al final del nombre: guarda sin espacios.
8. Abrí la tienda pública `/s/<subdominio>` (sin recargar el admin antes, en otra pestaña): después de guardar un cambio de nombre y de descripción, recargá y comprobá que se ven los valores nuevos en el título y el texto de la tienda. Si siguen los viejos, anotá cuánto tarda en cambiar (hallazgo 2).
9. Revisá el historial de actividad de la tienda si lo tenés a mano: aparece "tienda actualizada" por cada guardado, y no aparece cuando le das "Guardar" sin haber cambiado nada (ahí no debería haber botón).

**Validaciones**
10. Borrá el nombre por completo: aparece "El nombre de la tienda es obligatorio" y al tocar "Guardar" no guarda ni muestra el aviso de éxito.
11. Pegá un texto de 101 o más caracteres en el nombre: el campo no deja pasar de 100.
12. Pegá un texto de 501 o más caracteres en la descripción: no deja pasar de 500 (y si algún navegador lo deja pegar, marca "La descripcion no debe exceder 500 caracteres" y no guarda).

**Empleado A (con `can_manage_store`)**
13. Entrá como el empleado A a General: ve la tarjeta, cambia el nombre y guarda. Sale el aviso de éxito y el nombre cambia (encabezado, "Tus tiendas" y tienda pública).
14. Con la tienda en pausa (interruptor "Pausar operaciones del equipo" encendido por el dueño), el empleado A intenta guardar: falla con el aviso de tienda pausada y no cambia nada. Apagá la pausa después.

**Empleado B (sin `can_manage_store`)**
15. Entrá como B y abrí la ruta de General a mano: ve "Sin acceso" (o la pantalla que ya mostraba antes) y nunca la tarjeta.

**Interruptores de Acceso (que sigan como hoy)**
16. Como dueño, en General: encendé y apagá "Pausar operaciones del equipo" y "Storefront habilitado". Cada uno guarda con su aviso "Configuración guardada" y los valores quedan al recargar. Cambiar un interruptor no modifica el nombre ni la descripción.
17. Con un cambio sin guardar en el nombre, tocá un interruptor: el interruptor guarda solo lo suyo (el nombre sin guardar sigue ahí, con su botón "Guardar").
18. Como empleado A (con acceso a General), tocá un interruptor de Acceso: sigue fallando como antes (esas acciones son solo del dueño) y el interruptor vuelve a su posición con el aviso de error.

**Dos pestañas / otros dispositivos**
19. En dos pestañas, cambiá el nombre en la primera y guardá. En la segunda (sin recargar) cambiá el nombre a otro valor y guardá: guarda el último. Recargar muestra el último valor.

**Inglés**
20. Cambiá el idioma a inglés (Perfil) y abrí General: la tarjeta dice "Store details", "Store name", "Description", "Save", y los avisos "Store details updated"/errores salen en inglés. El nombre y la descripción guardados no se traducen.

**Sin conexión**
21. En las herramientas del navegador, modo sin conexión (Network, Offline). Cambiá el nombre y tocá "Guardar": tiene que salir un aviso de error, el botón sigue disponible, el texto no se pierde. Volvé a conectar y guardá de nuevo: funciona.

**Visual**
22. En pantalla angosta (móvil) la tarjeta no se corta, el botón "Guardar" se ve completo y los campos ocupan todo el ancho. Mientras carga la pantalla, el esqueleto muestra la misma tarjeta arriba (sin saltos al cargar).

Fuera de alcance de esta prueba: impresión de ticket y mail (esta etapa no los toca).

## Archivos tocados

- `__tests__/features/stores/update-store-basic-info.schema.test.ts` (nuevo)
- `__tests__/features/stores/update-store-basic-info.action.test.ts` (nuevo)
- `__tests__/features/stores/update-store-basic-info.data.test.ts` (nuevo)
- `__tests__/features/stores/store-basic-info-messages.test.ts` (nuevo)
- `__tests__/features/stores/components/settings/general-settings-fetcher.test.tsx` (nuevo)
- `__tests__/features/stores/components/settings/general-settings-skeleton.test.tsx` (nuevo)
- `__tests__/features/stores/components/settings/store-basic-info-card.test.tsx` (nuevo)
- `agent-os/specs/2026-12-01-settings-reorganization/reviews/stage-7-tests-1.md` (este informe)
- `agent-os/specs/2026-12-01-settings-reorganization/tasks.md` (estado de la etapa 7)
