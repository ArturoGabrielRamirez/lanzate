# Etapa 3, tests, vuelta 1 (2026-12-03)

**Resultado: LISTO.** Sin hallazgos bloqueantes. Estado de la etapa: `lista para QA manual`.

## Tests escritos

### `__tests__/features/sales/calculate-deposit-prefill.test.ts` (puro, 74 casos)
- `depositAmount`: 30 % de 1000; redondeo a 2 decimales; percent 0, negativo, undefined, null, NaN; percent 100 y 150 (acotado); seña de 0,01 sí y de menos no; total 0, NaN e infinito.
- `calculateDepositPrefill`:
  - entrar y salir de RESERVED (también a UNPAID y PREORDER); fila editada (450) y varias filas no se tocan; fila que ya vale la seña se adopta; el método de la fila se conserva;
  - percent 0, undefined, 100 y 250;
  - total que cambia en RESERVED: re-propone (300 a 330), fila editada, varias filas, caso A (330 plana: se adopta sin escribir), sin propuesta previa, mismo total, cambio menor a la tolerancia;
  - primera corrida (remonte): adopta la seña, no escribe con el total completo, fila editada, lista vacía enciende la marca, PAID, percent 0, remonte con fila editada y después cambio de total;
  - caso B: cero filas, sigue esperando, llega la fila automática (se reemplaza), llega otro monto, llegan dos filas, llega la seña, salir apaga la marca, fila automática con recargo;
  - recargo (CARD 10 %): 1100 a 330, salir de 330 a 1100, fila plana de apertura (300) se adopta, 330 también, salir con la fila plana, cambio de total con fila plana (300 a 363), fila editada con recargo;
  - tolerancia 0,004 cuenta y 0,006 no: contra el total, la seña, la última propuesta, al salir y contra el monto con recargo.
- `resyncOpeningPaymentRow` (caso A): 300 a 330; seña editada no se mueve; fila en el total completo no se mueve; varias filas; modo PAID igual a `resyncSinglePaymentRow`; percent 0 y undefined igual; percent 100; tolerancia 0,004 / 0,006; seña nueva menor a 0,01.
- `resyncRowsAfterRefresh`: filas vigentes (330) no se pisan; filas capturadas (300) devuelven 300 (escribirlas desharía el 330); fila en el total viejo (PAID) pasa al nuevo; método con recargo (1100 a 1320); fila editada; varias filas; lista vacía.

### `__tests__/features/sales/use-deposit-prefill.test.tsx` (hook, 31 casos, con el `PosCheckoutProvider` real, sin mocks)
- Entrar y salir de RESERVED (300 / 1000); fila editada 450 no se pisa en ida y vuelta; percent 0, undefined y 100; varias filas; método con recargo (330 / 1100); UNPAID.
- Apertura en RESERVED: primera corrida no escribe (mismo array); caso A (300 a 330 al cambiar el total; si ya estaba en 330 no escribe); apertura con el total completo no escribe; el total cambia en PAID sin efecto; fila editada y total que cambia.
- Remonte (desmontar y volver a montar el hook con el formulario vivo): con la seña no escribe y adopta, y 1000 a 1100 da 330; remonte con la fila editada (450) no se adopta ni se toca; remonte y salir a PAID vuelve a 1000.
- (b) fila por el total completo dentro de RESERVED ("Un solo método"): el hook no escribe al re-renderizar, no la toca al volver a PAID, la reemplaza por la seña al volver a RESERVED.
- Caso B: cero filas no escribe y la fila automática (también con recargo) pasa a la seña; otro monto no se toca y la marca se apaga; salir apaga la marca; página cargada en RESERVED sin filas.
- Orden hook / continuación en PRICES_CHANGED (D16): hook primero y continuación después (queda 330); continuación primero y hook después (queda 330); fila editada en los dos órdenes (450); modo PAID mueve al total nuevo.
- `useSurchargedPaymentRows.singlePaymentRow(key, base)`: sin base cubre el total; con recargo 1000 a 1100; con base 300 da 300 y 330; cada fila lleva método e id nuevo.

## Corridas
Cada archivo en su propio proceso con `bun test <archivo>`. No se corrió `bun run test` con filtro amplio ni ningún `*.integration.*` / `*.pos-integration.*`. Los archivos de regresión se eligieron con el listado seguro (ninguno `.integration.`).

| Archivo | Resultado |
|---|---|
| `__tests__/features/sales/calculate-deposit-prefill.test.ts` | 74 pass, 0 fail |
| `__tests__/features/sales/use-deposit-prefill.test.tsx` | 31 pass, 0 fail |
| `__tests__/features/sales/pos-screen-pricing.test.ts` | 14 pass |
| `features/sales/__tests__/checkout-payment-step-pos-config.test.ts` | 18 pass |
| `features/sales/__tests__/payment-collection-card.test.ts` | 14 pass |
| `__tests__/features/sales/checkout-payment-collection-card.test.ts` | 3 pass |
| `__tests__/features/sales/pos-page-content-shortcuts.test.tsx` | 10 pass (monta `pos-page-content.tsx`) |
| `__tests__/features/sales/pos-page-content-sale-event.test.tsx` | 4 pass (monta `pos-page-content.tsx`) |
| `__tests__/features/sales/payment-surcharge.test.ts` | 18 pass |

