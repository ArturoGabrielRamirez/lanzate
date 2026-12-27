# Etapa 7, revisión de código, vuelta 2 (2026-12-08)

**Resultado: LISTO.** Alcance: solo la corrección de la vuelta 1 (hallazgos 1, 2, 4 y tope del ping). `bunx tsc --noEmit`: 0 errores. `bunx eslint features/offline features/sales/hooks/use-offline-order-sync.ts`: sin avisos. La etapa pasa a `en tests`.

## Verificado

1. **Hallazgo 1 (ping con `onLine` viejo):** `checkNow` vuelve a leer `navigator.onLine` después del `await pingServer()` y decide con ese valor. Con `offline` en vuelo el resultado es `offline` aunque el ping haya salido bien. Sin carrera nueva: `handleOffline` aplica `offline` de inmediato y el ping que termina después lo confirma (no lo pisa con `online`). Caso inverso (evento `online` con un ping de `offline` en vuelo): comparte la promesa en vuelo y el resultado usa el `onLine` actual. Tope del ping en 8 s (`HEALTH_CHECK_TIMEOUT_MS`), el temporizador se limpia en `finally`.
2. **Hallazgo 2 (`recentSynced` tras cerrar sesión):** `handleItemSynced` captura la época; se mira `isCurrent()` después de `getQueueOwnerId` y `pushRecentSynced` la mira después de leer y antes de escribir. Sin época vigente no se escribe ni se toca el estado. El único llamador de `pushRecentSynced` (grep) es `offline-queue-provider.tsx:67` y contempla el `null` (`if (saved && isCurrent() && mountedRef.current)`). Los otros usos de `readRecentSynced` solo leen. Queda una ventana mínima entre el último `isCurrent()` y el `put` dentro de `saveSnapshot`; es la misma que ya aceptan las demás escrituras de la etapa 5.
3. **Hallazgo 4 (`needsLogin` pegado):** hay dos fuentes separadas: `queue.needsLogin` (del hook, lo pone una subida con `NOT_AUTHENTICATED`) y `markedNeedsLogin` (del proveedor, lo pone `onExpired` de la revalidación). `clearNeedsLogin` solo baja la segunda; por eso **no puede borrar un `needsLogin` legítimo de una subida**: aunque llegue justo después de una revalidación buena, `queue.needsLogin` sigue en `true` hasta que algo suba bien o la cola quede vacía (`refreshState`). Las revalidaciones van en serie (`inFlight`/`pendingForce`), así que un `clear` viejo no pisa un `mark` de la corrida siguiente; dentro de una corrida, `expiredThisRun` evita limpiar si esa misma corrida marcó. Solo se limpia con `outcome === 'answered'` (una respuesta que falla o `cut` no limpia). `refreshState` baja la marca del hook cuando no queda nada en la cola (caso "Descartar").
4. **Contexto y tipos:** `clearNeedsLogin` está en el tipo, el valor por defecto (`() => undefined`) y el `useMemo`.

## Observaciones menores (no bloquean)

- `revalidate-offline-access.ts:90`: `payload` nulo sin error devuelve `answered`, y eso limpia la marca de la revalidación. Caso que el servidor no produce hoy; si algún día lo hace, convendría devolver `no-response`.
- No hay tests de las correcciones (ping con `offline` en vuelo, `pushRecentSynced` con `isCurrent` falso/cierre de sesión durante la escritura, `clearNeedsLogin` tras revalidación buena y que no borra `queue.needsLogin`). Van en la fase de tests de la etapa.

## Documentación

- `tasks.md`: línea `Estado` de la etapa 7 en `en tests`.
- `spec.md` y `refactor-log.md`: ya reflejaban el tope de 8 s y la etapa 7 (sin cambios en esta vuelta).
