# Tests de la etapa 5b, vuelta 1

Resultado: todo pasa, sin hallazgos bloqueantes. Estado: lista para QA manual. (Informe escrito por el coordinador a partir del hand-back del tester; corridas verificadas de nuevo por ruta exacta; `tsc` limpio.)

## Tests
- `__tests__/features/product-expiry/expiry-list.test.tsx`: 32 pass. Bloque «the untracked row» de 2 a 8 casos (activa directo, ocupado, error real, asistente con stock sin lote, aviso bloqueante, `can_manage_stock` con `canActivateDirect=false`, sin `canDeclareLots` → `noPermission`, falla de vista previa). El toast `loading` de la fila ya no existe.
- `__tests__/features/products/product-expiry-toggle.test.tsx`: 9 pass. `subdomain` en `ProductAdminDetailTabs`; 4 casos nuevos de `BatchTabEnableState`.
- `__tests__/features/products/options-variants-expiry-pending-notice.test.tsx` (nuevo): 8 pass. Aviso con enlace en edición sin controlar; sin aviso al crear ni si ya controla.
- `__tests__/features/products/edit-product-form-content-batch-section.test.tsx` (nuevo): 6 pass. «Agregar lote» solo con `basicInfo.tracksExpiry`.
- Siguen pasando: `edit-product-form-controlled.test.tsx` (6), `update-full-product-lock-order.test.ts` (3).
- Sin dbtests.

## Hallazgos menores (no frenan)
- Con el switch encendido en edición de un producto sin controlar, el stock queda bloqueado con el tooltip `stockExpiryManagedTooltip` (sin decisión).
- Avisos de `act(...)` en el test del formulario; no fallan.

## Prueba manual
La Remera ya controla vencimientos: no confirmar activaciones reales sobre ella.
1. Pestaña Lotes: Remera muestra los lotes sin el botón «Habilitar seguimiento». Otro producto sin control: sin stock activa directo; con stock sin lote abre el asistente.
2. Fila de Vencimientos (vista «Sin seguimiento»): activar sin stock directo; con stock sin lote abre el asistente; bloqueado muestra el aviso. Empleado con solo `can_manage_stock`: sin stock activa; con stock sin lote, «sin permiso».
3. Formulario de edición: producto sin control, encender el switch → aviso amarillo con «Ir al detalle del producto» (pestaña nueva, `?tab=batches`), sin «Lote inicial» ni «Agregar lote»; guardar no activa; apagar quita el aviso. Remera: sin aviso. Crear producto: «Lote inicial» como siempre.
4. Visual: aviso en claro y oscuro, celular, y sin conexión (toast genérico sin romper la pantalla).
