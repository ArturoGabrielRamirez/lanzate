# Tests — Etapa 10, vuelta 3

Fecha: 2026-11-12. Rama `feature/cash-pos-close-and-movements`, sin commitear. No se tocó código de la app ni se hicieron commits. Alcance: solo la corrección del hallazgo 1 de `stage-10-tests-2.md` (`noValidate` en el `<form>` del cierre y revalidación al cambiar un campo con error en `use-close-cash-shift.ts`), revisada `LISTO` en `stage-10-code-review-4.md`.

## Resultado

**LISTO.**

## Tests escritos

`__tests__/features/cash-registers/pos-close-cash-shift-dialog.test.tsx`: pasa de 32 a 37 tests. Cubre los casos 1 a 6 de "Casos para el tester" de la revisión 4.

1. **"after correcting the amount to the count or less…"** (ampliado). Después de corregir 1.500 → 1.000, y antes de tocar el botón:
   - "El retiro no puede superar lo contado." y "No podés retirar…" desaparecen solos;
   - `closeCashShiftAction` tiene 0 llamadas;
   - `form.checkValidity()` da `true`.

   Después, "Cerrar caja" cierra con `withdrawal: 1000`.
2. **"correcting to a value still above the count keeps the error…"** (nuevo): 1.500 → enviar → 1.200. El error sigue a la vista, el campo queda en `1.200`, enviar de nuevo sigue en el paso 4 y `closeCashShiftAction` tiene 0 llamadas.
3. **"after the "required" error, counting and pressing again does reveal"** (ampliado): al contar 900, "Este campo es obligatorio." se va solo, `revealCashShiftCloseAction` tiene 0 llamadas, sigue en el paso 2 y el form es válido para el navegador. Después de "Ver diferencia", tiene 1 llamada y pasa al paso 3.
4. **"after the server's WITHDRAWAL_EXCEEDS_COUNT, a valid amount clears the error…"** (nuevo): el servidor (mock) rechaza 400 → error en el campo → cambiar a 300. El error se va sin una llamada nueva. Al reenviar hay 2 llamadas, la segunda con `withdrawal: 300`, y aparece el paso 5.
5. **"after CLOSE_REASON_REQUIRED, typing the reason clears the error by itself…"** (nuevo, cajero ciego): después de escribir el motivo, el error se va. `reveal` sigue en 2 llamadas (las del avance y la recarga, ninguna por el cambio), el cierre en 1, y sigue en el paso 3.
6. **Bloque "the re-check on change subscribes once per mount"** (2 nuevos). Se cuentan las llamadas a `closeCashShiftFormSchema.validate`: el resolver lo llama una vez por cada `trigger`. Por cada cambio, después de un error, tiene que haber **1** llamada:
   - al desmontar el diálogo y montarlo de nuevo;
   - bajo `StrictMode`, que monta los efectos dos veces.

   Si la suscripción se filtrara, darían 2.

Nota del entorno: con bun 1.2.2, si `expect(elemento).toBeNull()` falla dentro de `waitFor`, el proceso muere en silencio (exit 127) al imprimir el elemento. Los `waitFor` de "el error se fue" usan `queryAllByText(...).length` y `toBe(0)`.

## Corridas

- Filtro: `scripts/run-unit-tests.ts` busca `**/*.test.{ts,tsx}` por subcadena de la ruta. Agarra 33 archivos: los 30 de `__tests__/features/cash-registers/`, más `offline-queue-rules`, `pos-cash-shift-branch-and-scan` y `pos-screen-pricing`, todos de `__tests__/features/sales/`. Ningún `.integration.`.
- `bun test pos-close-cash-shift-dialog.test.tsx`: **37 pass, 0 fail.**
- `bun run test cash-registers pos-cash-shift pos-screen-pricing offline-queue --jobs 3`: **33/33 archivos, 504 pass, 0 fail.**
- `bunx tsc --noEmit`: **0 errores.**
- `bunx eslint` sobre el archivo de test: limpio (con `--fix` del orden del import de `react`).
- dbtests: no se corrieron, porque no cambió la base.

## Hallazgos

Ninguno.

## Prueba manual (para Horacio)

Igual que en la vuelta 2. Solo cambia el punto 5: corregir el retiro ahora cierra.

Servidor ya levantado. POS en `/es/new-sale`, con la tienda **lo-de-mauri** elegida en el selector. Cajas en `/es/stores/lo-de-mauri/operations/cash-registers`. Empleados en `/es/stores/lo-de-mauri/employees`.

