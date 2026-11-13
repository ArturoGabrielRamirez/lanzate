# Etapa 10 · revisión de código 3

Alcance: solo la corrección del hallazgo 2 de `reviews/stage-10-tests-1.md` (decisión (b) de Horacio).

## Resultado

LISTO

## Verificado

- `features/cash-registers/components/pos/close-step-withdrawal.tsx`: el `NumberField` ya no recibe `max`; queda `min={0}` y `step={0.01}`. El componente global solo recorta con `maxValue`, así que un retiro mayor al conteo queda como se escribió. El texto "No podés retirar más de lo que contaste." (`exceedsCount`) se sigue mostrando en vivo cuando `leftInRegister < 0`. El comentario del componente explica por qué no hay `max`.
- Bloqueo en el cliente: `close-cash-shift-dialog.tsx:85` llama a `submitClose` en el paso de retiro. `submitClose` (`use-close-cash-shift.ts`) corta con `trigger('withdrawal')`, y `closeCashShiftFormSchema.withdrawal` tiene la prueba `not-above-counted` (`value <= countedCash`, con el `countedCash` del formulario). Con $1.500 contra $1.000 no se envía y el error queda en el campo. Si igual llegara al servidor, `WITHDRAWAL_EXCEEDS_COUNT` se muestra en el campo.
- El servidor no cambió: `close-cash-shift.service.ts`, `close-cash-shift.action.ts` y `closeCashShiftSchema` no tienen cambios en lo que toca al retiro.
- Documentación: spec.md ("Lo que cambió al implementar", etapa 10), HALLAZGOS.md (entrada del hallazgo, resuelta) y tasks.md describen bien la corrección. La línea `Estado` de tasks.md pasa a `en tests`.
- `bunx tsc --noEmit`: 0 errores. `bunx eslint` sobre el archivo: limpio.

## Hallazgos

Ninguno. Sigue pendiente lo que ya se sabía: un test de `pos-close-cash-shift-dialog.test.tsx` fija el recorte viejo y lo actualiza el tester.
