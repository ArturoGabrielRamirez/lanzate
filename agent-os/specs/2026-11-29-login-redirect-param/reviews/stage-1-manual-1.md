# Etapa 1: prueba manual, vuelta 1 (2026-12-02)

Hecha por Arturo en local (ventana privada y navegador normal, servidor en `http://localhost:3000`). Los pasos están en `stage-1-tests-1.md`.

## Resultado: aprobada

| Paso | Resultado |
|---|---|
| 1. Español con correo | De `/es/dashboard/stores?tab=2` sin sesión va a login y, al iniciar sesión, vuelve a esa dirección exacta (con `?tab=2`, sin `/es/es`). Salió «No encontramos esta página» porque **esa ruta no existe**: fue un ejemplo mal elegido por el tester; el redirect funcionó. Para repetirlo con una ruta real: `/es/stores?tab=2`. |
| 2. Inglés con correo | `/en/login?redirect=%2Fprofile` → al iniciar sesión, `/en/profile`, sin `/en/en`. |
| 3. Google | Igual que 1 y 2: vuelve a la ruta pedida. |
| 4. Parámetros ajenos | `/es/dashboard?message=hola` → `/es/login?redirect=%2Fdashboard%3Fmessage%3Dhola`; el login no muestra el mensaje; al iniciar sesión vuelve a `/es/dashboard?message=hola`. |
| 5. Ruta de más de 1024 caracteres | No probado a mano (opcional); lo cubren los tests. |
| 6. Facebook | No probado: el botón está deshabilitado hasta que se verifique la empresa. Usa el mismo código de redirect que Google; repetir el paso 1 al habilitarlo con la cuenta de prueba. |

## Deuda anotada (fuera de alcance)
`app/auth/callback/route.ts:62-80`: si se cancela Google o Facebook, o falla el código, el callback vuelve al login sin `redirect` y al entrar se cae en `/dashboard`.
