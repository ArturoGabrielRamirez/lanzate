# Auditoría: Offline y PWA (fase 1)

Documento vivo. Spec: [`specs/2026-12-05-offline-pwa-compliance/spec.md`](../specs/2026-12-05-offline-pwa-compliance/spec.md) · Tareas: [`tasks.md`](../specs/2026-12-05-offline-pwa-compliance/tasks.md) · Punto de partida: [`pos-point-8-offline-sales.md`](pos-point-8-offline-sales.md).

Los pendientes de esta auditoría viven en [`branch-plan.md`](../branch-plan.md) (tabla "Abierto", fila 19). Acá solo se describen.

## Encabezado

| Campo | Valor |
|-------|-------|
| Feature | Offline y PWA, fase 1 |
| Rama | `feature/offline-compliance` |
| Versión | sin versión todavía (sobre v0.114.3) |
| Fecha | 2026-12-11 (prueba manual en Chrome; antes 2026-12-08) |
| Estado | Código de las etapas 1 a 7 y de `DELETE_DOCS` (etapa 8) hecho, revisado y con tests. **Prueba manual hecha el 2026-12-11 en Chrome 159 de Windows contra `localhost`** (sección 9). **Falta la prueba en un servidor externo (modo avión real) y la matriz de dispositivos distintos de Chrome.** Hay 7 hallazgos nuevos en `branch-plan.md` (filas 20 a 26), uno de prioridad alta (fila 21). No mergear antes de decidirlos |
| Zonas de Arturo tocadas | `private-shell.tsx`, `private-header-nav.tsx`, `create-store-button.tsx`, `branch-edit-button.tsx`, `edit-store-images-button.tsx`, `stale-shifts-card.tsx`, `messages/es.json` y `en.json`. Avisarle antes del merge. También hay archivos del POS de Horacio (etapa 7) |

## 0. Resumen ejecutivo

La app es instalable y el POS, las cajas y los dos inicios (`/dashboard` y el inicio de cada tienda) abren sin conexión. Un service worker propio guarda el HTML que armó el servidor y los archivos de la compilación; IndexedDB guarda el catálogo, las tiendas, sucursales, ajustes y medios de pago, que se precargan al iniciar sesión. Las ventas y operaciones de caja hechas sin red se encolan y suben solas desde cualquier pantalla privada al volver la conexión. Un indicador global en el encabezado muestra pendiente, sincronizado o rechazado. Al cerrar sesión con pendientes se avisa y se conserva solo la cola; sin pendientes se borra todo. Al perder acceso a una tienda, se borran sus copias del aparato (`DELETE_DOCS`).

El riesgo que queda es de dispositivos: lo probado a mano es Chrome 159 en Windows (el service worker, las cachés, IndexedDB, Web Locks y la franja de copia guardada funcionan). Nada se probó todavía en Safari, iPhone, Firefox, Edge ni Android, y varias promesas (límite de 7 días de Safari, `resultingClientId`) son conocimiento general sin verificar. Ver la matriz de la sección 5 y el resultado de la prueba en la sección 9.

## 1. Doc vs Spec (requisitos de `planning/requirements.md`)

