# Revisión de código, etapa 1, vuelta 2 (2026-12-12)

Resultado: **LISTO** (0 bloqueantes, 0 importantes, 2 menores). Estado de la etapa: `en tests`.

Verificado: `bunx tsc --noEmit` sin errores fuera de `__tests__`; `bunx eslint features/onboarding features/layout/components/private-shell.tsx` limpio. Los tres hallazgos de la vuelta 1 están resueltos.

## Verificación de las correcciones

1. **Respaldo en memoria** (`onboarding-storage.ts`): `isOnboardingCompleted` consulta el `Set` y después `localStorage`; `mark` agrega al `Set` antes del `try` y notifica; `clear` lo vacía y notifica. Las marcas del tour (`dashboard`, `operations`) usan las mismas tres funciones y no cambian: con `localStorage` sano el `Set` y el almacenamiento coinciden; "volver a ver el recorrido" (`clear`) borra ambos. Las claves llevan el `userId`, así que otra cuenta en la misma pestaña no hereda nada. El `Set` vive hasta recargar, que es lo que promete el spec §4.1.
2. **`GuideDialog`**: orden correcto (`onDismiss` primero, `onClick` después). Un solo `onClick` por clic: `flushPrimary` toma la función y vacía la ref antes de ejecutarla, así que `onCloseAutoFocus` y el temporizador no la ejecutan dos veces (el segundo en llegar encuentra `null`). Doble clic rápido: se pisa la ref y corre una sola vez. Si el diálogo se cierra por Esc sin acción pendiente, `flushPrimary` no hace nada.
3. **`priority`**: la unión `{ overlay?: false; priority?: never } | { overlay: true; priority: number }` compila para los usos previstos: 2A (`overlay: true, priority: 10`), 3 y 2B (literales `overlay: true` con número) y las guías no superpuestas (sin ninguno). Con `overlay: true` sin `priority` es error de tipos. El estrechamiento `args.overlay === true` del hook anda. Limitación: un `overlay` calculado como `boolean` no compila; no hay ese uso en el plan.
4. Imports: la línea en blanco doble ya no está.

## Hallazgos menores (no bloquean)

1. `guides/components/guide-dialog.tsx:55`. El temporizador de 400 ms no se cancela al desmontar. Si el padre desmonta `GuideDialog` justo después de `onDismiss` (en vez de dejarlo con `open=false`), `onCloseAutoFocus` no se dispara y el temporizador corre `onClick` igual a los 400 ms: es el respaldo buscado, pero `onClick` corre sin que el componente esté montado. Es inocuo si `onClick` solo hace `click()` sobre un botón del DOM (2A: si el hero ya no está, no pasa nada). Si 2A lo usa, que el `onClick` verifique que el botón exista. Si la animación de cierre dura más de 400 ms, `onClick` correría con el diálogo todavía cerrándose: la 2A lo cubre con su test («Crear mi tienda» abre el formulario sin diálogo encima).
2. `onboarding-storage.ts`. Si otra pestaña borra la marca (evento `storage`), el `Set` de esta pestaña sigue marcándola como vista hasta recargar. Caso muy raro y sin consecuencia visible. Sin cambio.

## Pendiente para tests

Agregar a `onboarding-storage.test.ts` y al test de `useFirstTimeGuide` el caso «`localStorage` lanza: `dismiss()` igual cierra la guía y `reset()` la reabre», y un test de `GuideDialog` (el `onClick` corre una sola vez, después de `onDismiss`).

## Documentación puesta al día

`spec.md` («Lo que cambió al implementar»: `priority` obligatoria, `GuideDialog` diferido, respaldo en memoria cerrado), `tasks.md` (`Estado: en tests`). Sin cambios en `refactor-log.md` ni en `audits/`/`docs/`.

## Archivos tocados por esta revisión

`agent-os/specs/2026-12-08-first-time-guidance/spec.md`, `tasks.md`, `reviews/stage-1-code-review-2.md`.
