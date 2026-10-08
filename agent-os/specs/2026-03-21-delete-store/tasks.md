# Task Breakdown: Delete Store (Completar Funcionalidad)

## Overview
Total Tasks: 19
Feature: Completar la funcionalidad de eliminacion de tienda, incluyendo refactor de auth en el action, limpieza de imagenes en Supabase Storage, pagina settings/danger, y confirmacion por nombre.

## Contexto: Lo que YA existe (no modificar estructura)
- `features/stores/data/delete-store.data.ts` -- prisma delete
- `features/stores/data/get-owned-store-by-id.data.ts` -- verifica ownership
- `features/stores/services/delete-store.service.ts` -- ownership check + delete
- `features/stores/components/delete-store-button.tsx` -- boton con dialog
- Traducciones en `messages/es.json` y `messages/en.json` bajo `store.delete.*`
- Types en `features/stores/types/components.ts` para `DeleteStoreButtonProps`
- `features/stores/actions/get-store-by-subdomain.action.ts` -- action existente

## Task List

### Backend: Service y Action

#### Task Group 1: Refactor del Action (Auth Consistency)
**Dependencies:** Ninguna

- [x] 1.0 Refactorizar `deleteStoreAction` para usar `requireAuth`
  - [x] 1.1 Escribir 2-3 tests focalizados para el action refactorizado
    - Test: action lanza error si el usuario no esta autenticado (mock de `requireAuth` que lanza)
    - Test: action retorna exito cuando el store se elimina correctamente
    - Test: action lanza error si `storeId` esta vacio
  - [x] 1.2 Refactorizar `features/stores/actions/delete-store.action.ts`
    - Reemplazar `getAuthUser` + `getUserBySupabaseId` por una sola llamada a `requireAuth` (importar desde `@/features/auth/utils`)
    - Eliminar imports de `getAuthUser` y `getUserBySupabaseId`
    - Usar `dbUser.id` del resultado de `requireAuth` para pasar al service
    - Mantener la logica de activity log fire-and-forget intacta
    - Mantener `revalidatePath` y `formatSuccess` intactos
    - Referencia de patron: `features/global/actions/media/delete-media.action.ts` linea 25 usa `requireAuth` de la misma forma
  - [x] 1.3 Verificar que los tests del action pasan
    - Ejecutar SOLO los tests escritos en 1.1

**Acceptance Criteria:**
- `deleteStoreAction` usa `requireAuth` en lugar de `getAuthUser` + `getUserBySupabaseId`
- El action sigue funcionando igual: valida storeId, autentica, delega al service, loguea actividad, revalida paths
- Los 2-3 tests pasan

---

#### Task Group 2: Limpieza de Imagenes en Supabase Storage
**Dependencies:** Task Group 1

- [x] 2.0 Agregar limpieza de imagenes huerfanas al flujo de eliminacion
  - [x] 2.1 Escribir 3-4 tests focalizados para la limpieza de storage
    - Test: service elimina `coverImage` y `logoUrl` de storage cuando ambos existen
    - Test: service funciona correctamente cuando el store no tiene imagenes (ambos campos null)
    - Test: service completa la eliminacion del store aunque falle la limpieza de storage (no bloquea)
    - Test (opcional): helper `deleteStoreImages` extrae paths correctamente y llama a `supabase.storage.from(bucket).remove()`
  - [x] 2.2 Crear helper de limpieza de storage en el service layer
    - Crear funcion `deleteStoreImages` dentro de `features/stores/services/delete-store.service.ts` (o en un archivo separado `features/stores/services/delete-store-images.service.ts` si el archivo crece demasiado)
    - La funcion recibe el objeto `store` (con `coverImage` y `logoUrl`)
    - Para cada URL no-null: usar `extractFilePathFromUrl` de `@/features/global/utils/media/extract-file-path` y `getBucket` de `@/features/global/utils/media/storage-paths`
    - `coverImage` usa bucket `store-banners` (uploadType `'store-banner'`)
    - `logoUrl` usa bucket `store-logos` (uploadType `'store-logo'`)
    - Usar `createClient` de `@/lib/supabase/server` para obtener el cliente de Supabase
    - Llamar a `supabase.storage.from(bucket).remove([path])` para cada imagen
    - Envolver en try/catch: si falla la limpieza de storage, loguear con `console.error` pero NO lanzar error (la eliminacion del store es lo critico)
  - [x] 2.3 Integrar la limpieza en `deleteStoreService`
    - El service ya obtiene el store con `getOwnedStoreByIdData` antes de borrar
    - Despues de `deleteStoreData(storeId)`, llamar a `deleteStoreImages(store)` como fire-and-forget
    - La eliminacion del registro en DB debe completarse primero; la limpieza de storage es best-effort
  - [x] 2.4 Verificar que los tests de storage pasan
    - Ejecutar SOLO los tests escritos en 2.1

