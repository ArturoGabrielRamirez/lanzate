# Cajas (apertura, cierre y arqueo): requisitos

Estado: **requisitos de producto cerrados** (2026-11-10). Falta el diseño técnico (modelo de datos, plan por etapas y tareas). Responsable: Horacio. Ítem de la hoja de ruta: R-16 / D2
(`agent-os/audits/launch-roadmap-2026-11.md`).

Convención:
- ✅ **Decidido**: lo respondió Horacio.
- 💡 **Propuesta**: sugerencia de Claude, a confirmar.
- ❓ **Abierto**: falta una respuesta (ver la sección 13).

Vocabulario:
- **Caja**: el cajón físico con nombre, dentro de una sucursal ("Caja principal", "Mostrador 2").
- **Turno**: desde que una persona abre una caja hasta que la cierra.
- **Movimiento**: entrada o salida de efectivo que no es una venta ni un reembolso.

---

## 1. Estado del código antes de empezar (verificado el 2026-11-10)

| Tema | Qué hay hoy | Archivo |
|---|---|---|
| Cajas | No existe ningún modelo de caja, turno ni movimiento | `prisma/schema.prisma` |
| Quién vendió | `Order.createdByUserId`, `Order.branchId`, `Order.channel`, `Order.posDeviceId` | `prisma/schema.prisma` (Order) |
| Pagos | Un `OrderPayment` por cobro, con `method`, `customKey`, `amount`, `paidAt` y `status`. En efectivo, `amount` es lo cobrado y `metadata` guarda `{ tendered, change }` | `features/sales/utils/validate-pos-payments.ts` |
| QR de MP en el POS | Puede quedar `PENDING` y pasar a `CAPTURED` después, por webhook o por la conciliación | `features/sales/services/apply-mp-payment-to-order.service.ts` |
| Tarjeta | `CARD` es un método **manual** (posnet propio del comercio); Lanzate no procesa tarjetas | `features/sales/constants/payment-methods.ts` |
| Fiado | Apagado en todo el sistema (`ACCOUNT_PAYMENT_AVAILABLE = false`, M15). No se toca | `features/sales/constants/payment-methods.ts` |
| Reembolsos | **MP**: devolución real por la API (`features/marketplace/services/process-mp-refund.service.ts`). **Local**: `create-order-refund.service.ts`, que no guarda el medio (M20). "Devolver la seña" al cancelar también es local (`cancel-order.service.ts`) | — |
| Registrar un pago fuera del POS | Diálogo "Registrar pago" en el detalle de la orden | `features/sales/components/order-detail/add-payment-dialog.tsx` |
| Cambios posteriores | Cambiar el método o anular un pago de una venta vieja ya es posible | `agent-os/audits/pos-point-13-later-payments.md` |
| Sin conexión | Las ventas guardan la hora del dispositivo y se suben hasta 72 h después | `agent-os/audits/pos-point-8-offline-sales.md` |
| Sucursal en el POS | Elige la principal cada vez (R-12). Los empleados no se asignan a sucursales | `features/sales/components/pos-branch-selector.tsx` |
| Zona horaria | `DEFAULT_TIME_ZONE = 'America/Argentina/Buenos_Aires'` y utilidades de inicio y fin de día | `features/global/constants/time-zone.constants.ts`, `features/global/utils/time-zone.ts` |
| Costo | `OrderItem.costSnapshot` y `costSnapshotIsEstimate` | `prisma/schema.prisma` (OrderItem) |
| Límites por plan | `ACCOUNT_LIMITS` | `features/subscriptions/config/accountLimits.constants.ts` |
| Proveedores | La ruta `operations/suppliers` es un "Próximamente" (`StoreComingSoon`). No hay modelo de proveedor | `app/[locale]/(private)/stores/[subdomain]/operations/suppliers/page.tsx` |
| Nombre ocupado | `Invoice` es la factura de la suscripción a Lanzate | `prisma/schema.prisma` |

**Datos anteriores:** ✅ va a haber una limpieza total de la base, así que no hace falta migrar ni contemplar ventas viejas.

---

## 2. Modo de cajas por tienda

