# Etapa 2: prueba manual, vuelta 1

Resultado: **aprobada** (2026-12-07). Servidor en `localhost:3000`; la hizo Claude en Chrome con autorización de Arturo, con una cuenta propia de la app para el paso 4.

| Paso | Resultado |
|---|---|
| 1. `lo-de-mauri.localhost:3000/en/s/test?x=1` | 307 a `/en`; Chrome terminó en `http://lo-de-mauri.localhost:3000/en`, sin `?x=1`. |
| 2. `lo-de-mauri.localhost:3000/s/test` | 307 a `/es`; Chrome terminó en `/es` de lo-de-mauri. |
| 3. `lo-de-mauri.localhost:3000/en/s/lo-de-mauri` | 200, sin redirección (comprobado con `curl`). |
| 4. Menú de cuenta con sesión | Mis pedidos (`/es/s/lo-de-mauri/my-orders`) y Perfil (`/es/s/lo-de-mauri/profile`) cargan; Cerrar sesión vuelve a `/es/s/lo-de-mauri` con el icono de invitado. Solo versión de escritorio; el menú móvil queda para que lo mire Arturo. |
| 5. `localhost:3000/es/s/test` | 200, sin redirección (modo ruta, sin cambios; `curl`). |
| 6. Productos y carrito | `/es/s/lo-de-mauri/products` muestra los 10 productos; el carrito abre vacío; sin redirecciones raras. |

Observaciones: la primera carga de cada ruta tardó 7-8 s (compilación de desarrollo). En el login, el campo de contraseña vino autocompletado por el navegador pero vacío, y el envío no avanzó hasta escribirla; es del autocompletado, no de esta etapa.
