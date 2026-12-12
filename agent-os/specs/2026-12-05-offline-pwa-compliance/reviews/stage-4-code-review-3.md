# Etapa 4 (POS en frío): revisión de código, vuelta 3 (menores B y C)

Fecha: 2026-12-06. Resultado: **LISTO** (sin bloqueantes ni importantes). Estado de la etapa: `en tests`.

Verificación: `bunx tsc --noEmit` sin errores fuera de `__tests__/`; `bunx eslint` sobre los 4 archivos de código, sin salida.

## Tabla de casos de `loadStartup('reconnect')`
| Caso | Qué pasa | requestRef |
|---|---|---|
| Sin respuesta o rechazo | retorna sin tocar nada; el botón recibe `false` y muestra el toast | no sube |
| Respuesta vieja (hubo cambio de tienda durante el pedido) | se descarta en la comparación posterior al await | no aplica |
| Tienda actual, parcial (`dataError` o sin `data`) | retorna sin tocar nada | no sube (el cambio en vuelo aterriza) |
| Tienda actual y el servidor eligió la misma | aplica datos del servidor | sube justo antes de aplicar (descarta el pedido en vuelo, ya reemplazado por datos buenos: no queda en `loading`) |
| Tienda actual y el servidor eligió otra | actualiza la lista y retorna; la tienda actual y su pedido en vuelo quedan | no sube |
| Tienda actual que ya no está en la lista | aplica como el primer arranque (elige otra o `null`) | sube |
| Desde `empty` (sin tienda actual), con o sin `data` | aplica como el arranque: tienda con datos o error, o sin tiendas "Crear tienda" | sube |

## Puntos pedidos
- (a) Con conexión no cambia nada: `mode === 'initial'` conserva `++requestRef.current`; los pedidos y su orden son los mismos. El `reconnect` solo corre desde `online` con datos guardados o desde `empty`.
- (b) `'refused'` nunca cae al guardado: en `reconnect` un fallo retorna antes de leer nada; el cambio de tienda y los medios siguen exigiendo `no-response`.
- (c) Ningún caso deja una tienda en `loading`: cuando `requestRef` sube se escribe de inmediato los datos o el error de la tienda actual, y `setSelectedStore(chosen)` no dispara otro pedido porque `storeDataRef` ya coincide. Una respuesta vieja no pisa un cambio nuevo: el cambio sube `requestRef` y la reconexión compara tras el await sin más awaits hasta aplicar. Cierra C.
- (d) Un usuario sin tienda elegible desde `empty`: `chosen` nulo, `commitStoreData(null)`, `startup` pasa a `ready`: vuelve "Crear tienda". Cierra B. `selectedStore` es `null` en `empty` (el selector solo se completa con una tienda elegida), así que el atajo de la línea 206 no aplica.
- (e) Toast: `sonner` (`toast.error`), igual que `pos-page-content.tsx` y el resto del proyecto. El `onRetry` va en `try/catch/finally`, sin promesa suelta; `Button isLoading` es el global. `reloadStartup` espera `loadStartup`, y `onOnline` usa `void` sin catch (como antes).
- (f) `offline.pos.retryFailed` existe en es (línea 5342) y en en (línea 5338).
- Tipo: `reloadStartup?: () => Promise<boolean>`; el único consumidor (`pos-page-content.tsx`) lo respeta; el respaldo `window.location.reload()` devuelve `true`.

## Observaciones menores (sin acción)
- Si al volver la red el servidor eligió otra tienda, o la respuesta fue parcial, con la tienda actual en pantalla, la lista de tiendas se actualiza pero los datos de la actual siguen siendo los guardados y la franja de "datos guardados" sigue hasta el próximo cambio de tienda o recarga. Es una decisión del spec (no pisar la tienda elegida).
- `reconnectAnsweredRef` es compartido entre el botón y el evento `online`; con dos reconexiones simultáneas el botón podría leer `true` por la otra. Efecto solo en el toast; sin acción.

## Documentación
- `tasks.md`: `Estado` de la etapa 4 apunta a esta vuelta (`en tests`).
- `spec.md`: la vuelta de corrección 2 ya está anotada; sin cambios. `refactor-log.md`, `audits/` y `docs/`: sin cambios.
