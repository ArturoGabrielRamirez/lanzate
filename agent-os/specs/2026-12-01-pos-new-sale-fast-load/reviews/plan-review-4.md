# Revisión de plan 4 (acotada a la decisión Q4)

Informe del revisor, guardado por el coordinador (el revisor no pudo escribir el archivo).

**Conclusión: CON OBSERVACIONES.** No hay bloqueantes ni importantes, solo 3 menores.

## Cobertura del requisito 12

| Requisito | Spec | Etapa |
|---|---|---|
| 12: el empleado con `can_create_orders` recibe los ajustes de checkout en el POS | 4.5, 4.2, 5 | 8, y 1 y 2 (arranque) |
| 12: lectura sin escritura | 4.5 | 8 |
| 12: el diálogo de cobro (fiado, pagos múltiples) | 4.5 punto 1 | 8 |
| Q4 (ii): no ensanchar `getStoreCheckoutSettingsAction` | 4.5, sección 11 | 8 (no tocar) |

## Verificaciones contra el código real

1. **Selección y valores por defecto: coinciden.** `CHECKOUT_SETTINGS_SELECT` (`features/stores/data/get-checkout-settings.data.ts:6-21`) y `formatCheckoutSettingsRow` (`:26`) ya están exportados. Los valores por defecto del spec coinciden con el `create` del `upsert` (`:40-50`) y con los `@default` de `schema.prisma:672-691`.
2. **Regla de acceso.** `requireStoreAccessForAction(storeId, userId, 'can_create_orders')` (`require-store-access.service.ts:87-142`): dueño pasa; empleado con permiso pasa; empleado sin permiso `noPermission`; ajeno `notFound`; tienda deshabilitada para empleado `disabled`; tienda cerrada `closed`. No abre nada nuevo ni revela tiendas ajenas.
3. **`.id` de los ajustes.** Sin coincidencias de `checkoutSettings.id` ni `settings.id` en `features/sales`. La fila por defecto con `id: ''` es segura.
4. **El checkout del POS funciona con el cambio.** `pos-checkout-form-content.tsx:151` espera `{hasError, payload}`, igual que `actionWrapper`. Las referencias de línea de `pos-page-content.tsx` (`:68`, `:156`) son exactas.
5. **`features/stores/` no se toca.** Solo se importan dos exports.
6. **Tests de página.** Solo `pos-page-content-sale-event.test.tsx` y `pos-page-content-shortcuts.test.tsx` mockean la acción vieja, y ambos están en el plan.
7. **Tests y prueba manual** cubren empleado con permiso, sin permiso, ajeno, dueño, sin sesión, tienda cerrada, lectura sin fila, deriva (`dbtest`) y el diálogo de cobro.

## Hallazgos

**1 (menor).** `getBranchPaymentMethodsAction` y `getMainBranchPaymentMethodsAction` exigen `can_manage_branches` (`features/stores/actions/get-branch-payment-methods.action.ts:23`, `get-main-branch-payment-methods.action.ts:18`). Un empleado con `can_create_orders` y sin `can_manage_branches` sigue recibiendo `methods = null` en `pos-checkout-form-content.tsx:150` y `:161`. `resolvePaymentMethods` (`features/sales/utils/resolve-payment-methods.ts:22-23`) cae en `ALL_PAYMENT_METHODS`: ve todos los medios aunque la sucursal tenga algunos apagados, y el servidor los rechaza al cobrar. Lo que sí se corrige: fiado, pagos múltiples, pagar después, reservas y monto mínimo.
Propuesta: corregir la frase de `perBranchPaymentMethods` en spec 4.5; anotar que los medios por sucursal de ese empleado quedan como hoy, junto a Q9 en `HALLAZGOS.md`; agregar una nota a la prueba manual 3.

**2 (menor).** El tipo de la fila por defecto no está dicho: se arma como `CheckoutSettingsRow` ya formateada (números, no `Decimal`), sin pasar por `formatCheckoutSettingsRow`, con `storeId` igual al recibido. Aclararlo en la tarea de `tasks.md` y comprobar `storeId` en el test del dato.

**3 (menor).** La tarea de `Grep` de `checkoutSettings.id` ya fue hecha por el revisor, sin usos. Anotar el resultado y dejar el `Grep` como confirmación final.

## Otros puntos

- La etapa 8 es independiente y deja la app andando; las etapas 1 y 2 dependen de ella (marcado en `tasks.md`).
- Estimación de 0,75 día razonable; total de 9,5 a 10 días consistente.
- Sin textos nuevos en `messages/*.json`.
- Lectura pura, sin bloqueos y sin `P2002`: mejora el arranque, que antes podía chocar por el `upsert` concurrente.
