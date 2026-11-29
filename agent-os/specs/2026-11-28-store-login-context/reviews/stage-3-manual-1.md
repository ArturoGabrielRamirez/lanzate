# Etapa 3: prueba manual, vuelta 1 (2026-11-28)

Hecha por Arturo en local (tienda `test`, dos cuentas). Los pasos están en `stage-3-tests-1.md`.

## Hecho y aprobado
| Paso | Resultado |
|---|---|
| 1. Sin marca | Con la cuenta A logueada en la raíz, «Iniciar sesión» en la tienda entra directo. |
| 2. La pantalla | Tras cerrar sesión en la tienda, «Iniciar sesión» abre la pantalla «¿Con qué cuenta querés entrar a …?» con el marco del login, el logo, el usuario y el email de A, el aviso y los tres botones. No se entra solo: en Red no aparece `complete` hasta que se toca «Continuar como» (el foco inicial está en ese botón y Enter lo activa). |
| 3. Continuar | Vuelve a la tienda con la sesión de A. |
| 4. Usar otra cuenta | Se inició sesión con otra cuenta (B), que también quedó en la raíz; se volvió a la tienda sin ver la pantalla otra vez. |
| 6. Cancelar | Vuelve a la tienda sin sesión (la persona había cerrado la de la tienda a propósito para llegar a la pantalla) y la marca no se borra: al tocar «Iniciar sesión» otra vez la pantalla vuelve a aparecer. Es lo esperado. |

## Observación (no es de esta etapa)
En la tienda, el icono de invitada (usuario simple, sin recuadro) y el avatar de cuenta (círculo naranja con la inicial o un icono de usuario cuando la cuenta no tiene foto ni inicial) tienen estilos distintos. Se vio al entrar por `test.localhost:3000/es` y por `/es/s/test`. No lo tocó esta rama (`StorefrontAccountMenu` y el enlace de invitada son de la tienda pública). Anotado para revisar con Horacio, que está globalizando la interfaz; falta confirmar si la diferencia entre las dos direcciones es real o de la carga de la página.

## Pendiente (Arturo)
Pasos 5 (marca sin sesión en la raíz), 7 (dirección a mano sin parámetros), 8 (sin `AUTH_HANDOFF_SECRET`, S3), 9 (inglés y celular), 10 (cuenta sin email), 11 (sin conexión) y 12 (el panel sigue cerrando todo).
