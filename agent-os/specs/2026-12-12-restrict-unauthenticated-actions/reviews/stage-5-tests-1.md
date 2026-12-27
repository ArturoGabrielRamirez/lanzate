# Etapa 5, tests, vuelta 1

Veredicto: todo pasa. Estado de la etapa: lista para QA manual (dbtest sin ejecutar).

## Tests escritos
- `__tests__/features/billing/invoice-access.test.ts` (11 casos, sesión, data y servicio PDF mockeados; la data solo devuelve el pago si recibe el userId dueño).
  - Ruta: sin sesión 401; cualquier falla de requireAuth es 401 (no 500); pago ajeno 404 idéntico al inexistente y sin PDF; recibe el userId de la sesión; propio sin factura 404; propio con factura 200 con application/pdf.
  - Acción: sin sesión (NOT_AUTHENTICATED, no lee nada); ajeno = PAYMENT_NOT_FOUND igual que inexistente; userId de la sesión; propio sin factura INVOICE_NOT_FOUND; propio con factura éxito.
- `__tests__/features/billing/payment-with-invoice-where.test.ts` (4 casos, prisma mockeado): `payment.findFirst` recibe `{ where: { id, subscription: { userId } }, include: { invoice: true } }`; no usa findUnique; null si no hay coincidencia; devuelve la fila si coincide.
- `__tests__/features/billing/server-actions.dbtest.ts` adaptado: mock de `requireAuth` (via mockBarrelExports) con el usuario de prueba y caso nuevo de pago ajeno (mismo `billing.errors.paymentNotFound` que el inexistente). NO ejecutado: falta TEST_DATABASE_URL.

## Corridas
- `bun run test invoice-access`: 1/1 archivos, 11 tests ok.
- `bun run test payment-with-invoice`: 1/1, 4 tests ok.
- `bun run test pdf-generation`: 1/1, 3 tests ok.
- `bun run test billing`: 7/7 archivos, 37 tests ok (no agarra ningún `*.integration.test.ts`; los dbtests no los descubre).
- `bunx tsc --noEmit`: sin errores en billing (tras un cast en mi test). `bunx eslint __tests__/features/billing/*.ts`: limpio.

## Hallazgos
Ninguno bloqueante. Pendiente menor de la revisión de código (punto 3, espacio tras la coma en el import): ya está corregido en el archivo actual (`BILLING_ERROR_MESSAGES, BILLING_SUCCESS_MESSAGES`).

## Prueba manual (servidor ya levantado)
1. Con sesión de un usuario que tiene un pago con factura: abrir /es/.../billing (historial) y descargar la factura. Tiene que bajar el PDF.
2. Copiar el id de ese pago y, en una ventana de incógnito sin sesión, abrir `/api/billing/invoice/<id>`. Tiene que devolver 401 con JSON `Autenticación requerida`.
3. Iniciar sesión con OTRO usuario (con o sin suscripción) y abrir `/api/billing/invoice/<id del pago del primero>`. Tiene que dar 404 `Pago no encontrado`, igual que con un id inventado.
4. Con el usuario dueño, pago sin factura: 404 `Este pago no tiene una factura asociada`.
5. Sin conexión (modo avión) al pulsar descargar: debe fallar con el mensaje habitual del navegador, sin romper la página.
6. Visual del PDF: abrirlo y comprobar número, importe y fecha (no cambió, solo se verifica que no hay regresión).
