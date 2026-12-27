# Etapa 3: prueba manual, vuelta 1

Resultado: **aprobada** (2026-12-07). Servidor en `localhost:3000`; la hizo Claude en Chrome con autorización de Arturo, sobre `lo-de-mauri.localhost:3000`.

| Paso | Resultado |
|---|---|
| 1. Sin sesión, ancho completo | Botón redondo naranja con el icono de usuario (ya no un icono suelto). Clic: menú con «Iniciar sesión». |
| 2. Clic en «Iniciar sesión» | Llega a «¿Con qué cuenta querés entrar a Lo de Mauri?» (había sesión abierta en `localhost:3000`); «Continuar como» vuelve a `lo-de-mauri.localhost:3000/es` con la sesión iniciada. |
| 3. Menos de 1024 px | Con un iframe de 796 px, el botón nuevo queda oculto (`Mi cuenta`, `visible=false`) y se ve el drawer «Navegación» con Inicio, Productos e Iniciar sesión. |
| 4. Con sesión | Avatar y menú sin cambios: Mis pedidos, Perfil y Cerrar sesión; Cerrar sesión vuelve a la tienda. |
| 5. Inglés (`/en`) | Botón «My account»; ítem «Log in». |
| 6. Teclado | Esc cierra y el foco vuelve al botón «Mi cuenta». Enter abre y deja el foco en el ítem (un `<a>` con rol `menuitem`). Enter sobre el ítem navega al login. |

Observaciones: con un solo ítem el foco cae directo en él al abrir (comportamiento normal de Radix); no hace falta la flecha abajo. La primera carga de cada ruta tardó 14-20 s (compilación de desarrollo) y la pestaña se colgó una vez al principio; se resolvió abriendo una pestaña nueva.
