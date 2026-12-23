# Revisión del plan, vuelta 3

Informe de `feature-plan-reviewer` (vuelta 3, la última). Plan revisado: `spec.md` y `tasks.md`, contra `planning/requirements.md`, `reviews/plan-review-2.md` y la sección "Cambios por revisión 2".

**Resultado: CON OBSERVACIONES** (sin bloqueantes ni importantes; 3 menores). Los 12 hallazgos de la vuelta 2 están resueltos en el texto de `spec.md` y de `tasks.md`, no solo listados. Las correcciones no introdujeron problemas que impidan implementar.

## 1. Cobertura de requisitos

| Req | Spec | Etapa | Estado |
|---|---|---|---|
| 1 Manifest, íconos, tema | 3.4, 10.3 | 1 | Cubierto |
| 2 Botón de instalar e iOS | 4.11, 6.1 | 1 (7 suma el panel) | Cubierto |
| 3 Pantalla "sin conexión" | 4.3, 6.1 | 2b | Cubierto |
| 4 POS y cajas en frío con la cola | 4.2, 4.5 a 4.7 | 2a, 3, 4 | Cubierto |
| 5 Conflictos | 7.3, 10.7, 10.12 (D3) | 7 | Cubierto; D3 bien planteada |
| 6 Dos inicios en solo lectura | 4.3, 6.2 | 2a, 2b, 6 | Cubierto |
| 7 "Actualizado hace X" | 6.2 | 4, 6, 7 | Cubierto |
| 8 Precarga tras iniciar sesión | 4.5, 4.6 | 3 | Cubierto |
| 9 "Todavía no hay datos guardados" | 4.6, 6.1 | 4, 6 | Cubierto |
| 10 Cierre de sesión | 4.8 | 2b, 3, 5 | Cubierto |
| 11 Navegadores | 10.5 | 8 | Cubierto |
| 12 Pendiente / sincronizado / rechazado | 7 | 7 | Cubierto |
| 13 Revalidar permisos | 4.7 | 5 (toast), 7 (`needsLogin`) | Cubierto |
| 14 Nada se rompe, tienda pública igual | 3.3, 10.3, 4.3 | todas | Cubierto |

No falta ningún requisito y ninguna decisión del usuario está reinterpretada. D1, D2 y D3 están bien planteadas (contexto, opciones, recomendación); no cuentan como hallazgos.

## 2. Verificación de los 12 hallazgos de la vuelta 2

| # | Estado | Dónde quedó |
|---|---|---|
| 1 Bandera se limpia antes de que vuelva la acción | Resuelto | spec 4.5 "Cierre ordenado" (época, segundo incremento al terminar, comparación tras cada `await` y antes de cada escritura); 4.3 `docsGeneration`. Tests: etapa 2a (`CLEAR_DOCS` con precarga y navegación en vuelo), etapa 3 y 5 ("la acción vuelve después de terminado el cierre"), etapa 4 (escritura al pasar del POS) |
| 2 Otras pestañas | Resuelto | `closing-done`, vencimiento de 10 s, reinicio en `OfflineBootstrap`; test en `offline-lifecycle.test.ts` |
| 3 Cierre sin red y colgado | Resuelto | etapa 5: tope de 5 s (`LOGOUT_REQUEST_TIMEOUT_MS`, `Promise.race`), `online` = solo `navigator.onLine`, rechazo o vencimiento = red, `hasError` = servidor; tests de "no responde", "rechaza" y "offline" |
| 4 2a guarda HTML sin limpieza | Resuelto | 2a y 2b se mergean y despliegan juntas: `tasks.md` regla 1, cabecera de 2a y 2b, 11.3, 10.11 |
| 5 Detalles del cierre local | Resuelto | `stopAutoRefresh()` antes de borrar, `path=/` sin `domain`, `window.location.assign`; test de `local-sign-out` |
| 6 `needsLogin` | Resuelto | la 5 solo muestra el toast; la 7 marca `needsLogin` (tarea y test) |
| 7 `GET_SERVE_INFO` | Resuelto | una entrada por cliente, poda a 10, `waitUntil`, Safari "a verificar" en 4.3 y en la matriz de la 8; tabla 3.3 coincide con 4.3 |
| 8 Watcher sin dueño | Resuelto | `CLEAR_DOCS` incondicional e idempotente |
| 9 Redondeos y etapa 3 | Resuelto | verificado abajo |
| 10 Tests faltantes | Resuelto | `read-supabase-auth-cookie.test.ts` y `offline-lifecycle.test.ts` en la etapa 3 |
| 11 "En paralelo" | Resuelto | etapa 7: "orden libre, nunca simultáneo" |
| 12 Renovar al volver el foco | Resuelto | opcional en la etapa 6, con el ahorro anotado (-0,25) |

