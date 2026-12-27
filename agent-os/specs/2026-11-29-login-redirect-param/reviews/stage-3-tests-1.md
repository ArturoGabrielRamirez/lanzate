# Etapa 3, pruebas, vuelta 1

## Tests escritos
`__tests__/features/storefront/storefront-guest-menu.test.tsx` (3 casos, `render-with-intl`, sin mocks):
1. El botón se llama «Mi cuenta» y el menú arranca cerrado.
2. Al abrir aparece «Iniciar sesión» dentro de un `<a>` con href que contiene `/login` o `/auth/store-session/start`.
3. No aparece «Cerrar sesión».

## Corridas
- `bun test __tests__/features/storefront/storefront-guest-menu.test.tsx` (ruta completa, un archivo): 3 pass, 0 fail.
- `bun test __tests__/features/storefront/storefront-logout-menus.test.tsx`: 3 pass, 0 fail (solo avisos de Radix sobre `Description`, ya existentes).
- Archivos que agarra el filtro `storefront-guest-menu` / `storefront-logout`: los dos de arriba (y el componente, que no es test). Ningún `*.integration.test.ts`.
- `bunx eslint` sobre el test nuevo: sin errores. `bunx tsc --noEmit`: sin errores.
- dbtests: no aplican a esta etapa.

## Hallazgos
Ninguno.

## Prueba manual
Usuario: sin sesión salvo el paso 4 (cualquier cliente de la tienda con sesión).
1. Sin sesión, en `http://test.localhost:3000/es` a ancho completo: botón redondo con el icono de usuario (no un icono suelto). Clic: menú con «Iniciar sesión».
2. Clic en «Iniciar sesión»: llega al login y, tras iniciar sesión, vuelve a la tienda.
3. Menos de 1024 px: `resize_window` no cambia el viewport, así que abrir la tienda dentro de un iframe de ancho fijo (por ejemplo 800 px) y comprobar que el drawer (Inicio, Productos, Iniciar sesión) sigue como antes y que no se ve el botón redondo.
4. Con sesión: el botón y el menú de cuenta no cambiaron (avatar, «Cerrar sesión»).
5. Cambiar a inglés (`/en`): el menú dice «Log in» y el botón «My account» (según messages/en.json).
6. Teclado: Tab hasta el botón (se ve el foco), Enter abre, flecha abajo mueve al ítem, Enter en el ítem navega al login, Esc cierra y devuelve el foco al botón.
No cubierto por tests: aspecto visual, redirección de vuelta tras el login, ancho de pantalla.
