# Etapa 15: tests, vuelta 1

Resultado: LISTO (con una nota: el dbtest quedó escrito y no se ejecutó).

## Tests escritos

Todos en `__tests__/features/cash-registers/`.

| Archivo | Casos |
|---|---|
| `cash-alert-messages.test.ts` (24) | Texto es y en de cada `kind` de `CASH_ALERT_KINDS` (traductor real de next-intl con `es.json`/`en.json`): nombra caja y sucursal, sin llaves sin resolver; los kinds con cajero lo nombran; cajero sin nombre, caja sin nombre; montos con signo; `COUNT_CORRECTED` con y sin conteo previo; variantes `select` de `LATE_ADJUSTMENT` y `SHIFT_AUTO_CLOSED` con su `other`; claves es/en iguales, una por kind más `unknownCashier`, mismos placeholders; `formatNotificationMessage`: kind desconocido y payload sin kind caen al nombre del tipo. |
| `dispatch-cash-alert.test.ts` (35) | Destinatarios (`permission: 'can_supervise_cash_registers'`, sin el actor; actor null no excluye a nadie); `CLOSE_DIFFERENCE` solo si abs(dif) > tolerancia (justo en el borde no, tolerancia 0, error de coma flotante); `OPENING_DIFFERENCE` (dif 0 no avisa ni lee; aviso aparte al cajero anterior salvo que sea el actor, dueño/supervisor, o ya no activo = `null`); `LARGE_EXPENSE` (>= umbral, justo debajo no, umbral null no avisa, ingreso no avisa ni lee, retiro de caja sí, con `shiftId` null); `MOVEMENTS_AFTER_REVEAL` una vez por cierre y solo con conteo > 0; mail del cierre (se manda también sin avisos, un fallo del mail no rechaza); `LATE_ADJUSTMENT`, `SHIFT_AUTO_CLOSED` (sin mail), `COUNT_CORRECTED`; `MOVEMENT_VOIDED` y `REGISTER_CONTRIBUTION` no avisan; contexto null no manda nada; `notifyCashEvent` no tira ni deja rechazo si el dispatch falla, igual registra el log de actividad, y no espera al dispatch. |
| `cash-shift-closed-email.test.tsx` (28) | `buildCashShiftClosedEmailProps` con los datos de S12 (turno, cobros por método con devuelto y "verificado por MP", devoluciones en efectivo, movimientos por categoría con signo, efectivo esperado/contado/diferencia/motivo/retiro/quedó, pagos a proveedor pendientes, cierre sin conteo, "Sin nombre", aviso de diferencia solo pasada la tolerancia); render de `CashShiftClosedEmail`; `listCashAlertEmailRecipientsData` (empleados activos con el permiso en esa tienda, usuarios no anonimizados, sin repetir a nadie, tienda inexistente); `sendCashShiftClosedEmailService` (un mail por destinatario, mismo asunto, leído con `storeId`, turno abierto o sin destinatarios no manda, un mail que falla no corta a los demás ni rechaza). |
| `notify-stale-cash-shifts.test.ts` (10) | Corte = `now - staleAfterMs` (ambos parámetros); un aviso por turno reclamado, a supervisores, con caja/sucursal/cajero; reclamo perdido (otra corrida o turno cerrado) no avisa; sin candidatos; tienda fuera de la bandera se descarta antes de reclamar; un turno que falla (reclamo o contexto) no corta el loop y se registra; contexto null no cuenta; umbral de producción = 24 h. |
| `expire-reservations-stale-alert-route.test.ts` (3) | La ruta pasa `Date.now()` y 24 h; si la alerta tira, mismo cuerpo y status 200; si falla el job de reservas sigue el 500 y no corre la alerta. |
| `stale-shifts-home-card.test.tsx` (7) | Tarjeta del inicio: sin turnos no renderiza; lista caja/sucursal/cajero; link al detalle; "Cerrar turno" abre el cierre de ese turno. Page del inicio: tienda fuera de la bandera no consulta ni muestra turnos; dentro de la bandera consulta con el id y 24 h y se los pasa a la tarjeta; el empleado se redirige antes de consultar. |
| `stale-shift-alert.dbtest.ts` (4, no ejecutado) | Turno más nuevo que el umbral (incluido 1 minuto antes del límite) no avisa y queda sin reclamar; umbral corto con `now` adelantado avisa a dueño y supervisor (no al cajero sin permiso), `stale_alerted_at` = `now` de la primera corrida, y la segunda corrida no suma nada ni cambia el reclamo; dos corridas a la vez (`Promise.allSettled` del servicio real) dan un solo juego de avisos; un turno de una tienda fuera de la bandera nunca se reclama. Sin tocar `opened_at`. Dueño, tiendas y usuarios propios (`stale-alert-*@test.com`), limpieza por dueño en `beforeAll` y `afterAll`, todo filtrado por tienda. |

## Corridas

