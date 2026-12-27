# Etapa 5, tests, vuelta 2

Resultado: **LISTO** (sin hallazgos bloqueantes ni importantes). Informe devuelto por `feature-tester` y guardado por el coordinador, porque el agente no puede escribir en `reviews/`.

## Corridas

- Los filtros `offline`, `auth` y `profile` de `bun run test` agarran archivos `*.integration.test.*` (1, 6 y 2). Por eso el tester armó la lista de archivos sin esos y la pasó por nombre, y comprobó que ninguno de los que corrieron es de integración. **No usar `bun run test <filtro>` suelto.**
- offline: 82 archivos, 1061 tests, 0 fallas.
- auth: 73 archivos, 1150 tests pasan y 3 fallan, todos de `__tests__/features/cash-registers/balance-components.test.tsx` ("el botón para volver lleva a Analíticas"). Entró por coincidencia de nombre con `components.test.tsx`; no es de la etapa 5 y no se averiguó si ya fallaba antes.
- profile: 13 archivos, 145 tests, 0 fallas.
- `bunx tsc --noEmit`: exit 0. `bunx eslint` sobre los 8 archivos nuevos: sin avisos. Sin `dbtests` en la etapa.

## Cobertura que ya existía (auditada)

`plan-offline-logout`, `list-supabase-auth-storage-keys`, `local-sign-out`, `diff-offline-access`, `offline-logout-dialog`, `clear-offline-data(.order)`, `count-pending-offline-logout-items`, `clear-device-after-account-deletion`, `revalidate-offline-access` (tope de 15 s, respuesta tardía, época, cambio de dueño, tres valores de retorno), `offline-bootstrap` (tope solo con `answered`, `online` que lo ignora, ráfaga, promesa compartida, desmontaje, aviso una vez), `store-continue-actions` y `account-removed-handler`. El cambio de usuario sin pasar por el cierre lo cubren `clearSnapshotsIfOtherOwner` (test propio, y orden en el bootstrap) y `SET_OWNER` (`sw-handlers.test.ts`).

## Huecos encontrados y tests escritos

1. `__tests__/features/offline/use-offline-safe-logout.matrix.test.tsx`: matriz del hook, 18 casos (online/offline x 0/N/null, confirmar/cancelar, hasError, acción que no responde, localSignOut que falla, doble clic, reconteo antes de borrar).
2. `__tests__/features/offline/offline-bootstrap.throttle.test.tsx`: ventana de 5 min con reloj falso, 9 casos.
3. `__tests__/features/sales/queue-databases-onversionchange.test.ts`: `onversionchange` en las dos colas, 6 casos (cierra el arrastre M9 de la etapa 3b, que no tenía test).
4. `__tests__/features/layout/components/user-avatar-menu-logout.test.tsx`: 7 casos.
5. `__tests__/features/dashboard/logout-button.test.tsx`: 8 casos.
6. `__tests__/features/auth/store-session/store-continue-actions-offline-logout.test.tsx`: 5 casos.
7. `__tests__/features/user-profile/danger-zone-container-device-clear.test.tsx`: 3 casos (orden `finalize`, `signOut`, limpieza del aparato y redirección a los 3 s).
8. `__tests__/features/offline/offline-stage-5-limits.test.ts`: fija los límites de 5 s, 15 s y 3 s.

Sin test: bootstrap y `revalidateOfflineAccess` reales juntos con el servicio colgado (cada pieza está probada por separado; lo cubre la prueba manual 8), y `localSignOut` real contra el navegador (solo manual).

## Hallazgos

1. **Menor, filtros del estándar.** `bun run test offline` suelto ejecuta `offline-replay.integration.test.ts`, que importa `prisma` y escribe en la base real. Propuesta: que `scripts/run-unit-tests.ts` excluya `.integration.`, o correr siempre con lista de archivos. (El coordinador la corrió suelta varias veces antes de leer esto: ver el aviso en la conversación.)
2. **Menor, ajeno a la etapa.** `cash-registers/balance-components.test.tsx` falla con 3 tests; aparece con el filtro `auth` por el nombre del archivo.

## Preguntas para el usuario

Ninguna.

## Prueba manual (resumen; los pasos completos se entregaron a Horacio en la conversación)

Con `bun run build && bun start` y DevTools → Application (IndexedDB `lanzate_offline` y `lanzate_pos`, Cache Storage `lanzate-docs-v1`, Cookies `sb-*-auth-token*`, Local Storage `pos:*` y `sb-*`). Cuentas: dueño A con tienda y caja, cuenta B, empleado E con `can_create_orders` y una cuenta desechable.

1. Con pendientes y red: diálogo con la cantidad; "Cancelar" no cierra; "Cerrar sesión igual" borra `lanzate_offline`, `docs`, `pos:*` y cookies `sb-*`, y conserva `lanzate_pos`. Repetir desde el botón del dashboard y desde "Usar otra cuenta".
2. Sin red y con pendientes: el diálogo también aparece; al confirmar, cierre local manual con recarga completa, sin cookies `sb-*` (con `.0`, `.1` y `-code-verifier`) y con la cola conservada.
3. Conteo desconocido (difícil de provocar): diálogo "No pudimos revisar tus cambios pendientes"; confirmar conserva la cola.
4. Sin pendientes: sin diálogo, cierra directo y borra todo; también sin red.
5. Reconteo antes de borrar: con dos pestañas, una venta encolada mientras la acción de cierre está en vuelo debe conservarse.
6. Otra cuenta en el mismo aparato: la venta de A no se ve ni se sube con B; con A vuelve a subir sola. Cambio de usuario sin cierre: `docs` se vacía y `lanzate_offline` se rehace para B.
7. Cuenta eliminada (desechable): se borra todo, cola incluida, `localStorage` y `sessionStorage`; redirige a `/login?message=account_deleted` a los ~3 s.
8. Wifi sin salida: el cierre no queda girando; a los ~5 s hace el cierre local manual.
9. Revalidación: toast "Perdiste acceso a «X»" al volver la red con `can_create_orders` quitado; los datos de esa tienda desaparecen de IndexedDB; `online` siempre revalida; el tope de 5 min solo vale para foco y visibilidad; tope de 15 s con wifi sin salida; sesión vencida: un solo toast y no se borra nada.
10. Dos pestañas y el borrado de IndexedDB: no queda bloqueado más de unos segundos.

**Limitación conocida (no es una prueba que deba pasar):** al perder una tienda, su URL guardada en la caché `docs` no se borra; se difiere a la etapa 8 (`DELETE_DOCS`).
