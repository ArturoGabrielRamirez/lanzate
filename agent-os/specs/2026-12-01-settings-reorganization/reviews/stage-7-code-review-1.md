# Etapa 7, revisión de código, vuelta 1 (2026-12-03)

**Resultado: LISTO.** Sin bloqueantes ni importantes. Estado de la etapa: `en tests`.

`bunx tsc --noEmit` (sin errores fuera de `__tests__/`) y `bunx eslint` sobre los archivos de la etapa: limpios.

## Verificado contra spec 4.3

- Acción: `actionWrapper` + `updateStoreBasicInfoSchema.validate(..., { stripUnknown: true })` sobre un objeto armado solo con `storeId`, `name` y `description`; un `subdomain` enviado no entra. Schema reusa `storeBasicInfoSchema.fields` (claves `validation.store.*`).
- Permisos: `requireAuth` y después `requireStoreAccessForAction(validated.storeId, dbUser.id, 'can_manage_store')`. Según `require-store-access.service.ts`: dueño pasa; empleado activo con el permiso pasa; empleado sin permiso `NO_PERMISSION`; extraño `NOT_FOUND`; tienda cerrada `CLOSED`; empleado con la tienda pausada `DISABLED` (comportamiento ya existente, coherente). El `storeId` que se usa para escribir es `store.id` devuelto por la guardia, no el del input.
- Frescura: la guardia usa `getStoreAccessContextByIdData` con `cache()` de React, que solo deduplica dentro de una petición. Cada llamada a la acción es una petición nueva, así que `store.name` y `store.description` salen de la base en ese momento. No hay falso "sin cambios" por datos viejos (con dos pestañas, compara contra lo último guardado). El caso contrario (nombre en base con espacios sobrantes) da "cambió" y escribe: inocuo.
- Descripción vacía a `null`; comparación con `store.description ?? null`. Sin cambios: devuelve éxito sin escribir ni registrar.
- `data`: `updateMany({ where: { id, deletedAt: null } })` y `CLOSED` si `count === 0`. Prisma solo en `.data.ts`, exportado en `data/index.ts`.
- `fireLog` `STORE_UPDATED` con `metadata.changed`; `revalidatePath` de layout, dashboard y `/s/<subdominio>`. Contra la guía (`revalidatePath.md`): con segmento dinámico `type` es obligatorio; `'layout'` en `/[locale]/stores` cubre todo lo que cuelga (incluido `stores/[subdomain]/settings`), `'page'` en `/[locale]/dashboard` es lo mismo que usa `delete-store.action.ts:93`, y `/s/<subdominio>` con `'layout'` repite `delete-store.action.ts:100`. Coherente con el código existente.
- Pantalla: `GeneralSettingsContent` recibe solo `{ isEnabled, storefrontEnabled }`; la tarjeta solo `{ name, description }`; `handleToggle` no manda `name` ni `description`. `pauseTeam` sin cambios. Reset tras guardar (`setSaved` + `methods.reset`), botón con `data-settings-save` solo si hay diferencias (comparando recortado), campos deshabilitados mientras guarda. Con dos pestañas, `saved` solo refleja lo de esta pestaña, pero el servidor decide contra lo fresco y el botón nunca queda mal para escribir; no hay desfase dañino.
- Globales: `BaseCard`, `InputField` (con `as="textarea"`), `Button`; el único `className` es `flex flex-col gap-4` en el contenido de la tarjeta, igual que el resto de la pantalla. Paridad es/en de `basicInfo.*` y `success.store.basicInfoUpdated`.
- No se tocaron `require-store-access.service.ts`, las otras acciones de ajustes ni `prisma/` (`git diff --stat` vacío para esas rutas). El git status solo muestra los archivos informados.

## Hallazgos

1. **menor** `store-basic-info-card.tsx:83,92`: los placeholders reusan `store.create.form.fields.name.placeholder` ("Mi Tienda Increible", sin tilde) y `description.placeholder` ("Describe tu tienda...", tuteo y no voseo). Es aceptable para esta etapa, pero el resto de la pantalla usa voseo y tildes. Propuesta (opcional): claves propias en `store.settings.general.basicInfo` ("Mi tienda increíble", "Describí tu tienda..."), sin tocar las del alta.
2. **menor** `update-store-basic-info.action.ts:74`: `/s/${subdomain}` es una ruta literal sin `[locale]` y se le pasa `type: 'layout'`. La guía dice que con ruta literal se omite `type`; igual se mantiene porque es el patrón de `delete-store.action.ts:100`. Conviene que el tester/QA confirme que la tienda pública muestra el nombre nuevo al recargar en `/s/<subdominio>` (paso 1 de la prueba manual); si no, revisar la forma con locale.
3. **menor (informativo)** Hay un desfasaje de permisos anotado en el plan (D13): esta acción admite a un empleado con `can_manage_store` y las otras 11 de ajustes siguen solo-dueño. No hay que cambiar nada; sigue en "Pendiente". Recordatorio: el aviso a Arturo por zona compartida es obligatorio antes de mergear.

## Preguntas para el usuario

Ninguna.

## Documentación

- `tasks.md`: estado de la etapa 7 en `en tests`; casillas 7.1 a 7.9 verificadas.
- `spec.md`: línea de etapa 7 en "Lo que cambió al implementar".
- `refactor-log.md`: sin fila (no hay componente global nuevo). Auditorías y `docs/`: nada citaba esta función.

## Archivos tocados por el revisor

- `agent-os/specs/2026-12-01-settings-reorganization/tasks.md`
- `agent-os/specs/2026-12-01-settings-reorganization/spec.md`
- `agent-os/specs/2026-12-01-settings-reorganization/reviews/stage-7-code-review-1.md`
