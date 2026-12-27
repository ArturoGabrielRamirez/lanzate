# Etapa 6, revisión de código, vuelta 1

Resultado: LISTO. `bunx tsc --noEmit` (sin errores fuera de `__tests__/`) y `bunx eslint` sobre los archivos: limpios.

## Verificado
- La franja sale solo de `GET_SERVE_INFO` (`read-serve-info.ts`); no hay comparación de relojes. Sin service worker, sin respuesta o `savedAt` ausente: no hay franja.
- Almacén externo (`offline-freshness-store.ts` + `useSyncExternalStore`, snapshot de servidor "no es copia"): aceptable. La franja solo vale en la ruta del primer documento y se borra al desmontarse, así que una navegación del lado del cliente no arrastra una copia vieja. Es una decisión anotada en `spec.md`.
- Botones que escriben: Crear tienda, Editar sucursal, logo/portada y Cerrar turno, deshabilitados sin conexión con `offline.saved.needsConnection`. `Button` ya deja el tooltip en botones deshabilitados (`pointerEvents: auto`). `useIsOnline` arranca en `true` en el servidor: sin falso "sin conexión" al hidratar.
- `offline.page.noDataYet`, `copyTitle` y `needsConnection` existen en es y en.

## Tarea opcional del foco: aceptable
La renovación al volver el foco (spec 4.5, paso 5) estaba marcada como opcional/fase 2 en spec y tasks, no rompe ningún requisito (los datos viejos siguen rotulados) y el implementador lo dejó anotado en tasks y en "Lo que cambió al implementar". Su test opcional tampoco corresponde.

## Hallazgos
1. menor, `features/offline/components/saved-copy-banner.tsx:26`: `useEffect(() => clearOfflineFreshness, [])` en modo estricto de desarrollo corre el cleanup en el montaje simulado. Hoy es inofensivo porque la respuesta del service worker llega después, pero es frágil si algún día la respuesta llega antes de hidratar. Sin cambios por ahora.
2. menor, `edit-store-images-button.tsx`: `cloneElement` sobre `trigger` solo aplica `disabled` si el disparador lo entiende; el clic igual se bloquea con la guarda del `onClick`. Aceptable.

## Preguntas para el usuario
Ninguna.

## Documentación
- `tasks.md`: Estado de la etapa 6 pasa a `en tests`.
- `spec.md`: ya tenía las dos líneas de la etapa 6 en "Lo que cambió al implementar".
- `agent-os/refactor-log.md`: fila nueva de la etapa 6.
- Sin audits ni `docs/*.md` afectados.
