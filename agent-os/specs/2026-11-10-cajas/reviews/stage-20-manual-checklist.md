# Etapa 20 — Prueba manual completa de cajas (lista para el encendido)

Junta las pruebas manuales de las etapas 3 a 19 en una sola pasada, ordenada por **modo de la tienda** y por **quién la hace**, no por etapa. Se hace **una vez, antes del PR de encendido**, con Arturo y Horacio.

## Cómo se prepara

- **Dónde:** la tienda de prueba `test` ("Maxikiosco El Rincón", de Arturo). No se prueba en `lo-de-mauri` (tienda real de Horacio en la base compartida).
- **Bandera:** `CASH_REGISTERS_RELEASED = true` solo en la copia local, **sin commitear** (se revierte al terminar). Es lo mismo que hará el PR de encendido.
- **Personas** (cada una en su ventana, o ventana privada):
  - **Dueña** (jiamafox).
  - **Supervisor:** empleado con "Supervisar cajas".
  - **Cajero A y cajero B:** empleados con "Operar caja" y "Movimientos de caja", sin "Supervisar cajas".
  - **Empleado sin permisos de caja.**
- **Datos de partida:** dos cajas en una sucursal (la "Caja principal" y "Mostrador 2" si el plan lo permite; si no, probar con una y anotarlo), tolerancia $0, umbral de egreso $5.000, cierre ciego activo.
- **Cuidado en el navegador:** la app tiene atajos de una letra; mirar dónde está el foco antes de escribir (memoria `feedback_browser_typing_shortcuts`).
- Marcar cada paso: ✅ pasó, ❌ falló (anotar en `HALLAZGOS.md`), ➖ no aplica / se cubre con tests.

## A. Modo "Sin cajas" (el estado en que arranca toda tienda)

| # | Quién | Qué se hace | Resultado esperado | Etapa |
|---|---|---|---|---|
| A1 | Dueña | Entrar a Operaciones → Cajas | Aparece "Cajas" en el menú; modo "Sin cajas" | 6, 20 |
| A2 | Dueña | Abrir el POS y vender en efectivo y con tarjeta | Igual que antes de cajas: sin "Sin turno", sin "Abrir caja", sin llamadas del turno en F12 → Network | 7, 9 |
| A3 | Dueña | Cobrar un "Pagar después"; cambiar el método de un pago; anular el pago de una seña; reembolsar; cancelar con seña | Todo funciona como antes; los pagos no muestran "Sin caja" ni nada de cajas | 7, 8a, 11 |
| A4 | Dueña | Reembolsar por Mercado Pago una venta del POS cobrada con QR (si la tienda tiene MP) | Igual que antes | 8b |
| A5 | Dueña | En el diálogo de invitar y de editar empleado, mirar las casillas de caja | Las tres casillas aparecen (la bandera está prendida) y sus valores por defecto no cambian los permisos de un empleado existente al guardar sin tocar nada | 2 |
| A6 | Dueña | Analíticas → botón "Balance" | Aparece y abre | 17 |

## B. Modo "Opcional"

