# Revisión del plan, vuelta 2

Informe de `feature-plan-reviewer` (vuelta 2). Plan revisado: `spec.md` y `tasks.md` de esta carpeta, contra `planning/requirements.md`, `reviews/plan-review-1.md` y el código real.

**Resultado: BLOQUEADO** (sin bloqueantes; 4 importantes y 8 menores). Los 14 hallazgos de la vuelta 1 están resueltos en el texto del spec y de las etapas. Los importantes nuevos salen de las correcciones mismas (bandera "cerrando", cierre sin red, partición 2a/2b) y se arreglan con cambios chicos de texto.

## 1. Cobertura de requisitos

| Req | Spec | Etapa | Estado |
|---|---|---|---|
| 1 Manifest, íconos, tema | 3.4, 10.3 | 1 | Cubierto |
| 2 Botón de instalar e iOS | 4.11, 6.1 | 1 | Cubierto |
| 3 Pantalla "sin conexión" | 4.3, 6.1 | 2b | Cubierto |
| 4 POS y cajas en frío con la cola | 4.2, 4.5 a 4.7 | 2a, 3, 4 | Cubierto |
| 5 Conflictos | 7.3, 10.7, 10.12 (D3) | 7 | Cubierto; la excepción está planteada como D3 |
| 6 Dos inicios en solo lectura | 4.3, 6.2 | 2a, 2b, 6 | Cubierto |
| 7 "Actualizado hace X" | 6.2 | 4, 6, 7 | Cubierto |
| 8 Precarga tras iniciar sesión | 4.5, 4.6 | 3 | Cubierto |
| 9 "Todavía no hay datos guardados" | 4.6, 6.1 | 4, 6 | Cubierto |
| 10 Cierre de sesión | 4.8 | 2b (red de seguridad), 5 | Cubierto; ver hallazgos 1 a 4 |
| 11 Navegadores | 10.5 | 8 | Cubierto |
| 12 Estado pendiente / sincronizado / rechazado | 7 | 7 | Cubierto; ver hallazgo 6 |
| 13 Revalidar permisos | 4.7 | 5 | Cubierto |
| 14 Nada se rompe, tienda pública igual | 3.3, 10.3, 4.3 | todas | Cubierto, con la excepción documentada del mismo origen |

No falta ningún requisito. Ninguna decisión ✅ está reinterpretada. D1, D2 y D3 están bien planteadas: contexto, opciones, recomendación, y D1 aclara que la opción (a) revoca la decisión del 2026-10-26.

## 2. Verificación de los 14 hallazgos de la vuelta 1

| # | Estado | Dónde quedó | Comentario |
|---|---|---|---|
| 1 Cierre local sin red | Resuelto en el texto | spec 4.8, 10.4; etapa 5 (tareas y prueba 4) | `GoTrueClient.ts:2145-2175` verificado: devuelve el error antes de `_removeSession()`. Hay test de `listSupabaseAuthStorageKeys` y `local-sign-out`. Quedan los puntos de los hallazgos 3 y 5 |
| 2 Redirecciones del service worker | Resuelto | 3.3, 4.3, 2a (tarea y test) | `fetch(event.request)`, `opaqueredirect` y estado 0 no se guardan, `ignoreVary`, URLs finales con idioma |
| 3 Cierre ordenado | **Parcial** | 4.5, 4.8, etapa 3 y 5 | Existe la bandera, pero se limpia demasiado pronto: hallazgo 1 |
| 4 Reloj vs. servidor | Resuelto | 4.3, 6.2, etapa 6 | `GET_SERVE_INFO` con `x-lanzate-saved-at`; test con reloj adelantado. Detalles: hallazgo 7 |
| 5 Reparto de tienda | Resuelto (mecanismo) | 4.9, etapa 7 | `setActiveStoreId` + `OUTSIDE_POS_STORE_SCOPE` cierran el hueco. Verifiqué `select-sync-candidates.ts:27-29`: con `storeId = null` ninguna venta con tienda es "mía", como dice el plan. La decisión queda en D1 |
| 6 Respaldo del dueño | Resuelto | 4.7, etapa 3 | Tope de 3 s, `unreachable`, coincidencia con la cookie. Falta test del lector de cookie: hallazgo 10 |
| 7 Aislamiento sin tests | Resuelto | 4.6, etapa 3 | Funciones puras e interfaz `OfflineStorage` con implementación en memoria |
| 8 Hidratación sin red | Resuelto | 4.5, etapa 2b | Tarea de auditoría y criterio de 30 s |
| 9 Etapa 2 grande | Resuelto | etapas 2a y 2b | Ver hallazgo 9 sobre la etapa 3 |
| 10 Limpieza por watcher | Resuelto en texto | 4.8, 2b | `clearOfflineData()` es `keepQueue: true` por defecto. Pero la partición abre el hueco del hallazgo 4 |
| 11 Req. 5 vs `classify-sync-error` | Resuelto | 7.3, D3 | Verificado |
| 12 Alcance en el mismo origen | Resuelto | 4.3 | Excepción documentada |
| 13 Cantidades | Resuelto | etapa 3, 4.4, 4.6, sección 9, etapa 8 | `getQueueOwnerId`: 7 archivos de código llaman (verificado con `Grep`: `pos-startup-context`, `pos-page-content`, `pos-checkout-form-content`, `use-my-cash-shift`, `open-cash-shift-dialog`, `use-offline-order-sync`, `queue-offline-cash-shift-operation`) |
| 14 Etapa 1 sola | Resuelto | etapa 1, 11.3 | El criterio dice que no promete uso sin conexión |

