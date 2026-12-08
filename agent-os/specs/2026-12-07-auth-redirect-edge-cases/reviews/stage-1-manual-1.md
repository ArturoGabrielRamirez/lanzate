# Etapa 1: prueba manual, vuelta 1

Resultado: **aprobada** (2026-12-07), con un paso que no se pudo probar en vivo. Servidor en `localhost:3000`; la hizo Claude con autorización de Arturo: los pasos 3 a 5 con `curl` sin cookies, y el 6 en Chrome.

| Paso | Resultado |
|---|---|
| 1 y 2. Cancelar Google desde una página con `redirect` / desde `/es/login` | **No se pudo probar en vivo**: Google inicia solo con la única cuenta de Arturo y no hay pantalla donde cancelar. Queda por confirmar que Supabase devuelve la dirección original con `error=` agregado al cancelar de verdad. Lo cubren los tests del callback y los pasos 3 a 5, que prueban lo que hace el callback al recibir esa dirección. |
| 3. `/auth/callback?locale=es&redirect=%2Fprofile&error=access_denied` | 307 a `/es/login?info=oauth_cancelled&redirect=%2Fprofile`. |
| 4. `redirect=https%3A%2F%2Fevil.com` (y `//evil.com`) con `access_denied` | 307 a `/es/login?info=oauth_cancelled`, sin `redirect`. |
| 5. `error=server_error` y sin `code`, con `redirect=%2Fprofile` | 307 a `/es/login?error=oauth_error&message=boom&redirect=%2Fprofile` y a `/es/login?error=missing_code&message=Authorization+code+not+provided&redirect=%2Fprofile`. |
| Extra. `locale=en&error=access_denied` | 307 a `/en/login?info=oauth_cancelled`. |
| 6. Google de punta a punta desde `/es/login?redirect=%2Fprofile` | Terminó en `http://localhost:3000/es/profile`. |
| 7. Facebook | No se puede probar (botón deshabilitado hasta verificar la empresa); queda cubierto por los tests. |

Observación: antes del paso 6, el navegador tenía la sesión del panel abierta y `/es/login?redirect=%2Fprofile` redirigió a `/es/dashboard?redirect=%2Fprofile`. Es el hueco que resuelve la etapa 2.
