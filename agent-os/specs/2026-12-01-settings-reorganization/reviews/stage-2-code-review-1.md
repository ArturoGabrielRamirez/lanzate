# Etapa 2, revisión de código, vuelta 1

Resultado: LISTO. Estado de la etapa: en tests.

## Verificado
- Polaridad: `checked={!settings.isEnabled}` y `onCheckedChange={(paused) => handleToggle("isEnabled", !paused)}`. `handleToggle` sin cambios: guarda `isEnabled` tal cual y, si falla, `setSettings(settings)` devuelve el estado anterior. Tienda normal (`isEnabled: true`) -> interruptor apagado; pausada -> encendido. El interruptor del storefront no se tocó.
- Archivos modificados: solo los 4 componentes y es/en. No se tocaron servidor, `constants/messages.ts`, tipos, `data`, `docs/` ni `prisma/` (`git status` lo confirma).
- `store-card.tsx`: líneas 195-199 (tooltip `pausedTooltip`, letra de `pausedBadge`) y 287-291 (`pausedBadge`). El bloque comentado sigue con `disabledBadge` (línea 225), como pide el plan. `store-header-visual.tsx`: condición `isOwner && !store.isEnabled` intacta.
- Claves, por ruta completa y con el namespace de cada componente (`store.storeCard`, `store.header`, `store.settings.general`): existen en es y en `store.settings.general.pauseTeam.{label,description}`, `store.header.pausedBadge|pausedTooltip`, `store.storeCard.pausedBadge|pausedTooltip`; no existen ya `general.isEnabled`, `header.disabledBadge|disabledTooltip`, `storeCard.disabledBadge`. Grep de las viejas en `features/`, `app/`, `__tests__/`: solo el bloque comentado. `errors.store.disabled` conserva la clave y cambia el texto. Las otras claves "disabled" (`storefront.checkout.branch.disabledTooltip`, etc.) no se tocaron.
- Textos es/en idénticos a la tabla de spec 6.2, con paridad total. `store.disabledScreen` no se tocó (anotado para la etapa 9).
- `bunx tsc --noEmit`: sin errores. `bunx eslint` sobre los 4 componentes: sin avisos. No se corrió ningún test ni nada contra la base.

## Hallazgos
Ninguno bloqueante ni importante.
- menor: `store.settings.general.pauseTeam.description` en es dice "Frena de inmediato lo que hacen tus empleados"; es fiel al spec. Sin cambios.

## Para el tester
Los tests de la etapa listados en `tasks.md` (polaridad, StoreCard compacta con "P", insignia solo para el dueño, claves es/en) están pendientes.

## Documentación
- `tasks.md`: etapa 2 en `en tests` (las casillas 2.1 a 2.7 ya estaban marcadas).
- `spec.md`: sin diferencias con el plan.
- `refactor-log.md`: sin fila (no se agregaron ni reemplazaron componentes de UI).
- `audits/` y `docs/`: sin citas de "Tienda habilitada" fuera de esta carpeta.