## 3. Hallazgos nuevos

**1. importante: `spec.md` 4.8 (`clearOfflineData`, paso 0) y 4.5 "Cierre ordenado"; etapa 3 (`run-offline-preload`, `offline-lifecycle`): la bandera "cerrando" se limpia antes de que vuelvan las acciones en vuelo.**
`clearOfflineData` marca "cerrando", borra y "después se limpia la bandera". La precarga consulta la bandera **antes de cada paso**, pero cada paso espera una Server Action de red (catálogo de 300 productos por página, hasta 5 tiendas). Si el cierre dura 200 ms y una acción vuelve 1 s después, la bandera ya está limpia: la precarga escribe en `lanzate_offline` (la recrea) con el catálogo, el email y las tiendas del usuario que salió. El test "precarga en curso y luego logout" solo pasa si la acción falsa resuelve antes de que se limpie la bandera, así que no cubre este orden.
Lo mismo del lado del service worker: un `PRECACHE_DOCS` o una navegación network-first en vuelo, cuando llega `CLEAR_DOCS`, vuelven a guardar en `lanzate-docs-v1` al terminar.
Propone: que la cancelación no dependa de una bandera transitoria sino de una **época** (contador, o `AbortController`) que `markOfflineClosing()` incrementa y que cada ejecución de `runOfflinePreload` captura al empezar y compara antes y después de cada `await` (y antes de cada escritura). En el service worker, el mismo recurso: `CLEAR_DOCS` sube un contador de generación y las escrituras en vuelo con generación vieja se descartan. Agregar a los tests de etapa 3 y 5 el caso "la acción vuelve después de terminado el cierre" y, en `sw-handlers.test.ts`, "precarga en vuelo y `CLEAR_DOCS`".

**2. menor: `spec.md` 4.8 paso 0: la bandera de las otras pestañas nunca se limpia.**
Solo la pestaña que cerró limpia su bandera. Las otras reciben "cerrando" por `BroadcastChannel` y no hay mensaje de "listo". Si esa pestaña sigue abierta y la persona vuelve a entrar sin recargar, su precarga y sus escrituras "al pasar" quedan apagadas en silencio. Propone un segundo mensaje `closing-done` y que `OfflineBootstrap` limpie la bandera al arrancar con un dueño nuevo (se resuelve solo con la época del hallazgo 1).

**3. importante: `spec.md` 4.8 (decisión) y etapa 5: sin red no se puede detectar `unreachable` en la etapa 5, y el cierre puede quedar colgado.**
`planOfflineLogout({ online })` dice que `online === false` "incluye `unreachable`", pero `useConnectivity` (con `unreachable`) llega recién en la etapa 7 (`tasks.md` etapa 3 lo dice: "el hook de conectividad llega en la etapa 7"). En la etapa 5 solo se conoce `navigator.onLine`. Con wifi sin salida, `handleLogoutAction` (Server Action sin tiempo de espera) y `signOut` no rechazan: quedan colgados, el botón queda girando y nunca se cae al cierre local. Además `_signOut` corre dentro de `_useSession` (candado de GoTrue): un `signOut` colgado también bloquea los `getSession` posteriores (`resolveLocalOwnerId` espera 3 s y sigue).
Propone: un tope de tiempo (por ejemplo 5 s) al llamado de cierre en el hook; si vence, cierre local manual. Escribirlo en 4.8 y en la etapa 5, con un caso en `use-offline-safe-logout.test.tsx` ("la acción no responde → cierre local"). Aclarar cómo se distingue "error de red" de "error del servidor" (reutilizar la misma detección de `no-response` que usa la cola, `classify-sync-error.ts`); hoy el texto solo lo afirma.

