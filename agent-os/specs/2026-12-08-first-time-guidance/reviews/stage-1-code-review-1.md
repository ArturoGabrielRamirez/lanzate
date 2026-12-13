# Revisión de código, etapa 1, vuelta 1 (2026-12-12)

Resultado: **CON OBSERVACIONES** (0 bloqueantes, 1 importante, 2 menores). Estado de la etapa: `en revisión`.

Verificado: `bunx tsc --noEmit` sin errores fuera de `__tests__`; `bunx eslint features/onboarding features/layout/components/private-shell.tsx` limpio; `bun test __tests__/features/layout/private-shell.test.tsx` 15/15. Todas las casillas de la etapa verificadas contra el código. La app se ve igual: el tour, los auto-inicios y la prioridad de `finish` (`operations-onboarding` o dashboard) no cambiaron; el gestor es inerte fuera del proveedor.

## Hallazgos

1. **Importante.** `features/onboarding/utils/onboarding-storage.ts:35-40` y `hooks/use-first-time-guide.ts:38-42,51`. Si `localStorage` lanza (cookies bloqueadas), `markOnboardingCompleted` no persiste y `isOnboardingCompleted` devuelve `false`: el snapshot nunca cambia, así que `dismiss()` no cierra la guía en la sesión. Con el diálogo de bienvenida (2A) o "tienda lista" (3) la persona queda con un modal que Esc, la X y «Ahora no» no cierran. El spec §4.1 solo promete que "reaparece en la próxima visita". Cambiar: respaldo en memoria en `onboarding-storage.ts` (un `Set` de claves descartadas a nivel de módulo, que `isOnboardingCompleted` consulta además de `localStorage`, y que `clearOnboardingCompleted` vacía), con `notifyChange()` igual. Agregar el caso al test de `onboarding-storage.test.ts` y al de `use-first-time-guide`.
2. **Menor.** `guides/components/guide-dialog.tsx:38-41`. `handlePrimary` corre `primaryAction.onClick()` antes de `onDismiss()` en el mismo manejador, es decir con el diálogo todavía abierto. El spec §4.5 pide cerrar y después hacer `click()` sobre el botón del hero. Con un `click()` síncrono el formulario de tienda se abriría encima del diálogo de bienvenida. No es un error de esta etapa (el único consumidor es la 2A), pero conviene resolverlo ya: llamar a `onDismiss()` primero y documentar que `onClick` se difiere (por ejemplo desde `onCloseAutoFocus`), o dejar el diferido en el diálogo de bienvenida de la 2A. Sin cambio obligatorio; que la 2A lo cubra con test («Crear mi tienda» abre el formulario sin quedar el diálogo de bienvenida).
3. **Menor.** `guides/hooks/use-first-time-guide.ts:30` y `types/guides.types.ts:10`. `priority` por defecto es la de la bienvenida: una guía superpuesta que olvide pasarla toma silenciosamente la prioridad 10. Proponer que, con `overlay: true`, `priority` sea obligatorio (tipo unión) o quitar el valor por defecto. Además, `components/onboarding-provider.tsx:5` y `providers/guide-manager-provider.tsx:8` tienen una línea en blanco doble entre imports (cosmético).

## Evaluación de los desvíos que informó el implementador

- `TOUR_CLAIM_IDS`: correcto. Son los ids que nombra §4.3 y no deben pasar por `guideStorageId` (los tours tienen su marca propia).
- `priority` en el hook: correcto y necesario (el hook es quien reclama); ver el menor 3.
- `isRecentAccount` en `utils/`: correcto, puro y testeable; fecha ilegible cuenta como no reciente. Una fecha futura cuenta como reciente: inocuo.
- `isReady` exige `userId !== ''`: correcto. El contexto por defecto no tiene usuario y escribir `…-guide-x-` sería una marca compartida.
- `GuideDialog`: ver menor 2. Cierra con Esc, X y clic afuera vía `onOpenChange`; «Ahora no» y la acción principal terminan en `onDismiss`.

## Caminos de escritura y seguridad

Sin modelos, acciones ni Prisma: nada de servidor. `markOnboardingCompleted` / `clearOnboardingCompleted` son los únicos que escriben las claves `onboarding-tour-completed-*`; `grep` no muestra otros escritores. Los datos nuevos del contexto (`hasOwnStore`, `isRecentAccount`) salen de `defaultStoreId` y `dbUser.createdAt` ya cargados en el shell.

## Fila legal (verificada)

La fila de `agent-os/legal/06` es exacta: `clear-device-after-account-deletion.ts` hace `localStorage.clear()` al eliminar la cuenta y `list-clear-targets.ts` filtra a `pos:*` al cerrar sesión, así que las marcas quedan en el aparato tras cerrar sesión (igual que la del recorrido de hoy).

## Documentación puesta al día

- `tasks.md`: línea `Estado` de la etapa 1.
- `spec.md`: sección «Lo que cambió al implementar» (5 diferencias y el hallazgo abierto).
- `agent-os/refactor-log.md`: fila nueva en el historial (`GuideDialog`, sin consumidor todavía).
- Sin notas por actualizar en `agent-os/audits/` ni `docs/` (ninguna cita guías de primera vez).

## Archivos tocados por esta revisión

`agent-os/specs/2026-12-08-first-time-guidance/spec.md`, `tasks.md`, `reviews/stage-1-code-review-1.md`, `agent-os/refactor-log.md`.