- ✅ Usar cajas tiene que ser **opcional**. Ejemplo: alguien que vende macramé desde la ventana de su casa no tiene caja y solo quiere registrar la venta.
- 💡 Un ajuste por tienda con tres modos:
  - **Sin cajas**: el POS funciona como hoy y no se ve nada de cajas. Los pagos figuran "sin caja" en el balance.
  - **Opcional**: se puede abrir turno; si no hay uno abierto, el POS avisa pero deja vender.
  - **Obligatorio**: sin turno abierto, el POS no deja vender, salvo al dueño (ver P6).
- ✅ Una tienda nueva arranca en "Sin cajas" (R1).

## 3. Cajas y turnos

- ✅ Hay cajas con nombre dentro de cada sucursal. Cada apertura es el turno de una persona.
- ✅ Cada sucursal arranca con una **"Caja principal" creada sola**. Las demás las crea el dueño o quien tenga el permiso para configurar cajas.
- ✅ Una sucursal puede tener varios turnos abiertos a la vez, uno por caja.
- ✅ Una persona no puede tener dos turnos abiertos.
- ✅ El turno no está atado al dispositivo: se ve igual desde cualquiera. Solo está atado a la persona.
- ✅ No hay horario ni cierre automático. Si nadie cierra, el turno queda abierto.
- ✅ El POS queda fijo en la sucursal del turno **de cada persona**. Cada empleado ve solo su turno y su sucursal, nunca los de otro. Para vender en otra sucursal, primero cierra su turno.
- 💡 Sin turno abierto (en los modos "Sin cajas" u "Opcional"), el POS deja elegir la sucursal como hoy y recuerda la última por persona (R-12).
- 💡 Al abrir un turno se elige la sucursal y la caja. Solo se ofrecen las cajas libres de esa sucursal.

### Estados de una caja
- 💡 Una caja está **libre** o **en uso**, con un turno abierto.
- ✅ Una caja libre recuerda el efectivo que quedó adentro en el último cierre (un solo estado, sin un "en espera" aparte).
- ✅ **Pase de caja**: cualquiera con permiso puede tomar una caja libre. Al abrir, cuenta. Si su conteo no coincide con lo que dejó el anterior, queda una **diferencia en el pase**, visible para los dos y para el dueño.
- ✅ **No se reabre un turno cerrado.** Cada turno de la tarde es nuevo, aunque sea de la misma caja.

## 4. Apertura

- ✅ Se muestra "En el cierre anterior quedaron $X" y se pide contar.
- ✅ Si el conteo no coincide, queda una **diferencia de apertura** con motivo obligatorio y aviso al dueño.
- ✅ La ayuda para contar por billetes es opcional y va **después de la v1**.

## 5. Qué entra en cada turno

✅ **Regla:** un pago es del turno de la persona que lo registró en el mostrador. Lo que llega solo por webhook no es de ninguna caja.

| Caso | Dónde va |
|---|---|
| Venta del POS (cualquier método) | ✅ Al turno de quien vende |
| Pedido online cobrado en el mostrador, o contra entrega cuando el repartidor trae la plata | ✅ Al turno de quien registra el pago con "Registrar pago" en el detalle de la orden |
| Cobro posterior (seña, reserva, "pagar después") | ✅ Al turno abierto en el momento del cobro |
| QR o transferencia de MP cobrada en el POS | ✅ Al turno, como "verificado por MP", sin conteo manual |
| Pago online de MP (checkout, futuro link de pago) | ✅ A ninguna caja: "Cobros online" de la sucursal del pedido |
| Venta sin conexión | 💡 Al turno que estaba abierto **en ese dispositivo** cuando se vendió (la cola guarda el id del turno) |

- ✅ **Pago en efectivo fuera del POS sin turno abierto**:
  - un empleado no puede registrarlo; tiene que abrir un turno;
  - los demás métodos pueden quedar "sin caja";
  - el dueño puede todo (su efectivo sin turno queda "sin caja").
- ✅ El arqueo cubre todos los métodos. El **efectivo se cuenta siempre**; los demás se declaran opcionalmente (por ejemplo, tarjeta contra el cierre del posnet propio).

## 6. Reembolsos

