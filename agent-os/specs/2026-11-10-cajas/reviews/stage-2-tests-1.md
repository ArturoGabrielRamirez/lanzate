# Etapa 2: tests, vuelta 1

Fecha: 2026-11-11. Corrió: `feature-tester`.

Alcance: escribir y correr los tests unitarios de la etapa 2 (Permisos de caja) sobre el código ya revisado y cerrado
`LISTO` en `reviews/stage-2-code-review-1.md` y `-2.md`, confirmar que `features/employees/__tests__/*.test.ts` sigue
pasando, y armar los pasos de prueba manual. No hay `dbtest` nuevo en esta etapa (no se tocó el esquema).

## Resultado

**LISTO.**

## Tests escritos

### `features/employees/__tests__/cash-permissions.test.ts` (unitario, sin DB)

- `PERMISSION_KEYS` incluye las tres claves de caja.
- `CASH_PERMISSION_KEYS` es exactamente `['can_operate_cash_register', 'can_record_cash_movements',
  'can_supervise_cash_registers']`.
- Las tres claves tienen una etiqueta no vacía en `PERMISSION_LABELS`.
- Preajuste Encargado (`MANAGER`): las tres en `true`.
- Preajuste Empleado (`EMPLOYEE`): operar y movimientos en `true`, supervisar en `false` (P5 (a)).
- Cada preajuste define un booleano (nunca `undefined`) para las tres claves.

### `features/employees/__tests__/employee-schema-cash-permissions.test.ts` (unitario, sin DB)

- `inviteEmployeeSchema`: sin mandar las tres claves, caen en el default (operar/movimientos `true`, supervisar
  `false`); acepta valores explícitos para las tres, cada una independiente; rechaza un valor no booleano
  (`'yes'`) y un `null` explícito (siguen siendo obligatorias).
- `editEmployeeSchema`: mismos tres casos (default, valores explícitos, rechazo de no booleano).

### `__tests__/features/employees/invite-employee-dialog-cash-permissions.test.tsx` (componente, `render-with-intl`)

- Con una tienda con cajas disponibles (`cmva86xjc001hbsj6uowcj0t2`, de `CASH_REGISTERS_PREVIEW_STORE_IDS`): las
  tres casillas de caja están en el DOM.
- Con una tienda sin cajas disponibles: las tres casillas de caja no están, pero el resto de los permisos
  (`Crear órdenes`) sigue.
- "Seleccionar todos" con la bandera apagada: solo marca las casillas visibles (confirmado con `Crear productos`
  pasando a `true`); al enviar, el payload mandado a `inviteEmployeeAction` mantiene las tres claves de caja en el
  valor del preajuste de Empleado (`true`, `true`, `false`), sin que "Seleccionar todos" las haya tocado.

### `__tests__/features/employees/edit-employee-dialog-cash-permissions.test.tsx` (componente, `render-with-intl`)

- Con una tienda con cajas disponibles: las tres casillas aparecen marcadas según los valores del empleado (se usó
  un empleado con valores mixtos, ninguno igual a un preajuste de rol, para que un reseteo silencioso a un
  preajuste se note).
- Con una tienda sin cajas disponibles: las tres casillas no aparecen.
- "Seleccionar todos" con la bandera apagada: solo marca las visibles; el payload a `editEmployeeAction` mantiene
  los tres valores originales del empleado (no se tocan por el botón).
- Guardar sin tocar nada: el payload mandado mantiene exactamente los tres valores de caja que ya tenía el
  empleado (criterio de terminado de la etapa, cubierto también por un test de componente y no solo leyendo el
  código).

## Corridas

- `bun run test employees` → `10/10 archivos, 62/62 tests, verde` (incluye los 4 archivos nuevos de arriba más los
  4 ya existentes de `features/employees/__tests__/*.test.ts`: `actions.test.ts`, `data-layer.test.ts`,
  `integration-gaps.test.ts`, `ui.test.ts`, y `invite-employee-button-gate.test.tsx`, que ya estaba antes de esta
  etapa).
- Corrida separada de `features/employees/__tests__/actions.test.ts`, `data-layer.test.ts`,
  `integration-gaps.test.ts`, `ui.test.ts` (el criterio exacto "Siguen pasando" de `tasks.md`): `24/24 tests,
  verde`.
- Antes de filtrar, listé los archivos que agarra `employees` con el comando de `feature-pipeline.md`: ninguno es
  `*.integration.test.ts`.
