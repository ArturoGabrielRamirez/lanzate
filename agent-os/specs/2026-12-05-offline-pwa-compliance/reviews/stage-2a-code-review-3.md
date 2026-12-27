# Etapa 2a: revisión de código, vuelta 3

Alcance: corrección de `reviews/stage-2a-manual-1.md` en `features/stores/components/store-card.tsx` (dos `Link` overlay) y `features/stores/components/stores-grid.tsx` (atajo 1 a 5).

Resultado: LISTO. Sin hallazgos bloqueantes ni importantes.

- `role` es `'OWNER' | 'EMPLOYEE'` (`features/stores/types/card.ts`; `get-user-stores.data.ts` solo emite esos dos). El criterio `role === 'EMPLOYEE'` para la raíz y `/operations` en el resto es correcto; si `role` falta en `StoreCard` (opcional) se trata como dueño, que es el comportamiento anterior de la tarjeta.
- `StoreCard` y el atajo usan el mismo criterio. `isEmployee` ya existía en el componente.
- Grep de enlaces a `/stores/<sub>` sin sufijo: no quedan otros del dashboard para dueños. Los restantes (aceptar invitación, tras crear tienda, `branch-detail-actions-card`, `store-not-found`) están anotados en el informe manual y no aplican.
- Observación menor (no bloqueante): la expresión del `href` está duplicada tres veces; se podría extraer un helper, pero no se pide en este alcance.
- `bunx tsc --noEmit` y `bunx eslint` sobre los dos archivos: sin errores.
- Sin cambios de UI nuevos: no hay fila en `refactor-log.md` ni auditorías afectadas.

Estado de la etapa: en tests.
