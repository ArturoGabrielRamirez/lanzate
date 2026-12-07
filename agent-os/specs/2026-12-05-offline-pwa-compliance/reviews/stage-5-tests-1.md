# Etapa 5, tests, vuelta 1

Resultado: **LISTO**. Los tests automatizados de la etapa pasan y queda pendiente únicamente la prueba manual.

## Tests escritos o completados

- `__tests__/features/offline/plan-offline-logout.test.ts`: ramas con pendientes, sin pendientes, sin red y sin red sin pendientes.
- `__tests__/features/offline/list-supabase-auth-storage-keys.test.ts`: fragmentos `.0`, `.1`, `-code-verifier` y exclusiones.
- `__tests__/features/offline/local-sign-out.test.ts`: detiene el refresh y limpia sesión/cookies/localStorage.
- `__tests__/features/offline/diff-offline-access.test.ts`: tiendas desaparecidas, pérdida y ganancia de `canSell`, tiendas nuevas y sin cambios.
- `__tests__/features/offline/offline-logout-dialog.test.tsx`: confirmar y cancelar.
- `__tests__/features/offline/use-offline-safe-logout.test.tsx`: sin red, `hasError`, rechazo, timeout, cola pendiente y fallo al inspeccionar la cola.
- `__tests__/features/offline/clear-offline-data.order.test.ts`: conserva o elimina la cola y mantiene el cierre ante fallos.
- Auth: siguen pasando los tests de `store-continue-actions` y de `handle-switch-account-logout`.

## Corridas

- Etapa 5: 30 tests pasan.
- Auth afectada: 17 tests pasan.
- `bunx tsc --noEmit`: pasa.
- ESLint focalizado: pasa.

## Prueba manual pendiente

1. Con una venta pendiente hecha sin conexión: cerrar sesión desde el menú. Aparecerá la cantidad; "Cancelar" no cerrará y "Cerrar sesión igual" sí cerrará. En Application → IndexedDB debe quedar `lanzate_pos` con la venta, `lanzate_offline` no debe existir y `lanzate-docs-v1` vacío; no debe haber claves `pos:` en `localStorage`.
2. Entrar con otra cuenta en el mismo aparato: la venta de la cuenta anterior no debe verse ni subirse, y el panel debe decir que hay una venta de otro usuario esperando. Al volver con la cuenta original, debe subir sola.
3. Sin pendientes: cerrar sesión no debe mostrar aviso y debe borrar todo.
4. Sin red: cerrar sesión debe hacer el cierre local manual y recargar. En Application → Cookies y Local Storage no debe quedar ninguna clave `sb-*-auth-token*`; al recargar con conexión debe pedir iniciar sesión.
5. Con una tienda y un empleado: quitarle `can_create_orders` desde otra sesión; volver a red en el aparato del empleado. Debe aparecer "Perdiste acceso a «X»" y desaparecer el catálogo de esa tienda del aparato.
6. Eliminar una cuenta de prueba: debe borrar todo, incluida la cola.
7. Wifi sin salida o `_next/*` y acciones bloqueadas: cerrar sesión no debe quedar girando; alrededor de 5 s debe cerrar de forma local y borrar todo.

## Archivos tocados

- Nuevos tests de offline listados arriba.
- Revisión 2 y estado `en tests` actualizados en la carpeta de la etapa.
