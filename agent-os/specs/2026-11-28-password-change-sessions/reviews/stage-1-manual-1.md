# Etapa 1: prueba manual, vuelta 1 (2026-11-29)

Hecha por Arturo en local (cuentas de Horacio y propia, dos navegadores, tiendas `test`, `lo-de-mauri`). Los pasos están en `stage-1-tests-1.md`.

## Resultado: aprobada

| Paso | Resultado |
|---|---|
| 0. Control con cuenta de Google | **B quedó afuera:** Supabase ya cierra las otras sesiones al agregar una contraseña. El paso 1 no distingue entre el código nuevo y Supabase; `others` queda como defensa. No es un bug. |
| 1. Cambio desde el perfil | A sigue con sesión y ve «Contraseña actualizada. Cerramos tus otras sesiones por seguridad.»; B y las tiendas de ambos navegadores pierden la sesión. B necesita una recarga para enterarse (esperado). |
| 2. La sesión de A sigue sirviendo | Cambiar de nuevo la contraseña funciona. |
| 3. Segunda tienda | Las dos tiendas de cada navegador quedan como invitadas. |
| 4. Olvidé mi contraseña | B estaba logueado antes del enlace; tras restablecer sale «Contraseña restablecida. Cerramos tus otras sesiones por seguridad. Ya podés iniciar sesión.» y B va a `/login`. |
| 5. Error de reautenticación | Con la contraseña actual mal, B sigue con sesión. |
| 6. Inglés y español | Los avisos salen bien en los dos idiomas. |
| 8. Sin cambios en lo demás | Cerrar sesión desde el panel y desde una tienda se comporta como antes. |

## Hallazgos (ninguno es de esta rama; van a ramas aparte)
1. `proxy.ts:106` redirige a `/login?callbackUrl=<ruta>` pero el login lee `redirect`: nadie lee `callbackUrl`, así que tras iniciar sesión siempre cae en `/dashboard`. Se resuelve en la rama del proxy.
2. En un subdominio, el avatar y el icono de invitada de la tienda se ven distintos a los de la raíz. Se mira en la rama del proxy.
3. Con la contraseña nueva igual a la actual, Supabase rechaza y las dos acciones muestran el error genérico. Perfil: avisar claro (la persona ya escribió la actual). «Olvidé mi contraseña»: mensaje neutro, para no confirmar la contraseña a quien tenga solo el enlace.
4. `lo-de-mauri.localhost:3000/en/s/test` muestra la tienda `test` con el dominio de otra tienda: la ruta `/s/<tienda>` parece no compararse con el subdominio. A revisar con Horacio.
5. Un «unexpected response received from the server» de la consola en una pestaña con la sesión cerrada, y un error de Turbopack («module factory is not available», módulos de media, no tocados): se creen de desarrollo; sin repetir tras reiniciar.