- ✅ Un reembolso **local** siempre ofrece **las dos opciones** y quien reembolsa elige en ese momento:
  - **Efectivo de la caja**: sale del turno abierto de quien reembolsa. Si no tiene turno, la opción aparece deshabilitada con la explicación.
  - **Transferencia u otro medio fuera de la caja**: no toca el efectivo y figura en el balance como devolución.
- ✅ Lo mismo aplica a "devolver la seña" al cancelar un pedido.
- ✅ Un reembolso por **Mercado Pago** nunca toca la caja.
- ✅ Si el reembolso en efectivo supera el efectivo esperado del turno, avisa pero no bloquea (R4).

## 7. Turnos cerrados y ajustes posteriores

✅ **Un turno cerrado nunca se reescribe.** Su arqueo (esperado, contado, diferencia) queda congelado tal como se cerró. Todo lo que cambie después se guarda como **ajuste posterior** de ese turno, con quién, cuándo, por qué y el monto por método, y le avisa al dueño.

El turno muestra tres números: **diferencia al cierre**, **ajustes posteriores** y **diferencia explicada**.

Ejemplo, corregido en P7: al cierre **sobraban** $20.000; al día siguiente aparece una venta sin conexión de $20.000 en efectivo. La diferencia explicada queda en $0, y la diferencia original sigue visible.

Lo que genera un ajuste posterior, revisado contra el código:

| Hecho | Ajuste |
|---|---|
| Cambiar el método de un pago de un turno cerrado (solo dueño o supervisor) | −monto en el método viejo y +monto en el nuevo |
| Anular un pago de un turno cerrado (solo dueño o supervisor) | −monto en su método |
| Una venta sin conexión de ese turno que llega después del cierre | +monto por método |
| Un contracargo o una devolución desde MP de un pago de ese turno | −monto en MP (informativo) |

Lo que **no** es un ajuste posterior:

| Hecho | Qué es |
|---|---|
| Reembolso, o devolución de seña, de una venta vieja | La plata sale hoy, del turno actual (sección 6) |
| Cancelar "la tienda se queda con la seña" | No mueve plata |
| Corregir el conteo de un turno cerrado (solo dueño o supervisor) | Una **corrección**: queda el valor original junto al corregido, con motivo |

- 💡 Mientras un turno está **abierto**, solo su dueño o un supervisor puede cambiar o anular sus pagos (R6).

## 8. Movimientos de efectivo

- ✅ Son entradas o salidas de efectivo que **no son ventas ni reembolsos** (esas se registran solas).
- ✅ Llevan categoría (lista fija, con "Otro") y motivo obligatorio. No necesitan aprobación, solo el permiso.
- 💡 Categorías:

  | Tipo | Categorías |
  |---|---|
  | Egresos | Pago a proveedor, Gastos del local, Adelanto de sueldo, Retiro del dueño, Retiro de cierre, Otro |
  | Ingresos | Ingreso de cambio, Aporte del dueño, Devolución de proveedor, Otro |

- 💡 "Pago a proveedor" y "Devolución de proveedor" piden el nombre del proveedor como texto libre, con autocompletado de los ya usados. Cuando exista la función de proveedores, ese texto pasa a ser un vínculo.

### Pagos a proveedor con plata asignada (✅ idea de Horacio, 💡 diseño)
Ejemplo: el dueño deja $90.000 para Arcor, y Arcor viene en otro turno y cobra $92.000 u $80.000.

- **Asignar.** El dueño o un supervisor crea un **pago pendiente a proveedor** (proveedor, monto asignado, nota) **en una caja**. Si la plata entra en ese momento, se registra además un ingreso "Aporte del dueño". La plata queda dentro de la caja: se cuenta junto con el resto, y la pantalla muestra "de los $X en caja, $90.000 están reservados para Arcor".
- **Resolver.** Cualquier turno de esa caja ve los pagos pendientes y puede marcar "Pagado" con el **monto real**. Eso crea el egreso en su turno, vinculado al pago pendiente. Si el monto real es distinto del asignado, queda marcado ("pagado $2.000 más" o "sobraron $10.000 en la caja") y avisa al dueño.
- **Sin plata asignada.** El cajero registra directamente un egreso "Pago a proveedor".
- **El proveedor no vino.** El pago queda pendiente y pasa de turno en turno. El dueño puede cancelarlo; si se lleva la plata, eso es un "Retiro del dueño".
- **Al cerrar.** Antes de pedir el conteo, el cierre pregunta "¿Registraste todos los pagos y gastos de este turno?" y deja agregarlos. Con cierre ciego, los movimientos cargados **después** de ver la diferencia quedan marcados como "registrado al cierre", para que el dueño los revise.

