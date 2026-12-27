# Etapa 5, revisión de código, vuelta 1

Veredicto: CON OBSERVACIONES (sin bloqueantes en el código de la app; faltan tests y un ajuste de estilo). Etapa queda `en revisión`.

Archivos: `features/billing/data/getPaymentWithInvoice.data.ts`, `features/billing/actions/download-invoice.action.ts`, `app/api/billing/invoice/[paymentId]/route.ts`.
`bunx tsc --noEmit` y `bunx eslint` sobre los 3 archivos: sin errores.

## Lo que está bien
- Data: firma `(paymentId, userId)` y `findFirst` con `where: { id, subscription: { userId } }`. Pago ajeno e inexistente devuelven `null` (indistinguibles). Comentario actualizado.
- Acción: `requireAuth(BILLING_ERROR_MESSAGES.NOT_AUTHENTICATED)` antes de validar; `userId` solo de `dbUser.id`; ajeno e inexistente caen en el mismo `PAYMENT_NOT_FOUND`.
- Ruta: `requireAuth` en su propio `try` con 401 (cualquier falla de sesión es 401, no 500); `userId` de la sesión; los dos 404 se mantienen y el 404 de "sin factura" solo se alcanza con un pago propio.
- Grep de `getPaymentWithInvoiceData`: solo hay dos llamadores (la ruta y la acción), ambos actualizados. El resto son worktrees de `.claude/worktrees` (no cuentan) y el barrel `features/billing/data/index.ts`.
- La data no lleva `use server`, así que no es invocable por POST.

## Hallazgos

1. Importante (tarea pendiente de la etapa): `__tests__/features/billing/server-actions.dbtest.ts` (`downloadInvoiceAction`, líneas ~278-340) no fue adaptado. Ahora la acción pide sesión, así que sin mock de `requireAuth` esos 3 casos fallarán con error de autenticación. Hay que mockear `requireAuth` con el usuario de prueba y sumar el caso de pago ajeno (mismo `PAYMENT_NOT_FOUND` que el inexistente).
2. Importante (tests de la etapa, no existen todavía): `__tests__/features/billing/invoice-access.test.ts` (sin sesión, ajeno, propio sin factura, propio con factura; ruta y acción) y el obligatorio `__tests__/features/billing/payment-with-invoice-where.test.ts` (`payment.findFirst` recibe `where: { id, subscription: { userId } }`). Si el flujo los deja para la fase de tests, no es bloqueante aquí, pero deben existir antes de cerrar.
3. Menor (estilo): en `download-invoice.action.ts` el import quedó `{ BILLING_ERROR_MESSAGES,BILLING_SUCCESS_MESSAGES }` sin espacio tras la coma. Restaurar el espacio (eslint no lo marca, pero ensucia el diff).
4. Observación sin acción: el `catch {}` de la ruta convierte cualquier error de `requireAuth` (incluida una caída de base o de Supabase) en 401. Es lo que pide el spec ("fallo de sesión es 401, no 500"); se acepta.

## Redocumentación
No se editó `tasks.md` por pedido del coordinador. Las casillas de código (data, acción, ruta, grep) quedan verificadas; las del dbtest y los tests siguen sin marcar. No hay cambios de UI ni notas en `audits/` o `docs/` que actualizar por esta etapa (no se revisó `audits/*` en esta vuelta más allá del alcance pedido).