| # | Requisito | Estado | Notas |
|---|---|---|---|
| 1, 2 | Manifest, íconos, botón de instalar e instrucciones para iPhone | Hecho (etapa 1), con un pendiente | La prueba manual repetida **no confirmó** la captura temprana de `beforeinstallprompt`: tras desinstalar, el ítem "Instalar la app" no reaparece y `window.__lanzateInstallPrompt` da `undefined` (`reviews/stage-1-manual-1.md`). Horacio decidió seguir; revisar en el navegador si el `<script>` captor sale en el HTML de `/es/dashboard` |
| 3 | Pantalla "sin conexión" | Hecho (2b) | |
| 4 | POS y cajas abren en frío y venden con la cola | Hecho (3 y 4) | Pruebas manuales de la 3b y la 4 aprobadas; en otros aparatos, pendiente |
| 5 | Ventas y turnos sincronizan; los conflictos se aceptan y se marcan | Hecho (servidor sin cambios, 7) | |
| 6, 7 | Los dos inicios en solo lectura, con "actualizado hace X" | Hecho (6) | Prueba manual de la 6 pasada |
| 8, 9 | Precarga tras iniciar sesión y mensaje "todavía no hay datos guardados" | Hecho (3, 4 y 6) | |
| 10 | Cierre de sesión con aviso y limpieza | Hecho (5) | Prueba manual pasada en Chrome el 2026-12-11, salvo el paso de la carrera de cierre (no se pudo provocar) y el internet "falso" del router (sección 9) |
| 11 | Chrome, Edge, Safari y Firefox, o limitación documentada | **Parcial** | Chrome 159 en Windows probado; Edge, Safari, Firefox y Android pendientes (matriz de la sección 5) |
| 12 | Estado pendiente / sincronizado / rechazado visible en toda la app | Hecho (7) | Prueba manual pasada en Chrome el 2026-12-11 (sección 9), con 4 hallazgos; sin probar: venta rechazada en pantalla, modo avión real y varios dispositivos |
| 13 | Permisos del empleado revalidados al volver la red | Hecho (5, más `DELETE_DOCS`) | `DELETE_DOCS`: prueba manual pasada el 2026-12-11 (sección 9). Perder solo `can_create_orders` cuenta como perder la tienda y borra también las páginas |
| 14 | Nada se rompe con conexión normal; la tienda pública no cambia | Hecho | Verificado en cada etapa con los tests de regresión |

## 2. Cómo se prueba

- **Tests:** `bun run test offline` corre los archivos de `__tests__/features/offline/` (98 archivos, 1307 tests el 2026-12-08), uno por proceso, sin base de datos. Nunca se corren los `*.integration.test.ts`.
- **Tipos y estilo:** `bunx tsc --noEmit` y `bunx eslint` sobre lo tocado: sin errores.
- **Prueba manual:** cada etapa tiene sus pasos en `specs/2026-12-05-offline-pwa-compliance/reviews/stage-<k>-tests-<n>.md`; la guía unificada, con el resultado paso a paso, es `reviews/manual-qa-checklist.md`. Hecha en Chrome el 2026-12-11 (sección 9). Pendiente: probar en un servidor externo y en otros aparatos.
- **Regla general de la prueba:** DevTools > Network > Offline (o modo avión) con la app ya abierta una vez con red. Para "primera vez": perfil de Chrome nuevo o borrar los datos del sitio.

## 3. Limitaciones conocidas

Las marcadas "sin verificar" son conocimiento general de la plataforma, no se vieron en un aparato. Cada una se confirma o se corrige con la matriz.

| Limitación | Estado | Qué hace la app |
|---|---|---|
| **Safari borra los datos de un sitio tras 7 días sin uso** (incluye IndexedDB y la caché del service worker) | Sin verificar | Pide `navigator.storage.persist()`; la app instalada en la pantalla de inicio no tiene ese límite. Se avisa en las instrucciones |
| **iPhone, app instalada:** guarda datos y cookies aparte de Safari | Sin verificar | La instalada pide iniciar sesión de nuevo y precarga otra vez |
| **Firefox de escritorio no instala apps** | Sin verificar | No se muestra el botón de instalar; el service worker y la caché sí funcionan |
| **Safari sin `beforeinstallprompt`** | Sin verificar | Instrucciones de "Compartir > Agregar a inicio" |
| **`resultingClientId` en Safari** (iPhone y escritorio) | Sin verificar (en Chrome 159 funciona) | Si falta, los inicios no muestran la franja de copia guardada (cae a "no es copia"). Hay que decidirlo con el resultado (spec 4.3) |
| **Imágenes del catálogo sin red:** `/_next/image` es stale-while-revalidate | Verificado en el diseño | Solo se ven las imágenes que ya se vieron con red |
| **Solo lectura de los inicios:** crear tienda, editar sucursal, subir imágenes y cerrar turnos viejos quedan deshabilitados sin red | Hecho | Tooltip "Necesita conexión" |
| **La franja de copia guardada sigue al volver la red** (la página es el HTML viejo) | Decisión de diseño | Pasa a "Ya hay conexión" con botón "Actualizar"; no recarga sola |
| **`DELETE_DOCS` borra por `savedAt`** las entradas de `serve` en `META_CACHE` | Hecho, con límite anotado | Ver spec 10.5 y `reviews/stage-8-code-review-2.md` |
| **Worker mudo:** con un service worker que no responde, cada foco puede esperar hasta 15 s en la revalidación y otros 15 s en la precarga | Conocido | Sin respuesta no se pierde acceso ni se borra nada |

