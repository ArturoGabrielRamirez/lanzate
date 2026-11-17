# Etapa 16 — QA manual, vuelta 1

Fecha: 2026-11-17. Hecha en Chrome sobre la tienda `test` ("Maxikiosco El Rincón"): la dueña (jiamafox) manejada por Claude desde Chrome, y el cajero C (`alt.su-9ou1i9kn@yopmail.com`, empleado con "Operar caja" y "Movimientos de caja", sin "Supervisar cajas") en una ventana privada de Arturo. Para la prueba se usó la bandera `CASH_REGISTERS_RELEASED = true` solo en la copia local (revertida, no entró a ningún commit), modo "Opcional", tolerancia $0, umbral de egreso $5.000 y cierre ciego activo. La tienda quedó al final en "Sin cajas".

**Resultado: LISTO.** Pasaron los 9 pasos y el 8b. Quedan sin probar a mano los casos que los tests ya cubren (ver abajo).

## Casos

| Paso | Qué se hizo | Resultado |
|---|---|---|
| 1 | Dueña, caja libre: asignar $90.000 a Arcor con "La plata entra ahora" | Pasó. "Pago a proveedor asignado"; el efectivo de la caja pasó de $4.000 a $94.000; la fila dice "$90.000,00 reservados"; aparece la tabla "Pagos pendientes a proveedor" con corregir y cancelar, sin "Pagar" (caja libre). En el turno de C el aporte figura en "Movimientos entre turnos" |
| 2 | Corregir a $91.000 y volver a $90.000 | Pasó. "Pago a proveedor corregido" cada vez; los "reservados" acompañan al monto; el efectivo de la caja no se mueve ($94.000). El Historial de la tienda registra asignado y corregido |
| 3 | C abre la caja | Pasó. "En el cierre anterior quedaron $94.000,00" (incluye los $90.000); contar eso no pidió motivo; el panel lista "Arcor · $90.000,00" con "Pagar"; C no ve "Asignar" |
| 4 | C paga por $92.000 con "qw era más la cuenta." en el motivo | Pasó. El diálogo dice "Pagás $2.000,00 más de lo asignado. Se avisa al dueño."; **el motivo quedó completo, sin perder la q ni la w y sin abrirse "Cambiar tienda"** (el hallazgo de los atajos quedó resuelto); aparece el egreso y Arcor sale de la lista. A la dueña le llegó un solo aviso: "Se pagó a Arcor desde Caja principal: +$2.000,00 respecto de lo asignado (se pagaron $92.000,00)". Ningún aviso por egreso grande (P4) |
| 5 | C anula ese egreso y paga de nuevo por $90.000 | Pasó. El egreso queda tachado con "ANULADO" y el motivo; Arcor vuelve a "Pagos pendientes" (P2); el segundo pago queda con el motivo por defecto "Pago a proveedor con plata asignada". No llegó ningún aviso nuevo (ni por anular ni por pagar lo asignado) |
| 6 | Dueña, con el turno de C abierto: asignar $10.000 a Quilmes con "La plata entra ahora" | Pasó. El diálogo dice "Queda como ingreso en el turno abierto"; en el detalle del turno aparece "Aporte del dueño + $10.000,00 · Aporte para pago a proveedor: Quilmes". Con la caja en uso, la tabla ofrece también "Pagar" |
| 7 | Asignar Bimbo $5.000 sin aporte y cancelarlo con motivo | Pasó. "Pago a proveedor cancelado"; deja de figurar y los reservados bajan a $10.000 |
| 8 | C cierra el turno con Quilmes pendiente (contó $14.000) | Pasó. El ticket impreso y el mail del cierre listan "Pagos a proveedores pendientes: Quilmes $10.000,00"; las cifras cierran (esperado $14.000, contado $14.000, retiro $0, quedó $14.000) |
| 8b | Dueña: "Retirar efectivo" todo ($14.000) e intentar archivar la caja | Pasó. Rechazo con "Resolvé o cancelá los pagos pendientes a proveedor de esta caja antes de archivarla." (por el pendiente, no por el efectivo ni por un turno) |
| 9 | Pasar la tienda a "Sin cajas" | Pasó. En la fila de la caja desaparecen aportar, retirar y "Asignar pago a proveedor" (quedan editar y archivar); la tabla de pendientes conserva corregir y cancelar; cancelar a Quilmes funcionó |

## No probado a mano (cubierto por tests)

- Anular el egreso de un pago a proveedor con la caja ya archivada (`SUPPLIER_PAYMENT_REGISTER_ARCHIVED`, P5): `supplier-payment-services.test.ts` y `supplier-payments.dbtest.ts`.
- Las carreras (pagar dos veces a la vez, pagar y cancelar, pagar y anular, asignar y archivar): `supplier-payments.dbtest.ts`, 39/39 contra la base local.
- Pagar con un turno `CONFLICT` y uno `OPEN` en la misma caja: `supplier-payments.dbtest.ts`.
- Visual en el celular, dos dispositivos sobre el mismo pendiente y el modo avión (el turno local no ofrece "Pagar"): no se probaron.

## Hallazgos de esta prueba (todos en `HALLAZGOS.md`)

1. El cartelito "Actualizar" del panel del turno se abre solo al abrir el panel (menor; ya se veía en la etapa 14b, no es de la 16).
2. El Historial de actividad muestra los pagos a proveedor sin montos ni antes y después, solo la caja como identificador (menor).
3. El texto "Se avisa al dueño" del diálogo de pagar promete un aviso que no llega cuando paga el propio dueño (menor, para la pasada de tono de textos; lo anotó el tester).