> **Turnos de la etapa 9.** Quedaron turnos abiertos de esa prueba (uno por persona). Esta etapa permite cerrarlos desde el POS: al entrar con cada usuario, si la barra ya muestra "Caja principal · desde …", ese es su turno viejo. Para arrancar de cero, cerralo primero con "Cerrar caja", contando lo que diga el esperado (como dueño se ve) y sin retiro. Para ver qué turnos siguen abiertos, usá esta consulta de solo lectura en el SQL editor de Supabase:
> ```sql
> select s.id, u.email, r.name as caja, s.opened_at, s.expected_revealed_at
> from cash_shifts s join users u on u.id = s.opened_by_user_id join cash_registers r on r.id = s.register_id
> where s.store_id = 'cmva86xjc001hbsj6uowcj0t2' and s.status = 'OPEN';
> ```

**0. Preparación (dueño).**
- En Cajas → ajustes de cajas:
  - **Modo:** Opcional;
  - **Cierre ciego:** prendido;
  - **Tolerancia al cerrar:** $0.
- En Empleados, el empleado de prueba "A" va con "Operar caja" y "Movimientos de caja" prendidos y "Supervisar cajas" apagado.
- Hace falta un segundo empleado "B" con "Operar caja", **sin** "Movimientos de caja" y sin supervisar. Si no tenés otro usuario, usá el mismo A y cambiale el permiso en el paso 6.
- Con A, si tiene un turno viejo, cerrarlo (ver la nota de arriba) y abrir caja de nuevo. Anotá lo que dice "En el cierre anterior quedaron $X".

**1. Movimientos con turno abierto (empleado A).** En el POS:
- Tocar el badge verde "Caja principal · desde …". Se abre el panel a la derecha, con "Ventas del turno" y "Movimientos" ("Todavía no hay movimientos…").
  - **No** aparecen "Efectivo esperado", "Ingresos" ni "Egresos", porque es cierre ciego y A no supervisa.
- Tocar "Egreso": el panel se cierra y se abre "Registrar movimiento", con "Egreso" marcado.
  - En "Categoría" están Pago a proveedor, Gastos del local, Adelanto de sueldo, Retiro del dueño y Otro egreso. **No** está "Retiro de cierre".
  - Elegir "Pago a proveedor": aparece "Proveedor". Registrar sin completarlo: muestra "Ingresá el nombre del proveedor." y no guarda.
  - Cambiar a "Gastos del local": "Proveedor" desaparece. Monto $1.000, motivo "Bolsas", Registrar.
  - Sale "Movimiento registrado".
- Abrir el panel de nuevo: aparece "Gastos del local", "Bolsas", "− $ 1.000,00", con "Anular".
- Tocar "Ingreso": en "Categoría" están Ingreso de cambio, Aporte del dueño, Devolución de proveedor y Otro ingreso.
  - Elegir "Ingreso de cambio" y pasar a "Egreso": la categoría vuelve a "Elegí una categoría".
  - Volver a "Ingreso", elegir "Ingreso de cambio", $5.000, motivo "Cambio" y registrar.
- **Autocompletado de proveedor:**
  - cargar un egreso "Pago a proveedor" a "Distribuidora Sur" por $10 (motivo "prueba");
  - en otro egreso "Pago a proveedor", escribir "Dis": a los pocos instantes aparece "Distribuidora Sur" como sugerencia debajo del campo;
  - tocarla: queda escrita, y la sugerencia desaparece;
  - cancelar.

**2. Vender y empezar el cierre (empleado A).**
- Vender $10.000 en efectivo, y algo con tarjeta.
- Si la tienda tiene Mercado Pago, cobrar también un QR (queda verificado) y un MP manual (queda sin verificar).
- Panel → "Cerrar caja": el panel se cierra y se abre "Cerrar caja", "Caja principal · <sucursal>. Paso 1 de 5.".
- El paso 1 pregunta "¿Registraste todos los pagos y gastos…?" y lista los tres movimientos. Si la caja tiene pagos pendientes a proveedor, también los lista.
- Desde el paso 1, tocar "Egreso": se abre el diálogo de movimiento **encima** del cierre. Cancelar: el cierre sigue en el paso 1.
- "Sí, contar la caja" → Paso 2 de 5:
  - se lee "Contá el efectivo de la caja. El esperado lo ves en el paso siguiente…" y **no** aparece "Debería haber…";
  - al escribir en "Efectivo contado", **no** aparece "Diferencia: …";
  - en "Otros medios de pago" está "Tarjeta" (y "MercadoPago (sin verificar)" si hubo), **sin** "Esperado: …" debajo;
  - el MP verificado figura como "verificado por MP", sin monto;
  - el botón dice "Ver diferencia".

