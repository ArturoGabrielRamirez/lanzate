# Auditoría: Offline y PWA (fase 1)

Documento vivo. Spec: [`specs/2026-12-05-offline-pwa-compliance/spec.md`](../specs/2026-12-05-offline-pwa-compliance/spec.md) · Tareas: [`tasks.md`](../specs/2026-12-05-offline-pwa-compliance/tasks.md) · Punto de partida: [`pos-point-8-offline-sales.md`](pos-point-8-offline-sales.md).

Los pendientes de esta auditoría viven en [`branch-plan.md`](../branch-plan.md) (tabla "Abierto", fila 19). Acá solo se describen.

## Encabezado

| Campo | Valor |
|-------|-------|
| Feature | Offline y PWA, fase 1 |
| Rama | `feature/offline-compliance` |
| Versión | sin versión todavía (sobre v0.114.3) |
| Fecha | 2026-12-08 |
| Estado | Código de las etapas 1 a 7 y de `DELETE_DOCS` (etapa 8) hecho, revisado y con tests. **Falta la prueba manual de las etapas 5, 7 y `DELETE_DOCS` y la matriz de dispositivos.** No mergear antes |
| Zonas de Arturo tocadas | `private-shell.tsx`, `private-header-nav.tsx`, `create-store-button.tsx`, `branch-edit-button.tsx`, `edit-store-images-button.tsx`, `stale-shifts-card.tsx`, `messages/es.json` y `en.json`. Avisarle antes del merge. También hay archivos del POS de Horacio (etapa 7) |

## 0. Resumen ejecutivo

La app es instalable y el POS, las cajas y los dos inicios (`/dashboard` y el inicio de cada tienda) abren sin conexión. Un service worker propio guarda el HTML que armó el servidor y los archivos de la compilación; IndexedDB guarda el catálogo, las tiendas, sucursales, ajustes y medios de pago, que se precargan al iniciar sesión. Las ventas y operaciones de caja hechas sin red se encolan y suben solas desde cualquier pantalla privada al volver la conexión. Un indicador global en el encabezado muestra pendiente, sincronizado o rechazado. Al cerrar sesión con pendientes se avisa y se conserva solo la cola; sin pendientes se borra todo. Al perder acceso a una tienda, se borran sus copias del aparato (`DELETE_DOCS`).

El riesgo que queda es de dispositivos: nada de esto se probó todavía en Safari, iPhone ni Firefox, y varias promesas (límite de 7 días de Safari, `resultingClientId`) son conocimiento general sin verificar. Ver la matriz de la sección 5.

## 1. Doc vs Spec (requisitos de `planning/requirements.md`)

| # | Requisito | Estado | Notas |
|---|---|---|---|
| 1, 2 | Manifest, íconos, botón de instalar e instrucciones para iPhone | Hecho (etapa 1), con un pendiente | La prueba manual repetida **no confirmó** la captura temprana de `beforeinstallprompt`: tras desinstalar, el ítem "Instalar la app" no reaparece y `window.__lanzateInstallPrompt` da `undefined` (`reviews/stage-1-manual-1.md`). Horacio decidió seguir; revisar en el navegador si el `<script>` captor sale en el HTML de `/es/dashboard` |
| 3 | Pantalla "sin conexión" | Hecho (2b) | |
| 4 | POS y cajas abren en frío y venden con la cola | Hecho (3 y 4) | Pruebas manuales de la 3b y la 4 aprobadas; en otros aparatos, pendiente |
| 5 | Ventas y turnos sincronizan; los conflictos se aceptan y se marcan | Hecho (servidor sin cambios, 7) | |
| 6, 7 | Los dos inicios en solo lectura, con "actualizado hace X" | Hecho (6) | Prueba manual de la 6 pasada |
| 8, 9 | Precarga tras iniciar sesión y mensaje "todavía no hay datos guardados" | Hecho (3, 4 y 6) | |
| 10 | Cierre de sesión con aviso y limpieza | Hecho (5) | **Prueba manual pendiente** (`reviews/stage-5-manual-1.md`) |
| 11 | Chrome, Edge, Safari y Firefox, o limitación documentada | **Pendiente** | Matriz de la sección 5 |
| 12 | Estado pendiente / sincronizado / rechazado visible en toda la app | Hecho (7) | **Prueba manual pendiente** (23 pasos en `reviews/stage-7-tests-1.md`) |
| 13 | Permisos del empleado revalidados al volver la red | Hecho (5, más `DELETE_DOCS`) | `DELETE_DOCS`: prueba manual pendiente (`reviews/stage-8-tests-1.md`) |
| 14 | Nada se rompe con conexión normal; la tienda pública no cambia | Hecho | Verificado en cada etapa con los tests de regresión |