- `bunx tsc --noEmit`: sin errores en los archivos nuevos.
- `bunx eslint` sobre los dos archivos de test: limpio (se corrigió un orden de imports y la regla `react-hooks/immutability` usando un puente a nivel de módulo).
- dbtests: no aplica a esta etapa (no hay transacciones ni restricciones nuevas; `TEST_DATABASE_URL` no está definida y no se corrió nada contra base).

## Hallazgos
Ninguno bloqueante. Tres notas de cobertura:
1. **menor / no cubierto por tests:** `pos-page-content.tsx` (`handleCheckout` con fila de apertura en la seña y el `.then` del refresh) y `pos-checkout-form-content.tsx` (continuación con `paymentsRef`) solo se prueban a través de las funciones puras (`resyncOpeningPaymentRow`, `resyncRowsAfterRefresh`) y de los tests existentes de `pos-page-content` que siguen pasando. La conexión real se verifica en los casos A y C de la prueba manual.
2. **menor (confirma el hallazgo 2 de la revisión de código):** el `.then` de `handleCheckout` escribe las filas capturadas al abrir; no se probó y sigue igual que antes de la etapa.
3. **informativo:** con la fila de apertura en el **total completo** y modo inicial RESERVED, `resyncOpeningPaymentRow` no la mueve (solo mueve la que estaba en la seña vieja). Es lo que pide el plan; queda cubierto con un test.

## Preguntas para el usuario
Ninguna.

## Pasos de prueba manual
Ruta: `/es/stores/<tienda>/pos` (nueva venta). Usuario: el dueño (para configurar) y después un empleado con permiso de vender. Antes: Configuración → Punto de venta, "Seña por defecto" en **30 %**. Productos de ejemplo por 1000 en total. Si hay un método con recargo (por ejemplo tarjeta 10 %), tenelo habilitado en la sucursal.

1. Agregar productos por 1000 y abrir el cobro: modo "Pagar", monto 1000,00.
2. Elegir "Reservar" con el menú: el monto pasa a 300,00. Volver a "Pagar" y repetir con la tecla `3`: 300,00.
3. Volver a "Pagar" con la tecla `1`: vuelve a 1000,00.
4. En "Reservar" cambiar el monto a 450 a mano, pasar a "Pagar" y volver: queda 450 (no se pisa).
5. Con un método con recargo (tarjeta 10 %) en la única fila: en "Reservar" muestra 330,00 (seña más recargo); en "Pagar", 1100,00.
6. Poner la seña por defecto en 0, recargar y repetir 1 a 3: nada cambia (Reservar deja 1000,00).
7. Con "Pagar después" apagado en Configuración → Punto de venta: reservar con la seña precargada y confirmar (se crea la reserva). Borrar el monto: el botón pide la seña.
8. Poner "Reservar" como modo por defecto, cerrar y abrir el cobro: ya viene con 300,00.
9. Casos límite (con "Reservar" por defecto y 30 %):
   - (a) Agregar productos al carrito. En otra pestaña cambiar el precio de un producto del carrito (o activar una campaña). Volver y abrir el cobro: el monto queda en el 30 % del total nuevo, no en el total.
   - (c) En "Reservar" con 300 sobre 1000, cambiar en otra pestaña el precio para que el total sea 1100, y confirmar: el servidor rechaza con el aviso de precios cambiados y vuelve al formulario. El monto debe quedar en **330** y el botón de confirmar habilitado. Repetir editando antes el monto a 450: debe quedar 450.
   - (d) En "Reservar" con 300, agregar una segunda fila de pago y tocar "Un solo método": queda una fila en 1000. Pasar a "Pagar" con `1`: queda 1000. Volver a "Reservar" con `3`: pasa a 300.
   - (b) Poner "Pagar" o "Pagar después" como modo, borrar la fila de pago y pasar a "Reservar" con el menú o con `3`: la fila que aparece trae la seña (300), no el total. Repetir recargando la página y abriendo el cobro rápido antes de que carguen los medios de pago, si se puede.
10. Texto: Configuración → Punto de venta, la descripción de la seña dice "Porcentaje del total que se propone como seña al reservar. Se puede cambiar en cada venta." (y su versión en inglés al cambiar el idioma).
11. No cubierto por tests y a mirar a ojo: que el monto no "parpadee" (pase por 1000 y luego por 300) al elegir Reservar; con la caja abierta y cerrada; en la pantalla angosta (móvil); y sin conexión (modo avión del navegador): reservar una venta con la seña precargada debe encolarse como cualquier otra venta.

## Archivos tocados
- `C:\dev\lanzate\__tests__\features\sales\calculate-deposit-prefill.test.ts` (nuevo)
- `C:\dev\lanzate\__tests__\features\sales\use-deposit-prefill.test.tsx` (nuevo)
- `C:\dev\lanzate\agent-os\specs\2026-12-01-settings-reorganization\reviews\stage-3-tests-1.md` (nuevo)
- `C:\dev\lanzate\agent-os\specs\2026-12-01-settings-reorganization\tasks.md` (Estado de la etapa 3: `lista para QA manual`)
