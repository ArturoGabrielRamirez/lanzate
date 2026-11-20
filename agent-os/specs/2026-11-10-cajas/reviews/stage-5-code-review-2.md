# Revisión de código — Etapa 5, vuelta 2

Servidor: ajustes de la tienda, cajas, retirar y aportar efectivo (spec §4.0, §4.1, §4.2, §4.17).

## Resultado

**LISTO** — el único hallazgo importante de la vuelta 1 quedó corregido y verificado. La etapa pasa a **en tests**.

## Qué verifiqué

Esta vuelta es acotada: solo confirmo la corrección del hallazgo importante de `reviews/stage-5-code-review-1.md`
("`REGISTER_IN_USE` reutilizaba el mismo mensaje genérico en tres contextos"). No repito la revisión completa de la
vuelta 1 (permisos, bloqueos, casos borde, convenciones), que ya quedó aprobada salvo este punto.

1. **Texto literal de las dos claves nuevas contra §4.17.**
   - Spec: Retirar → *"Cerrá el turno y retirá al cerrar"*. `messages/es.json:816` → `"withdrawalRegisterInUse":
     "Cerrá el turno y retirá al cerrar."` — coincide (con el punto final que ya usan las demás claves del archivo).
   - Spec: Aportar → *"Hay un turno abierto en esta caja: registrá el ingreso en ese turno"*.
     `messages/es.json:817` → `"contributionRegisterInUse": "Hay un turno abierto en esta caja: registrá el ingreso
     en ese turno."` — coincide.
   - `messages/en.json:812-813` tiene las traducciones correspondientes, sin texto sugerido por el spec (no hay
     texto en inglés en §4.17), redactadas de forma consistente con el resto del archivo. Paridad de claves
     `errors.cashRegisters` confirmada: mismo set de 34 claves en `es.json` y `en.json` (ninguna huérfana en ningún
     lado).

2. **`open-cash-shift.service.ts` (etapa 3) sin tocar.** `git diff HEAD -- features/cash-registers/services/open-cash-shift.service.ts`
   no devuelve ningún cambio: el archivo sigue exactamente como quedó en el commit `e264e5c64` (etapa 3). Confirmé
   con `grep` que es el **único** lugar del repo que todavía lanza `CASH_REGISTERS_ERROR_MESSAGES.REGISTER_IN_USE`
   (línea 61, al abrir turno sobre una caja `IN_USE`, §4.3 — sin texto sugerido por el spec, así que queda como
   estaba).

3. **Ningún llamador restante usando la clave genérica donde debería usar una de las nuevas.**
   - `withdraw-register-cash.service.ts:43` → `WITHDRAWAL_REGISTER_IN_USE`.
   - `contribute-register-cash.service.ts:63` → `CONTRIBUTION_REGISTER_IN_USE`.
   - `grep -rn "REGISTER_IN_USE" features/` da exactamente 4 archivos: la definición en `messages.ts` (las tres
     claves) y los tres usos (`open-cash-shift.service.ts` con la genérica, y los dos servicios de 4.17 cada uno con
     su clave propia). No queda ningún `REGISTER_IN_USE` genérico fuera de su único contexto válido.

4. **Herramientas, corridas yo mismo (no solo confiando en lo que reportó el implementador):**
   - `bunx tsc --noEmit` → limpio, sin salida.
   - `bunx eslint features/cash-registers/constants/messages.ts features/cash-registers/services/withdraw-register-cash.service.ts features/cash-registers/services/contribute-register-cash.service.ts features/cash-registers/services/open-cash-shift.service.ts` → 0 errores (2 warnings de "File ignored" sobre los `.json`, que `eslint` no procesa — no son un problema).
   - JSON válido: `JSON.parse` sobre `messages/es.json` y `messages/en.json` sin excepción.
   - `bun run test cash-registers` → 11/11 archivos, 86/86 tests.

## Hallazgos

Ninguno. El hallazgo importante de la vuelta 1 quedó resuelto sin introducir uno nuevo.

## Documentación actualizada en esta revisión

- `agent-os/specs/2026-11-10-cajas/tasks.md`: `Estado` de la Etapa 5 pasa de "en revisión" a **"en tests"**. Las
  casillas ya estaban correctamente marcadas desde la vuelta 1; no hizo falta tocarlas.
- No hizo falta agregar nada a `spec.md` → "Lo que cambió al implementar": la corrección de esta vuelta es una
  implementación fiel del texto ya citado en §4.17, no una decisión nueva que documentar como desvío.
- No hizo falta tocar `HALLAZGOS.md`: el hallazgo de la vuelta 1 nunca se había registrado ahí (volvía directo al
  implementador, según la propia nota de `stage-5-code-review-1.md`), así que no hay una entrada que cerrar.
- No hizo falta tocar `agent-os/audits/*.md` ni `docs/*.md`: esta corrección es interna a los mensajes de error de
  cajas, sin relación con ninguna nota "cuando exista…" de otras áreas.
- No hay componentes de UI nuevos ni reemplazados en esta etapa (es servidor puro): no corresponde fila en
  `agent-os/refactor-log.md`.
- No se tocó `HANDOFF.md`, según indicación.

## Archivos tocados en esta revisión

- `agent-os/specs/2026-11-10-cajas/tasks.md` (Estado de la Etapa 5 → "en tests")
- `agent-os/specs/2026-11-10-cajas/reviews/stage-5-code-review-2.md` (este informe)
