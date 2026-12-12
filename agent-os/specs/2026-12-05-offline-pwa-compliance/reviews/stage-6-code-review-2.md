# Etapa 6, revisión de código, vuelta 2 (2026-12-08)

Alcance: solo la corrección de `reviews/stage-6-manual-1.md`. Veredicto: **CON OBSERVACIONES** (1 importante, 1 menor). Estado de la etapa: `en revisión`.

`bunx tsc --noEmit` y `bunx eslint` sobre `saved-data-banner.tsx`, `saved-copy-banner.tsx` y `create-store-button.tsx`: sin errores.

## Qué quedó bien

1. **Franja con `Item`.** `saved-data-banner.tsx` (variante `copy`) usa `Item` con las mismas props que `PostPaymentBanner` y `PlanLimitOverageBanner`: `role`, `variant="warning"`, `rounded="md"`, `padding="md"`, `icon`, `iconVariant`, `label`, `description` y `descriptionClassName="whitespace-normal overflow-visible"` (el mismo valor que ellos), y el botón en `suffix`. No hay `className` propio. `role="status"` es correcto para un aviso que no es una alerta. La variante `data` sigue en `ListBanner`, como dice el spec 6.2.
2. **Tooltip de "Crear tienda".** En `create-store-button.tsx`, `tooltip={disabled ? undefined : writeGuard.tooltip}` evita el segundo tooltip cuando el gate (`create-store-button-gate.tsx`) ya deshabilitó el botón por el límite del plan. Sin conexión y bajo el límite, solo sale "Necesita conexión". Con límite alcanzado y sin conexión, solo sale el del gate. Los dos casos están manejados.
3. **La franja no desaparece sola al volver la red: es coherente con el spec.** La pantalla sigue siendo la copia vieja, y el spec 6.2 ya prohíbe decidir "es copia" comparando relojes. Con red, `SavedCopyBanner` pasa `readOnly={false}` y `onRefresh`, el texto cambia a `backOnline` y "Actualizar" recarga la página. Es la opción que pedía la prueba manual ("o cambiar a un estado ya hay conexión, actualizá"). El spec 6.2 la documenta (`Item`, `role="status"`, el cambio de texto). Los textos `offline.saved.backOnline` y `copyTitle` están en es y en en, con las mismas claves.
4. `tasks.md` (Estado y casillas de la etapa 6) y `refactor-log.md` están al día. No agregué filas: la fila de la etapa 6 ya existe y esta corrección no reemplaza componentes.

## Hallazgos

### Importante

- **Un test de la etapa 6 falla por el cambio de texto.** `__tests__/features/offline/saved-data-banner.test.tsx:97` (`es: copy title and "Actualizado hace X" from the saved date`) busca el texto exacto `Actualizado hace 5 minutos`. Sin `readOnly`, la descripción ahora es `Actualizado hace 5 minutos · Ya hay conexión: actualizá para ver lo último`, así que `getByText` no encuentra nada. Corrida: 16 pasan, 1 falla.
  - **Qué cambiar:** que el test espere `` `Actualizado hace 5 minutos · ${es.offline.saved.backOnline}` ``.
  - **Qué agregar:** una versión en inglés con `en.offline.saved.backOnline`, y en el test de `SavedCopyBanner`, si existe, que con conexión se vea `backOnline` y que "Actualizar" llame a `window.location.reload`. No encontré un test de `saved-copy-banner` en `__tests__/features/offline/`; si la etapa 6 ya lo cubre en otro archivo, alcanza con ajustar el texto.

### Menor

- `saved-data-banner.tsx:51`: el `Button` del `suffix` lleva `noTooltip` sin tener `tooltip`. Es redundante. Se puede quitar, pero no cambia el comportamiento.

## Redocumentación

Sin cambios nuevos en `spec.md`, `tasks.md` ni `refactor-log.md`: ya reflejan la corrección. `tasks.md` queda en `en revisión` hasta corregir el test.
