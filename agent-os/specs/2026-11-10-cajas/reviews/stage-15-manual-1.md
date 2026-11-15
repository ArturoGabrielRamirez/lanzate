# Etapa 15 — QA manual, vuelta 1

Fecha: 2026-11-15. Hecha en Chrome sobre la tienda `test` ("Maxikiosco El Rincón"): dueña (jiamafox) manejada por Claude desde Chrome, y los empleados en una ventana privada de Arturo: A = `arturo.gabriel.ramirez` (cajero, después supervisor) y C = `alt.su-9ou1i9kn@yopmail.com` (cajero sin supervisar). Para la prueba se usó la bandera `CASH_REGISTERS_RELEASED = true` solo en la copia local (revertida, no entró a ningún commit). Configuración: modo Opcional, tolerancia $0, umbral de egreso $5.000, cierre ciego activo. El correo de la dueña tiene la clave de mail (`RESEND_API_KEY`) definida.

**Resultado: LISTO**, salvo lo que se verifica con el paso del tiempo (paso 6) y el paso 9, que quedó cubierto por tests.

## Casos

| Paso | Qué se hizo | Resultado |
|---|---|---|
| 1 | A cierra un turno contando $200 menos (esperado $2.000, contado $1.800, motivo) | Pasó. Un solo aviso "Cierre con diferencia de -$200,00…" a la dueña, en la campana de la cuenta y en la de la tienda; a A, que cerró, no. Mail del comprobante recibido (cartel de diferencia, turno, cobros por método, movimientos, efectivo esperado/contado/diferencia/motivo/retiro/quedó, botón "Ver el turno"). El botón abre el detalle del turno para la dueña. Para A (cajero sin supervisar) da "No encontramos esta página", por diseño (regla de la etapa 13) |
| 2 | A carga egreso de $6.000, egreso de $100 e ingreso de $10.000 | Pasó. Solo el de $6.000 avisó ("por encima del umbral de la tienda"), a la dueña; los otros dos no. A no recibe nada. No hay mail por el egreso (el mail es solo del cierre) |
| 3 | A cierra dejando $5.750; C abre contando $5.000 | Pasó. Aviso "Caja principal… se abrió con una diferencia de -$750,00 respecto de lo que quedó en el cierre anterior" a la dueña y al cajero anterior (A, ya supervisor); no a C |
| 4 | A (supervisor) corrige el conteo del turno cerrado de C ($4.000 → $5.000); después la dueña lo corrige a $4.500 | Pasó. Cada corrección avisa a quien no la hizo ("Se corrigió el conteo del turno de … antes $X, ahora $Y"). El historial marca "Conteo corregido", el detalle guarda el original y cada corrección, y la "Diferencia explicada" se recalcula. `lastClosedCash` no se toca (el "Efectivo que quedó" de la caja sigue en $4.000), como dice el spec 4.6 |
| 5 | A abre un turno, carga un ingreso de $50 después de ver el esperado y cierra contando $5.750 | Pasó. Un solo aviso "hubo movimientos cargados después de ver el esperado"; sin "Cierre con diferencia" porque la diferencia fue 0. La variante de anular el movimiento antes de cerrar no se probó a mano: la cubre `dispatch-cash-alert.test.ts` |
| 7 | Con la bandera apagada, `test` queda fuera | Pasó. El inicio carga sin errores, sin tarjeta de turnos viejos y sin "Cajas" en el menú; la pantalla de Cajas responde "No encontramos esta página" |
| 8 | Dueña y cajero en navegadores distintos | Pasó. Los avisos llegan a la dueña al recargar. Las campanas no se actualizan en tiempo real (comportamiento previo, no de esta etapa) |

## No probado a mano

- **Paso 6 (turno abierto más de 24 h, cron):** no se puede forzar sin tocar la base de producción. Cubierto por `stale-shift-alert.dbtest.ts` (4/4 contra la base local: dos corridas, un solo aviso; un turno más nuevo que el umbral no avisa; dos corridas simultáneas; tienda fuera de la bandera). Se verifica de verdad pasando un día.
- **Paso 9 (un fallo del mail no rompe el cierre):** habría que arrancar `bun dev` con una clave de mail inválida; no se tocó el `.env`. Cubierto por `dispatch-cash-alert.test.ts` (un fallo del mail no rechaza) y `cash-shift-closed-email.test.tsx` (un mail que falla no corta a los demás).
- Tarjeta de turnos viejos en el inicio del dueño y en Cajas con un turno de verdad abierto más de 24 h: queda para cuando pase un día.

## Hallazgos de esta prueba (todos en `HALLAZGOS.md`)

1. Atajos de teclado del POS se comen letras del motivo en el diálogo de cierre (importante, etapa 10, de Horacio).
2. `NumberField` global no deja borrar el primer dígito (importante, ajeno a cajas; 23 formularios).
3. Skeletons de la barra de arriba del POS no coinciden con lo que se carga (menor, etapa 9).
4. Registro de cuenta: no se reenvía el mail de confirmación (importante, ajeno a cajas).
5. `/stores/new` da 404 desde el POS de una cuenta sin tiendas (menor, ajeno a cajas; de la prueba anterior).
6. Logo roto del mail en Yopmail: no es un error (Yopmail bloquea imágenes; en Gmail se ve).
7. Texto del aviso de apertura: "(turno de X)" nombra a quien abre ahora, y puede leerse como el cajero anterior (menor; para la pasada de tono).
8. Pasada futura de tono de los mails (anotada en `agent-os/branch-plan.md`, solo Arturo, al final).