## 4. Costos de red y batería (a medir)

- La cola se revisa cada 5 s en todas las pantallas privadas.
- El ping a `/api/health` corre cada 20 s, con tope de 8 s.
- **Medido el 2026-12-11 en Chrome de escritorio:** en reposo, con internet y la cola vacía, no sale ningún pedido de red ni comprobación en 40 segundos. La comprobación a `/api/health` sale una vez por cada vuelta del foco y, mientras el servidor no contesta, **cada 20 segundos** (0, 20 y 40 s). Con 9 s de demora se corta a los 8 s; con 3 s se recupera.
- **Sin medir:** la revisión de la cola cada 5 s sin red real, y el uso de CPU y batería en un celular.

## 5. Matriz de dispositivos (para completar con la prueba real)

Para cada uno: instalar (o anotar por qué no se pudo), precarga, apagar la red y recargar `/new-sale`, vender, abrir y cerrar turno, cerrar sesión con pendientes. Anotar además si `GET_SERVE_INFO` responde (la franja de copia guardada aparece en los inicios). Escribir el aparato y la versión del navegador de cada fila.

| Navegador y aparato | Versión | Instala | Precarga | `/new-sale` sin red | Vender | Turno | Cierre con pendientes | Franja de copia (`GET_SERVE_INFO`) | Notas |
|---|---|---|---|---|---|---|---|---|---|
| Chrome escritorio (Windows) | 159 | Sí (etapa 1, aprobada por Horacio) | Sí | Abre en frío desde lo guardado | Sí, con búsqueda por nombre | Abrir sin red: sí (si el diálogo se abrió antes con red). **Cerrar sin red: no hay forma** (fila 21) | Sí | Sí: "Estás viendo una copia guardada · Solo lectura" | Probado contra `localhost`; el modo avión real no es concluyente en `localhost` (sección 9) |
| Edge escritorio | | | | | | | | | Sin probar |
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
- Hallazgos de la prueba manual del 2026-12-11 (detalle en la sección 9): filas 20 a 26 de `branch-plan.md`.

## 9. Resultado de la prueba manual (2026-12-11)

Hecha en **Chrome 159 en Windows**, con `bun run build && bun start` contra `localhost` y cuentas de prueba (`qa-offline-*`, ver `reviews/manual-qa-checklist.md` para los pasos y cada resultado). Los pasos con aparatos y con un servidor externo quedan para cuando la app esté desplegada.

**Pasó**

| Etapa | Qué se comprobó |
|---|---|
| 7 (indicador) | Estados gris, ámbar, verde y rojo con su texto en español e inglés; ventas y turnos hechos sin internet suben solos desde cualquier pantalla; la lista del panel y el cajón del POS comparten datos; el dueño de la cola se respeta entre cuentas; con la sesión vencida la venta no se rechaza y sube al volver a entrar |
| 7 (conectividad) | "Hay red, pero no llegamos al servidor", Red ámbar en el POS, botones de solo lectura deshabilitados, tope de 8 s, recuperación a los ~2 s, y una comprobación cada 20 s solo cuando el servidor no contesta |
| 5 (cierre de sesión) | Aviso con pendientes (también sin red y con ventas de otro usuario), "Cancelar" no cierra, se conserva solo `lanzate_pos`, cierre sin pendientes, cambio de cuenta sin cerrar sesión, venta que sube una sola vez con dos pestañas |
| `DELETE_DOCS` | Al perder una tienda se borran sus páginas guardadas y sus datos; sin red esa página muestra "sin conexión"; las otras siguen. Perder solo `can_create_orders` cuenta como perder la tienda |
| Cuenta eliminada | La cuenta queda programada a 30 días; al anonimizarse el aparato se borra todo, cola incluida, y redirige a `/login?message=account_deleted` |
| Franja de copia guardada | `GET_SERVE_INFO` funciona en Chrome: la franja aparece en el inicio del empleado sin red |

