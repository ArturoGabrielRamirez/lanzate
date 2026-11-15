# Etapa 13 · revisión de código · vuelta 2

Fecha: 2026-11-14. Rama `feature/cash-shifts-history`, sin commits. Revisa **solo la corrección** sobre `stage-13-code-review-1.md`.

Decisiones de Horacio (chat, 2026-11-14): pregunta 1 → opción (c), solo el dueño y quien tiene "Supervisar cajas" ven el detalle de cualquier turno; menores 1 y 2 → resolverlos; menores 3 a 6 → quedan anotados.

## Resultado

**LISTO.** Las tres correcciones están bien hechas y no hay hallazgos nuevos que bloqueen.

Verificación:
- `bunx tsc --noEmit`: 0 errores.
- `bunx eslint` sobre los 8 archivos de código y test de esta vuelta: limpio.
- `cash-registers-screen.test.tsx`: 5/5. `pos-close-cash-shift-dialog.test.tsx`: 37/37. `pos-cash-shift-components.test.tsx`: 20/20. No se corrió ningún `*.integration.test.ts`.
- La primera corrida de `cash-registers-screen.test.tsx` no terminó en 120 s. Otras seis corridas seguidas (con y sin salida) terminaron en 1 a 2 s con 5/5, así que no se pudo reproducir. Va como observación para el tester.

## Lo que se verificó

**Pregunta 1, opción (c).** `get-cash-shift-detail.service.ts` devuelve `null` si quien mira no es supervisor, antes de leer nada. Ya no recibe `viewerUserId` y no tiene la rama del "turno abierto propio". La página le pasa solo `viewerIsSupervisor: actor.isSupervisor` (`getCashActorContext`: dueño o `can_supervise_cash_registers`) y con `null` responde `notFound()`, lo mismo que ante un id inexistente, sin acceso o sin bandera. El cajero de un turno abierto, con cierre ciego o no, ya no llega al detalle. Su turno cerrado lo sigue viendo en el ticket (`canViewCashShiftReceipt`, sin cambios). Los `viewerUserId` que quedan en el repo son de otras funciones (`can-view-cash-shift-receipt.ts`, la ruta de impresión, `get-order-detail.data.ts`) y no tienen que ver con esto.

**Menor 1.** El hook se renombró a `useForeignCashShiftForClose` (`hooks/use-foreign-cash-shift-for-close.ts`), con los tipos `UseForeignCashShiftForCloseResult` y `ForeignCashShiftForCloseStatus`. `Grep` de `useCashShiftCloseSource`, `use-cash-shift-close-source`, `UseCashShiftCloseSourceResult` y `CashShiftCloseSourceStatus` en `features/`, `app/` y `__tests__/`: sin resultados. En el spec, la línea de "Lo que cambió al implementar" ya usa el nombre nuevo. En `HALLAZGOS.md` el nombre viejo queda solo en la entrada histórica, ahora marcada como resuelta.

**Menor 2.** Volvieron a ser requeridos `openShift.id` (`CashRegisterScreenRow`), `subdomain`, `staleShifts` y `cashiers` (`CashRegistersPageContentProps`), y `onCloseShift` y `subdomain` (`CashRegisterRowProps`). Los componentes dejaron de chequear `subdomain &&` y `onCloseShift &&`. La fila muestra "Ver turno" y "Cerrar turno" con `canSupervise && status === 'IN_USE'` y el id del turno. Las únicas props opcionales que quedan en el diff de tipos son los filtros de `ListCashShiftsFilters`, que deben serlo. Ningún otro test renderiza `CashRegistersPageContent` ni `CashRegisterRow`.

**Cambio en el test.** `cash-registers-screen.test.tsx` cambió de dos maneras:
- Suma fixtures: `subdomain`, `staleShifts`, `cashiers`, `onCloseShift` y `id` en `openShift`.
- Agrega un sustituto local de `requestAnimationFrame`/`cancelAnimationFrame`: las `Tabs` de Radix lo piden y el happy-dom de `__tests__/setup.ts` no lo trae. Sin el sustituto, el caso del supervisor falla. El repo ya tiene un antecedente de sustituto local (`private-header-nav-scroll-container.test.tsx`).

Ninguno de los dos cambios agrega casos ni aserciones. Es lo mínimo para que compile y pase, aceptable aunque el implementador no escriba tests.

**Spec.** La decisión estaba anotada solo en "Lo que cambió al implementar". Sumé una nota corta que apunta a esa decisión en §6.3 (detalle del turno) y en la fila de §7 (historial y detalle), para que ninguna de las dos la contradiga.

## Hallazgos

Ninguno nuevo. Los menores 3 a 6 de la vuelta 1 quedan anotados en `HALLAZGOS.md`, como decidió Horacio.

Observación para el tester (no es un hallazgo): la primera corrida de `cash-registers-screen.test.tsx` no terminó en 120 s y no se pudo reproducir. `scripts/run-unit-tests.ts` no tiene tiempo máximo por archivo, así que si se repite colgaría `bun run test`. Vale correrlo varias veces cuando sume los casos de la etapa. Si se cuelga, conviene que el sustituto llame al callback directo, como en `private-header-nav-scroll-container.test.tsx`, y no con `setTimeout`.

## Preguntas para el usuario

Ninguna.

## Archivos tocados (documentación)

- `agent-os/specs/2026-11-10-cajas/reviews/stage-13-code-review-2.md` (este informe)
- `agent-os/specs/2026-11-10-cajas/spec.md`: notas en §6.3 y §7 que remiten a la decisión de la etapa 13
- `agent-os/specs/2026-11-10-cajas/tasks.md`: estado de la etapa 13
- `agent-os/specs/2026-11-10-cajas/HANDOFF.md`: línea de la etapa 13
