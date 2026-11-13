# Etapa 10, revisión de código 1

Alcance: la etapa 10 ("POS: cerrar caja y movimientos"), sin commitear en `feature/cash-pos-close-and-movements`, y el arreglo de la revisión 2 de la etapa 9 que la etapa incluye (aprobado por Horacio).

Resultado: **CON OBSERVACIONES** (1 importante, 5 menores).

## Verificación

- `bunx tsc --noEmit`: 0 errores en todo el repo.
- `bunx eslint` sobre los 29 archivos de código de la etapa: 0 errores. Queda 1 aviso, que ya estaba antes: `setIsMpQrPaid` en `pos-checkout-form-content.tsx:453`.
- Corrí, uno por uno, los tests de unidad que tocan lo que cambió: `apply-blind-visibility`, `get-my-cash-shift.action`, `pos-cash-shift-components`, `pos-cash-shift-rules`, `use-my-cash-shift`, `sales/pos-cash-shift-branch-and-scan` y `sales/pos-screen-pricing`. Pasan los 99. Ninguno es `*.integration.*`.
- Textos: las claves nuevas (`shiftPanel`, `closeShiftDialog`, `movementDialog`, `movementList`, `voidMovementDialog`, `categories`, `movementTypes`, `posBar.openPanel`) están en `es.json` y en `en.json`, con la misma estructura.

## Lo que revisé y está bien

1. **Cierre ciego (S1, S2, Q1).**
   - **Qué le llega al cajero ciego.** `applyBlindVisibility` sigue sacando `expected`, `collectedByMethod` y `movementsTotal`. `paidMethods` copia solo cuatro campos de cada línea (`method`, `customKey`, `methodLabel`, `mpVerified`), sin ningún monto. Es la decisión (b) de Horacio.
   - **`closeTolerance`** no es una suma, así que §4.4 no impide mandársela.
   - **Panel.** Muestra el esperado y los totales solo si vinieron (`shift.expected`, `shift.movementsTotal`). Cada movimiento va con su monto, que el spec permite. Los pagos pendientes a proveedor también van con su monto: son montos asignados, no sumas del turno, y el resumen ya los mandaba desde la etapa 3.
   - **Paso 2.** Para el ciego no muestra ni el esperado, ni la diferencia en vivo, ni "Esperado: …" en los declarados. El MP verificado aparece como "verificado por MP", sin monto.
   - **Paso 3.** Es lo primero que muestra el esperado, y llega después de `reveal()`. Si el cajero vuelve al paso 2 después de revelar, sigue sin ver nada (`seesExpectedLive` es `false`).
   - **Dueño y supervisor nunca llaman a revelar.** `seesExpectedLive = !blindClose || isSupervisor`, y `isSupervisor` ya incluye al dueño (`getCashActorContext`). Es el mismo criterio que usa el servidor en `applyBlindVisibility` y en el cierre (`close-cash-shift.service.ts:58`).
   - **Cuándo se revela.** `reveal()` corre al pasar del paso 2 al 3, después de validar el conteo. El servidor guarda el primer conteo y no lo pisa (`reveal-cash-shift-close.service.ts`), así que llamarlo otra vez solo relee el esperado.
   - **"Registrado al cierre".** El resumen ahora trae `recordedAfterReveal`, y la lista lo muestra con un `Badge` `warning`. Un movimiento cargado después de volver al paso 1 queda marcado por el servidor (`expectedRevealedAt != null`).
2. **El servidor decide.**
   - **Motivo.** La pantalla calcula si hace falta con `requiresCloseReason`, la misma función que usa el servidor. Si el servidor dice `CLOSE_REASON_REQUIRED` porque el esperado cambió, la pantalla vuelve al paso 3, relee el esperado y pide el motivo.
   - **Retiro.** `withdrawal ≤ countedCash` se chequea en el formulario y en el servidor, y `WITHDRAWAL_EXCEEDS_COUNT` se muestra en el campo.
   - **Turno que ya no está.** `SHIFT_NOT_OPEN` y `SHIFT_NOT_FOUND` recargan el turno y cierran el diálogo.
   - **Otros errores.** `REVEAL_REQUIRED` vuelve al paso 2 (ver el hallazgo 2). `busy` y `forbidden` muestran su `toast`.
   - **Doble envío.** Mientras hay un pedido en curso, el botón de enviar queda deshabilitado, y eso también corta el Enter: con el botón por defecto deshabilitado, el navegador no envía el formulario. No hay doble cierre.
   - **Movimientos.** El permiso para crear se chequea en el servidor (`create-cash-movement.service.ts:33`). El autocompletado también (`list-cash-supplier-names.action.ts:25`). Anular **no**: ver el hallazgo 1.
