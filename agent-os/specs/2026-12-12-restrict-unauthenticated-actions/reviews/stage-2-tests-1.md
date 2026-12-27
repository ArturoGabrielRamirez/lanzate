# Etapa 2 (Navi, lista de tiendas y cuota): tests, vuelta 1

Fecha: 2026-12-12. Resultado: **todo verde**. Estado de la etapa: `lista para QA manual` (la prueba manual queda pendiente hasta decidir lo de Navi en el lanzamiento, refactor-log sección 6).

## Tests escritos

`__tests__/features/ai-assistant/navi-store-quota-auth.test.ts` (nuevo, unitario, sesión y datos simulados, 11 casos):

- `getNaviStoreListAction`
  - sin sesión: `hasError`, mensaje `auth.errors.notAuthenticated`, no se lee ninguna tienda;
  - sin sesión aunque el cliente mande un `userId`: sigue en error;
  - usa el `dbUser.id` de la sesión (`findUserStoresData('session-user')`) aunque se pase `'otro-usuario'`;
  - camino feliz: devuelve solo `id`, `name`, `subdomain`, `role` (dueño y empleado);
  - sin tiendas: lista vacía, no error.
- `getQuotaStatusAction`
  - sin sesión: `hasError`, no se lee suscripción ni cuota;
  - usa el `dbUser.id` de la sesión e ignora `userId` y `planType: 'ENTERPRISE'` enviados;
  - plan de la suscripción (PRO);
  - sin suscripción: FREE;
  - camino feliz: devuelve lo que calcula el servicio;
  - si el servicio de cuota falla: `hasError`, sin excepción al cliente.

Tests existentes adaptados (solo se quitó `planType`):
- `navi-offline-rejections.test.tsx`: `:54` (`useNaviChat`), `:129` (props de `NaviChatCard`) y el mock `getNaviStoreListAction` (`:17`) sin parámetro.
- `panel.test.tsx:144`: fuera `planType` de `defaultProps`.

No se escribieron dbtests: la etapa solo hace lecturas y no hay transacciones ni restricciones nuevas. `TEST_DATABASE_URL` no está definida, así que no se corrió `test:db` (no hacía falta).

## Corridas

Filtros usados (cada uno agarra un solo archivo, comprobado con `find` antes de correr; ningún `*.integration.test.ts`, nunca `bun run test` sin filtro):

| Filtro | Archivo | Resultado |
|---|---|---|
| `navi-store-quota-auth` | `__tests__/features/ai-assistant/navi-store-quota-auth.test.ts` | 1/1, 11 pasan |
| `ai-assistant/panel.test` | `__tests__/features/ai-assistant/panel.test.tsx` | 1/1, 5 pasan |
| `navi-offline-rejections` | `__tests__/features/ai-assistant/navi-offline-rejections.test.tsx` | 1/1, 10 pasan |
| `private-shell` | `__tests__/features/layout/private-shell.test.tsx` | 1/1, 15 pasan |
| `features/ai-assistant` | los 14 archivos `*.test.ts(x)` del área (los `dbtest` quedan afuera) | 14/14, 96 pasan, 0 fallan |

- `bunx tsc --noEmit`: 0 errores en total (el error de `navi-offline-rejections.test.tsx:54` que mencionó la revisión quedó resuelto).
- `bunx eslint` sobre los 3 archivos tocados: `navi-store-quota-auth.test.ts` y `navi-offline-rejections.test.tsx` limpios. `panel.test.tsx` tiene 11 errores `no-unused-vars` en las líneas 27-61 (mocks de framer-motion); son previos, no están en las líneas que toqué (solo borré `planType`).

## Hallazgos

Ninguno bloqueante. Menores (heredados de la revisión): `use-navi-stores.ts` conserva `userId` solo como dependencia del efecto; lint preexistente en `panel.test.tsx`.

Límite de lo cubierto: los tests con la acción real prueban que se usa la sesión, pero no que `requireAuth` real rechace sin cookie (eso es de otra etapa y se cubre con la prueba manual de abajo).

## Prueba manual (Arturo, Chrome en local) — PENDIENTE hasta decidir lo de Navi en el lanzamiento (refactor-log, sección 6)

1. Dueño con al menos una tienda y una tienda donde además sea empleado (si no tiene, crear la invitación): entrar a `/es/dashboard`. Esperado: el panel/tarjeta de Navi carga la lista de tiendas (propias y de empleado, cada una con su rol) y el selector aparece; sin error en consola ni en la pestaña Red (acciones sin argumentos en el cuerpo).
2. Abrir el panel de Navi. Esperado: el contador "X mensajes restantes este mes" se carga y coincide con el plan de la cuenta (FREE por defecto; PRO si tiene suscripción activa). Mandar un mensaje y ver que el contador baja.
3. Empleado (con permiso de acceso a la tienda): iniciar sesión con ese usuario, repetir 1 y 2. Esperado: ve solo las tiendas donde es dueño o empleado activo y su propia cuota.
4. Entrar a `/es/stores` y comprobar que la tarjeta de Navi de la grilla también muestra tiendas y cuota.
5. Sin sesión: abrir el panel, cerrar sesión en otra pestaña y volver al panel (o abrir el dashboard sin sesión y verificar que redirige al login). Esperado: la lista de tiendas y la cuota dan error o quedan vacías, sin datos de nadie; no se rompe la pantalla.
6. Modo avión del navegador con el panel abierto: recargar la cuota/lista. Esperado: no se cuelga ni lanza error sin capturar (la lista queda vacía y la cuota como estaba).
7. Dos dispositivos con usuarios distintos: cada uno ve solo sus tiendas y su cuota.
