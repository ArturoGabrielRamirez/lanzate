# Revisión de código, etapa 0, vuelta 1

Resultado: LISTO. Sin bloqueantes ni importantes. Estado de la etapa: en tests.

## Verificado
- `product-expiry-toggle.tsx:39-40`: `setTracksExpiry(!checked)` antes del toast; el toast usa `translateMessageKey(result.message, tGlobal, t('loadError'), result.messageValues)`. Con `message` vacío devuelve `loadError`.
- `product-admin-detail-tabs.tsx:31`: mismo patrón. `tGlobal = useTranslations()` sin namespace.
- La clave `errors.productExpiry.productHasUntrackedStock` está en `messages/es.json:1114` y `messages/en.json:1092`, dentro de `errors.productExpiry`. Viene de `features/product-expiry/constants/messages.ts:40`.
- `grep loadError` en `features/products`: no queda otro lugar que active vencimientos y muestre siempre `loadError` (las otras dos coincidencias son estados de error de listas).
- Verificaciones de código de tasks.md correctas: `map-form-state-to-update-input.ts:96-132` (no envía `tracksExpiry` ni `initialBatch`; lee `configurations.tracksExpiry` en la 115), `schema.prisma:1974` (`batchCode String?` sin unicidad), `product-expiry.schema.ts:29-32` y `:50-53` (`yup.date()` sin `min`).
- `bunx tsc --noEmit` y `bunx eslint` sobre los dos archivos: sin errores.
- No se tocó nada fuera de alcance (git status: solo los dos componentes y tasks.md).
- La casilla del coordinador (avisar a Arturo) sigue sin marcar. Correcto.

## Hallazgos
- Menor, sin acción: falta el test del comportamiento (lo escribe el tester en la etapa de tests).

## Preguntas
Ninguna.

## Documentación
- tasks.md: estado de la etapa 0 pasado a `en tests`; la sección «Lo que cambió al implementar (etapa 0)» es cierta.
- spec.md y refactor-log: sin cambios (no hay componentes de UI nuevos ni reemplazados). No hay notas en audits/docs que esta etapa cierre.

## Archivos tocados por la revisión
- agent-os/specs/2026-11-30-expiry-activation-with-lots/tasks.md
- agent-os/specs/2026-11-30-expiry-activation-with-lots/reviews/stage-0-code-review-1.md
