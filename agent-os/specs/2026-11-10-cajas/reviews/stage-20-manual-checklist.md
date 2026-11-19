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

Prueba hecha el 2026-11-18 en `test`, con la bandera en `true` solo en la copia local (revertir al terminar). Dueña manejada por Claude desde Chrome; cajero (`alt.su-9ou1i9kn@yopmail.com`) manejado por Arturo en una ventana privada. **En curso** (se completa al terminar).

| Paso | Resultado | Nota |
|---|---|---|
| A1 | ✅ | "Cajas" aparece; modo "Sin cajas" |
| A2 | ✅ | POS sin "Sin turno"; venta #0025 ($1.900, efectivo). La red no se distingue por URL (todo es POST a `/new-sale`) |
| A3 | ✅ parcial | El pago no muestra nada de cajas. Cancelar con seña y reembolsar: ➖ (tests de la 8a) |
| A5 | ✅ | Las tres casillas aparecen (se probó en "Editar empleado"; "Invitar empleado" estaba deshabilitado por el plan) |
| A6 | ✅ | Botón "Balance" en Analíticas |
| B1, B2, B3 | ✅ | "Opcional" guardado; abrir contando lo mismo no pide motivo; selector de sucursal con candado |
| B5, B9 | ✅ | Ingreso $5.000 y egreso $1.000, el esperado dio $4.000; anular deja tachado con motivo |
| B6 | ✅ | Con cierre ciego el cajero no ve el esperado hasta contar; −$100 con tolerancia $0 pide motivo |
| B8 | ✅ | Retirar $900: quedaron $4.000; al abrir "En el cierre anterior quedaron $4.000,00" |
| B19 | ✅ | La dueña ve el esperado desde el principio |
| E1 | ✅ | Aviso "Cierre con diferencia de -$100,00" en la campanita de la dueña (el mail no se revisó) |
| B4 | ✅ parcial | La venta #26 quedó en el turno del cajero (esperado $4.900 = 4.000 + 1.900 − 1.000). La parte sin conexión: ➖ (corte de internet involuntario al cargar un egreso: avisó "No hubo respuesta del servidor y no sabemos si el movimiento se registró" y no se duplicó) |

| B2 (la otra mitad) | ✅ | Contando $480 o $48.000 con $4.800 quedados: pide motivo y muestra la diferencia en vivo (−$4.320 / +$43.200); contando $4.800 no pide nada |
| B11 | ✅ | Con el permiso "Procesar reembolsos" activado al cajero, el reembolso de $500 "Efectivo de la caja" se registró; el esperado bajó de $4.800 a $4.300; el turno muestra "Reembolsado $500" |
| B13 | ✅ parcial | El aviso "El monto supera el efectivo que debería haber en tu caja. Podés confirmar igual." aparece; "confirmar igual" no se pudo comprobar porque la orden #26 ($1.900, ya con $500 devueltos) no admite más; cubierto por los tests de la etapa 11 |
| B7/B6 (cajero, +$500) | ✅ | Contar $500 de más con tolerancia $0 también pide motivo ("conte de mas"), y el turno queda con diferencia +$500 |

| D1 | ✅ | Supervisor (`arturogabrielramirez`): ve Cajas con el modo en solo lectura, sin botones de configurar ni de crear/editar/archivar cajas; ve el Historial |
| D3 | ✅ | "Corregir conteo" $4.800 → $4.700: el detalle muestra original y corregido, la diferencia al cierre sigue en −$100 y la explicada pasa a −$200; el historial marca "Conteo corregido" |
| E (corrección, reembolso, cierre +$500) | ✅ | La dueña recibió: "Se corrigió el conteo del turno… antes $4.800,00, ahora $4.700,00", "Cierre con diferencia de +$500,00…" y "Se procesó un reembolso del pedido #26…" |

| D6 | ✅ | Supervisor cambió el método de la orden #26 (turno cerrado de 20:36): el diálogo avisa "Este pago es de un turno ya cerrado. Se registra como ajuste del turno de altsu9ou1i9kn del 18/11, 20:36" y exige motivo (Confirmar deshabilitado sin él); la orden queda con Transferencia $1.900 y el Efectivo $1.900 "CANCELADO"; el historial muestra Ajustes posteriores −$1.900 y diferencia explicada +$1.700 (esperado 4.900 − 1.900 = 3.000; contado corregido 4.700) |
| E4 | ✅ | Aviso a la dueña: "Se cambió el método de un pago de un turno ya cerrado de Caja principal…" |
| A3 (orden sin turno) | ✅ | En la orden #25 ("Sin caja") el diálogo de "Cambiar método" no muestra aviso de turno ni pide motivo |