## 9. Cierre

- ✅ Al cerrar se cuenta el efectivo, se registra el retiro (egreso "Retiro de cierre") y lo que queda en caja, que pasa al próximo turno.
- ✅ **Cierre ciego**, configurable por tienda: quien cierra cuenta sin ver el esperado.
- ✅ **Tolerancia**, configurable por tienda. Es el monto de diferencia que se acepta sin pedir motivo ni avisar. Con tolerancia $500, una diferencia de $300 pasa sola y una de $800 pide motivo y avisa. Si el ajuste es $0, cualquier diferencia que no sea exacta pide motivo. Una caja que cuadra exacta nunca pide nada.
- ✅ Pueden cerrar un turno quien lo abrió, el dueño o un supervisor. Si cierra otra persona, cuenta ella.
- ✅ El comprobante sale en **ticket y por mail**, al dueño y a los supervisores de cajas.

## 10. Bajas y bloqueos

- ✅ **Desactivar a un empleado** cierra su turno abierto en la misma acción (sin webhooks).
  - 💡 Queda como "cerrado al desactivar, sin conteo". El esperado se calcula igual, y el próximo turno de esa caja cuenta al abrir; la diferencia de apertura muestra cualquier faltante.
  - ✅ Su POS sigue en pantalla hasta que la siguiente acción falla; al recargar, ya no tiene acceso.
- ✅ **No se puede archivar una sucursal ni cerrar la tienda con turnos abiertos.** Primero se cierran los turnos.
- ✅ **Sin conexión**: se puede abrir y cerrar turnos. Si dos aperturas chocan (la misma caja, o la misma persona con dos turnos), el servidor acepta la primera que llega y la otra queda como aviso para el dueño.

## 11. Permisos

| Permiso | Qué permite | Empleado nuevo |
|---|---|---|
| Operar caja | Abrir, cerrar y pasar el turno propio, y vender en él | ✅ prendido |
| Movimientos de caja | Registrar ingresos y egresos de efectivo (sección 8) y resolver pagos pendientes a proveedor | ✅ prendido (R2) |
| Supervisar cajas | Ver todos los turnos, cerrar ajenos, corregir conteos, cambiar o anular pagos de turnos cerrados, asignar pagos a proveedor | ✅ apagado |
| Configurar cajas | Crear, renombrar y archivar cajas; modo, tolerancia y cierre ciego | ✅ se suma a "Gestionar sucursales" |
| Ver el balance | La ruta de balance general | ✅ se suma a "Ver reportes" |

- ✅ Los empleados no se asignan a sucursales.
- ✅ El historial de turnos solo lo ven el dueño y quien supervisa cajas. Un cajero ve su turno actual y, al cerrarlo, su comprobante.

## 12. Balance general, avisos y planes

- ✅ El balance es una ruta nueva, con acceso desde Analíticas.
- ✅ Muestra:
  - lo cobrado por método;
  - los movimientos;
  - las diferencias por día, sucursal, caja y cajero;
  - los cobros online.
- ✅ Tiene chips para ver el flujo de caja o el resultado (con o sin costos y gastos).
- ✅ Se exporta a CSV.
- ✅ Cada pago cuenta en su día (zona de Argentina) y las diferencias, en el día del cierre.
- ✅ Avisos al dueño:
  - diferencia mayor a la tolerancia;
  - ajuste posterior;
  - egreso grande;
  - turno abierto hace más de 24 h.
- 💡 Avisos que se suman:
  - diferencia de apertura o del pase;
  - turno cerrado al desactivar a un empleado;
  - corrección de un conteo;
  - pago a proveedor con un monto distinto del asignado;
  - movimientos registrados después de ver la diferencia en un cierre ciego;
  - choque de aperturas sin conexión.
