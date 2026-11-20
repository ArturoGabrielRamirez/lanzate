# Cajas: propuesta de reparto entre Horacio y Arturo

Escrito el 2026-11-11 por Arturo y Claude. Es una **propuesta**: Horacio la confirma o la cambia. Las dependencias salen de `tasks.md` y las zonas, de la sección 11.1 de `spec.md`.

Punto de partida: etapas 1 y 2 hechas e integradas a `dev` (PR #524, v0.106.0). La etapa 3 espera el "sí" de Horacio.

## Reglas que no cambian

- Una etapa por vez dentro de cada rama; las dos personas pueden trabajar a la vez **en ramas distintas**, cada una en su propio checkout. Los archivos que más se pisan son `messages/es.json`, `messages/en.json` y `features/global/constants/activity-log.constants.ts`: resolver los conflictos al mergear.
- La bandera sigue apagada hasta la etapa 20.
- Ventana de cuidado (~10/12 al ~18/12): no se mergean las etapas 7, 8a, 8b, 9, 11, 12, 14a ni 14b.
- Cada etapa que toca una zona del otro se avisa antes (columna "Zona").

## Nombres de ramas

Formato: `<tipo>/<descripción-corta-en-inglés>`, todo en minúsculas, con guiones y sin números de etapa.

| Parte | Regla | Ejemplo |
|---|---|---|
| Tipo | Solo `feature`, `fix` o `refactor` (el historial tiene `bugfix`, `audit` y `docs` sueltos: no se repiten) | `feature/`, `fix/` |
| Descripción | Qué hace la rama, en inglés y en 2 a 5 palabras. Nada de "tanda", "etapa" ni "stage-3" | `cash-shift-open-and-summary` |
| Cajas | Prefijo `cash-` o `cash-registers-` para que se agrupen al ordenar | `feature/cash-registers-settings-screen` |
| Una por etapa | Una rama y un PR por etapa. El número de etapa va en el **título del PR** y en `tasks.md`, no en la rama | PR: "Cajas etapa 6: pantalla de cajas" |
| Arreglos de paso | Lo que se encuentre fuera de la etapa va a su propia rama `fix/`, no dentro de la etapa | `fix/stale-db-tests-stores` |
| Documentos | Sin ramas solo de documentos: la documentación viaja con la rama de código de la etapa. El reparto y los registros chicos se pueden empujar a `dev` | — |

Ramas propuestas para las etapas de Arturo, para que Horacio vea cómo quedarían:

| Etapa | Rama |
|---|---|
| 6 | `feature/cash-registers-settings-screen` |
| 14a | `feature/cash-employee-lifecycle` |
| 14b | `feature/cash-branch-store-lifecycle` |
| 15 | `feature/cash-alerts-and-email` |
| 17 | `feature/cash-balance-report` |
| 18 | `feature/cash-store-expenses` |

Después de que se mergea cada PR, el bump de `dev` lo hace Arturo (`vX.Y.Z` y tag, un bump por PR).

## Reparto propuesto

| Etapa | Qué es | Depende de | Zona | Propuesta |
|---|---|---|---|---|
| 3, 4, 5 | Servidor de cajas: abrir, cerrar, movimientos, ajustes | 2, 3, 4 | Cajas (Horacio) | **Horacio**. Es la base de todo lo demás |
| 6 | Pantalla de cajas | 5 | Navegación de la tienda (Arturo) | **Arturo**, cuando esté la 5 |
| 7, 8a, 8b | Venta del POS, cobros, reembolsos, Mercado Pago | 3 / 4 y 7 / 8a | POS y ventas (Horacio) | **Horacio** |
| 9, 10, 11, 12 | POS: abrir y cerrar caja, detalle de la orden, últimas órdenes y ticket | 6 y 7 / 4 y 9 / 8a y 9 / 10 | POS y ventas (Horacio) | **Horacio** |
| 13 | Historial y detalle de turnos | 6, 8a, 10 | Cajas | **Horacio** (confirmado 2026-11-14) |
| 14a | Empleados: bajas, quitar "Operar caja", invitaciones | 4 | Empleados (Arturo). **Cambia la aceptación de invitaciones en todas las tiendas** | **Arturo** |
| 14b | Sucursales y tienda: archivar, cerrar, cierre automático | 5 | Sucursales y tienda (Arturo) | **Arturo** |
| 15 | Avisos y comprobante por mail | 10, 13, 14a, 14b | Notificaciones (Arturo) | **Arturo** |
| 16 | Pagos a proveedor con plata asignada | 5, 10, 12, 13, 14b | Cajas | A definir |
| 17 | Balance general | 8b y 13 | Analíticas (Arturo) | **Horacio** (confirmado 2026-11-15, Arturo avisado). Se adelanta a la 15 y la 16, que no la bloquean |
| 18 | Gastos fuera de caja | 17 | Analíticas y media (Arturo) | **Horacio** (confirmado 2026-11-15, Arturo avisado). Toca `upload-media`/`delete-media` (zona de Arturo, nombrada en el plan) |
| 19, 20 | Turnos sin conexión y encendido | 10 y 15 / todas | Cola del POS (Horacio) | **Horacio** |

Lo que Arturo puede adelantar sin esperar: **R-17** (importar productos desde archivo) y **R-64**, que no dependen de cajas, y el diseño de las etapas 6, 14a y 14b, sin mergear antes de sus dependencias.

## Fuera de cajas, pero en la misma hoja de ruta

- **R-11** (últimas órdenes del POS) y **R-12** (sucursal al iniciar el POS): son de Horacio. El plan prevé sacarlos como PR chicos que no dependen de la bandera, antes del ~10/12, si el lanzamiento los necesita.
- **R-15** (Link de pago de Mercado Pago): Horacio en POS y tienda; Arturo en ajustes. Los cobros por el link quedan "sin caja".

## Pedido a Horacio: la base de pruebas

Cada uno corre su base de pruebas **en local**, no una compartida: los `dbtest` crean y borran filas, y dos personas corriendo a la vez se pisan los datos.

Lo que falta es la receta. La carpeta `E:\personal-dev\lanzate-testdb\` y su `start-test-db.ps1` no están en el repo, así que Arturo no puede armar la misma base. Pedido:

- Subir al repo (por ejemplo a `agent-os/test-db/` o a `scripts/`) los archivos del contenedor y el script de arranque, **sin credenciales reales** (las locales `postgres:postgres` están bien) y confirmando que no tengan rutas ni datos de su máquina.
- Decir qué imágenes son necesarias de verdad. Por la lista de Docker, el contenedor en uso es `public.ecr.aws/supabase/postgres:17.11.0.018`; las de `realtime`, `storage-api` y `gotrue` están descargadas pero detenidas.
- Anotar cómo se crea `lanzate_test` y cómo se aplican las migraciones (`feature-pipeline.md`, sección 4).

Mientras tanto, Arturo levanta el mismo Postgres con Docker:

```bash
docker run -d --name lanzate-testdb -e POSTGRES_PASSWORD=postgres -p 54322:5432 \
  public.ecr.aws/supabase/postgres:17.11.0.018
docker exec lanzate-testdb psql -U postgres -c "CREATE DATABASE lanzate_test;"
PRISMA_DIRECT_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bunx prisma migrate deploy
TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db <filtro>
```

Antes de aplicar las migraciones, leer que Prisma diga `127.0.0.1:54322`. Si dice otra dirección, no seguir.

## Preguntas para Horacio

1. ¿Confirmás el reparto de la tabla? En especial las etapas 6, 14a, 14b, 15, 17 y 18 para Arturo.
2. Etapas 13 y 16: ¿quién las toma? Dependen del POS (10, 12) pero viven en la pantalla de cajas.
3. ¿Arrancás la etapa 3 en una rama nueva desde `dev`? Con `feature/v-checkout-counter` ya mergeada, conviene una rama por etapa.
4. ¿Subís la receta de la base de pruebas?
5. Completá la tabla de la sección 7 de `agent-os/audits/launch-roadmap-2026-11.md` para R-11, R-12, R-15, R-16 y R-18.
