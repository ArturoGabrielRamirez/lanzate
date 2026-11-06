# Guía: que el POS (y la tienda) cobren bien

Fecha: 2026-10-25 · Rama: `refactor/pos-and-promotions`
Contexto completo de los problemas: `agent-os/audits/pos-full-audit.md`.
Pruebas manuales de cada punto terminado: `agent-os/audits/pos-manual-test-plan.md`. **Cada punto que se termine suma ahí sus pruebas.**
Forma de trabajo: **un punto por vez** → lo planificamos en detalle → lo aprobás → se implementa con tests → pasamos al siguiente.

## Decisiones ya tomadas

- **Precio promocional:** se elimina de la UI (en el POS, la tienda y el panel). Los precios especiales se manejan solo con campañas. La DB no se toca por ahora.
- **Precio final:** el más barato entre el precio normal y la mejor campaña vigente. Una campaña nunca puede subir el precio.
- **Impuesto:** se aplica igual en el POS y en la tienda online. Si está activado, se suma al precio.
- **Redondeo:** no existe redondeo de totales. Se saca la opción de la configuración. Lo único que se redondea es el **precio de cada unidad, al centavo**: por ejemplo, un 15% sobre $333,33 da $283,33. Es necesario porque la DB guarda 2 decimales. El total es la suma exacta de esos precios.
- **Si una promo termina antes de que se confirme la venta (con internet):** se bloquea la venta y se muestra un error del estilo "la promo ya terminó". El cajero vuelve a procesarla con los precios nuevos.
- **Si la venta se hizo sin internet:** las campañas se evalúan a la hora en que se hizo la venta, con un tope de antigüedad. Si aun así hay diferencia, la venta se acepta y queda un aviso en el historial de la orden.
- **Envío:** primero la tarifa de la sucursal; si no tiene, la de la tienda. Se aplica igual en ambos canales.
- **Ventas viejas:** se corrige solo el subtotal (`subtotal + descuento`), con una migración de datos. El total y lo cobrado no se tocan.

## Puntos, en orden

1. ✅ **Sacar el precio promocional de la UI.** Formularios de producto y de variante, tarjetas, detalle, inventario, código de barras, búsqueda del POS y ficha de la tienda. Antes, revisar en producción si hay productos con precio promocional cargado.
2. ✅ **Regla única de precio.** Precio normal o la mejor campaña, nunca más caro. Se valida que la variante pertenezca a la tienda. La usan el POS y la tienda online.
3. ✅ **Calculadora única de totales.** Subtotal, descuento, impuesto, envío (sucursal → tienda) y total exacto. Es compartida por la pantalla y el servidor. Se saca la opción de redondeo.
4. ✅ **Servidor del POS.**
   - No acepta montos que vengan de la pantalla.
   - Calcula todo.
   - Bloquea si el precio cambió.
   - Valida los pagos: lo pagado tiene que cubrir el total, y solo el efectivo puede pasarse (es vuelto).
   - Guarda el vuelto aparte.
   - Guarda el impuesto y el envío.
   - Valida el mínimo de compra.
5. ✅ **Pantalla del POS.** Los totales salen del servidor en todos lados: resumen, cobro, confirmación y QR de MP. Aviso cuando la promo terminó. Un ID fijo por cobro para que no se dupliquen ventas.
6. ✅ **Tienda online.** Mismo cálculo que el POS, con el impuesto visible en el checkout y en el monto que se manda a Mercado Pago. Subtotal grabado bien. Validar el mínimo de compra (hoy no se valida en ningún lado de la tienda).
7. ✅ **Ticket y detalle de la orden.** El vuelto se lee del dato guardado y la cuenta tiene que cerrar.
8. ✅ **Ventas sin internet.**
   - Arreglar la cola: hoy las ventas pueden quedar trabadas.
   - Evaluar las campañas a la hora de la venta.
   - Mostrar el aviso en el historial de la orden.
   - Detalle: `agent-os/audits/pos-point-8-offline-sales.md`.
9. ~~**Corregir el subtotal de las ventas viejas.**~~ **Descartado (2026-10-26):** la app todavía no está en producción y las órdenes viejas son de prueba. Las ventas nuevas ya se graban bien (puntos 4 y 6). Si apareciera data real con este formato, el análisis y la SQL están en `agent-os/audits/pos-point-9-legacy-subtotal.md`.
10. ✅ **Campañas por variante.** Que una campaña pueda apuntar a variantes puntuales (un talle, un color) y no solo al producto entero. Tabla nueva `sale_event_variants`. Detalle: `agent-os/audits/pos-point-10-variant-campaigns.md`.
11. ✅ **Stock y lotes iguales en los dos canales.**
    - El POS respeta las reservas de la tienda online.
    - Los lotes se descuentan en un solo lugar, sin importar cómo se cobró la venta.
    - Se saltean los lotes vencidos y se descuenta lo que haya si no alcanzan.
    - Cancelar o devolver repone los lotes.
    - Plan: `agent-os/audits/pos-point-11-stock-batches.md`.