**3. Diferencia y motivo (tolerancia $0).**
- El esperado es $X + 10.000 + 5.000 − 1.000 − 10 = E. Contar E − 100 y tocar "Ver diferencia". Paso 3:
  - aparecen "Esperado E", "Contado" y "Diferencia −$ 100,00" en rojo;
  - pide "Motivo de la diferencia", con el aviso de la tolerancia;
  - "Siguiente" sin motivo: muestra "La diferencia supera la tolerancia: explicá el motivo." y no avanza.
- "Volver" al paso 2: **sigue sin mostrarse** el esperado. Contar exactamente E y "Ver diferencia": "La caja da exacto.", sin motivo.
- En la consulta SQL, ese turno ahora tiene `expected_revealed_at` con fecha.
- **Igual a la tolerancia:** como dueño, en otra pestaña, poner la tolerancia en $100. En el cierre de A, volver al paso 2, contar E − 100 y "Ver diferencia": "La diferencia está dentro de la tolerancia de la tienda.", sin motivo.
  - Volver la tolerancia a $0.

**4. "Registrado al cierre" (empleado A).**
- Con el cierre en el paso 3, "Volver" dos veces hasta el paso 1. "Egreso" → "Otro egreso" $200, motivo "Taxi". Registrar.
- En la lista del paso 1, ese egreso aparece con el aviso amarillo **"Registrado al cierre"**. Al pasar el mouse: "Se cargó después de ver el esperado del cierre.".
- "Sí, contar la caja", contar E y "Ver diferencia": ahora el esperado es E − 200 y la diferencia es +$ 200,00. Es el egreso nuevo.

**5. Retiro y cierre (empleado A).**
- Con motivo si hace falta, "Siguiente" → Paso 4 de 5: "Contaste $…", "Cuánto retirás" en 0 y "Quedan en la caja $…".
- Escribir más de lo contado, por ejemplo $1.500 con $1.000 contados: aparece "No podés retirar más de lo que contaste.". Salir del campo (Tab): el valor **queda como se escribió** ($1.500, no se recorta), y el aviso sigue a la vista.
- Tocar "Cerrar caja": aparece "El retiro no puede superar lo contado." debajo del campo, sigue en el paso 4 y **no cierra**.
- Primero, corregir a un monto que siga siendo mayor a lo contado (por ejemplo, $1.200): el error sigue a la vista y "Cerrar caja" no cierra.
- Corregir el monto a lo contado o menos, por ejemplo $500:
  - el error se va solo apenas se corrige, sin tocar el botón;
  - "Quedan en la caja" se recalcula.
- Tocar "Cerrar caja": **cierra** con ese retiro, sin globo del navegador "Valor no válido" sobre el campo.
- Paso 5 de 5: "Turno cerrado en Caja principal", con esperado, contado, diferencia, retirado y "Quedó en la caja $Q". La barra del POS ya dice "Sin turno", pero el diálogo sigue mostrando el resumen. "Listo".
- Abrir caja de nuevo: dice "En el cierre anterior quedaron $Q".
- No hay botón de imprimir ticket ni aviso de mail: llegan con las etapas 12 y 15.

**6. Anular (empleados A y B).**
- Con A y el turno nuevo, cargar un egreso de $300. Panel → "Anular" en ese egreso: pide motivo. Sin motivo no deja; con "Lo cargué mal", "Anular".
  - El movimiento queda **tachado**, con "Anulado" y "Anulado: Lo cargué mal", y sin botón "Anular".
- **Sin "Movimientos de caja" (B):**
  - entrar con B, que tiene "Operar caja" pero no "Movimientos de caja", y abrir caja;
  - en el panel **no** aparecen "Ingreso", "Egreso" ni "Anular", y en el paso 1 del cierre tampoco.
  - Hoy no hay forma, desde la pantalla, de que otro le cargue un movimiento al turno de B, y probar "llamar a la acción a mano" no es un paso de QA. Ese caso lo cubren el dbtest y el test de servicio: `FORBIDDEN`, sin escribir nada. Alcanza con verificar que no hay botón.
- **Permiso sacado con el diálogo abierto (hallazgo nuevo 1 de la revisión 2):**
  - con A, abrir "Registrar movimiento" y completarlo sin registrar;
  - como dueño, sacarle "Movimientos de caja" a A;
  - registrar: hoy sale un toast de error ("tienda no encontrada" o similar) y el diálogo **no** recarga. Anotá el texto exacto que aparece.
  - Devolverle el permiso.

**7. Anular en dos pestañas (empleado A).**
- Abrir el POS de A en dos pestañas, cargar un egreso de $50 y, en las dos, abrir el panel (en la segunda, "Actualizar" si no aparece).
- Pestaña 1: anularlo.
- Pestaña 2, sin recargar: "Anular" en el mismo, con motivo. Sale el error de "ya anulado", el diálogo se cierra y la lista lo muestra tachado.