3. **Con la bandera apagada o en "Sin cajas", nada cambia.**
   - `PosCashShiftBar` devuelve `null` con `unavailable`, así que no hay badge que abra el panel.
   - `PosCashShiftPanel` se monta siempre, pero queda cerrado: su único efecto (`refresh` al abrir) no corre, y `refresh` igual devuelve `null` fuera de la bandera sin llamar a la acción.
   - Los diálogos de cierre y de movimiento solo se montan si están abiertos, y además piden `cashShift`.
   - En el checkout, `CASH_SHIFT_REQUIRED` no puede llegar en una tienda real (modo `DISABLED`), así que la rama que cambió no corre.
4. **Arreglo de la etapa 9 (`pos-checkout-form-content.tsx:419-427`, `pos-cash-shift-context.tsx:37-45`).**
   - **Recarga fallida y contexto sin datos:** el checkout se cierra, `requestOpenDialog(null)` cae en `data`, que es `null`, y no hace nada. Solo queda el `toast` del servidor.
   - **Recarga fallida con datos en el contexto:** se usan esos datos, y abre el diálogo o avisa que falta el permiso, según corresponda.
   - **La recarga trae un turno ya abierto en otra pestaña:** el checkout queda abierto y el próximo intento lleva ese turno.
   - **La recarga trae el modo pasado a "Opcional":** la venta ya no está bloqueada, así que el checkout también queda abierto.
   - `reloadCashShift` no cambió. Los tests de la etapa 9 siguen pasando.
5. **Montaje y diálogos anidados.**
   - El panel y los dos diálogos se montan una vez en `PosPageContentInner`, afuera de `mainContent` y de la barra, que se remonta entre el blueprint y `PosHeader`.
   - "Ingreso/Egreso" y "Cerrar caja" cierran el panel antes de abrir su diálogo, para evitar la trampa de §7 del refactor-log.
   - Los diálogos que se abren desde adentro de otro sí quedan adentro: anular desde el panel, y movimiento y anular desde el paso 1 del cierre. Es correcto, porque el contenedor no se cierra mientras están abiertos.
   - `nested` se pasa cuando el contenedor es un cajón en el celular: el paso 1 siempre, y el panel con `isMobile`. Los tres componentes usan el mismo `useIsMobile` (`features/global/hooks/use-mobile`).
6. **Componentes globales.** Usa `SheetDrawer`, `Dialog` `drawer-mobile`, `ToggleGroup`, `SelectField`, `NumberField` (sin − ni +), `InputField as="textarea"`, `Button` (también `xs`, `ghost` e ícono con `aria-label` y tooltip), `CancelButton`, `Badge`, `EmptyState` y `formatCurrency`. No hay ningún `<button>` hecho a mano. El badge de la barra queda dentro de un `Button` `ghost`: el tooltip del `Badge` es un `span` (`TooltipTrigger asChild`), así que no hay un botón dentro de otro.
7. **Diferencias con el plan ("Lo que cambió al implementar", etapa 10).** Las ocho son aceptables contra §4.4, §4.5, §4.7, §6.1 y §7:
   - los datos nuevos no son sumas;
   - el contexto aparte no rompe la forma del de la etapa 9;
   - cerrar el panel antes de abrir un diálogo es lo que pide la trampa de §7 del refactor-log;
   - las sugerencias como botones son razonables dentro de una hoja inferior;
   - el paso 5 sin ticket ni mail queda anotado para las etapas 12 y 15.

   Lo único que no se sostiene es la frase "el servidor no lo exige" sobre "Anular": el hallazgo 1 la corrige.
8. **Caminos de escritura.** La etapa no escribe ningún modelo nuevo: solo lee tres columnas más del resumen y cambia la forma de lo que manda `getMyCashShiftAction`. Busqué con `Grep` quién arma `CashShiftMovementRow` y `GetMyCashShiftResult`: los campos nuevos son opcionales, y las respuestas de crear y anular siguen compilando.

## Hallazgos

1. **importante**, `features/cash-registers/services/void-cash-movement.service.ts:54-57`.
   - **Qué pasa.** En un turno abierto, el servidor deja anular al cajero del turno aunque no tenga "Registrar movimientos" (`can_record_cash_movements`).
   - **Contra qué choca.** §7 pide ese permiso para "Registrar y anular movimientos del turno propio abierto". Crear sí lo exige (`create-cash-movement.service.ts:33`).
   - **Por qué importa.** La pantalla esconde "Anular" sin el permiso, pero la acción se puede llamar directo. Un cajero sin el permiso podría anular un ingreso que cargó el dueño o un supervisor en su turno, y eso baja el esperado.
   - **Propuesta.** En la rama del turno abierto, que alcance con `isOwner`, con `isSupervisor` o con `isCashier && canRecordMovements`. Por ejemplo: `closed ? !actor.isSupervisor : !(actor.isOwner || actor.isSupervisor || (isCashier && actor.canRecordMovements))`. Sumar el caso al test de la acción. Después, borrar "El servidor no lo exige…" de la línea de "Anular" en "Lo que cambió al implementar".
   - **Alcance.** Es código de la etapa 4, pero esta etapa es la que pone el botón y se apoya en esa regla.