| # | Quién | Qué se hace | Resultado esperado | Etapa |
|---|---|---|---|---|
| B1 | Dueña | Cajas → pasar a "Opcional", tolerancia $0, cierre ciego prendido | Se guarda; el POS muestra "Sin turno" y "Abrir caja" | 6, 9 |
| B2 | Cajero A | Abrir caja contando lo mismo que quedó | Abre sin pedir motivo. En otra vuelta, contar otro monto: pide motivo | 9 |
| B3 | Cajero A | Con turno abierto, intentar cambiar de sucursal | El selector está fijo y explica por qué | 9 |
| B4 | Cajero A | Vender en efectivo y con tarjeta; cortar la red (F12 → Network → Offline), vender, volver | La venta sube y queda en el turno | 9, 19 |
| B5 | Cajero A | Cargar un egreso "Gastos del local" $1.000 y un ingreso "Ingreso de cambio" $5.000 | Aparecen en los movimientos; el esperado cambia | 10 |
| B6 | Cajero A | Cerrar caja: contar $100 de menos con tolerancia $0 | Primero pregunta por pagos y gastos; contar sin ver el esperado; pide motivo por la diferencia. Contar exacto: no pide nada | 10 |
| B7 | Cajero A | Después de ver la diferencia, volver y cargar un egreso | Queda marcado "registrado al cierre" | 10 |
| B8 | Cajero A | Retirar una parte y confirmar | Muestra lo que queda en caja; al abrir de nuevo dice "En el cierre anterior quedaron $X" | 10 |
| B9 | Cajero A | Anular un movimiento con el turno abierto | Queda tachado con "ANULADO" y el motivo | 10 |
| B10 | Cajero B | Mirar un pago del turno abierto de A | No ve "Cambiar método" ni "Anular". El supervisor sí | 11 |
| B11 | Cajero A | Reembolsar $500 "Efectivo de la caja"; cerrar el turno | El esperado bajó $500 | 11 |
| B12 | Cajero sin turno | Reembolsar | La opción de caja está deshabilitada con la explicación; "Fuera de la caja" funciona. Dueña sin turno: "Queda sin caja" | 11 |
| B13 | Cajero A | Reembolsar más que el efectivo esperado | Aparece el aviso pero deja confirmar | 11 |
| B14 | Dueña | Cancelar un pedido con seña y devolverla desde la caja | Sale de la caja del turno | 11 |
| B15 | Dueña | Cobrar en efectivo un pedido online sin turno | Deja; el pago figura "Sin caja" | 11 |
| B16 | Dueña | Vender con dos cajeros en dos cajas | Cada uno ve solo sus ventas en "últimas órdenes"; sin turno y con dos sucursales, el cajón muestra las dos | 12 |
| B17 | Cajero A | Vender y mirar el widget de últimas órdenes | Aparece sin recargar la página | 12 |
| B18 | Cajero A | Cerrar el turno e imprimir el ticket | Revisar cada dato (S12): esperado, contado, retiro, quedó, pendientes de proveedor | 12 |
| B19 | Dueña | Abrir y cerrar un turno propio | Ve el esperado desde el principio | 10 |

## C. Modo "Obligatorio"

| # | Quién | Qué se hace | Resultado esperado | Etapa |
|---|---|---|---|---|
| C1 | Dueña | Cajas → "Obligatorio" | Se guarda | 6 |
| C2 | Cajero sin turno | Intentar vender | No deja vender | 9 |
| C3 | Dueña sin turno | Intentar vender | Avisa pero vende | 9 |
| C4 | Cajero sin turno | Cobrar un pedido online en efectivo / con tarjeta | Efectivo: no deja; tarjeta: sí | 11 |

## D. Supervisor y permisos

| # | Quién | Qué se hace | Resultado esperado | Etapa |
|---|---|---|---|---|
| D1 | Supervisor | Entrar a Cajas | Ve el menú y la pantalla, sin los botones de configurar | 6 |
| D2 | Supervisor | Cerrar el turno de otro desde Cajas | Ve el esperado y cuenta | 13 |
| D3 | Supervisor | Abrir el detalle de un turno cerrado; corregir el conteo | Ve los tres números; original y corregido | 13 |
| D4 | Supervisor | En un cierre ciego en el que el cajero recontó después de ver el esperado | El detalle muestra el primer conteo | 13 |
| D5 | Cajero sin supervisar | Entrar a la URL del historial | "No encontrado" o "sin acceso" | 13 |
| D6 | Supervisor | Cambiar el método de un pago de un turno cerrado | Pide motivo; el turno muestra el ajuste | 11 |
| D7 | Dueña | Invitar un empleado como Encargado | Las tres casillas prendidas; al cambiar a Empleado se apaga "Supervisar cajas" | 2 |
| D8 | Empleado sin permisos | Entrar a Cajas y a Balance | No aparecen / "no encontrado" | 6, 17 |

## E. Avisos y mails

| # | Quién | Qué se hace | Resultado esperado | Etapa |
|---|---|---|---|---|
| E1 | Cajero A | Cerrar con diferencia mayor a la tolerancia | A la dueña le llega el aviso y el mail | 15 |
| E2 | Cajero A | Cargar un egreso mayor al umbral | Llega el aviso de egreso grande | 15 |
| E3 | Cajero A | Abrir con diferencia | Avisa a la dueña y al cajero anterior | 15 |
| E4 | Supervisor | Cambiar el método de un pago de un turno cerrado | Llega el aviso de ajuste | 15 |
| E5 | Dueña | Turno abierto de un día para el otro (más de 24 h) y una corrida del cron | Llega un solo aviso; aparece la tarjeta en el inicio y en Cajas | 15 |

## F. Pagos a proveedor (ya probada a mano en la etapa 16; repetir los pasos clave)

