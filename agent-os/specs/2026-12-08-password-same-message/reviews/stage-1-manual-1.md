# Etapa 1: prueba manual, vuelta 1

Resultado: **aprobada** (2026-12-08). Servidor en `localhost:3000`. Los pasos que no cambian datos los hizo Claude en Chrome con autorización de Arturo, con valores de prueba (no la contraseña real de la cuenta); los que sí cambian datos los hizo Arturo.

| Paso | Quién | Resultado |
|---|---|---|
| 1. Perfil, misma contraseña en «actual», «nueva» y «confirmar» (`/es/profile/password`) | Claude | Bajo «Nueva contraseña» aparece «La contraseña nueva tiene que ser distinta de la actual»; sin aviso de éxito. |
| 3. «Actual» incorrecta y «nueva» igual a ella | Claude | Mismo mensaje; no dice si la actual es correcta. |
| 4. Cambio normal (actual correcta, nueva distinta) | Arturo | OK: aviso de éxito y cierre de las otras sesiones como antes. |
| 5. Inglés (`/en/profile/password`) | Claude | «The new password must be different from your current one». |
| 6. Recuperación por correo con la contraseña vigente, y después con otra distinta | Arturo | OK: mensaje neutro «Elegí una contraseña distinta de la que usabas antes»; con otra distinta se restablece. |
| 2. Otra sesión sigue abierta y sin actividad nueva; 7. Sin red; 8. Móvil | — | No probados: los tests lo cubren (la validación ocurre antes de cualquier llamada a Supabase, sin cerrar sesiones ni registrar actividad). |