**4. importante: `spec.md` 11.3 y `tasks.md` (orden de merge): la afirmación "ninguna etapa se mergea sin borrar lo que guarda" es falsa para la 2a.**
La 2a guarda HTML privado en `lanzate-docs-v1` (nombre, email, tiendas, números) y no tiene ninguna limpieza al cerrar sesión: el watcher y `clearOfflineData` son de la 2b. Solo `SET_OWNER` cubre el cambio de usuario. El plan recomienda mergear 1 con 2a, pero no 2a con 2b, y deja el orden "1, 2a, 2b" con merges separados el mismo día o no. En un aparato compartido, entre ambos merges queda HTML del usuario anterior después de cerrar sesión.
Propone: mergear **2a y 2b juntas** (dejarlo escrito en `tasks.md` regla 1 y en 11.3, y que el criterio de la 2a diga que no se despliega sola), o mover `CLEAR_DOCS` + el watcher a la 2a. Corregir la frase de 11.3 y 10.11.

**5. menor: `spec.md` 4.8 y etapa 5: detalles del cierre local manual.**
- Borrar una cookie con `document.cookie` exige los mismos `path` y `domain` con que se creó. Verifiqué `lib/supabase/proxy.ts:44-48` y `lib/supabase/client.ts`: no hay `domain` propio, así que hoy alcanza `path=/`, pero hay que decirlo y que `localSignOut` use el `path` por defecto de `@supabase/ssr` (`/`) y un test con ese caso. (De paso: el comentario de `lib/supabase/client.ts:7` dice "local storage" pero `createBrowserClient` usa cookies; el plan acierta al borrar las dos cosas.)
- Si un refresco de token ya estaba en vuelo ("internet mentiroso") cuando se borraron las cookies, al volver la red puede reescribir la sesión y resucitarla. Propone `supabase.auth.stopAutoRefresh()` antes de borrar y navegar con recarga completa (`window.location.assign`) en este camino, en lugar del `router.push` que "queda como está".

**6. menor: etapa 5 (`revalidateOfflineAccess`, `needsLogin`) depende de la etapa 7.**
La tarea dice que `NOT_AUTHENTICATED` "marca la sesión vencida", pero el estado `needsLogin` vive en `OfflineQueueProvider`, que se crea en la etapa 7. Hasta entonces no hay dónde marcarlo. Propone que la etapa 5 solo haga el aviso (toast) y deje el estado para la 7, y decirlo.

**7. menor: `spec.md` 3.3 y 4.3 (`GET_SERVE_INFO`): detalles del mecanismo.**
- La tabla 3.3 dice que `lanzate-meta-v1` guarda "1 entrada" `{ ownerId, locale }`, pero 4.3 le suma el mapa `resultingClientId → savedAt` (10 entradas). Corregir una de las dos. Escribir un mapa con lectura-modificación-escritura en Cache API pierde actualizaciones con navegaciones concurrentes: propone una entrada por cliente (clave `meta/serve/<clientId>`) y podar al pasar de 10.
- El service worker tiene que terminar de escribir la anotación antes de que el cliente pueda preguntar (`event.waitUntil`); si el cliente pregunta antes, responde `fromCache: false` y no hay franja. Agregar un caso al test (anotación visible al responder la navegación; sigue ahí tras reiniciar el worker).
- `resultingClientId` no está verificado en Safari (el plan ya marca 10.5 como "no verificado"): anotarlo en la matriz de la etapa 8.

**8. menor: etapa 2b: el watcher no puede saber si "el service worker tiene un dueño guardado".**
Los mensajes de 4.3 no devuelven el dueño (`GET_STATUS` devuelve solo `docs`). Propone mandar `CLEAR_DOCS` sin condición (es idempotente) o sumar `ownerId` a la respuesta de `GET_STATUS`.