- ✅ Cajas por sucursal según el plan: **FREE 1, PRO 5, ENTERPRISE 20**. Todas las funciones están en todos los planes.
  - 💡 Si la tienda baja de plan, se bloquean las cajas más nuevas que sobran; el historial queda.

## 13. Decisiones de la ronda 3 (2026-11-10)

Estas decisiones reemplazan cualquier 💡 o ❓ anterior sobre el mismo tema.

- ✅ **R1.** Una tienda nueva arranca en el modo **"Sin cajas"**.
- ✅ **R2.** "Movimientos de caja" viene **prendido** para un empleado nuevo.
- ✅ **R3.** Se confirma el diseño de pagos a proveedor con plata asignada (sección 8).
- ✅ **R4.** Un reembolso en efectivo mayor al efectivo esperado del turno **avisa**, pero no bloquea.
- ✅ **R5.** El dueño puede **todo**: también en el modo "Obligatorio" vende sin turno, y lo suyo queda "sin caja".
- ✅ **R6.** Los pagos de un turno abierto solo los cambia o anula su propio cajero o un supervisor (el dueño siempre).
- ✅ **R7.** La v1 incluye **gastos fuera de caja**, por ejemplo el alquiler pagado por transferencia de la cuenta del negocio, para el balance "resultado".
- ✅ **R8.** El umbral de "egreso grande" lo **configura cada tienda**.
- ✅ **R9.** Por defecto, tolerancia **$0** y cierre ciego **prendido**.
- ✅ Se incluyen en la v1 el QR de MP confirmado tarde y el contracargo como ajustes posteriores (sección 7).

### 13.1 Decisiones de la ronda 4 (huecos del barrido final)

**Cierre ciego**
- ✅ **S1.** Con el cierre ciego prendido, durante el turno el cajero ve **cuántas ventas** hizo y cada venta por separado (para reimprimir el ticket), pero **no los montos acumulados**. El cajón de "últimas órdenes" del POS hoy muestra el total del día de todas las sucursales, con la hora del servidor (`features/sales/data/get-last-orders-for-drawer.data.ts`). Hay que adaptarlo.
- ✅ **S2.** El cierre ciego aplica solo al cajero del turno. El dueño y los supervisores, cuando cierran un turno ajeno, ven el esperado.

**Errores de carga**
- ✅ **S3.** Los movimientos no se editan ni se borran:
  - con el turno abierto, el mismo cajero los **anula** con motivo (quedan tachados);
  - con el turno cerrado, solo un supervisor, y cuenta como ajuste posterior.
- ✅ **S4.** Un pago pendiente a proveedor se puede corregir mientras siga pendiente, solo el dueño o un supervisor.

**Gastos fuera de caja**
- ✅ **S5.**
  - Los registran el dueño y quien tenga "Ver el balance", desde la ruta del balance.
  - Usan las mismas categorías que los egresos.
  - La sucursal es **opcional**: puede ser un gasto de toda la tienda.
  - Llevan motivo, descripción y **foto del comprobante**. Para la foto se reutiliza el sistema de media; ya existe el bucket `receipts`.

**Bloqueos**
- ✅ **S6.** No se puede pasar la tienda a "Sin cajas" con turnos abiertos.
- ✅ **S7.** Para archivar una caja, o una sucursal, primero hay que retirar el efectivo y resolver o cancelar los pagos pendientes a proveedor.
- ✅ **S8.** Si a un empleado se le quita "Operar caja" con un turno abierto, ese turno se cierra en la misma acción, sin conteo, igual que al desactivarlo.

**Balance "resultado"**
- ✅ **S9.** Las comisiones de Mercado Pago (la de MP y la de Lanzate) quedan **fuera de la v1**, con una aclaración en pantalla. Se suman después; hoy los pagos no las guardan.
- ✅ **S10.** La fórmula del balance "resultado" es:
  - ventas sin impuestos y descontando reembolsos;
  - − costo de lo vendido (sin lo que volvió al stock);
  - − egresos de caja;
  - − gastos fuera de caja.
  
  Con productos sin costo cargado, avisa "incluye costos estimados".

  💡 "Retiro del dueño" y "Retiro de cierre" mueven plata pero no son gastos: no entran en el resultado. Hay que revisar cada categoría al definirlas.

