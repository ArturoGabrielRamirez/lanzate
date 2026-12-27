# Etapa 8 (parcial: DELETE_DOCS), tests, vuelta 1

Cierra el hallazgo 3 de `stage-8-code-review-1.md` y `-2.md` (faltaban los tests). No se tocó código de la app.

## Resultado

Todos los tests pasan. Sin hallazgos bloqueantes. Estado de la parte `DELETE_DOCS`: **lista para QA manual**. El resto de la etapa 8 sigue pendiente (ver al final).

## Tests escritos

Archivos nuevos:

- `__tests__/features/offline/list-store-document-urls.test.ts` (8 casos): las 4 páginas de una tienda (dos idiomas, home y operations); tienda perdida usa el subdominio de `previous`; tienda que solo perdió `canSell` NO borra páginas; ganó `canSell`, tienda nueva o sin cambios devuelven `[]`; varias tiendas perdidas; mismo subdominio dos veces se lista una vez.
- `__tests__/features/offline/has-service-worker-registration.test.ts` (4 casos): sin `serviceWorker` en `navigator`, sin registro, con registro, `getRegistration` que rechaza.

Archivos ampliados:

- `__tests__/features/offline/sw-handlers.test.ts` (+17 casos, `describe('DELETE_DOCS')`):
  - borra solo las copias pedidas y responde `{deleted: n}`; acepta URL absoluta y relativa en los dos idiomas; URL sin copia no cuenta;
  - valida como `precacheDocs`: otro origen, `/es/login`, `/api/...`, `/_next/...` ignorados; `/es/offline` descartado (su caché no se toca); URL inválida ignorada sin frenar las válidas; `urls` que no es array se trata como vacío;
  - no toca otras cachés (static, images, pantallas offline, owner);
  - borra las notas `serve` de META por `savedAt` coincidente y solo esas (conserva las de otra fecha, `savedAt: null`, JSON roto y el owner); sin `savedAt` en lo borrado no toca notas;
  - sin caché docs/meta no falla;
  - sube `docsGeneration` una vez; sin claves válidas devuelve `{deleted: 0}` y NO la sube, y no corta un `PRECACHE_DOCS` en vuelo;
  - `PRECACHE_DOCS` en vuelo + `DELETE_DOCS`: no vuelve a guardar (`cleared`); navegación en vuelo se sirve pero no se guarda; una navegación posterior sí guarda otra vez.
- `__tests__/features/offline/revalidate-offline-access.test.ts` (+10 casos; se simulan `send-service-worker-message` y `has-service-worker-registration`):
  - tienda perdida: `DELETE_DOCS` con las 4 URLs, enviado antes de `saveSessionRecord`, luego guarda y avisa;
  - solo perdió `canSell`: limpia datos pero no manda mensaje; sin pérdida, o registro de otra cuenta: no manda;
  - worker presente y `null`: `'no-response'`, no guarda registro, no llama `onAccessLost`/`onStoresChanged`; la corrida siguiente reenvía y, al contestar, guarda y avisa;
  - sin worker: sigue, guarda y avisa; con respuesta no consulta el registro;
  - `shouldSend` verdadero en época vigente y falso tras un cierre; cierre durante el envío con `null` da `'cut'` (no `'no-response'`) y no guarda.
- `__tests__/features/offline/run-offline-preload.test.ts` (+10 casos, memoria de IndexedDB real de helper):
  - `DELETE_DOCS` con las 4 URLs antes de guardar la sesión nueva (orden verificado);
  - sin pérdida, solo `canSell`, sin registro previo: no manda;
  - registro de otro `ownerId`: no manda y guarda el nuevo;
  - `null` con worker: `failed`/`no-response`, registro viejo intacto (email, `validatedAt`, tiendas), sin `preload:status`, sin `getPosStartup`/catálogo ni `PRECACHE_DOCS`; la corrida siguiente reenvía y termina `done`;
  - `null` sin worker o sin `hasServiceWorker`: sigue y guarda;
  - cierre de sesión antes de enviar: `aborted`, no se envía, registro viejo; cierre durante el envío con `null`: `aborted`.

