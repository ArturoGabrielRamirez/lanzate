# Etapa 3: prueba manual, vuelta 1 (2026-11-27)

Navegador Chrome, tienda `test` (`test.localhost:3000`), segunda tienda `lo-de-mauri`. Parte hecha por el coordinador con el navegador y parte por Arturo. Lo que falta queda para otro momento (ver el final).

## Hecho y aprobado

| Paso | Resultado |
|---|---|
| 2. Con sesión en la raíz | Con la tienda como invitada, tocar el avatar vuelve con el menú de cuenta, sin pedir contraseña. |
| 5. Cerrar sesión en la tienda (escritorio y móvil) | La tienda queda invitada y `localhost:3000/es/dashboard` sigue abierto. En móvil se cerró en Lo de Mauri y la raíz siguió con sesión. |
| 8. Recargar después del éxito (con la sesión de la tienda abierta) | Pegar de nuevo la dirección de `complete` deja en la tienda con sesión y sin aviso. |
| 8. Código ya usado, tienda como invitada | Queda como invitada con el aviso «No pudimos iniciar tu sesión…». No se emite sesión. Ver la nota de abajo. |
| 8. Host cambiado | Un código sellado para `test.localhost` abierto en `lo-de-mauri.localhost`: aviso de falla en esa tienda y sin sesión. Con `noexiste.localhost`: 404 de la tienda. |
| 8. Tienda oculta | Con el storefront de `test` desactivado, `start` termina en la 404 de la tienda sin pasar por la raíz ni por `issue`. |
| 8. `next` hacia afuera | `next=//evil.com` termina en `http://test.localhost:3000/es`. |
| 8. Parámetros raros | `locale=fr` termina en la tienda en español con el aviso de falla, una sola vez, y `auth_notice` se borra de la dirección. |
| 9. Correo | No llegó ningún mail de enlace mágico. |
| 10. Modo ruta | `localhost:3000/es/s/test` sigue igual (sin enlaces `store-session`, misma sesión que la raíz). |

## Nota: qué aviso sale con un código ya usado

`complete` comprueba la cookie de estado antes que el token (`complete-store-session.service.ts`, línea 110). Al canjear con éxito se borra la cookie de estado (línea 166). Por eso, reusar un código ya canjeado **sin sesión** da `store_session_failed` («No pudimos iniciar tu sesión…»), no «venció o ya se usó». El aviso de «venció» (`store_session_expired`) solo sale con la cookie de estado todavía viva (código vencido o canje fallido). Es el comportamiento conservador y se deja así. El spec ya no debe prometer «venció o ya se usó» para este caso.

## Pendiente (Arturo, en otro momento o en una rama)

- **1. Sin sesión:** en incógnito, abrir la tienda, tocar el avatar, iniciar sesión con email en la raíz y volver a la tienda logueado.
- **3. Compra:** checkout precargado y el pedido en "Mis pedidos" de la tienda y en `localhost:3000/es/profile/my-orders` (crea un pedido real en la base compartida).
- **4b. Cerrar sesión en el panel:** la tienda queda como invitada y el checkout sin datos precargados; "Iniciar sesión" pide login en la raíz.
- **6. Otros dispositivos:** dos navegadores; cerrar en la tienda es local, cerrar en el panel es global. Opcional: cambiar la contraseña desde uno y ver si la sesión de la tienda del otro se cierra (decide la etapa 4 y el botón "Cerrar sesión en todos los dispositivos").
- **7. Google y Facebook:** repetir el paso 1 con cada uno.
- **8. Otro navegador:** copiar la dirección de `complete` y abrirla en otra ventana de incógnito: aviso de falla y sin sesión.
- **8. Vencido:** código ya vencido (se fabrica con el secreto local y se pone la cookie de estado a mano): aviso «El enlace… venció…».
- **8. Sin secreto:** quitar `AUTH_HANDOFF_SECRET`, reiniciar y tocar el avatar: va al login de la raíz como hoy.

Antes de mergear a `main`, además: A1 (valor de Token verifications), `AUTH_HANDOFF_SECRET` en Vercel, revisión de seguridad de Horacio y las pruebas de producción de `spec.md`.

Acordarse de **reactivar el storefront de `test`** (se desactivó para la prueba de tienda oculta).
