# Etapa 2a: tests, vuelta 2 (corrección de stage-2a-manual-1)

## Tests escritos
`__tests__/features/stores/components/store-card-links.test.tsx` (con `render-with-intl`, sin mockear next-intl; el hook de atajos se reemplaza por una captura de `onSelectStore` y el router es un espía):
- StoreCard, variante con menú (ancho 600) y sin menú (ancho 1400): rol OWNER y rol ausente → el Link overlay termina en `/stores/<sub>/operations`; EMPLOYEE → `/stores/<sub>`.
- StoresGrid, atajo 1-5: dueño → `router.push` a `/operations`; empleado → raíz; índice sin tienda → no navega.

## Corridas
- `bun run test stores/components/store-card`: 3 archivos, 18 tests pasan.
- `bun run test features/stores`: 78/81 archivos; 740 pasan, 3 fallan (ver hallazgos).
- `bunx tsc --noEmit`: sin errores en el archivo nuevo. `bunx eslint`: limpio.
- dbtests: no ejecutados (no se tocó la base).

## Hallazgos
Tres fallas en archivos que esta etapa no toca (no modifican `messages/` ni acciones de pagos):
`branch-payment-methods-collection-data.action.test.ts`, `branch-payment-methods.actions.test.ts` (devuelven hasError=true) y `store-basic-info-messages.test.ts` (es/en: 2 claves de diferencia en `basicInfo`). No son de la corrección de 2a; conviene confirmarlas aparte.

## Prueba manual
1. Dueño, en el dashboard (`/es`): click en una tarjeta de tienda → abre `/es/stores/<sub>/operations` directo, sin pasar por `/stores/<sub>`. Probar también las teclas 1 a 5 (desktop) con el mismo resultado.
2. Con la app ya cargada, activar modo avión y repetir el click: la pantalla de operaciones tiene que abrirse (no la página rota).
3. Empleado (con acceso a una tienda): click en la tarjeta (y tecla 1-5) → ve su inicio de empleado en `/stores/<sub>`, como antes.
4. Ver en mobile (ancho < 1024) la variante con menú: mismo comportamiento al tocar la tarjeta; el menú de tres puntos sigue abriendo.

Estado de la etapa: lista para QA manual.