| # | Quién | Qué se hace | Resultado esperado | Etapa |
|---|---|---|---|---|
| F1 | Dueña | Asignar $90.000 a "Arcor" con "La plata entra ahora" en la caja libre | El efectivo sube $90.000; "$90.000 reservados" | 16 |
| F2 | Cajero A | Abrir esa caja y "Pagar" por $92.000 con "q" y "w" en el motivo | El texto queda completo; aparece el egreso; a la dueña le llega "+$2.000,00" | 16 |
| F3 | Cajero A | Anular ese egreso y pagar por $90.000 | El pendiente vuelve a la lista; sin aviso | 16 |
| F4 | Dueña | Cerrar el turno con un pendiente vivo; "Retirar efectivo" todo; intentar archivar la caja | El ticket y el mail listan el pendiente; "Archivar" se rechaza por el pendiente | 16 |
| F5 | Dueña | Pasar a "Sin cajas" | "Asignar" no aparece; cancelar sigue funcionando | 16 |

## G. Balance y gastos fuera de caja

| # | Quién | Qué se hace | Resultado esperado | Etapa |
|---|---|---|---|---|
| G1 | Dueña | Analíticas → Balance; filtrar por sucursal y semana | Carga sin errores | 17 |
| G2 | Dueña | Comparar "cobrado en efectivo" con la suma de los turnos de esa semana | Coinciden | 17 |
| G3 | Dueña | "Resultado": una línea por concepto; pagos a proveedor y retiros aparte con su aclaración | Aviso de costos estimados si hay productos sin costo | 17 |
| G4 | Dueña | Exportar CSV y abrirlo | Se abre; los números coinciden | 17 |
| G5 | Dueña | "Nuevo gasto": alquiler $300.000 sin sucursal con foto; después anularlo con motivo | Aparece restando; al anular deja de restar | 18 |

## H. Empleados, sucursales y tienda

| # | Quién | Qué se hace | Resultado esperado | Etapa |
|---|---|---|---|---|
| H1 | Dueña | Quitar del equipo a un empleado con turno abierto en el POS | En el historial su turno figura "cerrado al desactivar, sin conteo"; la caja abre con el monto anterior como esperado | 14a |
| H2 | Dueña | Sacarle "Operar caja" a otro con turno abierto | Igual | 14a |
| H3 | Empleado | Aceptar una invitación estando ya activo | "Ya sos parte del equipo…"; permisos intactos; la invitación deja de figurar pendiente | 14a |
| H4 | Dueña | Archivar una sucursal con efectivo en la caja | Lo impide y dice qué hacer; retirar el efectivo y volver a intentar: archiva | 14b |
| H5 | Dueña | Cerrar una tienda **descartable** con un turno abierto | Lo impide | 14b |

## I. Sin conexión

| # | Quién | Qué se hace | Resultado esperado | Etapa |
|---|---|---|---|---|
| I1 | Cajero A | Sin conexión: abrir caja, vender dos veces, cerrar; volver la conexión | Todo aparece en un turno | 19 |
| I2 | Dos dispositivos | Sin conexión, abrir la misma caja en los dos; volver la conexión | Uno queda normal y el otro como "choque", con aviso | 19 |

## J. Lo que cambia al encender (comprobar al final, ya con la bandera prendida)

| # | Quién | Qué se hace | Resultado esperado |
|---|---|---|---|
| J1 | Dueña de una tienda que **no** estaba en la lista de prueba | Entrar a Cajas | Aparece "Cajas"; la tienda sigue en "Sin cajas" hasta que la cambie |
| J2 | Esa dueña | Abrir el POS | Igual que antes ("Sin cajas") |
| J3 | Esa dueña | Pasarla a "Opcional" y volver a "Sin cajas" | Aparece "Sin turno"; al volver, desaparece |
| J4 | Dueña | Ver los celulares: menú de Cajas y POS en pantalla chica | Nada se corta ni se superpone |

## Antes de encender (limpieza de datos, no es un paso de prueba)

Para cada tienda que salga de la lista de prueba (hoy `lo-de-mauri`):

1. Cerrar todos sus turnos abiertos.
2. "Retirar efectivo" del efectivo de cada caja.
3. Resolver o cancelar los pagos a proveedor pendientes.
4. Dejar el modo en "Sin cajas".

## Resultado

Se completa al hacer la prueba: fecha, quién la hizo, pasos ✅ / ❌, hallazgos enviados a `HALLAZGOS.md`.
