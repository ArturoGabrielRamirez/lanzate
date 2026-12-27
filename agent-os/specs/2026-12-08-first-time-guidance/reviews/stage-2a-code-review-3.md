# Etapa 2A, revisión de código, vuelta 3

Fecha: 2026-12-12. Alcance: solo lo que cambió después de la vuelta 2 (ajustes de interfaz pedidos por el usuario, ya probados por él en el navegador).

Archivos: `features/dashboard/components/dashboard-welcome-dialog.tsx`, `features/onboarding/guides/components/guide-dialog.tsx`, `features/onboarding/guides/types/guides.types.ts`, `messages/es.json`, `messages/en.json`, `__tests__/features/dashboard/dashboard-welcome-dialog.test.tsx`, `__tests__/features/dashboard/store-stats-first-step.test.tsx`.

## Resultado: LISTO

## Verificación

- `bunx tsc --noEmit`: sin errores en los archivos tocados.
- `bunx eslint` sobre el diálogo, `features/onboarding/guides` y `__tests__/features/dashboard`: limpio.
- `bun test` de los dos archivos de tests de dashboard: 15 de 15 pasan.

## Puntos de atención

1. **Clases sueltas sobre `Item`** (`descriptionClassName`, `padding="sm"`): decisión del usuario de no tocar el global. No es hallazgo.
2. **`next/image` con el SVG de `features/landing/assets`**: válido. Hay precedente exacto en `features/landing/components/industrial/hero-panel.tsx:9,22` (mismo archivo, mismo import con `@/`). La importación entre features es de un asset, no de lógica. Pesa 98 KB, pero el diálogo solo se monta en cuentas sin tienda y la imagen no se carga en el resto. `alt=""` más `aria-hidden` es correcto para una ilustración decorativa. Sin hallazgo.
3. **`wide` y el cajón móvil**: `DialogContent` solo aplica `sm:max-w-2xl` en la rama de escritorio; en móvil (`DrawerContent`) la clase lleva el prefijo `sm:` y `SHEET_FULL_WIDTH` va al final, así que el cajón no cambia. En celular la grilla queda en una columna y la ilustración a la mitad del ancho. Sin hallazgo.
4. **`min-w-0` y `minmax(0, …)`**: corrigen el desborde horizontal con etiquetas largas. Correcto.
5. **Textos**: `point1Title..3Title` y `point1..3` presentes en es y en en paralelo, voseo, sin claves huérfanas (el diálogo usa las seis y `welcome.body`).
6. **Atribución de Freepik**: nota, no hallazgo. Si la ilustración exige crédito, falta revisar dónde se muestra (hoy no hay texto de crédito en la app). Anotarlo para Horacio antes del lanzamiento.

## Hallazgos

1. **menor** — `__tests__/features/onboarding/guides/guide-dialog.test.tsx`: ningún test toca `wide`. Es una clase CSS en un diálogo de Radix, sin lógica; no hace falta cubrirla y el test del diálogo de bienvenida ya lo monta con `wide`. Sin acción obligatoria; si el tester quiere, una aserción de clase sobre el contenido alcanza.
2. **menor** — `dashboard-welcome-dialog.tsx:51`: `className="mx-auto h-auto w-1/2 sm:w-full"` es CSS propio sobre `Image`; es layout de la imagen (no hay global de imagen decorativa), aceptable bajo la regla de CSS mínimo.

Sin bloqueantes ni importantes.

## Documentación al día

- `tasks.md`: Estado de la etapa 2A queda `en tests` (ya lo estaba; se anota la vuelta 3).
- `spec.md`: bloque nuevo en «Lo que cambió al implementar» (ajuste de la vuelta 3).
- `refactor-log.md`: la fila de la etapa 2A suma los cambios del diálogo (`wide`, ilustración, puntos con título y apoyo).
- Sin notas en `audits/` ni `docs/` que cambien con esto.