2. **menor**, `features/cash-registers/hooks/use-close-cash-shift.ts:200-203`.
   - **Qué pasa.** Con `REVEAL_REQUIRED`, el diálogo vuelve al paso 2 sin recargar el turno. Si `seesExpectedLive` quedó viejo (a la persona le sacaron "Supervisar cajas", o el dueño prendió el cierre ciego con el diálogo abierto), `goToResult` sigue sin revelar y cada intento de cerrar vuelve a dar el mismo error. La persona queda trabada hasta cerrar y volver a abrir el diálogo.
   - **Propuesta.** `await refresh()` antes de `setStep('count')`.
3. **menor**, `features/cash-registers/components/pos/cash-movement-dialog.tsx:168-171` y `features/cash-registers/components/void-cash-movement-dialog.tsx:227-230`.
   - **Qué pasa.** Ante un error, los dos diálogos solo muestran el `toast`.
   - **Consecuencias.**
     - Con `SHIFT_NOT_OPEN` (un supervisor cerró el turno), el diálogo de movimiento queda abierto y el POS sigue mostrando el turno.
     - Con `MOVEMENT_ALREADY_VOIDED` (otra pestaña lo anuló), la lista sigue sin tacharlo.
     - Con `FORBIDDEN`, el botón sigue a la vista.
   - **Propuesta.** En esos errores, llamar a `onDone()` para recargar. En el diálogo de movimiento, con `SHIFT_NOT_OPEN` o `SHIFT_NOT_FOUND`, además cerrarlo.
4. **menor**, `features/cash-registers/hooks/use-close-cash-shift.ts:35`.
   - **Qué pasa.** `lineKey` usa `method:customKey` sin `mpVerified`. El MP verificado y el MP sin verificar sin `customKey` comparten la clave `MERCADOPAGO:`.
   - **Por qué hoy funciona.** `buildDeclaredLines` se queda con lo escrito en la línea correcta solo porque `get-shift-money-lines.data.ts` pone la verificada antes que la sin verificar, y en el `Map` gana la última. Si cambia ese orden, lo escrito en "Mercado Pago (sin verificar)" se borra al volver del paso 3 al 2.
   - **Propuesta.** Sumar `mpVerified` a la clave local. El servidor no cambia: ignora la verificada.
5. **menor**, `features/cash-registers/components/pos/close-cash-shift-dialog.tsx:219-230` y `close-step-checklist.tsx:68-77`.
   - **Qué pasa.** Los diálogos anidados (movimiento, y anular dentro de `CashMovementList`) quedan, en el árbol de React, adentro del `<form>` del cierre. React propaga el `submit` a través del portal, así que el envío del formulario anidado también llega al `onSubmit` del cierre.
   - **Por qué hoy no pasa nada.** Esos diálogos solo se abren en el paso 1, y en ese paso el `onSubmit` del cierre no hace nada. Pero alcanza con mover un atajo a otro paso para que el envío del movimiento avance el cierre.
   - **Propuesta.** Montar el contenido del paso 1 (o solo sus diálogos) afuera del `<form>`, o cortar la propagación en los `onSubmit` anidados.
6. **menor**, `features/cash-registers/schemas/cash-movement.schema.ts:195-227`.
   - **Qué pasa.** `cashMovementFormSchema` repite las dos reglas de `createCashMovementSchema` (categoría válida para el tipo y proveedor obligatorio), escritas de nuevo como pruebas de campo.
   - **Propuesta.** Sacar los dos predicados a funciones del mismo archivo y usarlos en los dos esquemas, para que no se separen.

## Preguntas para el usuario

Ninguna. El hallazgo 1 sigue la tabla de §7, que es explícita.

## Documentación

- `tasks.md`: `Estado: en revisión`, con esta vuelta. Las siete casillas están verificadas contra el código.
- `spec.md`: el encabezado de la etapa 10 en "Lo que cambió al implementar" remite a esta revisión. La línea de "Anular" remite al hallazgo 1.
- `HALLAZGOS.md`: una entrada por cada hallazgo, abiertas.
- `refactor-log.md`: una fila en el historial, porque la etapa agrega el panel, el cierre en pasos, el diálogo de movimiento, la lista de movimientos y el diálogo de anular.
- `launch-roadmap-2026-11.md`: una nota en R-16, con el avance (etapas 9 y 10, sin mergear y con la bandera apagada).
- `pos-point-13-later-payments.md`: sin cambios. "Cuando exista el cierre de caja" ya tiene su nota (línea 144, de la etapa 8a).

