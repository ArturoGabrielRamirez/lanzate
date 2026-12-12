# Etapa 2b, tests, vuelta 2 (2026-12-05)

Resultado: **LISTO**. Los tests de la etapa pasan. Estado: `lista para QA manual`.

## Tests escritos o cambiados

- `__tests__/features/offline/offline-page-content.test.tsx` (actualizado): "Ir al inicio" se muestra siempre, con `href` a `/dashboard`. Casos: sin respuesta de `GET_STATUS`, desde el primer render con la respuesta colgada, con el dashboard guardado, solo `new-sale` guardada (aparecen vender e inicio), ambos, y páginas de otro idioma (sigue inicio, no vender). "Ir a vender" depende de `/<idioma>/new-sale`. La respuesta tardía tras desmontar no actualiza nada (ahora con `new-sale`).
- `__tests__/features/global/components/empty-state.test.tsx` (nuevo, 3 casos): por defecto marco e ícono con `rounded-[4px]` (y sin `rounded-md`); lo mismo en `compact`; título, descripción opcional y acción.

## Corridas

- `bun run test features/offline/ features/global/ features/ai-assistant/`: 139 de 140 archivos, 1150 tests pasan, 1 falla. No se usó el filtro `offline` a secas ni nada con `.integration.` o `.dbtest.`.
- Falla: `global/components/section-page-frame-and-header.test.tsx` ("SectionPageFrame ... room for the mobile nav") espera `pb-20` y el componente usa `pb-[var(--floating-nav-space,5rem)]`. No es de la etapa: ese componente y su test no están modificados en este árbol (último cambio en commits anteriores). Informativo, no bloquea.
- Corrida de los dos archivos tocados: 2/2, 16 tests pasan.
- `bunx tsc --noEmit`: sin errores. `bunx eslint` sobre los dos archivos: sin avisos.
- dbtests: ninguno (la etapa no toca la base).

## Hallazgos

Ninguno de la etapa. Informativo: el test de `SectionPageFrame` descrito arriba está desactualizado respecto del componente (de otra tarea).

## Pasos de prueba manual (agregados a los de la vuelta 1)

Siguen valiendo los pasos 1 a 14 de `stage-2b-tests-1.md`, con estos cambios y agregados. Preparación: rehacer el build (`bun run build && bun start`, nunca `bun dev`).

1. **"Ir al inicio" siempre.** Dueño con sesión, "Offline" en DevTools, abrir `/es/profile` (ruta sin copia). Se ve "Sin conexión" con "Reintentar" e "Ir al inicio" (aunque el dashboard no esté guardado). Con el dashboard guardado, "Ir al inicio" abre la copia. Sin el dashboard guardado (borrar `lanzate-docs-v1` en Cache Storage antes), tocarlo vuelve a mostrar "Sin conexión" sin error. "Ir a vender" no aparece (se suma en la etapa 4). Esto reemplaza lo que decía el paso 5 de la vuelta 1.
2. **Radio 4px.** En esa pantalla, DevTools, inspeccionar el marco punteado y el cuadro del ícono: `border-radius: 4px` en ambos.
3. **Otras pantallas con EmptyState, a ojo por el cambio de radio** (con red, dueño): Pedidos sin pedidos, Productos sin productos, Notificaciones sin notificaciones y Cajas sin cajas (usar una tienda nueva o filtros sin resultados). Marco e ícono con esquinas poco redondeadas (4px, iguales a los campos de formulario), sin cortes ni desalineaciones, en escritorio y en celular (ancho angosto), claro y oscuro.