## 2. Cómo se prueba

- **Tests:** `bun run test offline` corre los archivos de `__tests__/features/offline/` (98 archivos, 1307 tests el 2026-12-08), uno por proceso, sin base de datos. Nunca se corren los `*.integration.test.ts`.
- **Tipos y estilo:** `bunx tsc --noEmit` y `bunx eslint` sobre lo tocado: sin errores.
- **Prueba manual:** cada etapa tiene sus pasos en `specs/2026-12-05-offline-pwa-compliance/reviews/stage-<k>-tests-<n>.md`. Pendientes: etapa 5, etapa 7 (23 pasos) y `DELETE_DOCS` (8 pasos).
- **Regla general de la prueba:** DevTools > Network > Offline (o modo avión) con la app ya abierta una vez con red. Para "primera vez": perfil de Chrome nuevo o borrar los datos del sitio.

## 3. Limitaciones conocidas

Las marcadas "sin verificar" son conocimiento general de la plataforma, no se vieron en un aparato. Cada una se confirma o se corrige con la matriz.

| Limitación | Estado | Qué hace la app |
|---|---|---|
| **Safari borra los datos de un sitio tras 7 días sin uso** (incluye IndexedDB y la caché del service worker) | Sin verificar | Pide `navigator.storage.persist()`; la app instalada en la pantalla de inicio no tiene ese límite. Se avisa en las instrucciones |
| **iPhone, app instalada:** guarda datos y cookies aparte de Safari | Sin verificar | La instalada pide iniciar sesión de nuevo y precarga otra vez |
| **Firefox de escritorio no instala apps** | Sin verificar | No se muestra el botón de instalar; el service worker y la caché sí funcionan |
| **Safari sin `beforeinstallprompt`** | Sin verificar | Instrucciones de "Compartir > Agregar a inicio" |
| **`resultingClientId` en Safari** (iPhone y escritorio) | Sin verificar | Si falta, los inicios no muestran la franja de copia guardada (cae a "no es copia"). Hay que decidirlo con el resultado (spec 4.3) |
| **Imágenes del catálogo sin red:** `/_next/image` es stale-while-revalidate | Verificado en el diseño | Solo se ven las imágenes que ya se vieron con red |
| **Solo lectura de los inicios:** crear tienda, editar sucursal, subir imágenes y cerrar turnos viejos quedan deshabilitados sin red | Hecho | Tooltip "Necesita conexión" |
| **La franja de copia guardada sigue al volver la red** (la página es el HTML viejo) | Decisión de diseño | Pasa a "Ya hay conexión" con botón "Actualizar"; no recarga sola |
| **`DELETE_DOCS` borra por `savedAt`** las entradas de `serve` en `META_CACHE` | Hecho, con límite anotado | Ver spec 10.5 y `reviews/stage-8-code-review-2.md` |
| **Worker mudo:** con un service worker que no responde, cada foco puede esperar hasta 15 s en la revalidación y otros 15 s en la precarga | Conocido | Sin respuesta no se pierde acceso ni se borra nada |

## 4. Costos de red y batería (a medir)

- La cola se revisa cada 5 s en todas las pantallas privadas.
- El ping a `/api/health` corre cada 20 s, con tope de 8 s.
- Ambos se midieron solo por lectura del código. Falta medirlos en un celular real.

## 5. Matriz de dispositivos (para completar con la prueba real)