- `bunx tsc --noEmit`: limpio salvo los 5 `TS2307` preexistentes de `.next/dev/types/validator.ts` (páginas que no
  existen, servidor de desarrollo), los mismos que confirmó la revisión de código. Sin `TS2739` nuevo.
- `bunx eslint` sobre los 4 archivos nuevos: 2 errores de `import/order` (orden de imports), corregidos con
  `--fix` y re-verificados limpios. Sin más errores ni warnings.
- `bun run test:db`: no se corrió. `TEST_DATABASE_URL` no está definida en esta sesión y la etapa no tiene
  `dbtest` nuevo (no se tocó el esquema). **dbtests escritos, no ejecutados:** no aplica — no hay ninguno en esta
  etapa.

## Hallazgos

Ninguno nuevo. Confirmo que los hallazgos menores ya registrados en `HALLAZGOS.md` para la etapa 2 (el lint
preexistente de `get-store-access-context.data.ts:53,59` y la falla preexistente de
`analytics-top-products.test.tsx`) siguen sin relación con los tests de esta vuelta: no los toqué ni los corrí de
nuevo (ya estaban confirmados en las dos revisiones de código).

## Preguntas para el usuario

Ninguna.

## Prueba manual

En una tienda de prueba (`lo-de-mauri` o `cmva86xjc001hbsj6uowcj0t2`, con la bandera de cajas encendida para esas
tiendas por `CASH_REGISTERS_PREVIEW_STORE_IDS`) y en una tienda real cualquiera (sin la bandera). Rutas: Operaciones
→ Empleados (`/stores/[subdomain]/operations/employees` o como esté armada la navegación actual).

1. **Tienda de prueba, como dueño.** Ir a Empleados → "Invitar empleado". Con el rol en "Empleado" (default),
   confirmar que aparecen 15 casillas de permisos, incluidas al final "Operar caja" y "Movimientos de caja"
   marcadas, y "Supervisar cajas" sin marcar. Cambiar el rol a "Encargado": las tres casillas de caja se marcan
   solas (junto con el resto). Volver a "Empleado": "Supervisar cajas" se apaga de nuevo.
2. **Mismo diálogo, "Seleccionar todos".** Con el rol en "Empleado", tocar "Seleccionar todos": todas las casillas
   quedan marcadas, incluidas las de caja. Tocar "Quitar todos": todas se apagan, incluidas las de caja. (Esto es
   esperado — con la bandera encendida las de caja también son "visibles" y entran en el recorrido del botón; el
   caso que hay que probar aparte es con la bandera apagada, punto 4.)
3. **Tienda de prueba, "Editar" un empleado existente.** Abrir "Editar" sobre cualquier empleado: las mismas 15
   casillas, con los valores actuales de ese empleado. Tocar "Guardar cambios" sin cambiar nada: no debe aparecer
   ningún cambio al volver a abrir el diálogo (los tres permisos de caja quedan igual que antes).
4. **Tienda real (sin la bandera), como dueño.** Abrir "Invitar empleado" y, por separado, "Editar" sobre un
   empleado: en ningún lado aparecen "Operar caja", "Movimientos de caja" ni "Supervisar cajas" — ni en la lista de
   casillas ni al tocar "Seleccionar todos" (el resto de los permisos se comporta exactamente como antes de esta
   etapa).
5. **Visual — celular.** Repetir el punto 1 o 3 con la ventana angosta (o el modo celular del navegador): el
   diálogo se abre como un cajón ("drawer") de abajo hacia arriba; las casillas de caja (cuando corresponde) se ven
   igual de legibles que el resto, sin recortarse ni superponerse con el encabezado o el pie del diálogo.
6. **No aplica a esta etapa:** impresión de ticket, mail, varios dispositivos a la vez y modo avión — esta etapa no
   agrega ningún camino de servidor nuevo (solo constantes, tipos, esquema de validación y los dos diálogos), así
   que no hay nada que probar sin conexión ni ningún comprobante que imprimir o mandar por mail todavía.

## Archivos tocados

- `agent-os/specs/2026-11-10-cajas/tasks.md` (estado de la etapa 2: `en tests` → `lista para QA manual`)
- `agent-os/specs/2026-11-10-cajas/reviews/stage-2-tests-1.md` (este informe)
- `features/employees/__tests__/cash-permissions.test.ts` (nuevo)
- `features/employees/__tests__/employee-schema-cash-permissions.test.ts` (nuevo)
- `__tests__/features/employees/invite-employee-dialog-cash-permissions.test.tsx` (nuevo)
- `__tests__/features/employees/edit-employee-dialog-cash-permissions.test.tsx` (nuevo)