**Hallazgos** (todos en `branch-plan.md`, tabla "Abierto")

| Fila | Hallazgo | Prioridad |
|---|---|---|
| 21 | Tras abrir un turno sin red, la barra muestra "No se pudo cargar la caja" y no hay forma de cerrar el turno sin conexión | Alta. **Arreglado y verificado en Chrome 2026-12-12** (abrir y cerrar turno offline, ambas operaciones subieron al volver la red) |
| 20 | La lista de cajas se guarda recién al abrir el diálogo una vez con red; sin eso, sin internet dice "No se pudieron cargar las cajas" (pedido: precargarla en paralelo al abrir el POS) | Media |
| 22 | Si se recarga el POS sin internet y vuelve la red sin evento `online`, la franja "Datos guardados" no desaparece sola (el POS no usa `useConnectivity`) | Media. **Parcial** (2026-12-12): el POS ya reacciona a la transición de conectividad y dispara una carga (200), pero la franja no se limpia; falta diagnosticar con una compilación con logs |
| 23 | Con la sesión vencida, la venta pendiente figura como "de otro usuario" y no como "para subir N pendientes" | Baja |
| 24 | Cerrar sesión sin internet termina en la pantalla de error del navegador: el cierre local va a `/`, una página pública que el service worker no atiende | Baja |
| 25 | Contraste de 3,11:1 en los botones con borde naranja en tema claro | Baja. No se tocó: decisión de diseño (token global) |
| 26 | Importes y fechas del panel en inglés usan el formato español | Baja. No se tocó: toda la app muestra importes en `es-AR`, es decisión de producto |
| 27 | El recorrido de bienvenida redirige a `/dashboard` a un empleado sin tienda propia (no es de offline) | Media. **Arreglado 2026-12-11** (sin commitear) |

**No se pudo probar o no fue concluyente**
- **Modo avión real:** con la app en `localhost` el servidor está en la misma computadora y el navegador puede no disparar `offline`/`online`; no hubo ningún evento en 2 minutos. Se prueba desde una vista previa de Vercel o desde otro aparato.
- **Cierre de sesión con una venta que se encola justo durante el cierre:** el cierre pasó al camino local a los 5 s y terminó antes; el resultado final fue correcto pero la carrera no se ejercitó. Lo cubren los tests de la etapa 5.
- Venta **rechazada** en pantalla (rojo con "Rechazadas"), "Descartar", paso a paso del reintento del worker mudo (`DELETE_DOCS` paso 28) y medición de CPU y batería en celular.
- **Internet "falso" del router** (paso 17), celular, iPhone, Safari, Firefox, Edge y Android.

**Diferencias entre la guía y lo que hace la app** (la guía ya está corregida)
- Eliminar la cuenta no borra el aparato en el momento: programa la eliminación a 30 días y el aparato se limpia al anonimizarse.
- Con solo `/api/health` caído, una venta no se encola: llega al servidor. Solo se encola si falla el pedido de la venta.
- Quitar solo `can_create_orders` borra también las páginas de la tienda.

## Resultado final

Código listo y revisado, y probado a mano en Chrome 159 (Windows, `localhost`) el 2026-12-11. **No mergeable hasta decidir los hallazgos de la sección 9** (en especial la fila 21: no se puede cerrar un turno abierto sin conexión), **probar en un servidor externo y completar la matriz de dispositivos**, y avisar a Arturo por las zonas compartidas.
