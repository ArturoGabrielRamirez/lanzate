# Etapa 14b — QA manual, vuelta 1

Fecha: 2026-11-13. Hecha en Chrome (dueño) sobre la tienda `test` ("Maxikiosco El Rincón"), con el empleado `arturogabrielramirez` en una ventana privada. Para la prueba se usó la bandera `CASH_REGISTERS_RELEASED = true` solo en la copia local (revertida, no entró a ningún commit) y el modo de cajas en "Opcional" (devuelto a "Sin cajas").

**Resultado: LISTO.** Todo lo que se pudo probar a mano pasó.

## Casos

| Caso | Qué se hizo | Resultado |
|---|---|---|
| A.2 | Borrar "Sucursal De Allá" con un turno abierto | Pasó. Diálogo "Hay turnos de caja abiertos. Cerralos desde el POS." |
| A.3 | Turno cerrado dejando $1.000 en la caja; reabrir el diálogo | Pasó. "Quedó efectivo en las cajas. Retiralo con «Retirar efectivo», en Cajas." Solo botón "Cerrar" |
| A.4 | Retirar los $1.000 con "Retirar efectivo" y reintentar | Pasó. Sin bloqueos; pide el nombre y luego qué hacer con el stock (200 u. transferidas a Sucursal Principal) |
| A.6 | Cajas después de archivar | Pasó. Solo se lista Sucursal Principal |
| A.7 | Aviso "Issue" de Radix en el diálogo | Pasó. Ya no aparece (título sr-only del paso de carga) |
| D.1 | Sacar al empleado con turno abierto | Pasó. "Empleado removido exitosamente."; la Caja principal pasó de EN USO a LIBRE |

## Segunda ronda (2026-11-14)

Con una tienda descartable ("QA Cajas (borrar)", cuenta `arturo.gabriel.ramirez`, que tenía cupo libre) y después con `test` (cuenta dueña) y el empleado en una ventana privada.

| Caso | Qué se hizo | Resultado |
|---|---|---|
| B.1 | Cerrar la tienda con un turno abierto | Pasó. "Esta tienda tiene turnos de caja abiertos. Cerralos desde el POS antes de cerrar la tienda." |
| B.2 | Cerrar el turno dejando $500 en la caja y cerrar la tienda | Pasó. "Tienda cerrada exitosamente". Cerrar la tienda solo bloquea por turno abierto, no por efectivo que quedó. La tienda cerrada no ocupa cupo del plan |
| 14a-1 | Quitar "Operar caja" al empleado con turno abierto | Pasó. El turno se cerró solo y la Caja principal quedó LIBRE con $1.000,00 |
| 14a-2 | Renunciar al equipo con turno abierto | Pasó. El turno se cerró solo, la caja quedó LIBRE y la renuncia no se bloqueó. Hizo falta prestar "Gestionar empleados" para ver la pantalla |
| 14a-3 | Sacar a un empleado sin turno | Pasó. Sin cierre automático ni cambios en la caja |

## No probado a mano

- Bloqueo vencido (`busy`) y cierre automático de abandonadas (C/E): no se reproducen a mano. Cubiertos por `lock-timeout-real-error.dbtest.ts` y los tests unitarios.
- No se miró en la base si el efectivo que quedó al cerrar la tienda (B.2) se registró en algún lado.

## Observaciones

- Al tipear sin que el diálogo estuviera abierto, las letras cayeron en los atajos globales de la app (cambio de página). Es el riesgo ya anotado en la memoria de atajos; no es un bug de la 14b.
- La tabla de Cajas tardó un instante en refrescar el efectivo después del retiro; se ve bien al recargar.
