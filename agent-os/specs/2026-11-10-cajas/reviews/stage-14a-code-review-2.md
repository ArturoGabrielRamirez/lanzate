# Etapa 14a: revisión de código 2 (2026-11-12)

Alcance: solo la corrección del hallazgo 1 de la vuelta 1.

Resultado: LISTO.

Verificado en `git diff`:
- `remove-employee.action.ts`, `edit-employee.action.ts` y `leave-store.action.ts` importan `CASH_REGISTERS_SCREEN_ROUTE_PATTERN` y llaman `revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page')` justo después del `revalidatePath` de Empleados.
- Va dentro de `actionWrapper`, después de que el servicio commitea, sin condición, sin cambio de firma y sin otro efecto. Mismo patrón que las acciones de `features/cash-registers/actions`.
- `bunx tsc --noEmit` y `bunx eslint` sobre las tres acciones: sin errores.

Hallazgos: ninguno. Estado de la etapa: `en tests`.