- Unitarios nuevos, de a uno con `bun test <archivo>` y juntos con `bun run test <6 filtros>`: 6 archivos, 107 pasan, 0 fallan.
- Siguen pasando: `features/notifications/__tests__/fire-notification.test.ts` (3 pasan) y los 7 `lock-order` de cash-registers, uno por uno (5, 15, 43, 19, 31, 6, 47 pasan; 0 fallan). No se corrió `bun run test cash-registers` completo (se cuelga en este equipo).
- `bun run test:db stale-shift-alert`: **escrito, no ejecutado (base de pruebas apagada)**. `127.0.0.1:54322` no responde y `TEST_DATABASE_URL` no está definida. No se corrió contra la base del `.env`. Comando exacto para correrlo, con la base levantada (`E:\personal-dev\lanzate-testdb\start-test-db.ps1`):
  ```bash
  TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db stale-shift-alert
  ```
  Como no se pudo correr, puede necesitar algún ajuste menor la primera vez (por ejemplo, la creación directa del turno de la tienda fuera de la bandera con `prisma.cashShift.create`).
- `bunx tsc --noEmit`: 0 errores en todo el proyecto. `bunx eslint` sobre los 7 archivos de test: sin errores (se aplicó `--fix` de orden de imports solo a archivos de test propios).
- No se tocó código de la app. Se actualizó solo `tasks.md` (estado de la etapa).

## Hallazgos

Ninguno bloqueante. Notas menores, sin acción:

1. **menor** `features/cash-registers/services/dispatch-cash-alert.service.ts` (`SHIFT_OPENED`): el aviso al cajero anterior lleva `storeId` y `storeName` en el payload a mano porque `fireNotificationTo` no los inyecta. Está bien; solo para que Arturo lo sepa si toca `fireNotificationTo`.
2. **menor** El mail y el aviso de `MOVEMENTS_AFTER_REVEAL` dependen de leer el contexto con el `prisma` global después del commit; un cierre que la base no alcanza a leer pierde el aviso y el mail sin reintento. Ya estaba aceptado en la revisión 1 (hallazgos 3 y 4).

## Preguntas para el usuario

Ninguna.

## Prueba manual (en la tienda de prueba, servidor ya levantado)

Preparación única, como dueño (dueño de `lo-de-mauri`, la única tienda dentro de la bandera):
- Tener una sucursal con al menos 2 cajas, y el modo de cajas en OPTIONAL.
- En Cajas, configuración: tolerancia de cierre en 0 (o un valor chico, por ejemplo 10) y un umbral de egreso grande (por ejemplo 5000).
- Tener 3 usuarios: el dueño; un empleado A con "Operar caja" y sin "Supervisar cajas"; un empleado B con "Supervisar cajas" (y si querés "Operar caja"). Abrir una campana de notificaciones por usuario (varias ventanas o navegadores en modo privado).
- Un mail real tuyo en el dueño y en B para ver el comprobante.

1. **Cierre con diferencia (aviso y mail)**
   - Ruta: `/es/stores/<subdomain>/operations/pos` (POS) con el empleado A: abrir turno en Caja 1 contando lo esperado.
   - Hacer una venta en efectivo de $1000.
   - Cerrar el turno contando $200 menos que lo esperado (diferencia -200, mayor a la tolerancia), con motivo.
   - Debe verse: en la campana del dueño y de B (no en la de A, que es quien cerró) un aviso "Cierre con diferencia de -$200,00 en Caja 1 (<sucursal>), turno de <A>. Revisalo en Cajas."; y llega un mail "Cierre de Caja 1 (<sucursal>) en <tienda>" al dueño y a B, con: turno (cajero, apertura, cierre), cobros por método, movimientos, efectivo esperado/contado/diferencia/motivo/retiro/quedó, el cartel de diferencia por encima de la tolerancia y el botón "Ver el turno" que abre el detalle. Revisar que se vea bien en el celular y en el cliente de mail (visual: colores, tablas, botón).
   - Repetir cerrando con diferencia 0: no debe llegar el aviso de diferencia, pero sí el mail (sin el cartel).
   - Probar también como idioma inglés (cambiar el idioma del usuario receptor): el aviso sale en inglés; el mail es siempre en español (por diseño).

2. **Egreso grande**
   - Con A en un turno abierto, cargar un egreso (movimiento) de $6000 (igual o mayor al umbral): aviso "Egreso de $6.000,00 en Caja 1 (...), por encima del umbral de la tienda." al dueño y a B, no a A.
   - Un egreso de $100: no avisa. Un ingreso de cualquier monto: no avisa. En Cajas, "Retirar efectivo" de una caja sin turno por el monto del umbral: avisa (si lo hace el dueño, no se avisa a sí mismo, pero sí a B).
   - Poner el umbral vacío (apagado): un egreso enorme no avisa.

3. **Apertura con diferencia (dueño y cajero anterior)**
   - Cerrar un turno de A dejando en caja una cifra (queda "lo que quedó en el cierre").
   - Con otro empleado C operador (sin permiso de supervisar), abrir la misma caja contando distinto a lo que quedó.
   - Debe verse: aviso "Caja 1 (...) se abrió con una diferencia de ... (turno de <A>)" para el dueño, para B y para A (el cajero anterior, que no es supervisor); C (quien abre) no recibe nada. Si el cajero anterior es el dueño o B, recibe un solo aviso (no dos). Si A ya no es empleado activo (desactivarlo antes de abrir), A no recibe nada.