**8. Dueño y supervisor con cierre ciego.**
- **Dueño:**
  - abrir caja en una caja libre y tocar el badge: el panel **sí** muestra "Efectivo esperado", "Ingresos" y "Egresos";
  - "Cerrar caja" → paso 2: "Debería haber $… en efectivo." desde el principio, y "Diferencia: …" mientras escribe;
  - cada medio muestra "Esperado: …", y el MP verificado, "verificado por MP: $…";
  - el botón dice "Siguiente", no "Ver diferencia".
  - Cerrar. En la consulta SQL, ese turno **no** tiene `expected_revealed_at`: nunca reveló.
- **Supervisor:** darle "Supervisar cajas" a A (o a otro empleado con turno). En su propio turno ve el esperado en vivo, igual que el dueño. Después, sacárselo.

**9. El checkout ante "Obligatorio" (arreglo de la etapa 9).**
- **Recarga con un turno ya abierto en otra pestaña:**
  1. Pasar la tienda a **Obligatorio**. Con A sin turno, pestaña 1: el POS bloqueado. Para tener un carrito cargado, pedir al dueño que pase a Opcional, F5, agregar un producto y volver a Obligatorio sin recargar.
  2. En la pestaña 2, abrir caja con A.
  3. Pestaña 1: "Cobrar" y confirmar en efectivo. Sale el toast "Abrí tu caja antes de vender.", pero el cobro **queda abierto**, sin el diálogo de abrir caja, y la barra pasa a mostrar el turno.
  4. Confirmar de nuevo: la venta sale y queda en el turno.
- **Recarga fallida:** repetir el paso 1 sin abrir caja. Antes de confirmar, F12 → Network → **Offline** solo durante la recarga.
  - Difícil de reproducir a mano: si la venta se encola offline, es lo esperado por la cola. Si no se puede forzar, saltearlo.
  - Lo esperado: el cobro se cierra y, si A tiene "Operar caja", se abre el diálogo de abrir caja; nunca el toast "no tenés permiso".
- **Sigue bloqueado:** sin abrir caja en otra pestaña, confirmar. El cobro se cierra y se abre el diálogo de abrir caja (con "Operar caja"), o aparece "no tenés permiso" (sin "Operar caja").
- Volver a **Opcional**.

**10. Turno cerrado por otro mientras el cierre está abierto (hallazgo nuevo 2 de la revisión 2).**
- Con A con turno, abrir "Cerrar caja" y quedarse en el paso 1.
- Desde otra pestaña de A, cerrar ese mismo turno hasta el paso 5.
- En la primera pestaña, cargar un egreso desde el paso 1: el diálogo de movimiento da error y se cierra, y el cierre queda con el título y el pie, **sin cuerpo**.
- "Sí, contar la caja" → "Ver diferencia": da error y el cierre se cierra. Anotá si te molesta ese estado intermedio.

**11. Pantalla completa y celular (con turno, cierre ciego).**
- **Pantalla completa del POS:**
  - tocar el badge: el panel se abre **por encima** del POS;
  - "Cerrar caja" y sus 5 pasos se ven encima de todo;
  - desde el paso 1, "Egreso": el diálogo de movimiento queda **encima** del cierre;
  - desde el panel, "Anular" sobre un movimiento: su diálogo queda encima del panel;
  - salir de pantalla completa con el cierre abierto: no se pierde el paso.
- **Celular** (o F12 → modo dispositivo, iPhone 12):
  - el badge está en el encabezado del POS y abre el panel;
  - "Cerrar caja" se abre como hoja desde abajo, y se avanza por los 5 pasos con el teclado numérico;
  - desde el paso 1, "Egreso" abre otra hoja **encima**, y al cerrarla vuelve al paso 1;
  - "Anular" desde el panel abre su hoja encima del panel;
  - el autocompletado de proveedor se ve debajo del campo, sin taparse con el teclado.
- **Sin conexión:** con turno abierto, F12 → Network → **Offline** y tocar "Registrar" en un movimiento. Sale un error y nada queda guardado ("sin conexión" no está soportado para movimientos ni para el cierre; la cola offline es solo de ventas). Volver a "No throttling" y registrar: entra. Repetir con el modo avión del sistema si es una notebook.

**12. Tienda real (dueño).**
- Elegir otra tienda en el POS: no aparece el badge ni nada de cajas.
- En F12 → Network (Fetch/XHR), al abrir el POS y vender, no hay llamadas de turno, de movimientos ni de cierre.

**Al terminar:**
- cerrar los turnos que quedaron abiertos;
- volver la tienda al modo y la tolerancia que prefieras;
- dejarle a A sus permisos.