**Acceptance Criteria:**
- Al eliminar un store, sus imagenes (`coverImage`, `logoUrl`) se eliminan de Supabase Storage
- Si el store no tiene imagenes, la eliminacion funciona sin errores
- Si la limpieza de storage falla, el store se elimina igual (la limpieza no bloquea)
- Los 3-4 tests pasan

---

### Frontend: Pagina y Componente

#### Task Group 3: Pagina settings/danger
**Dependencies:** Ninguna (puede ejecutarse en paralelo con Task Groups 1-2)

- [x] 3.0 Implementar la pagina `settings/danger`
  - [x] 3.1 Escribir 2-3 tests focalizados para la pagina danger
    - Test: la pagina renderiza la seccion "Zona de peligro" con el boton de eliminar
    - Test: la pagina pasa correctamente `storeId` y `name` al `DeleteStoreButton`
    - Test (opcional): la pagina muestra error o redirige si el store no existe
  - [x] 3.2 Implementar `app/[locale]/(private)/stores/[subdomain]/settings/danger/page.tsx`
    - Obtener `subdomain` de los params de la ruta (patron: `params.subdomain`)
    - Llamar a `getStoreBySubdomainAction(subdomain)` para obtener los datos del store
    - Si el store no existe, mostrar un mensaje de error o redirigir
    - Renderizar seccion "Zona de peligro" con:
      - Titulo y descripcion de advertencia (usar traducciones `store.delete.*` existentes o crear nuevas bajo `store.settings.danger.*`)
      - Componente `DeleteStoreButton` pasandole `{ id, name }` del store
    - Mantener el patron de las otras paginas de settings (server component async, `getTranslations`, `generateMetadata`)
    - Usar clases de Tailwind consistentes con el resto del proyecto
  - [x] 3.3 Agregar traducciones para la seccion danger (si faltan)
    - Revisar si ya existen traducciones para la pagina danger en `messages/es.json` y `messages/en.json`
    - Si no existen, agregar bajo `store.settings.danger`:
      - `title`: "Zona de peligro" / "Danger zone"
      - `description`: texto explicativo sobre acciones irreversibles
    - Mantener la estructura de traducciones consistente con otras secciones de settings
  - [x] 3.4 Verificar que los tests de la pagina pasan
    - Ejecutar SOLO los tests escritos en 3.1

**Acceptance Criteria:**
- La pagina `settings/danger` muestra la seccion "Zona de peligro"
- El `DeleteStoreButton` recibe los datos correctos del store
- El metadata de la pagina tiene titulo apropiado
- Los 2-3 tests pasan

---

#### Task Group 4: Confirmacion por Nombre en el Dialog
**Dependencies:** Task Group 3 (la pagina debe existir para probar end-to-end)

- [x] 4.0 Agregar input de confirmacion por nombre al dialog de eliminacion
  - [x] 4.1 Escribir 3-4 tests focalizados para el componente mejorado
    - Test: el boton "Eliminar" esta deshabilitado cuando el input esta vacio
    - Test: el boton "Eliminar" esta deshabilitado cuando el texto no coincide con el nombre del store
    - Test: el boton "Eliminar" se habilita cuando el texto coincide exactamente con el nombre del store
    - Test (opcional): al cerrar y reabrir el dialog, el input se limpia
  - [x] 4.2 Modificar `features/stores/components/delete-store-button.tsx`
    - Agregar estado local `confirmText` (useState string)
    - Agregar un `Input` debajo del texto de warning en el dialog
    - Mostrar label indicando: "Escribe '{storeName}' para confirmar" (usar traduccion)
    - El boton "Eliminar" solo se habilita cuando `confirmText === store.name`
    - Al cerrar el dialog (`onOpenChange`), resetear `confirmText` a string vacio
    - Usar componente `Input` de shadcn o del sistema de componentes del proyecto
  - [x] 4.3 Agregar traducciones para el input de confirmacion
    - En `messages/es.json` y `messages/en.json` bajo `store.delete.dialog`:
      - `confirmLabel`: "Escribe \"{storeName}\" para confirmar" / "Type \"{storeName}\" to confirm"
      - `confirmPlaceholder`: "Nombre de la tienda" / "Store name"
  - [x] 4.4 Verificar que los tests del componente pasan
    - Ejecutar SOLO los tests escritos en 4.1

