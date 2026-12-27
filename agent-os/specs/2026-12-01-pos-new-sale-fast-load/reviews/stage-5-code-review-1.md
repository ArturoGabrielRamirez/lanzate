# Etapa 5, revisión de código, vuelta 1

Fecha: 2026-12-04. Resultado: CON OBSERVACIONES. La etapa queda `en revisión`.

`bunx tsc --noEmit` y `bunx eslint` sobre los tres archivos: sin errores. El test `pos-page-content-sale-event.test.tsx` queda roto por la etapa y lo reescribe el tester (no es hallazgo).

## Hallazgos

### Importante 1. Sin red y con el chunk sin bajar, el cobro, la cola y la apertura de caja fallan
Spec 1 (línea 13): lo que no puede empeorar es el POS sin conexión. Spec 6.4 y 12 solo consideran el chunk lento, no el chunk que no llega.
Camino concreto: el cajón abre el POS con red, pierde la red y toca "Cobrar" por primera vez. `mountCheckout` pasa a `true`, `dynamic()` pide el chunk de `PosCheckoutFormDialog`, la descarga falla (ChunkLoadError) y `next/dynamic` (compuesto de `React.lazy`) lanza el error en el render. Nada lo atrapa más abajo del límite de error de la página, así que cae todo el POS. Antes de la etapa el checkout venía en el bundle y la venta a la cola funcionaba.
Lo mismo pasa con `PosOfflineQueueDrawer` (se abre justo cuando no hay red), con `OpenCashShiftDialog` (apertura de turno sin conexión, etapa 19 de cajas) y con `CloseCashShiftDialog`, `CashMovementDialog` y `PosCashShiftPanel`.
Qué tiene que cambiar el implementador (hay que decidirlo con el coordinador, spec 6.4 pide preguntar antes de agregar precarga): al menos para los componentes que se usan sin red (checkout, cajón de cola, apertura/cierre de caja, movimiento, panel), precargar el chunk con el mismo `import()` literal en inactividad una vez que el arranque termina, o dar una salida que no tumbe la pantalla (límite de error local con aviso). Documentar la decisión en `spec.md` (`Lo que cambió al implementar`) y quitar de spec 12 la frase que limita la precarga a "primer cobro lento".

### Importante 2. Sin indicador mientras baja el chunk
`dynamic()` sin `loading` devuelve `null`. En una red lenta, tocar "Cobrar" por primera vez no muestra nada (y los atajos quedan apagados porque `isCheckoutOpen` es `true`). Spec 6.4 lo acepta de forma implícita al no precargar; con la precarga del hallazgo 1 el riesgo casi desaparece. Si no se precarga, hay que poner `loading` o medirlo en la prueba manual 1 (ya está prevista).

## Puntos críticos revisados, sin hallazgo
1. Los 8 `dynamic` son `import()` literal a nivel de módulo, sin `ssr: false`. Cada componente existe con ese nombre exacto como export con nombre en la ruta importada (verificado con `Grep`). Coincide con la guía de lazy loading (el `import()` va dentro de `dynamic()`; `ssr: false` no se usa).
2. `useHasOpened` usa el patrón de React para derivar estado durante el render: `setState` protegido por `requested && !hasOpened` y solo del propio componente; se corta en una segunda pasada, sin bucle ni advertencia. El valor devuelto (`hasOpened || requested`) hace que monte en el mismo render.
3. Checkout, panel y cajones: se montan en la primera petición y nunca se desmontan (el latch no baja). El overlay de éxito (`successData`) sobrevive al cobro. Los cajones conservan el estado al cerrar. Los diálogos de abrir/cerrar caja, movimiento y pago a proveedor siguen condicionales como antes.
4. `useKeyboardShortcuts` recibe las mismas banderas `disabled` (el bloque no está en el diff).
5. Contextos: los componentes siguen renderizándose dentro de `PosPageContentInner`, debajo de `PosCashShiftProvider`, `PosCheckoutProvider` y `PosStartupProvider`; `dynamic` no cambia el árbol de contextos.
6. Primer montaje con `open=true`: el chunk contiene el diálogo completo, así que al resolverse monta ya abierto, con la animación de entrada, foco y `Esc` como en una apertura normal (se confirma en la prueba manual 2). El riesgo real es el del hallazgo 1 y 2.
7. Nada quedó eager sin motivo: los 8 listados están en `pos-lazy-dialogs.tsx`. `PosCashShiftBar` solo menciona el panel en un comentario.
8. `onSuccess`, overlay, `pos:requestStoreChange`, `createPosOrderAction` y `use-offline-order-sync.ts` sin cambios (el diff solo cambia imports y montajes).
9. Reglas del proyecto: imports con `@/`, archivos en kebab-case, hook en `hooks/`, sin Prisma, sin textos nuevos.

## Observaciones menores
- `pos-page-content.tsx`: `{mountCheckout && <PosCheckoutFormDialog` quedó con el JSX pegado a la llave y sin el formato de los otros bloques (el resto usa paréntesis y sangría). Sugerido: `{mountCheckout && (<PosCheckoutFormDialog ... />)}` con el formato de Prettier.
- Falta el test del latch (`useHasOpened` y que el overlay de éxito persiste); está previsto para el tester.

## Aviso para quien tome R-15 (link de pago)
El diálogo de checkout se monta ahora como `{mountCheckout && <PosCheckoutFormDialog ... />}` en `features/sales/components/pos-page-content.tsx`, importado desde `pos-lazy-dialogs.tsx` (`dynamic`), y con el latch `useHasOpened(isCheckoutOpen)`. Cualquier prop o estado nuevo debe pasar por ahí, y el diálogo no existe hasta la primera apertura.