**Avisos y ticket**
- ✅ **S11.** El aviso de turno abierto hace más de 24 h va en un cron diario que ya exista, y además se muestra cuando el dueño entra a la app. Puede llegar con hasta un día de demora.
- ✅ **S12.** El ticket de cierre lleva:
  - tienda, sucursal y caja;
  - cajero;
  - fecha y hora de apertura y de cierre;
  - efectivo inicial;
  - ventas y cobros por método;
  - reembolsos en efectivo;
  - movimientos por categoría;
  - esperado, contado, diferencia y motivo;
  - retiro y lo que queda en caja;
  - pagos pendientes a proveedor.

**Fuera de la v1**
- Navi no lee ni opera cajas.
- No hay reportes por cajero más allá de los filtros del balance.

## 13.3 Decisiones sobre el plan, revisión 1 (2026-11-10)

Las preguntas P1 a P7 vienen del spec; las Q1 a Q4, de `reviews/plan-review-1.md`.

**Lanzamiento**
- ✅ **P1 (c).** El lanzamiento **no espera a cajas**. Se construye todo el alcance acordado, sin recortes, en orden, con el selector de modo escondido detrás de una bandera. Se enciende cuando el alcance completo esté probado. Hasta entonces, ninguna tienda real puede activar cajas.

**Turnos y cobros**
- ✅ **P2 (a).** Si dos aperturas sin conexión chocan, el turno que perdió queda aparte, marcado "choque sin conexión", con sus ventas y su cierre, y se avisa al dueño.
- ✅ **P3 (b).** Un cobro en efectivo fuera del POS sin turno abierto solo se bloquea en el modo "Obligatorio". En "Opcional" queda "sin caja", como en el POS.
- ✅ **Q4.** Un turno abierto por persona **por tienda**. Un empleado de dos tiendas puede tener uno abierto en cada una.

**Cierre ciego y efectivo**
- ✅ **Q1.** El cierre ciego no aplica al dueño ni a quien tenga "Supervisar cajas", ni siquiera en su propio turno.
- ✅ **Q2.** Hay una acción de supervisor, **"Retirar efectivo"**, que no necesita turno. Sirve para cajas bloqueadas por plan o para tiendas que pasaron a "Sin cajas".
- ✅ **Q3.** Cerrar la tienda **no** exige retirar el efectivo ni resolver los pagos pendientes a proveedor: el efectivo que queda se registra en el historial. Sí exige que no haya turnos abiertos. Archivar una sucursal sigue exigiendo todo (S7).

**Balance y fórmula**
- ✅ **P4 (a).** Restan en el "resultado": "Gastos del local", "Adelanto de sueldo" y "Otro". No restan "Pago a proveedor" (ya está en el costo de lo vendido), los retiros ni los ingresos.
  - ✅ El resultado se muestra **discriminado**: una línea por concepto (ventas, costo de lo vendido, cada categoría de gasto). Los pagos a proveedor y los retiros se muestran aparte, como información, con la aclaración de por qué no restan.
- ✅ **P7.** Diferencia explicada = contado − (esperado + ajustes). El ejemplo de la sección 7 se corrige: una venta sin conexión que llega tarde explica un **sobrante**.

**Permisos**
- ✅ **P5 (a)** (el usuario cambió su respuesta inicial, que era b). El rol de la invitación es solo un preset de permisos: después el dueño los ajusta a mano.
  - "Encargado" arranca con "Supervisar cajas" **prendido**, como el resto de sus permisos.
  - "Empleado" arranca con ese permiso **apagado**.

**QR de Mercado Pago**
- ✅ **P6.** Se **saca** el ajuste "QR de MP confirmado tarde". El POS verifica el QR antes de crear la venta, así que ese caso no puede pasar.
  - No queda tipo reservado ni ningún camino para ese caso.
  - El aviso de pago huérfano que ya existe sigue como está.
  - Esto también cambia la tabla de la sección 7: esa fila deja de aplicar.

## 13.4 Decisiones sobre el plan, revisión 2 (2026-11-10)

Las preguntas vienen de `reviews/plan-review-2.md`.

