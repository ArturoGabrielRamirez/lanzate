# Etapa 6, tests, vuelta 2

## Tests escritos o corregidos
- `__tests__/features/offline/saved-data-banner.test.tsx`
  - Corregido el caso "es: copy title...": sin `readOnly` espera `Actualizado hace 5 minutos · <backOnline>` y que no aparezca "Solo lectura".
  - Nuevo caso en inglés: `Updated 5 minutes ago · You are back online: ...` y sin "Read only".
- `__tests__/features/offline/offline-freshness-stamp.test.tsx` (cubre `SavedCopyBanner`)
  - Con conexión: se ve el texto backOnline, "Actualizar" llama a `window.location.reload`.
  - Sin conexión: "Solo lectura" y sin botón (ya existía).
  - Nuevo: pasar de offline a online (evento `online`): "Solo lectura" pasa a "Ya hay conexión" + botón "Actualizar", la franja sigue y no se recarga sola.
- `__tests__/features/dashboard/new-store-card.offline.test.tsx` (no estaba desactualizado, se amplió)
  - Límite alcanzado + sin red: un solo tooltip, el de upgrade; no aparece "Necesita conexión".
  - Límite alcanzado + con red: deshabilitado, solo el de upgrade.
  - Bajo el límite + sin red: "Necesita conexión", sin el de upgrade.

## Corridas (`bun test <archivo>` uno por uno, sin integration)
- Los 3 archivos tocados: 14, 14 y 7 pasan, 0 fallan.
- Regresión de `__tests__/features/offline/*`, `dashboard/*`, `layout/*`: todo en verde (0 fallas). `layout/navigation.test.tsx` son 12 `todo` (ya era así).
- `bunx tsc --noEmit`: sin errores. `bunx eslint` sobre los 3 archivos: sin avisos.
- dbtests: no aplican a esta vuelta.

## Hallazgos
Ninguno bloqueante.
Límite de los tests: miden que el texto del segundo tooltip no aparece. No miden capas (z-index) ni la posición visual: eso va en la prueba manual.

## Prueba manual (servidor levantado, app instalada o abierta en Chrome)
Preparación: abrir `/es/dashboard` y `/es/stores/<subdominio>/operations` una vez con red, para que queden guardadas. Usuario: dueño (todo permitido). Repetir 3 con un empleado con permiso de operaciones.

1. Franja con `Item` en dashboard
   - Ruta `/es/dashboard`. DevTools > Network > "Offline" (o modo avión) y recargar.
   - Ver: franja amarilla (advertencia) hecha con el mismo estilo de las otras alertas (ícono de alerta, título "Estás viendo una copia guardada", descripción "Actualizado hace X · Solo lectura: necesita conexión para guardar cambios"). Sin botón "Actualizar".
2. Franja en operations
   - Ruta `/es/stores/<subdominio>/operations`, mismo procedimiento. Ver lo mismo que en 1. Los botones que escriben (editar sucursal, cerrar turno, editar imágenes) deshabilitados con tooltip "Necesita conexión".
3. Un solo tooltip en "Crear tienda" con plan al límite
   - Con una cuenta FREE que ya tiene el máximo de tiendas, en `/es/dashboard`.
   - Con red: pasar el mouse sobre "Crear tienda": ver solo el tooltip de upgrade ("Actualiza a PRO para mas tiendas"). Nada detrás.
   - Sin red (Offline): pasar el mouse otra vez: sigue viéndose solo el de upgrade, sin "Necesita conexión" por detrás.
   - Con una cuenta bajo el límite y sin red: botón deshabilitado y tooltip "Necesita conexión". Con red: botón activo, abre el diálogo.
   - En celular (o responsive): tocar el botón al límite muestra el aviso (toast) de upgrade.
4. Volver a Online
   - En `/es/dashboard` desde copia guardada (paso 1), apagar "Offline" sin recargar.
   - Ver, sin recargar: la franja sigue, la descripción dice "Actualizado hace X · Ya hay conexión: actualizá para ver lo último" y aparece el botón "Actualizar". "Crear tienda" vuelve a habilitarse.
   - Tocar "Actualizar": la página se recarga y la franja ya no está (página fresca). Repetir en operations.
   - Recargar a mano con red: tampoco hay franja.
5. Fuera del alcance de los tests: ver visual en claro/oscuro y en pantalla angosta (la descripción debe poder partirse en varias líneas, sin cortarse), y probar con otro idioma (en inglés: "You are viewing a saved copy", "Updated ... ago · You are back online: refresh to see the latest").
6. Navegar dentro de la app (dashboard a una tienda y volver) con red: la franja no reaparece.