**9. menor: `tasks.md` Estimación y etapa 3.**
- Suma de la columna "Con buffer": las filas redondeadas dan 22,4, el total dice 22,1 (17 × 1,3 exacto). Aclarar que el total es sin redondear por fila, o redondear igual en todos lados. Los acumulados (5,2 / 9,1 / 13 / 16,3) usan el valor exacto y están bien.
- La etapa 3 quedó con 3a (3 tareas) y 3b (13 tareas) y unos 13 archivos de test, en 3 jornadas. Es del tamaño de la antigua etapa 2, que la vuelta 1 consideró grande. Propone 4 jornadas (con buffer 5,2) o decir que la 3a (1 jornada) y la 3b (3) se estiman por separado. Esto empuja "1 a 3" más allá del mejor caso del 18/12 (8 jornadas): conviene que D2 lo diga.

**10. menor: etapa 3, tests.**
Faltan tests para `read-supabase-auth-cookie` (cookie en fragmentos `.0`, `.1`, y el prefijo `base64-` que escribe `@supabase/ssr`) y para `offline-lifecycle` (época o bandera, `BroadcastChannel`). La matriz de `decideLocalOwnerId` recibe `cookieUserId` ya decodificado, así que el parseo queda sin probar. Agregar los dos archivos a la lista.

**11. menor: etapa 7, dependencias.**
"Puede ir en paralelo con la 5 y la 6" contradice la regla de la cabecera "una etapa por vez (comparten `messages/*.json`, `private-shell.tsx` y `package.json`)". Quitar "en paralelo" o aclarar que es orden libre pero no simultáneo.

**12. menor (simplicidad): `spec.md` 4.6 y 4.5: renovar las páginas guardadas al volver el foco (paso 5 de 4.5).**
Lo pidió el hallazgo 4 de la vuelta 1 como "menor relacionado", y es razonable, pero suma un test y una consulta a `GET_STATUS` por cada foco. Se puede dejar para la fase 2 sin romper ningún requisito (los datos viejos están rotulados con "actualizado hace X"). Propuesta opcional: sacarlo de la etapa 6 si el tiempo aprieta.

## 4. Revisiones puntuales pedidas

- **Cierre local manual (cookies `sb-*` y `localStorage`):** el diseño es correcto (la causa está verificada en `GoTrueClient.ts:2145-2175`). Faltan el tope de tiempo y la detección de `unreachable` en la etapa 5 (hallazgo 3), los detalles de `path` y refresco en vuelo (hallazgo 5) y el test del parseo de cookie (hallazgo 10).
- **`GET_SERVE_INFO` / `x-lanzate-saved-at`:** resuelve el problema del reloj. Detalles menores en el hallazgo 7. No introduce un camino que escriba órdenes, pagos ni reembolsos.
- **Bandera "cerrando" con `BroadcastChannel`:** hallazgos 1 y 2.
- **Partición 2a/2b y orden de merge:** las dependencias técnicas están bien (2b usa `offlineFallbackPath` y `PRECACHE_DOCS` de la 2a). El hueco es de seguridad de datos: hallazgo 4.
- **Estimaciones:** consistentes salvo el redondeo y el tamaño de la etapa 3 (hallazgo 9). Verifiqué los acumulados y las 8 jornadas hasta el 18/12.

## 5. Lo que está bien

- Los caminos que escriben órdenes, pagos y reembolsos no cambian (sección 5.1 correcta; `createPosOrderAction` sigue sin tocarse).
- Sin cambios de esquema ni de variables de entorno; sin bloqueos nuevos en base de datos (las dos acciones nuevas son de lectura).
- El permiso de `getPosOfflineCatalogAction` copia el de `searchPosProductsAction`; no se guarda `cost`.
- El `matcher` de `proxy.ts` necesita el cambio que el plan describe.
- Las decisiones D1, D2 y D3 están en la sección 10 con opciones y recomendación.

## Preguntas para el usuario

Ninguna nueva. D1, D2 y D3 siguen abiertas y están planteadas. Con el hallazgo 9, D2 debería decir que "1 a 3" ya no entra en el mejor caso si la etapa 3 pasa a 4 jornadas.

## Conclusión

**BLOQUEADO** hasta resolver los hallazgos importantes 1, 3 y 4 (y el 5 si se quiere cerrar bien el cierre sin red). Son correcciones de texto y de una regla (época en lugar de bandera, tope de tiempo del cierre, merge 2a+2b juntas). Los menores no bloquean. Con esos cambios, la vuelta 3 debería quedar en `LISTO` o `CON OBSERVACIONES`.

## Archivos tocados

`agent-os/specs/2026-12-05-offline-pwa-compliance/reviews/plan-review-2.md` (este informe). Ninguno del plan ni del código.
