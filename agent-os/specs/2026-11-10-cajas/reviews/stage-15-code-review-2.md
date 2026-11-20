# Etapa 15: revisión de código, vuelta 2

Resultado: LISTO. La etapa pasa a `en tests`.

`bunx tsc --noEmit` (sin `__tests__/`) y `bunx eslint` sobre los 4 archivos: sin errores.

## Hallazgo 1 (MOVEMENTS_AFTER_REVEAL): resuelto

- Se emite una sola vez por cierre, en `SHIFT_CLOSED`, con `alertSupervisors` (dueño y supervisores, sin el actor).
- Solo si `countMovementsAfterRevealData` > 0: cuenta `recordedAfterReveal: true`, `voidedAt: null`, del turno y la tienda. Prisma solo en `*.data.ts`.
- El texto es/en usa registro, sucursal y cajero, todos en `basePayload`.
- JSDoc y comentario de `CASH_ALERT_KINDS` ya no mienten: quedan sin emisor solo las etapas 16 y 19.

## Hallazgo 2 (cajero anterior): resuelto

- `getCashAlertContextData` deja `previousCashierUserId = null` si no es el dueño ni empleado con `is_active: true`. El campo `is_active` es el real (`StoreEmployee`, schema línea 1786).
- `previousCashierIsSupervisor` se calcula sobre el valor filtrado (dueño o empleado activo con el permiso).
- Deduplicación completa: el aviso aparte solo sale si no es el actor y no es supervisor.

## Reglas del proyecto

Sin Prisma fuera de `*.data.ts`; constantes y tipos en sus carpetas; imports con `@/`.

## Documentación

- `tasks.md`: `Estado: en tests`.
- `spec.md`: nota de la etapa 15 actualizada.

## Preguntas para el usuario

Ninguna.
