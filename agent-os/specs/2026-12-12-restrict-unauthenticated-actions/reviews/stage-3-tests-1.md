# Etapa 3, tests, vuelta 1

Fecha: 2026-12-14. Resultado: todo pasa. Estado: lista para QA manual (falta el build, paso manual).

## Tests escritos
`__tests__/features/subscriptions/data-no-use-server.test.ts` (5 casos):
- la carpeta `features/subscriptions/data` sigue teniendo los 3 archivos;
- `upsert-ai-usage.data.ts`, `get-ai-usage.data.ts` y `getUserSubscription.data.ts`: ninguna línea es la directiva "use server" (regex por línea) y el texto "use server" no aparece en ningún lado del archivo;
- ningún `*.data.ts` de la carpeta la tiene.

No hay dbtests: la etapa solo borra una directiva, sin lógica ni base nueva. `TEST_DATABASE_URL`: no se corrió `test:db` (no hace falta).

## Corridas
- `bun run test data-no-use-server`: 1/1 archivos, 5 tests ok.
- `bun run test private-shell`: 1/1 archivos, 17 tests ok (`__tests__/features/layout/private-shell.test.tsx`).
- `bun run test subscriptions`: 2/2 archivos, 21 tests ok (el nuevo y otro existente). El `ai-usage.dbtest.ts` no entra.
- `bun run test products`: 72/72 archivos, 573 tests ok. El runner salta los `*.integration.test.ts` aunque el filtro los nombre.
- `bunx tsc --noEmit`: sin errores.
- `bunx eslint` sobre el test nuevo: sin errores.
- `bun run build`: NO corrido (escribe `.next` en el checkout compartido con `bun dev`); queda para el coordinador o la prueba manual.

## Hallazgos
Ninguno.

## Prueba manual
Antes: parar `bun dev` o correr el build desde otro checkout/momento sin dev levantado.
1. Coordinador, una vez: `bun run build` y comprobar que termina sin el error "Server Actions must be async functions" ni errores de importación en cliente. Es la prueba más importante de la etapa: si algún componente de cliente importara esos módulos, rompería acá.
2. Con el servidor levantado, entrá como dueño de una tienda con plan FREE a `/es/dashboard`. Tiene que cargar completo (tarjetas, plan, tiendas) y sin errores en la consola del navegador ni en la terminal.
3. Misma sesión, `/es/stores/<tienda>/products`: la lista carga. Abrí "Crear producto": el selector de método muestra la cuota de IA (por `get-ai-quota-status.action`, que sigue siendo acción de servidor).
4. Entrá a la importación de productos (`use-product-import`): carga el contexto sin error.
5. Con un empleado con permiso de productos: `/es/stores/<tienda>/products` carga y puede crear un producto.
6. Cualquier página privada (por ejemplo `/es/settings`): el shell (barra, plan del usuario) se ve igual que antes.
7. Con la sesión cerrada (ventana privada), `/es/dashboard` redirige al login, sin pantalla rota.
8. Opcional: en DevTools, pestaña Red, ninguna petición Server Action nueva apunta a `getUserSubscriptionData`, `getAiUsageData` ni `incrementAiUsageData` al navegar.

No aplica: impresión de ticket, mail, varios dispositivos ni modo avión (no hay cambios de interfaz). Recordatorio: las pruebas manuales de Navi (etapas 1 y 2) siguen pendientes hasta decidir Navi.

## Prueba manual hecha por el coordinador (Chrome, local, 2026-12-23)

- `bun run build`: sin errores.
- Cuenta de Arturo (dueña de Tiendita y empleada con permisos de productos en Maxikiosco El Rincón; es una sola cuenta, con permisos habilitados a mano): `/es/dashboard`, `/es/stores/tiendita/products` y `/es/stores/test/products` cargan, el asistente de creación abre con los 5 métodos y «Crear con IA» llega a «Describí tu producto». Sin errores de consola. No se creó nada ni se gastó cuota.
- Sin probar: redirect sin sesión, envío real de producto, importación CSV, invitar empleado, mensaje a Navi.
