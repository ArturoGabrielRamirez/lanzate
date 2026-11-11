# Etapa 2: revisión de código, vuelta 2

Fecha: 2026-11-11. Revisó: `feature-code-reviewer`.

Alcance: verificación puntual del hallazgo 1 de `reviews/stage-2-code-review-1.md`. El implementador agregó las tres
claves de permisos de caja (`can_operate_cash_register`, `can_record_cash_movements`, `can_supervise_cash_registers`)
a los objetos literales de seis archivos de `__tests__/`:

- `features/analytics/__tests__/page.test.ts`
- `features/employees/__tests__/data-layer.test.ts`
- `features/employees/__tests__/integration-gaps.test.ts`
- `features/product-expiry/__tests__/batch-approval-first-layer-gate.test.ts`
- `features/product-expiry/__tests__/batch-approval-permission.test.ts`
- `features/product-expiry/__tests__/batch-product-list-fetcher-default.test.ts`

## Resultado

**LISTO.** El hallazgo 1 está resuelto. No hay hallazgos nuevos.

## Verificación

- `git diff` de los seis archivos: en cinco (`page.test.ts`, `data-layer.test.ts`, `integration-gaps.test.ts`,
  `batch-approval-first-layer-gate.test.ts`, `batch-product-list-fetcher-default.test.ts`) la única fuente de
  `StoreEmployeePermissions` literal es el objeto `allFalsePermissions`/`basePermissions`, y ahí las tres claves
  nuevas quedaron en `false`, coherente con el resto del objeto.
- `batch-approval-permission.test.ts` tiene además un segundo literal, en el test `'is false for a non-owner
  employee with every other permission ON except can_approve_batch_adjustments'` (línea 85), que fija explícitamente
  los otros doce permisos en `true` para probar que ninguno de ellos sustituye a `can_approve_batch_adjustments`. Ahí
  las tres claves de caja se agregaron en `true`, coherente con la intención del test ("every other permission ON")
  — confirmado leyendo el nombre del test y las otras doce líneas del mismo objeto.
- `bunx tsc --noEmit`: 5 errores, los mismos cinco `TS2307` preexistentes de `.next/dev/types/validator.ts` (páginas
  que no existen, ajeno a esta etapa). Cero `TS2739` de `StoreEmployeePermissions`. Confirmado contando y listando
  los errores (`grep -c "error TS"` y el detalle), no solo leyendo el resumen.
- `bunx eslint` sobre los seis archivos: un solo error, `'currentExpiresAt' is defined but never used'` en
  `features/employees/__tests__/integration-gaps.test.ts:22`. Confirmado preexistente: esa línea viene del commit
  `5722105` (2026-10-13, "fix: resolve TS errors from silent auto-merge duplicates"), muy anterior a esta etapa, y no
  aparece en el `git diff` de este archivo — el implementador no la tocó. Coincide con "ya documentado" en el sentido
  de la regla de `AGENTS.md` sobre errores preexistentes de `__tests__/` (no está en una entrada propia de
  `HALLAZGOS.md`, pero tampoco es nueva ni relacionada con cajas; no bloquea).
- `bun run test employees`: 6/6 archivos, 42/42 tests, verde.
- `bun run test analytics`: 6/7 archivos verdes; `analytics-top-products.test.tsx` falla 3/4 (DOM de
  `testing-library`, sin relación con permisos) — ya confirmado preexistente en la vuelta 1, hallazgo 3, en
  `HALLAZGOS.md`.
- `bun run test batch-approval`: 2/2 archivos, 8/8 tests, verde (cubre `batch-approval-first-layer-gate.test.ts` y
  `batch-approval-permission.test.ts`).
- `bun run test batch-product-list-fetcher-default`: 1/1 archivo, 10/10 tests, verde.
- Antes de filtrar, listé los archivos que agarra cada filtro con el comando de `AGENTS.md`: ninguno es
  `*.integration.test.ts`.

Lo informado por el implementador (tsc limpio salvo los 5 preexistentes, eslint limpio salvo el error preexistente
de `integration-gaps.test.ts`, y los 4 suites en los mismos resultados que antes) se confirma tal cual.

## Hallazgos

Ninguno.

## Preguntas para el usuario

Ninguna.

## Documentación actualizada

- `agent-os/specs/2026-11-10-cajas/reviews/stage-2-code-review-1.md`: nota de cierre en el hallazgo 1, apuntando a
  este informe.
- `agent-os/specs/2026-11-10-cajas/tasks.md`: `Estado` de la etapa 2 pasa de `en revisión` a `en tests` (las ocho
  casillas ya estaban marcadas y correctas desde la vuelta 1).
- `spec.md`: sin cambios — esta vuelta no toca diseño, solo cierra un hallazgo mecánico de tipos en fixtures de test.
- `agent-os/refactor-log.md`: sin cambios (no hay componentes de UI involucrados en este round).
- `HALLAZGOS.md`: sin entradas nuevas (los hallazgos 2 y 3 de la vuelta 1 ya estaban documentados ahí; el error de
  lint en `integration-gaps.test.ts:22` es preexistente de larga data y entra en la categoría general ya cubierta
  por la regla de `AGENTS.md`, no amerita una entrada específica de esta etapa).

## Archivos tocados por esta revisión

- `agent-os/specs/2026-11-10-cajas/tasks.md`
- `agent-os/specs/2026-11-10-cajas/reviews/stage-2-code-review-1.md`
- `agent-os/specs/2026-11-10-cajas/reviews/stage-2-code-review-2.md` (este informe)