12. ✅ **Unificar la creación de ventas.** POS y tienda online pasan de dos funciones casi iguales a una sola, con las diferencias de cada canal como opciones.
    - Plan: `agent-os/audits/pos-point-12-unified-order-creation.md`.
13. ✅ **Pagos posteriores.**
    - Los empleados con permiso pueden registrar, anular y cambiar pagos (hoy solo el dueño).
    - "Cambiar método" deja de fallar en ventas completadas.
    - El drawer de últimas ventas muestra el pago vigente.
    - Plan: `agent-os/audits/pos-point-13-later-payments.md`.

14. ✅ **Recargos por medio de pago.** En la configuración de cada medio se puede poner un recargo (por ejemplo, "+10% con tarjeta"), pero hoy no se cobra en ningún canal.
    - **Tienda online:** desde el punto 6 deja de mostrarse en el resumen, porque se sumaba al total pero el servidor nunca lo cobraba.
    - **Para hacerlo bien:**
      - la orden guarda el medio elegido en la tienda online;
      - la calculadora suma el recargo;
      - el POS recalcula al cambiar de medio, con varios pagos cada uno con su recargo;
      - el ticket muestra la línea "Recargo".
    - Plan: `agent-os/audits/pos-point-14-payment-surcharges.md`.

## Pendientes sueltos del informe (para no olvidarlos)

- **Fiado / cuenta corriente.** Hoy figura como plata cobrada. Falta un modelo de cliente, el saldo por cliente y poder cobrar la deuda después. Es una feature nueva.
- **Mercado Pago.**
  - Verificar en el servidor que el pago del QR existe, coincide y es de la tienda.
  - Que el QR venza de verdad.
  - Guardar la referencia del pago.
  - Plan: `agent-os/audits/pos-pending-mp-verification.md`.
- **Reservas de la tienda online que nunca vencen.** Un pedido online sin pagar bloquea stock para siempre, también en el POS desde el punto 11. Además, la grilla de la tienda usa el stock crudo y MP permite pagar pedidos cancelados o ya cobrados. Plan: `agent-os/audits/pos-pending-reservation-expiry.md`.
- **Mobile del POS.**
  - "Cobrar" y escanear fijos en pantalla.
  - Botones del carrito más grandes.
  - Que iOS no haga zoom en el monto.
  - Tablets entre 768 y 1023px.
  - Escáner con permiso de cámara negado.
- **Seguridad suelta.**
  - Acciones sin control de acceso (más vendidos, número de venta, precio de promo, vencimiento más próximo).
  - Al editar una campaña se pueden borrar productos de una campaña de otra tienda.
- **Campañas.**
  - ✅ La fecha se corre +3h al editar. Arreglado junto con el flyer y el "hoy" de los vencimientos: `agent-os/audits/pos-pending-campaign-dates.md`.
  - **Combos (COMBO_PRICE / BUNDLE), para desarrollar más adelante.** En el punto 2 se sacan del formulario y la regla de precio los ignora. Para habilitarlos bien hace falta:
    - guardar el combo asociado (hoy siempre queda `bundleId: null`);
    - repartir el precio del combo entre sus productos (hoy le pondría el precio del combo a cada uno);
    - reevaluar todo el carrito cuando se completa el combo.
    - Las campañas Combo que ya existen quedan en la DB pero no aplican.
  - Guardar qué campaña se aplicó en cada venta, para reportes.
- **Tests de ventas rotos** (32 fallan y 10 dan error) y textos sin traducir en el POS.
  - Hay mocks que se filtran entre archivos. `__tests__/features/sales/order-activity-log-wiring.test.ts` hace `mock.module` del schema de órdenes y de Prisma para todo el proceso de Bun, así que los tests de integración del POS (`create-pos-order.data.test.ts`, `pos-order-server-pricing.test.ts`) y `pos-order-schema.test.ts` solo pasan corridos solos.
- **Opciones del POS que no hacen nada.** En la configuración se pueden guardar "permitir cambiar precio", "productos sin catálogo", "descuentos del cajero" y "descuento máximo" (`StorePosSettings`), pero el POS no las usa. El botón "Descuento" del POS tampoco funciona. Hay que implementarlas o sacarlas.

> Los puntos 2 a 5 están muy atados entre sí. Se pueden planificar por separado, pero puede que convenga implementarlos juntos para que el POS no quede a mitad de camino. Lo vemos cuando lleguemos.
