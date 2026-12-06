# Etapa 4: tests, vuelta 2 (corrección de UI del cobro)

Cubre `reviews/stage-4-manual-1.md` y `stage-4-code-review-4.md`; revisor en LISTO (`stage-4-code-review-5.md`). No se tocó código de la app.

## Tests escritos (todos nuevos)
- `__tests__/features/offline/use-is-online.test.tsx` (6): `navigator.onLine` inicial true y false; eventos `offline`/`online`; servidor devuelve `true` aunque el navegador diga false (`renderToString`); suscribe y quita ambos listeners al desmontar; un evento tras desmontar no falla.
- `__tests__/features/sales/checkout-summary-items-offline.test.tsx` (12): PaymentItem con `mpOffline` (azul, `role="status"`, "MP · Sin conexión"), sin `mpOffline` o sin la prop (ghost, sin status), inglés; CustomerItem rojo solo con REQUIRED y nombre, teléfono y email vacíos (cada uno por separado lo apaga), OPTIONAL / sin tienda no rojo, NONE no se muestra.
- `__tests__/features/sales/checkout-confirm-blocked-reason.test.tsx` (20): `PosCheckoutFormContent` real; habilitado sin tooltip; una razón por causa (customer, waitingMpQr y su salida al pagarse el QR, digitalEmail, deliveryAddress, deposit, payment con importe corto y sin filas); orden (customer > waitingMpQr > digitalEmail > deliveryAddress > deposit > payment); sin tooltip con aviso propio (mínimo, notas, error de medios, sin medios, precio pendiente). `ActionButton` está reemplazado por un botón que expone `disabled` y `tooltip` (el Radix tooltip es del `Button` global).
- `__tests__/features/marketplace/components/mp-dynamic-qr-block-offline.test.tsx` (5): con `offlineNotice` y error: aviso completo `role="status"` + "Actualizar QR", sin el rojo; sin aviso (o vacío): rojo "No se pudo generar el QR"; monto 0 no genera; "Actualizar QR" vuelve a pedir.
- `__tests__/features/sales/checkout-single-step-mp-offline.test.tsx` (5): paso real con `useIsOnline` y acciones simuladas: datos guardados + sin conexión + fila MP = Pago azul y aviso en el QR; datos guardados + con conexión = rojo del QR y Pago sin azul; sin datos guardados (o prop omitida) nunca; sin fila MP nunca.
- `__tests__/features/sales/checkout-blocked-messages-parity.test.ts` (5): `blocked.*` con exactamente las 6 razones en es y en, sin vacíos ni copia, sin placeholders; `offline.pos.mpOfflineShort` en ambos, traducido y corto.

## Corridas
- `bun run test sales/checkout- sales/pos-page-content sales/pos-checkout mp-dynamic offline/use-is-online offline-pos-messages`: 18 archivos, 138 tests, 0 fallas, 6.1 s. Ningún filtro matchea `.integration.` ni `dbtest` (el único integration de la zona es `offline-replay.integration.test.ts`, que no entra en estos filtros). Incluye los `checkout-methods-status`, `pos-checkout-footer-intent`, `use-pos-checkout-data` y los cinco `pos-page-content-*` existentes.
- `bunx tsc --noEmit`: sin errores.
- `bunx eslint` sobre los 6 archivos nuevos: limpio (se corrigió el orden de imports con `--fix` en dos).
- `test:db`: no corrido, no hay dbtests en esta corrección.

## Hallazgos
Ninguno bloqueante. Notas: el tooltip del botón no se ve en móvil (límite conocido, vuelta 4); las pruebas del tooltip real de Radix quedan en los pasos manuales.

## Pasos de prueba manual
Usuario dueño (o empleado con `can_create_orders`) con una tienda con Mercado Pago conectado. Con la app abierta en `/es/new-sale` y los datos ya precargados (recargá con red una vez).
1. Con una tienda que exige cliente y otra que no, armá un carrito. Apagá la red (DevTools Offline, y repetí con el modo avión del navegador) y tocá "Cobrar".
2. Elegí Mercado Pago como medio. Ítem **Pago**: azul, dice "Mercado Pago · Sin conexión"; sin franja larga debajo.
3. Panel del QR: tiene que decir completo "Sin conexión no se puede confirmar un pago con Mercado Pago…" en azul, con el botón "Actualizar QR"; nada de rojo "No se pudo generar el QR".
4. Ítem **Cliente**, tienda que exige cliente y sin completar nombre, teléfono ni email: rojo. Completá uno cualquiera: deja de ser rojo. Tienda opcional: nunca rojo; tienda "sin cliente": el ítem no aparece.
5. Botón "Confirmar venta" deshabilitado: pasá el mouse y mirá el tooltip. Probá en este orden y mirá que dice una sola razón: cliente faltante; esperando QR (MP sin pagar); email faltante (producto digital); dirección de entrega (Envío sin calle, ciudad y país); seña (Reservar sin "pagar después"); importe cobrado menor al total. Habilitado: sin tooltip. Con mínimo de compra sin cumplir o notas obligatorias vacías: sin tooltip (tienen su propio aviso).
6. Scroll horizontal: en el diálogo de cobro, achicá el ancho (viewport 375 y unos 600 px) y activá 2 o más medios de pago (con "pagos múltiples" habilitado), uno de ellos Mercado Pago: no tiene que aparecer barra de scroll horizontal ni cortes de texto. Mirá claro y oscuro, y cambiá a inglés ("· No connection" y los textos del tooltip).
7. Con red: volvé a conectar sin recargar y mirá el diálogo con el POS todavía mostrando datos guardados: Pago deja de ser azul. Si el QR falla por otra causa, tiene que verse el rojo real "No se pudo generar el QR", no el aviso azul. Con conexión normal, el QR se genera y se paga como siempre.
8. Dispositivos: repetí 2 a 5 en un celular real (el tooltip no se ve al tocar: las razones se ven en los ítems rojos y avisos).
