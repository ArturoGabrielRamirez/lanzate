# Etapa 2: prueba manual, vuelta 1

Resultado: **aprobada** (2026-12-07), salvo los pasos 9 y 11. Servidor en `localhost:3000`; la hizo Claude en Chrome con autorización de Arturo, con la sesión de Google que quedó abierta (cuenta propia de la app). Los casos de redirección se siguieron con `fetch` desde la página, que respeta las cookies reales del navegador.

| Paso | Resultado |
|---|---|
| 1. `/es/login?redirect=%2Fdashboard%2Fstores` | Termina en `/es/dashboard/stores`. |
| 2. `/en/signup?redirect=%2Fprofile` | Termina en `/en/profile`, sin `/en/en`. |
| 3. `redirect=%2Fdashboard%2Fstores%3Ftab%3D2` | Termina en `/es/dashboard/stores?tab=2`. |
| 4. `redirect=%2Flogin` y `%2Fsignup` | `/es/dashboard`, sin bucle. |
| 5. `https%3A%2F%2Fevil.com`, `%2F%2Fevil.com` y sin `redirect` | `/es/dashboard`. Ninguno sale del sitio. |
| 6. `redirect=http://lo-de-mauri.localhost:3000/es` | Termina en `http://lo-de-mauri.localhost:3000/es` (la tienda). |
| 7. Sin sesión, login con `redirect` | Cubierto por la etapa 1 del spec anterior (el login vuelve al destino). |
| 8. `/es/store-session/continue` | Sin cambios: no entra a la rama (responde igual que antes). |
| 9. Cuenta con borrado pendiente | **No probado** (no hay una cuenta así); cubierto por tests: la rama sigue antes de la compuerta `deletion_pending`. |
| 10. Corte del bucle con la cookie | Con la cookie vencida, `/en/signup?redirect=%2Fprofile` va a `/en/profile` y deja `lz-auth-redirect-hop`; la segunda apertura dentro de los 30 s va a `/en/dashboard` y la borra; la tercera vuelve a `/en/profile`. |
| 11. Tienda sin traspaso de sesión (`AUTH_HANDOFF_SECRET` ausente) | **No probado**: el traspaso está activo en local. |
| 12. `%2FLOGIN`, `%2Fes%2Flogin`, `%2F%256Cogin` | `/es/dashboard`. (`/login;x`: la herramienta de pruebas ocultó la salida; cubierto por tests.) |

Observación: abrir dos destinos válidos seguidos en menos de 30 segundos manda el segundo a `/dashboard` (la cookie de un salto). Es el borde aceptado en el spec (secciones 4.2 y 8): la cookie es del navegador y vale 30 s.