Para cada uno: instalar (o anotar por qué no se pudo), precarga, apagar la red y recargar `/new-sale`, vender, abrir y cerrar turno, cerrar sesión con pendientes. Anotar además si `GET_SERVE_INFO` responde (la franja de copia guardada aparece en los inicios). Escribir el aparato y la versión del navegador de cada fila.

| Navegador y aparato | Versión | Instala | Precarga | `/new-sale` sin red | Vender | Turno | Cierre con pendientes | Franja de copia (`GET_SERVE_INFO`) | Notas |
|---|---|---|---|---|---|---|---|---|---|
| Chrome escritorio (Windows) | | | | | | | | | |
| Edge escritorio | | | | | | | | | |
| Chrome Android | | | | | | | | | |
| Safari iPhone, en el navegador | | | | | | | | | |
| Safari iPhone, instalada en la pantalla de inicio | | | | | | | | | La instalada, ¿pide sesión de nuevo y precarga otra vez? |
| Safari escritorio (macOS) | | | | | | | | | |
| Firefox escritorio | | | | | | | | | Instalar no existe |
| Firefox Android | | | | | | | | | |
| Safari iPhone sin abrir 7 días | | | | | | | | | ¿Se conservan los datos? |

## 6. Auth, permisos e integridad de datos

- El service worker guarda HTML con datos privados en reposo (spec 4.3). Se vacía en todos los caminos de cierre de sesión y al cambiar de usuario (`SET_OWNER`, `CLEAR_DOCS`, época del almacenamiento).
- Una venta encolada guarda `userId` y `storeId`; solo se sube con el mismo usuario, y con sesión vencida queda "Tu sesión venció" sin perderse.
- Una tienda perdida se borra del aparato con `DELETE_DOCS`. Si el worker no responde, no se guarda el registro nuevo y se reintenta (nada se pierde ni se borra a medias).
- Sin cambios en el esquema de la base ni en `createPosOrderAction`.

## 7. Fases siguientes (del pedido original)

1. **Esta fase:** instalable, POS y cajas en frío, dos inicios en solo lectura, precarga, instalación mínima, indicador global.
2. Aviso de "hay una versión nueva" (el usuario pidió anotarlo para después).
3. Lectura sin conexión del resto de la administración (pedidos, productos, clientes, stock).
4. Escrituras sin conexión del resto de las acciones, cada una con su contraparte offline o con botón bloqueado.
5. Tienda pública y empleados con permisos, según se defina.
6. Opcional, pospuesto de la etapa 6: renovar la copia al volver el foco.

Sin nada decidido: notificaciones push y sincronización en segundo plano con la app cerrada.

## 8. Deuda generada

Está en [`branch-plan.md`](../branch-plan.md), fila 19. Resumen:

- Etapa 1: la captura de `beforeinstallprompt` sin confirmar (ver sección 1).
- Etapa 3: ejecutar `get-pos-offline-catalog.dbtest.ts` con una base descartable antes de fusionar; decidir si se suma `fake-indexeddb` como dependencia de desarrollo.
- Etapa 4: medir el arranque de `/new-sale` con conexión contra antes (ahora pasa por el worker).
- `saved-copy-banner.tsx` limpia al montaje simulado del modo estricto de React.
- `revalidate-offline-access.ts` (línea ~90): una respuesta del worker sin cuerpo cuenta como `answered`.
- El aviso "Perdiste acceso" se difiere mientras el borrado de `DELETE_DOCS` falla.
- Dos tests (`order-permission-gating.test.ts`, `refund-cancelled-order.test.ts`) importan `vitest` y uno toca la base real en lectura: migrar a `bun:test` o sacar del runner.
- Fallas de tests ya existentes y ajenas a esta rama: `branch-payment-methods.actions`, `branch-payment-methods-collection-data.action`, `store-basic-info-messages`, `use-my-cash-shift-seed`, `order-detail-fulfillment`, `balance-components`, `balance-page-guard`, `supplier-payment-surfaces`.

## Resultado final

Código listo y revisado; **no mergeable hasta completar la prueba manual (etapas 5, 7 y `DELETE_DOCS`) y la matriz de dispositivos**, y avisar a Arturo por las zonas compartidas.