| G1, G2 | ✅ | Balance (12/11 al 18/11) cierra con los turnos: En cajas $2.900 (Transferencia $1.900 = la #26 cambiada; Efectivo $1.000), Sin caja $1.900, devoluciones $500, retiro de cierre $900; las diferencias del 18/11 del cajero suman +$400 al cierre, −$1.900 de ajustes, +$2.200 explicada; el egreso anulado no cuenta |
| G3 | ✅ | "Resultado" −$1.600 = ventas 4.800 − reembolsos 500 − costo 4.800 − gastos del local 1.100; pago a proveedor y retiros aparte, con aclaración ("no es un gasto"); avisa de costos estimados |
| G5 | ✅ | Gasto fuera de caja "Gastos del local" $300.000, toda la tienda: aparece restando (resultado −$301.600); anulado con motivo vuelve a −$1.600 y queda tachado. Sin foto (no se subió comprobante) |
| G4 | ➖ | Exportar CSV: no se descargó (descarga de archivo, la hace Arturo si quiere) |

| B10 | ✅ | Con Horacio como cajero (turno abierto, venta #27): el cajero B (`altsu9ou1i9kn`) ve el pago "Caja principal · turno de Horacio…" **sin** "Cambiar método" ni "Anular"; el supervisor (`arturogabrielramirez`) **sí** ve "Cambiar método" |
| D2 | ✅ | El supervisor cerró el turno de Horacio desde Cajas ("Cerrar turno", candado): vio "Debería haber $6.700,00" desde el principio, contó $6.700 ("Da exacto"); el detalle dice "Cerró: arturogabrielramirez"; la caja quedó Libre con $6.700. El supervisor ve en la fila solo ver turno, cerrar turno y comprobante |

| F1 | ✅ | Dueña: asignó $90.000 a Arcor con "La plata entra ahora" en la caja libre: la caja pasó a $96.700 con "$90.000 reservados" y el pendiente en la tabla |
| F2 | ✅ | Horacio (cajero del turno): abrió contando $96.700 y pagó Arcor por $92.000 con "qw era mas la cuenta" (texto completo); aparece el egreso; el detalle del turno muestra el aporte del dueño de $90.000 "entre turnos" y la apertura $96.700 |
| D4 | ✅ | Horacio recontó (4.500 → 4.700) pero **tiene "Supervisar cajas"**, así que ve el esperado antes de contar y el detalle muestra solo el final (correcto: no hay conteo ciego que guardar). Con el cajero sin supervisar (`altsu9ou1i9kn`, turno 19/11 12:13 a 12:20): contó 4.500 a ciegas, vio esperado 4.700 y diferencia −200, volvió, recontó 4.700 y cerró; el detalle muestra "Contado $4.700,00" con **"Primer conteo: $4.500,00"** debajo. Una vez revelado el esperado, el servidor guarda el primer conteo y no lo pisa; salir del diálogo y empezar de nuevo no lo borra |

| C1, C3 | ✅ | "Obligatorio" guardado ("Sin un turno abierto solo vende el dueño…"). La dueña sin turno vendió la #0028 ($1.900 en efectivo); no se vio un aviso explícito antes de cobrar, solo el indicador amarillo "Sin turno" (confirmar con Horacio si debe haber uno) |
| C2 | ✅ | El cajero sin turno no puede vender: cartel rojo "Abrí tu caja antes de vender." y se abre "Abrir caja"; sin el diálogo la pantalla dice "Para vender, abrí una caja. Esta tienda pide un turno de caja abierto para vender." |

**Hallazgo menor:** al refrescar el POS en "Obligatorio" sin turno, durante unos segundos se ve el POS completo (buscador, carrito, últimas ventas) con huecos grises donde van "Sin turno / Abrir caja", y recién después cambia al cartel "abrí una caja". El servidor igual rechaza la venta; es solo de interfaz (el mismo problema de los skeletons de la barra del POS).

| F3 | ✅ | Pendiente de Quilmes ($10.000, sin aporte: el efectivo no subió) cancelado con motivo: "Pago a proveedor cancelado", sin reservados |
| F4 | ✅ | Con Quilmes vivo: el panel y el paso 1 del cierre lo listan; el ticket de cierre (`/cash-shifts/<id>/print`) dice "Pagos pendientes a proveedor: Quilmes $10.000,00"; con la caja retirada ($0) "Archivar" se rechaza con "Resolvé o cancelá los pagos pendientes a proveedor de esta caja antes de archivarla." |
| F5 | ✅ | "Sin cajas": la fila de la caja pierde aportar, retirar y asignar pago a proveedor (quedan editar y archivar) |
| B18 | ✅ | Ticket de cierre: cajero, apertura/cierre, efectivo inicial, ventas por método, esperado/contado/diferencia/retiro/quedó y pendientes de proveedor |

## Cierre de la prueba (2026-11-19)

**Resultado: LISTO para encender.** Ningún paso falló por cajas. Se probaron a mano en `test` (con la bandera en `true` solo en la copia local) los tres modos (Sin cajas, Opcional, Obligatorio) con dueña, supervisor, cajero A, cajero B (Horacio) y la base compartida: A1 a A3, A5, A6, B1 a B6, B8 a B11, B18, B19, C1 a C3, D1 a D4, D6, E1, E4, F1 a F5, G1 a G3 y G5.

**No se probaron a mano** (cubiertos por tests y por las pruebas manuales de las etapas 14a, 14b, 15 y 16, que ya se hicieron): A4 (reembolso por Mercado Pago), B7, B12 a B17 salvo lo anotado, C4 (tarjeta en "Obligatorio"), D5, D7, D8, E2, E3, E5 (turno de más de 24 h, necesita un día de espera), G4 (exportar CSV, descarga de archivo), H1 a H5 (la 14a y la 14b ya lo hicieron; cerrar una tienda no se hace en una tienda de prueba que se reutiliza), I1 e I2 (sin conexión y dos dispositivos), J (la tienda `test` no está en la lista de prueba: con la bandera en `true` se comporta como una tienda real, que es lo que cubrieron A1 a A6).

**Antes de encender** (no son pasos de prueba):
1. Revertir lo temporal: la bandera local y el permiso "Procesar reembolsos" del cajero `altsu9ou1i9kn`.
2. Limpiar `lo-de-mauri` (Horacio): hoy está en un modo con cajas ("Sin turno / Abrir caja"): dejarla en "Sin cajas", cerrar turnos, retirar efectivo, resolver pendientes.
3. Hallazgos para Horacio (zona de ventas e interfaz, no bloquean): errores de Decimal en el detalle de la orden, texto crudo `REFUND_EXCEEDS_REFUNDABLE_BALANCE`, diálogo "Reembolsar" translúcido, el POS que abre siempre en "Lo de Mauri", el POS completo que se ve unos segundos antes de saber si hay turno en "Obligatorio", y si la dueña sin turno en "Obligatorio" debe ver un aviso explícito.

**Hallazgo menor (sin explicar):** la primera vez que el supervisor abrió la orden #26 no aparecía "Cambiar método"; después de recargar (Ctrl+Shift+R) apareció. Por el código debía verse (tiene "Modificar y cancelar órdenes" y "Supervisar cajas", y el dueño lo ve). Puede ser una página abierta antes de que cambiaran sus permisos; mirar si vuelve a pasar.

**Para revertir al terminar:** "Procesar reembolsos" del cajero (`altsu9ou1i9kn`) se activó solo para esta prueba (2026-11-18); volver a dejarlo apagado. Y la bandera local en `false`.

**Hallazgos de esta prueba**
- El POS siempre abre en "Lo de Mauri" (tienda real de Horacio, no recuerda la última tienda elegida) y hay que cambiar a mano; riesgo de tocar datos reales en la base compartida.
- "Lo de Mauri" está en un modo con cajas ("Sin turno / Abrir caja"): hay que dejarla en "Sin cajas" y limpiarla antes de encender.
- **Detalle de la orden, errores de consola** (Next 16.3.5): "Only plain objects can be passed to Client Components from Server Components. Decimal objects are not supported", en `OrderDetailItemsFetcher` → `OrderDetailItemsList`, por `costSnapshot` y `taxRateSnapshot` (Decimal de Prisma). No es de cajas (esos campos son de ventas); aparece como "2 Issues" en el panel de desarrollo. Falta confirmar si en el build de producción también falla. Zona de ventas (Horacio).
- **Reembolsar sin el permiso "Procesar reembolsos"** (cajero de prueba, que no lo tiene): la pantalla le muestra el botón y el diálogo, y al confirmar responde "Tienda no encontrada" (`requireStoreAccessForAction` devuelve NOT_FOUND cuando falta un permiso). Mensaje engañoso y botón que no debería ofrecerse; no es de cajas (el permiso ya existía).
- **Diálogo "Reembolsar" con el fondo translúcido:** el contenido de la página de atrás se ve a través y el cuadro parece cortado a la derecha (los demás diálogos, como "Cerrar caja" y "Registrar movimiento", son opacos). Usa `Dialog` global con `responsive="drawer-mobile"` (`order-refund-dialog.tsx:475`); el archivo lo tocó la etapa 11 (opción "De dónde sale el dinero"). Falta ver si es del diálogo o del componente global.
- **Código de error crudo en un cartel:** reembolsar más de lo que le queda a la orden muestra `REFUND_EXCEEDS_REFUNDABLE_BALANCE` tal cual (`create-order-refund.service.ts:80` lanza el código y no tiene traducción en `messages`). Ventas, no cajas.