## 3. Revisiones puntuales pedidas

- **Época del cliente y generación del service worker:** consistentes. El cliente captura la época antes de cada `await` y la compara después; `markOfflineClosing` y `markOfflineClosed` suben dos veces, así que una precarga que arrancó durante el borrado también queda invalidada, y una que arranca tras el cierre captura la época nueva y funciona. `isOfflineClosing()` solo impide arrancar, no cancela. En el service worker, `SET_OWNER` con el mismo dueño no sube la generación (correcto: no hay que descartar nada). El reinicio del worker deja el contador en cero sin escrituras viejas, porque mueren con él. No hay camino que escriba con la época vieja.
- **Tope de 5 s del cierre con cierre local:** coherente. Si la acción vence pero el servidor la termina después, el resultado es el mismo (sesión cerrada) y el cierre local ya borró las cookies. `stopAutoRefresh()` y la recarga completa cubren el refresco en vuelo. El tope se distingue del error del servidor igual que lo hace la cola.
- **Fusión 2a + 2b:** correcta. 2b usa `offlineFallbackPath` y `PRECACHE_DOCS` de la 2a; la limpieza (`CLEAR_DOCS` y watcher) viaja en el mismo despliegue. Ver observación 1 sobre la frase de la cabecera de `tasks.md`.
- **`lanzate-meta-v1`:** sin lectura-modificación-escritura sobre un mapa. La poda concurrente es idempotente. `resultingClientId` en Safari queda marcado como no verificado, con plan de caída (sin franja).
- **Estimaciones:** verificadas. Mejor caso 1 + 1,5 + 1,5 + 4 + 3 + 2,5 + 1,5 + 2,5 + 0,5 = 18. Con buffer, filas redondeadas hacia arriba: 1,3 + 2 + 2 + 5,2 + 3,9 + 3,3 + 2 + 3,3 + 0,7 = 23,7. Acumulados con buffer 5,3 / 10,5 / 14,4 / 17,7 y de mejor caso 4 / 8 / 11 / 13,5: correctos. `tasks.md`, la sección 11.3 y el Resumen dicen lo mismo.

## 4. Observaciones (menores, no bloquean)

**1. menor: `tasks.md`, cabecera (línea 3): "Cada etapa se mergea por separado".**
Contradice la regla 1 (2a y 2b juntas) y la sugerencia de mergear la 1 con la 2a. Cambiar a "cada etapa se mergea por separado, salvo la 2a y la 2b".

**2. menor: `isOfflineClosing()` con vencimiento de 10 s frente a un borrado con reintentos.**
`deleteDatabase` reintenta hasta 3 veces con 300 ms; en el peor caso no llega a 10 s, así que no hay conflicto. Solo conviene que `OFFLINE_CLOSING_TIMEOUT_MS` sea una constante en `offline.constants.ts` y no un número suelto. Sin impacto en el diseño.

**3. menor (simplicidad): `resetOfflineClosing()` y la limpieza en `OfflineBootstrap`.**
Con `closing-done` y el vencimiento de 10 s, la limpieza adicional al arrancar con dueño nuevo es redundante en casi todos los casos. Queda como cinturón de seguridad barato; se puede sacar si estorba al implementar.

## 5. Lo que está bien

- Los caminos que escriben órdenes, pagos y reembolsos no cambian; sin cambios de esquema, variables de entorno ni bloqueos nuevos de base de datos.
- Permisos de las acciones nuevas de lectura copian los de las existentes; `cost` no se guarda.
- Las pruebas manuales cubren el caso de wifi sin salida y el cambio de usuario.
- Cada etapa deja la app andando; las dependencias están bien ordenadas.

## Preguntas para el usuario

Ninguna nueva. D1, D2 y D3 siguen abiertas, bien planteadas, y deben responderse antes de la etapa 7 (D1 y D3) y del hito del 18/12 (D2).

## Conclusión

**CON OBSERVACIONES.** Sin bloqueantes ni importantes. El plan puede pasar a implementación; las tres observaciones son de redacción y simplicidad.

## Archivos tocados

`agent-os/specs/2026-12-05-offline-pwa-compliance/reviews/plan-review-3.md` (este informe). Ninguno del plan ni del código.
