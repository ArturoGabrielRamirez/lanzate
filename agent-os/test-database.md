# Base de datos de pruebas

Qué hacer para correr los tests de integración con base de datos (`*.dbtest.ts`) sin tocar la base oficial. Hoy **no están corriendo**: se dejaron preparados y se activan cuando haya una base de pruebas.

Última revisión: 2026-10-31, `dev` v0.105.38.

## 1. Por qué existe

49 archivos de test crean y borran filas reales (usuarios, tiendas, órdenes, movimientos de stock, pagos). Antes de `fix/db-tests-separation` (v0.105.31) los corría cualquier `bun test`, **contra la base oficial**. Hoy:

- Se llaman `*.dbtest.ts` (o `.dbtest.tsx`), así que `bun test` y `bun run test` no los descubren.
- Solo se corren con `bun run test:db`, que se niega salvo que `TEST_DATABASE_URL` apunte a **otra** base distinta de la de `.env` (compara host y proyecto de Supabase contra `PRISMA_DATABASE_URL` y `PRISMA_DIRECT_URL`).

Qué cubren (lo más caro de romper sin darse cuenta): pagos y recargos, stock y lotes, órdenes y reembolsos, MercadoPago, límites por plan, sucursales y medios de pago, campañas, Navi, facturación, WhatsApp.

## 2. Qué conseguir

Una base Postgres vacía, **sin nada de producción**, con conexión directa (no la del pooler en modo transacción, puerto 6543: rompe las transacciones interactivas, ver el comentario de `__tests__/setup.ts`).

Las 82 migraciones son Postgres común: no usan extensiones, funciones, triggers ni objetos propios de Supabase. Sirve cualquier Postgres 15 o más nuevo.

| Opción | Costo | Ventajas | Desventajas |
|---|---|---|---|
| **A. Postgres local** (instalador de Windows, o Docker si lo instalás) | gratis | rápido, sin red, imposible tocar producción | solo en tu máquina |
| **B. Segundo proyecto de Supabase** (plan gratuito) | gratis | igual a producción, sirve para CI | hay que cuidar que sea otro proyecto; se pausa por inactividad |
| **C. Neon u otro Postgres gratuito** | gratis | sirve para CI | otro proveedor más |

**Recomendación:** A para empezar (cero riesgo). Pasar a B o C solo si se quiere correr estos tests en CI.

Qué necesitás tener a mano:
- La URL de conexión: `postgresql://usuario:clave@host:5432/nombre_de_la_base`.
- Que el usuario pueda crear tablas en esa base.
- Que la base **no sea** la de `.env` (el script lo comprueba y se niega si coincide).

## 3. Cómo dejarla lista (una sola vez)

1. Crear la base vacía (por ejemplo `lanzate_test`).
2. Aplicar las migraciones **contra la base de pruebas**. Prisma lee `PRISMA_DIRECT_URL`; si la ponés en la misma línea tiene prioridad sobre `.env`:

   ```powershell
   $env:PRISMA_DIRECT_URL = "postgresql://usuario:clave@localhost:5432/lanzate_test"
   bunx prisma migrate deploy
   ```

   Antes de ejecutarlo, **leé el host y la base que imprime Prisma**. Si dice el proyecto oficial, cancelá (Ctrl+C). Cerrá esa terminal después, para que la variable no quede puesta.
3. No hace falta cargar datos: cada test crea los suyos.

## 4. Cómo correrlos

```powershell
$env:TEST_DATABASE_URL = "postgresql://usuario:clave@localhost:5432/lanzate_test"
bun run test:db                  # los 49 archivos
bun run test:db billing          # solo los archivos cuya ruta contiene "billing"
```

El script corre cada archivo en su propio proceso, uno después del otro (comparten datos de prueba, no pueden ir en paralelo), y al final lista los que fallaron.

## 5. Qué esperar de la primera corrida

Estos 49 archivos **no se pudieron ejecutar desde v0.105.31**, y varios venían fallando antes. Es esperable que algunos estén desactualizados igual que lo estuvieron los de unidad (esquemas que cambiaron, campos nuevos obligatorios, servicios que crecieron, como `addOrderPaymentService` con recargos y bloqueo de fila). Cómo se encara:

1. Correr por área (`bun run test:db sales`, `stores`, `billing`...) y anotar qué falla.
2. Para cada fallo decidir **test viejo o bug real del código**. Los bugs reales se reportan antes de tocarlos: acá es donde más valen, porque son pagos y stock.
3. Arreglar en ramas chicas `fix/stale-db-tests-<área>`, una por área, igual que `fix/stale-tests-*`.

Un caso conocido: `mp-payment-verification.dbtest.ts` dejó afuera un caso ("reusar un `mpPaymentId` ya usado") por un problema de bun con Prisma 7 después de una transacción revertida (ver `agent-os/audits/pos-pending-mp-verification.md`).

## 6. Limpieza y seguridad

- Los tests usan IDs y correos fijos (`test-...`, `...@test.com`) y borran lo suyo en `afterAll`. Si un test se corta a la mitad, su `beforeAll` limpia lo que dejó la vez anterior.
- Si la base de pruebas se ensucia o se rompe, se resetea sin consecuencias: `bunx prisma migrate reset` (apuntando a la **de pruebas**, mismo cuidado que en el paso 3).
- Nunca correr un `*.dbtest.ts` suelto con `bun test` contra la base oficial.

## 7. Cuándo hacerlo

**Antes de lanzar.** Mientras no exista la base de pruebas, pagos, stock, órdenes y límites por plan no tienen red de seguridad automática más allá de los tests de unidad (que mockean la base).

## 8. Checklist

- [ ] Elegir opción (A recomendada) y crear la base vacía
- [ ] `prisma migrate deploy` contra esa base (verificando el host antes)
- [ ] `TEST_DATABASE_URL` en la terminal y `bun run test:db`
- [ ] Anotar los archivos que fallan y clasificarlos (test viejo / bug real)
- [ ] Ramas `fix/stale-db-tests-<área>` por área
- [ ] Opcional: correrlos en CI con la opción B o C