4. **Ajuste de un turno ya cerrado (como supervisor)**
   - Como B (supervisor), en el detalle de un turno cerrado, cambiar el método de un pago o anular un pago (o corregir el conteo del turno).
   - Debe verse: aviso al dueño (no a B, que lo hizo): "Se cambió el método de un pago de un turno ya cerrado de Caja 1 (...)", o "Se corrigió el conteo del turno de ...: antes $X, ahora $Y".
   - Anular un movimiento de un turno abierto no avisa.

5. **Movimientos cargados después de ver el esperado**
   - Con cierre ciego activado, A abre turno, en el cierre ve el esperado (paso donde se revela) y desde ahí carga un movimiento antes de terminar, o cierra.
   - Debe verse: un solo aviso "En el cierre de Caja 1 (...) hubo movimientos cargados después de ver el esperado (turno de A)" para el dueño y B. Si el movimiento se anula antes del cierre, no avisa.

6. **Turno abierto hace más de 24 h (cron)**
   - Este paso no se puede forzar sin tocar la base de producción, así que no se prueba a mano con atajos. Queda cubierto por `stale-shift-alert.dbtest.ts` (dos corridas, un solo aviso; turno más nuevo que el umbral no avisa; fuera de la bandera no avisa) y se verifica de verdad pasando un día.
   - Para verificarlo: abrir hoy un turno de prueba en Caja 2 y dejarlo abierto de un día para el otro (más de 24 h). Al día siguiente, después de una corrida del cron (cada 10 minutos): llega un aviso "El turno de ... lleva abierto más de 24 horas: cerralo desde Cajas." al dueño y a B, uno solo (aunque pasen más corridas); la tarjeta "Turnos abiertos hace más de 24 h" aparece en el inicio del dueño (`/es/stores/<subdomain>/operations`) y en Cajas (`/es/stores/<subdomain>/operations/cash-registers`). Desde la tarjeta del inicio, "Cerrar turno" abre el cierre de ese turno; al terminar la tarjeta desaparece sin recargar a mano.
   - Visual (ya hoy, sin esperar): con un turno recién abierto la tarjeta NO debe verse en el inicio. Un empleado que entra a `/operations` es redirigido a Sucursales y no ve la tarjeta.

7. **Fuera de la bandera**
   - Con una tienda que no sea `lo-de-mauri`: el inicio no muestra tarjeta ni hace nada nuevo, y no llegan avisos ni mails de cajas.

8. **Sin conexión (modo avión del navegador)**
   - Con el dueño en el inicio y la campana abierta, poner el navegador en modo avión: la campana y el inicio siguen mostrándose sin errores visibles; al volver la conexión se actualizan. Los avisos no dependen de la conexión del cajero (se crean en el servidor al cerrar), así que cerrar un turno ya online y mirar la campana en otro dispositivo es lo que vale probar: varios dispositivos (celular del dueño, PC del cajero) deben ver el aviso sin recargar a mano la segunda vez que se abre la campana.

9. **Que un fallo de aviso o mail no rompa el cierre**
   - Si es posible, con la clave de mail ausente en el entorno local (ya sin `RESEND_API_KEY`) cerrar un turno: el cierre se completa igual, con ticket e impresión; solo falla el mail en el log del servidor (`[sendCashShiftClosedEmailService] Email error`), sin afectar al cajero.
   - Impresión del ticket: cerrar un turno y abrir el ticket para imprimir; debe seguir saliendo como antes (esta etapa no lo cambia).

## Archivos tocados

- `C:\Users\user\code\nextjs\lanzate\__tests__\features\cash-registers\cash-alert-messages.test.ts`
- `C:\Users\user\code\nextjs\lanzate\__tests__\features\cash-registers\dispatch-cash-alert.test.ts`
- `C:\Users\user\code\nextjs\lanzate\__tests__\features\cash-registers\cash-shift-closed-email.test.tsx`
- `C:\Users\user\code\nextjs\lanzate\__tests__\features\cash-registers\notify-stale-cash-shifts.test.ts`
- `C:\Users\user\code\nextjs\lanzate\__tests__\features\cash-registers\expire-reservations-stale-alert-route.test.ts`
- `C:\Users\user\code\nextjs\lanzate\__tests__\features\cash-registers\stale-shifts-home-card.test.tsx`
- `C:\Users\user\code\nextjs\lanzate\__tests__\features\cash-registers\stale-shift-alert.dbtest.ts`
- `C:\Users\user\code\nextjs\lanzate\agent-os\specs\2026-11-10-cajas\tasks.md` (solo el estado de la etapa 15)
- `C:\Users\user\code\nextjs\lanzate\agent-os\specs\2026-11-10-cajas\reviews\stage-15-tests-1.md`
