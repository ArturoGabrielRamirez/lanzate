# Etapa 14a: prueba manual, vuelta 1

Hecha el 2026-11-13 por Arturo, con Claude manejando el navegador del dueño. Tienda `test` ("Maxikiosco El Rincón"), con la cuenta de prueba `arturo.gabriel.ramirez@outlook.com` como empleado (ventana privada, otra sesión). Contra la base real: `.env` apunta a Supabase. **No se tocó a Horacio**, único otro empleado activo de la tienda.

## Resultado: lo que se pudo ver pasó

| Prueba (`stage-14a-tests-1.md`) | Resultado |
|---|---|
| A.6. Invitación normal a alguien que nunca fue empleado | Pasó. Quedó activo y la invitación dejó de figurar como pendiente. Alta de cuenta, mail de confirmación y términos se pidieron antes de poder aceptar |
| A.5. Empleado activo que acepta otra invitación | Pasó. Salió "You're already part of this store's team. Ask the owner to change your permissions from Employees.", la invitación dejó de figurar como pendiente y los permisos no cambiaron (seguían las dos de órdenes, sin "Ver reportes" ni "Gestionar empleados" de la invitación) |
| A.5. Quitado, invitado de nuevo y aceptación | Pasó. Volvió como activo con los permisos de la invitación nueva (órdenes y "Crear productos") |
| A.3. Editar permisos | Pasó. "Empleado actualizado exitosamente" y el permiso quedó guardado |
| A.1. Quitar a un empleado sin turno | Pasó. "Empleado removido exitosamente", la fila salió de activos |
| A.2. Renunciar | Pasó, pero ver el hallazgo 1: hubo que darle "Gestionar empleados" para encontrar el botón. Del lado del dueño dejó de figurar como activo |

## No se pudo ver

- **Quitar "Operar caja" (A.3, segunda parte):** los permisos de caja no aparecen en los diálogos de la tienda `test`, porque la bandera de cajas está apagada ahí (solo `lo-de-mauri` está en `CASH_REGISTERS_PREVIEW_STORE_IDS`).
- **B.1 a B.4 (turno abierto al dar de baja y pantalla de Cajas):** necesitan abrir un turno desde el POS (etapa 9, ya integrada en `dev` pero no en esta rama) en una tienda con cajas prendidas. Los cubre `employee-lifecycle-blockers.dbtest.ts` (23 de 23).
- **A.4 (la pantalla de Cajas carga tras una baja):** misma causa, la tienda `test` no la tiene.
- **Mails, versión en celular, modo avión:** no se probaron.

## Qué queda para la rama de la 14b

B.1 a B.4 y la parte de "Operar caja" de A.3 se prueban a mano en la rama de la etapa 14b, que parte de un `dev` con las etapas 9 y 10 integradas: ahí hay POS con turnos y se puede usar una tienda con cajas prendidas.

## Hallazgos de esta prueba

1. **Un empleado sin "Gestionar empleados" no puede renunciar desde la interfaz.** El botón "Renunciar al equipo" está en `EmployeeRowActions`, dentro de la pantalla de Empleados, que exige `can_manage_employees`. Sin ese permiso la pantalla no figura en el menú y la URL da "no encontrado". Anterior a la etapa 14a y fuera de su alcance.
2. **El encabezado público muestra "Access" aunque haya sesión iniciada** (`IndustrialLandingHeader`, usado por la página de invitación y la landing). Menor. Fuera de esta etapa.
3. **El aviso de la consola "Encountered a script tag while rendering React component"** sale en cualquier página, desde `ThemeProvider` (`next-themes`) en `RootLayout`. Es de desarrollo con React 19 y no lo toca la etapa.
4. **Texto del aviso de aceptación:** se vio en inglés (la URL era `/en/`). Falta verlo en `/es/invite/<token>`.