**Acceptance Criteria:**
- El dialog de eliminacion requiere escribir el nombre exacto del store para habilitar el boton
- El boton de confirmar esta deshabilitado por defecto y solo se habilita con match exacto
- Al cerrar el dialog, el input se resetea
- Los 3-4 tests pasan

---

### Verificacion Final

#### Task Group 5: Revision de Tests y Gaps Criticos
**Dependencies:** Task Groups 1-4

- [x] 5.0 Revision final y tests de integracion
  - [x] 5.1 Revisar tests existentes de Task Groups 1-4
    - Revisar los 2-3 tests del action (Task 1.1)
    - Revisar los 3-4 tests de storage (Task 2.1)
    - Revisar los 2-3 tests de la pagina (Task 3.1)
    - Revisar los 3-4 tests del componente (Task 4.1)
    - Total existente: aproximadamente 10-14 tests
  - [x] 5.2 Identificar gaps criticos
    - Verificar que el flujo completo funciona: pagina danger -> dialog -> escribir nombre -> confirmar -> action -> service -> delete store + cleanup images -> redirect
    - Identificar si algun paso critico no tiene cobertura
  - [x] 5.3 Escribir hasta 5 tests adicionales si hay gaps criticos
    - Solo si se identifican gaps en 5.2
    - Priorizar tests de integracion del flujo completo
    - NO escribir tests exhaustivos de edge cases
  - [x] 5.4 Ejecutar todos los tests de esta feature
    - Ejecutar TODOS los tests escritos en Tasks 1.1, 2.1, 3.1, 4.1, y 5.3
    - Total esperado: aproximadamente 10-19 tests
    - NO ejecutar el test suite completo de la aplicacion

**Acceptance Criteria:**
- Todos los tests de la feature pasan (10-19 tests total)
- El flujo completo de eliminacion funciona end-to-end
- No se agregaron mas de 5 tests adicionales
- Testing enfocado exclusivamente en la funcionalidad de eliminacion de tienda

---

## Execution Order

Secuencia recomendada de implementacion:

1. **Task Group 1** -- Refactor del action (auth consistency) -- base para todo lo demas
2. **Task Group 2** -- Limpieza de imagenes en storage -- depende del service refactorizado
3. **Task Group 3** -- Pagina settings/danger -- puede hacerse en paralelo con 1-2 si se desea
4. **Task Group 4** -- Confirmacion por nombre en dialog -- depende de la pagina existiendo
5. **Task Group 5** -- Revision final y gaps

**Nota:** Task Groups 1-2 (backend) y Task Group 3 (frontend/pagina) son independientes y pueden ejecutarse en paralelo por diferentes desarrolladores.

## Archivos que se Modifican/Crean

| Archivo | Accion |
|---------|--------|
| `features/stores/actions/delete-store.action.ts` | Modificar (refactor auth) |
| `features/stores/services/delete-store.service.ts` | Modificar (agregar limpieza de imagenes) |
| `app/[locale]/(private)/stores/[subdomain]/settings/danger/page.tsx` | Modificar (reemplazar ComingSoon) |
| `features/stores/components/delete-store-button.tsx` | Modificar (agregar input de confirmacion) |
| `messages/es.json` | Modificar (agregar traducciones faltantes) |
| `messages/en.json` | Modificar (agregar traducciones faltantes) |

## Archivos de Referencia (solo lectura)

| Archivo | Uso |
|---------|-----|
| `features/auth/utils/require-auth.ts` | Patron de `requireAuth` a seguir |
| `features/global/actions/media/delete-media.action.ts` | Patron de uso de `requireAuth` + storage delete |
| `features/global/utils/media/extract-file-path.ts` | Helper para extraer paths de URLs de Supabase |
| `features/global/utils/media/storage-paths.ts` | `getBucket` con mapeo de uploadType a bucket |
| `features/stores/actions/get-store-by-subdomain.action.ts` | Action existente para obtener store en la pagina |
