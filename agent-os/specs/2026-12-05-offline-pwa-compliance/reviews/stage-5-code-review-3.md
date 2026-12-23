# Etapa 5, revisión de código, vuelta 3

Revisión (2026-12-08) de la corrección que respondió a `stage-5-code-review-2.md` (cambios sin commitear en `features/offline/` y `__tests__/features/offline/`). Decisiones del usuario no reabiertas: diálogo con cantidad también sin red; URL en caché `docs` diferida a la etapa 8; legal 06 como una sola sección.

Resultado: **CON OBSERVACIONES**. Estado de la etapa: `en revisión`.

Verificación: `bunx tsc --noEmit` sin errores; `bunx eslint` sobre los 8 archivos tocados sin avisos; `bun run test offline`: 75 archivos, 996 tests, 0 fallas.

## Hallazgos

1. **Importante, la promesa en vuelo no tiene tope de tiempo.** `offline-bootstrap.tsx:208-220`: `inFlight` se libera en `finally`, pero `revalidateOfflineAccess` espera `getOfflineSessionAction()` sin ningún timeout (a diferencia del cierre, que usa `LOGOUT_REQUEST_TIMEOUT_MS`). Con "wifi sin salida" el pedido puede quedar colgado minutos; mientras tanto `focus` y `visibilitychange` devuelven esa promesa y `online` se encadena detrás (`inFlight.then(...)`), así que justo el caso que la corrección quería arreglar (wifi sin salida y después vuelve la red) queda bloqueado hasta que el navegador corte el pedido. Antes cada evento lanzaba su propia llamada. Cambiar: envolver la llamada de la acción en `revalidate-offline-access.ts` con `Promise.race` y un tope (por ejemplo 15 s, constante en `offline.constants.ts`) que devuelva `'no-response'`; test con una acción que nunca responde y un segundo evento `online` que sí revalida.

2. **Menor, ráfaga de `online` repetidos.** `offline-bootstrap.tsx:211`: cada `online` que llega con una corrida en vuelo se encadena y, al terminar, reintenta con `force`. N eventos dejan N revalidaciones seguidas (se serializan, no hay bucle ni se pisan). Mejor: una sola bandera `pendingForce` (si ya hay una pasada forzada en espera, no encadenar otra). No bloquea.

3. **Menor, nada revisa `cancelled` en la revalidación.** Tras desmontar (o cambiar el idioma), una corrida en vuelo o un `online` encadenado sigue y puede lanzar `toast` y la acción; la precarga sí se corta. `expiredShown` y `lastRevalidation` son locales del efecto, así que con un cambio de idioma se reinician (el aviso de vencida puede repetirse una vez; aceptable). Cambiar: en `runRevalidateAndPreload` y en el `.then` del encadenado, `if (cancelled) return`.

## Lo que se verificó y está bien

- **Hallazgo 1 (recuento):** `resolveKeepQueue` pasa por los dos `clearOfflineData` del hook (`finishLocally` y la rama del servidor); `keepQueue: true` no vuelve a contar y `null` cuenta como pendiente (`!== 0`). `keepQueue: false` solo sale con cero leído justo antes de borrar. Costo en el peor caso: el recuento tiene tope de 3 s, así que el cierre suma como máximo 3 s tras los 5 s de la acción (~8 s más el primer recuento de 3 s); no puede colgarse. Sin carrera nueva: `busy` e `isPending` se bajan en `finally`; si `runLogout` rechaza, `confirmLogout` igual libera `busy`.
- **`planOfflineLogout`:** matriz completa online/offline x 0/N/null: N y null dan `confirm` con `keepQueue: true`; `0` offline da `local` con `keepQueue: false`; `0` online da `direct`. El tipo `local` quedó acotado a `false`, sin código muerto; los tests se actualizaron a la nueva matriz. Con el diálogo abierto sin red, `confirmLogout` llama a `runLogout(true)`, que ve `!navigator.onLine` y hace `finishLocally` sin llamar a la acción.
- **Hallazgos 2 y 9 (bootstrap):** el tope solo se fija con `'answered'` (incluye `NOT_AUTHENTICATED`; `'no-response'` y `'cut'` no lo fijan); `online` ignora el tope; `inFlight` se libera en `finally` (salvo el cuelgue del hallazgo 1); el encadenado de `online` no genera bucle porque cada eslabón termina; el listener se quita al desmontar.
- **Hallazgos 4, 5 y 7:** `cancelLogout` no hace nada con `isPending`/`busy.current`, y ambos se bajan siempre en `finally`, así que el diálogo no queda imposible de cerrar; el `console.warn` tras éxito está en la rama `settled`; `onExpired` una vez por montaje del efecto.

## Documentación puesta al día

- `tasks.md`: línea `Estado` de la etapa 5 (en revisión, hallazgo 1 de esta vuelta).
- `spec.md`: sin cambios; la corrección sigue el plan y las diferencias ya estaban anotadas en la vuelta 2.
- Sin cambios en `refactor-log`, `agent-os/audits/*.md`, `docs/*.md` ni legal 06.