## Para el tester

Componentes (con `render-with-intl`, sin mockear `next-intl`):
1. **Cierre ciego de un cajero** (`blindClose`, sin supervisar):
   - el paso 2 no muestra el esperado, ni la diferencia, ni "Esperado: …" en los declarados;
   - el MP verificado dice "verificado por MP", sin monto;
   - al pasar al paso 3 se llama a `revealCashShiftCloseAction` una vez, con el conteo, y el paso 3 muestra el esperado que devolvió;
   - volver al paso 2 y avanzar otra vez lo llama de nuevo, y la diferencia usa el conteo nuevo.
2. **Cierre no ciego:** el esperado en vivo y la diferencia mientras se escribe. `revealCashShiftCloseAction` no se llama.
3. **Supervisor (y dueño) en su propio turno con cierre ciego:** el esperado en vivo, sin revelar.
4. **Motivo según la tolerancia:**
   - con tolerancia 0 y una diferencia de $100, pide motivo y no avanza sin él;
   - con una caja exacta, no pide nada;
   - con una diferencia igual a la tolerancia, no pide nada.
   - `CLOSE_REASON_REQUIRED` del servidor vuelve al paso 3 con el error en el campo.
5. **Retiro:**
   - un retiro mayor al conteo queda bloqueado en el formulario;
   - "Quedan en la caja $X" se recalcula;
   - `WITHDRAWAL_EXCEEDS_COUNT` del servidor se muestra en el campo.
6. **Lo que manda el cierre:** el MP verificado nunca va en `declared`, y un monto vacío no se manda.
7. **`SHIFT_NOT_OPEN` al revelar o al cerrar:** recarga el turno y llama a `onShiftGone`.
8. **Paso 5:** muestra lo que devolvió el servidor, también después de que la recarga deja el POS sin turno (lo guarda en `snapshot`).
9. **`CashMovementDialog`:**
   - las categorías cambian con el tipo y nunca aparece `CLOSING_WITHDRAWAL`;
   - al cambiar de tipo se borra una categoría que ya no corresponde;
   - el proveedor es obligatorio solo para `SUPPLIER_PAYMENT` y `SUPPLIER_REFUND`, y en las otras categorías no se manda.
10. **`CashSupplierNameField`:**
    - pide sugerencias 250 ms después de la última tecla;
    - elegir una la escribe en el campo;
    - no muestra la que coincide exacto con lo escrito.
11. **`CashMovementList`:**
    - un anulado aparece tachado y con su motivo;
    - "registrado al cierre" aparece con `recordedAfterReveal`;
    - "Anular" no aparece en los anulados, ni en `CLOSING_WITHDRAWAL`, ni con `canVoid = false`.
12. **`PosCashShiftPanel`:**
    - sin `expected` ni `movementsTotal`, no muestra totales;
    - con ellos, sí;
    - "Ingreso/Egreso" se ve solo con `canRecordMovements`;
    - "Cerrar caja" cierra el panel y abre el diálogo.
13. **`PosCashShiftBar`:** con turno, un clic abre el panel. Fuera de `PosCashShiftDialogsProvider` no hace nada y no falla.

Unitarios:
14. **`applyBlindVisibility`:** con cierre ciego, `paidMethods` trae solo los cuatro campos, sin `collected`, `refunded` ni `expected`. Sin cierre ciego o para quien supervisa, no hay `paidMethods` y llega todo.
15. **`getMyCashShiftAction`:** manda `closeTolerance` y `canRecordMovements`.
16. **`requestOpenDialog`:** sin `fresh` y sin datos en el contexto, no abre ni muestra un `toast`.
17. **Checkout ante `CASH_SHIFT_REQUIRED`:**
    - con la recarga fallida, cierra y pide abrir caja;
    - con la recarga bloqueada, cierra y pide abrir caja;
    - con la recarga trayendo un turno, el checkout queda abierto y no pide nada.
18. **Si se corrige el hallazgo 1:** `voidCashMovementService` con un cajero sin `canRecordMovements` en su turno abierto da `FORBIDDEN`. Con el permiso, o siendo dueño o supervisor, anula.

Prueba manual (además de los pasos de `tasks.md`):
- Repetir el cierre ciego en pantalla completa y en el celular: el panel, el cierre y los diálogos anidados (movimiento desde el paso 1, anular desde el panel) se ven por encima de la pantalla del POS.
- En una tienda real: el badge no aparece y, en F12 → Network, no hay llamadas de caja.
