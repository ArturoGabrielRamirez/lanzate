# Etapa 2b, revisión de código, vuelta 3 (correcciones de stage-2b-manual-1.md)

Veredicto: LISTO. Sin bloqueantes ni importantes. `bunx tsc --noEmit` y `bunx eslint` sobre los archivos: sin errores.

## "Ir al inicio" siempre visible
- Con el dashboard guardado: `pickCachedDocument` lo elige, o el del otro idioma si el guardado es del otro. Sin guardar: devuelve `offlineFallbackPath` y `handlePrivateDocument` sirve la pantalla (`readOfflineScreen`, con caída al otro idioma). No rompe: el botón recarga la pantalla en el peor caso.
- La hipótesis del idioma es plausible y coherente con `readOfflineScreen` y `pickCachedDocument`; no se reprodujo, y con el cambio ya no importa.
- "Ir a vender" sigue condicionado a `/<idioma>/new-sale` (aún no se guarda hasta la etapa 4). Observación menor (no bloquea): ese chequeo usa el idioma exacto, sin la caída al otro idioma que sí tiene el worker; hoy es inocuo.
- El comentario del componente y el JSDoc son correctos. Los 3 tests rojos de `offline-page-content.test.tsx` son esperados (los actualiza el tester).

## Radio de `EmptyState`
- `Item` default `lg` y ícono `md`; `control` = `rounded-[4px]` existe en `Item` y `itemIconContainerVariants`, igual que los campos. Marco e ícono ahora usan el mismo valor.
- Único uso con `rounded` explícito: `order-detail-empty-state.tsx` (`control`), ahora redundante pero consistente. Ningún uso diverge.
- La tienda pública (`features/storefront`, `app/[locale]/s/`) no usa `EmptyState`.
- `stories/item.stories.tsx` usa `Item` directo, no cambia.
- Efecto visual en ~35 pantallas: es el cambio pedido; conviene un vistazo manual rápido.

## Documentación
- `refactor-log.md`: fila del catálogo actualizada y agregada fila de historial (faltaba) tras la última fila de la tabla.
- `spec.md`: línea en "Lo que cambió al implementar". `tasks.md`: etapa 2b en `en tests`.