## Corridas

- `bun test` archivo por archivo: sw-handlers 150 pass; list-store-document-urls 8 pass; has-service-worker-registration 4 pass; revalidate-offline-access 24 pass; run-offline-preload 72 pass; 0 fallos.
- `bun run test offline` (regresión, el runner excluye integration): 98 archivos, 1307 tests pasaron, 0 fallaron.
- `bunx tsc --noEmit`: sin errores.
- `bunx eslint` sobre los 5 archivos de test: sin avisos.
- dbtests: no aplican (no hay base en esta parte; no se corrió `test:db`).

## Hallazgos

Ninguno bloqueante. Observación: el costo del reintento (hasta 15 s en `revalidate` y otros 15 s en la precarga por foco/`online` con un worker registrado que no contesta) queda fijado por los tests de reintento, pero el tiempo real solo se ve a mano.

## Prueba manual: DELETE_DOCS

Necesitás un dueño (A) y un empleado (B) de una de sus tiendas, con la app levantada y HTTPS o localhost (el service worker no corre en `next dev` sin build de producción: usá el servidor ya levantado con el SW activo).

1. Entrá como empleado B en Chrome, ruta `/es/stores/<subdominio>` y luego `/es/new-sale` si podés vender. Esperá a ver el estado de preparación "listo" en el indicador de conexión (precarga terminada).
2. DevTools, Application, Cache Storage, `lanzate-docs-v1`: tienen que aparecer `/es/stores/<subdominio>` (y `/en/...` si la precarga los guardó). Anotá las entradas.
3. En otra ventana, como dueño A, quitá a B de la tienda (o desactivalo).
4. Volvé a la pestaña de B, mantenela abierta con conexión y cambiá de pestaña y volvé (foco) o apagá y prendé el wifi para disparar la revalidación. Esperá unos segundos.
5. Qué tiene que ver: aparece el aviso "Perdiste acceso a <tienda>"; en `lanzate-docs-v1` ya no están `/es/stores/<subdominio>`, `/es/stores/<subdominio>/operations` ni los `/en/...`; las páginas de otras tiendas y `/es/dashboard` siguen.
6. Pasá a modo avión y abrí `/es/stores/<subdominio>`: tiene que mostrar la pantalla "sin conexión", no la página guardada.
7. Caso que conserva páginas: con B empleado de otra tienda T2, en A quitale solo el permiso de vender (`canSell`) de T2. Repetí el disparo (paso 4). Esperá: `lanzate-docs-v1` sigue con las páginas de T2 (no se borran), aunque los datos de venta de T2 (IndexedDB `lanzate_offline`) sí desaparecen.
8. Reintento: en DevTools, Application, Service Workers, marcá "Offline" justo antes del paso 4 en un empleado sin acceso ya quitado y verificá que no hay aviso "Perdiste acceso" mientras no haya respuesta; al volver la conexión y disparar otra revalidación, el borrado y el aviso ocurren.

## Prueba manual: resto de la etapa 8 (lista de comprobación, sin ejecutar)

Matriz de dispositivos, según `tasks.md` etapa 8; nada de esto se ejecutó en esta vuelta:

- [ ] Chrome escritorio (Windows/macOS): instalar, uso sin conexión, impresión del ticket.
- [ ] Chrome Android: instalar, modo avión, cola de subida.
- [ ] Safari iOS (PWA agregada a inicio): instalar, sin conexión, almacenamiento persistente.
- [ ] Safari macOS / Firefox: uso con conexión y degradación sin service worker.
- [ ] Varios dispositivos con la misma cuenta: pérdida de acceso reflejada en cada uno.
- [ ] Modo avión del navegador y lie-fi: pantalla sin conexión, copia servida, indicador.