- ✅ **Últimas órdenes en "Sin cajas":** siguen mostrando **toda la tienda**, como hoy. Se corrige que cuenten "hoy" con el día argentino y que se actualicen solas (R-11). Con un turno abierto, se muestra solo lo del turno.
- ✅ **Aporte con la caja libre:** se permite un **"Aporte del dueño" sin turno**, igual que "Retirar efectivo". Sirve para dejar la plata de un pago a proveedor entre turnos.
- ✅ **Empleado activo que acepta otra invitación:** se **rechaza** la aceptación. Es zona de Arturo: hay que avisarle.
- ✅ **Base de pruebas:** armada el 2026-11-10. Es Supabase en local, sobre Docker, con la base `lanzate_test` en `127.0.0.1:54322` y las 100 migraciones aplicadas. Su configuración y el script `start-test-db.ps1` están en `E:\personal-dev\lanzate-testdb\`. Ver `agent-os/standards/feature-pipeline.md`, sección 5.

## 13.2 Contexto de la hoja de ruta compartida (`agent-os/audits/launch-roadmap-2026-11.md`)

Lo que pesa sobre este trabajo:

**Ítems y fechas**
- **R-16 / D2 / pregunta 2 de la sección 7.** Este documento responde las tres: la caja es por sucursal, con varias cajas físicas, y cada turno es de una persona.
- **Fechas.** La beta del ~30/11 va sin caja. El lanzamiento público del ~14 al 18/12 incluye la caja, con la advertencia "si tarda más de una semana, el lanzamiento se corre". El alcance acordado es mayor que una semana: el plan tiene que decir qué etapas mínimas llegan a esa fecha.
- **R-12 (sucursal al iniciar el POS)** queda resuelta en parte por la sección 3: con turno, la sucursal del turno; sin turno, la última que usó esa persona.
- **R-11 (las últimas órdenes del POS no se actualizan o no cargan).** Toca el mismo cajón que hay que adaptar para el cierre ciego (S1). Conviene resolverlos juntos.
- **R-15 (link de pago de MP).** Los pagos que entren por ese link siguen la regla de la sección 5: llegan por webhook, así que no son de ninguna caja.

**Riesgos de infraestructura**
- **R-02 / riesgo 1.** Hay una sola base para desarrollo, pruebas y producción, así que toda migración tiene que ser aditiva (ver `agent-os/standards/feature-pipeline.md`).
- **R-03.** Los `*.integration.test.ts` siguen corriendo con `bun run test` contra esa base.

**Coordinación con Arturo**
- **Zonas de Arturo** que esta función toca, y que hay que avisarle antes:
  - permisos de empleados y la pantalla de permisos;
  - desactivar empleados;
  - archivar sucursales y cerrar la tienda;
  - analíticas (el acceso al balance);
  - notificaciones;
  - la migración.
- **D2** de la hoja de ruta puede marcarse como resuelta, con un enlace a este documento, cuando Horacio lo decida (el documento es compartido).

## 14. Fuera de la v1

- Ayuda para contar por billetes.
- Facturación fiscal con ARCA: ✅ proyecto aparte. Investigación inicial:
  - **Flujo:** certificado digital → **WSAA** (token y sign válidos por 12 h) → **WSFEv1** (consultar el último número y pedir el CAE) → PDF o ticket con **QR obligatorio**.
  - **Punto de venta:** se da de alta un punto de venta de tipo webservice. Primero se prueba en homologación.
  - **Comprobantes:** monotributo emite factura C; responsable inscripto, A o B. No se anulan: se emite una nota de crédito (los reembolsos). Desde 2025, la factura B lleva el IVA contenido y la leyenda de la Ley 27.743.
  - **Decisiones para entonces:**
    - certificado de cada tienda (guardado cifrado, como los tokens de MP) o delegación del web service al certificado de Lanzate;
    - un punto de venta por sucursal o por caja;
    - qué hacer con las ventas sin conexión (CAEA, o emitir al reconectar);
    - librería (`@afipsdk/afip.js`, a confirmar si pasa por servidores pagos) o SOAP directo.
  - **Nombre:** `Invoice` está ocupado (es la factura de la suscripción).
- Función de proveedores completa (el texto libre de la sección 8 se vincula después).
- Fiado y cuenta corriente.
