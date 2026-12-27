# Revisión del plan, vuelta 3

Trabajo: POS /new-sale, carga inicial rápida y búsqueda unificada. Revisado `spec.md` (con «Cambios por revisión 2»), `tasks.md` y el informe de la vuelta 2 contra el código de `perf/pos-new-sale-fast-load`. Alcance de esta vuelta: verificar A a G y buscar solo problemas nuevos.

## 1. Resultado

**CON OBSERVACIONES.** A a G están resueltos en `spec.md` y `tasks.md`. No hay bloqueantes ni importantes. Quedan dos menores nuevos (H, I).

## 2. Verificación de A a G

| # | Estado | Evidencia |
|---|---|---|
| A. `resolvePosStoreAccess` filtra el error | Resuelto | `spec.md` 4.1: devuelve `null` solo si `error.message` es uno de `NOT_FOUND/DISABLED/NO_PERMISSION/CLOSED`; el resto se relanza. Verifiqué en `require-store-access.service.ts:118/122/129/140` que esos son los únicos `throw` de acceso, con `STORE_ERROR_MESSAGES` (`messages.ts:45-51`). `assertActionAccess` y `assertNotClosed` no lanzan otra cosa, así que el filtro por mensaje es suficiente. Test agregado en 9 y en `tasks.md` etapa 1 (dos veces: tarea y tests) |
| B. No pisar la tienda recordada | Resuelto en el criterio (ver H por el mecanismo) | 6.1 paso 5, fila de 8 y tareas de etapa 2, con test del contexto |
| C. Truncado | Resuelto | 4.3: `trim()` → `slice(0,100).trimEnd()`, "Qué cambia a propósito" anotado, par sustituto aceptado y explicado; casos en tests de etapa 6 y en `tasks.md` |
| D. Permiso de `cashShift` | Resuelto | Sección 7: exige `can_create_orders` por el arranque; `getMyCashShiftAction` (`:41`, solo `requireStoreAccessForAction(storeId, dbUser.id)`) conserva su regla |
| E. M3 en cambio de tienda `REQUIRED` | Resuelto | Fila de 8 y punto 8 de la prueba manual de la etapa 2, con salida ("volver al plan") si la espera es notable |
| F. Referencias y entrada nula | Resuelto | `localCashShiftReferenceSchema` está en `offline-cash-shift-operation.schema.ts:55` (`.required('errors.required')`); cuerpo de la acción `:38-65` correcto; `requestRef` `:111` correcto; `readLocalShift` `:23` (hoy no exportada, el plan la exporta). Test de entrada nula con salida declarada en `tasks.md` etapa 1 y en 9 |
| G. Bandera de etapa 3 | Resuelto | `useDeferredReady(!!selectedStore)` en 5 y en `tasks.md`; sin `!isSaleGatePending` |

## 3. Cobertura de requisitos

Sin cambios respecto de la vuelta 2: todos los requisitos de `planning/requirements.md` siguen cubiertos en spec y etapas (tabla de la vuelta 2, sección 3). Los cambios de la revisión 2 no sacaron ni reinterpretaron ninguna decisión del usuario. El truncado a 100 (C) y la exigencia de `can_create_orders` (D) están anotados como cambios conscientes, no como reinterpretaciones.

## 4. Hallazgos

### Importantes
Ninguno.

### Menores

**H. menor: el spec dice qué recordar pero no cómo distinguir "eligió la persona" de "asignó el arranque".**
- `spec.md` 6.1 paso 5 y `tasks.md` etapa 2, primera tarea.
- Hoy `setSelectedStore` tiene tres llamadores: el selector (`pos-store-selector.tsx:63`, la elección automática), `pos-page-content.tsx:167` (cambio sin carrito) y `:669` (cambio confirmado con carrito). El efecto de `:73-75` recuerda cualquier cambio de `selectedStore`. El plan dice que el proveedor observa `selectedStore?.id` para pedir los datos de la tienda, pero ese mismo observador no puede decidir si recordar, porque el arranque también llama `setSelectedStore`. Hay que decidir el mecanismo: o `rememberPosStoreId` se llama en los dos sitios de `pos-page-content.tsx` (`:167` y `:669`), o el proveedor guarda en un ref el `id` que él mismo asignó y recuerda solo cuando `selectedStore.id` difiere de ese valor. Además `ownerId` (hoy estado del selector) pasa a vivir en el proveedor. El test descrito ya cubre ambos lados, así que un mecanismo equivocado se detecta.
- Propone: una línea en 6.1 paso 5 con el mecanismo elegido (el ref del id asignado por el arranque es lo que menos toca `pos-page-content.tsx`). No bloquea.

**I. menor: frase residual en la etapa 3 que contradice a G.**
- `tasks.md` etapa 3, última oración de la tarea de `pos-page-content.tsx`: "Con la etapa 2 mergeada después, la bandera pasa a incluir 'datos de la tienda listos' sin otro cambio". Con G la bandera es `!!selectedStore` y, con el arranque de la etapa 2, `selectedStore` y los datos se fijan en el mismo lote (6.1 paso 4), así que no hay que "incluir" nada. Es inocua pero puede llevar al implementador a agregar una dependencia que G justamente quitó.
- Propone: borrar la oración o cambiarla por "con la etapa 2 no hace falta tocar la bandera".

## 5. Problemas nuevos buscados y no encontrados

- **Filtro por mensaje (A):** `requireStoreAccessForAction` solo lanza los cuatro `Error` con clave de `STORE_ERROR_MESSAGES`; `getStoreAccessContextByIdData` devuelve `null` si no hay acceso (se convierte en `NOT_FOUND`). Un rechazo de Prisma tiene otro mensaje y se relanza. `actionWrapper` lo traduce, y el cliente lo trata como `startup = 'error'`, ya contemplado.
- **Truncado (C):** `trimEnd()` tras `slice` no deja una cadena vacía: la entrada ya pasó `min(1)` con `trim()`, y un texto de 100 espacios no llega porque `trim()` lo vació antes. Un texto que tras el corte queda vacío es imposible (el primer carácter no es espacio).
- **Permisos (D):** exigir `can_create_orders` al `cashShift` del arranque no deja a nadie sin turno que antes lo tuviera, porque la lista de tiendas del POS ya filtra por ese permiso (`find-user-pos-stores.data.ts:21-26`). Los `refresh` siguen por la acción vieja.
- **Etapa 3 independiente (G):** `selectedStore` (`pos-page-content.tsx:78`) existe hoy; sin la comprobación de la puerta no cambia el resultado, porque los widgets solo se renderizan fuera de la puerta.
- **Orden de merge y dependencias:** sin cambios; coherente.

## 6. Preguntas para el usuario

Ninguna nueva. Siguen abiertas Q1 a Q7, cada una con su valor por defecto y su etapa de entrada.

## 7. Conclusión

**CON OBSERVACIONES.** Sin bloqueantes ni importantes: el plan puede pasar a implementación. H e I se resuelven con una línea cada una al empezar la etapa correspondiente.

Archivo escrito: `C:\dev\lanzate\agent-os\specs\2026-12-01-pos-new-sale-fast-load\reviews\plan-review-3.md`. No se editó `spec.md`, `tasks.md` ni código.
