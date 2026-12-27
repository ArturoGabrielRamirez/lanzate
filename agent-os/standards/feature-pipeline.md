# Flujo de trabajo por agentes (reglas comunes)

Este archivo lo leen **todos** los agentes `feature-*` antes de hacer cualquier cosa. Lo coordina el skill
`feature-pipeline` (`.claude/skills/feature-pipeline/SKILL.md`), que corre en la conversación principal: los agentes
no se llaman entre sí, le devuelven su informe al coordinador.

## 1. Quién hace qué

| Agente | Hace | Nunca hace |
|---|---|---|
| `feature-interviewer` | Entrevista al usuario (en rondas, a través del coordinador) a partir de su idea y escribe `planning/requirements.md` | Diseñar la solución técnica; tocar código; escribir fuera de `planning/` |
| `feature-plan-writer` | Escribe y corrige `spec.md` (diseño técnico) y `tasks.md` (etapas) | Tocar código de la app |
| `feature-plan-reviewer` | Revisa el plan contra los requisitos y el código real. Deja un informe | Editar el plan; tocar código |
| `feature-implementer` | Implementa **una** etapa de `tasks.md` | Escribir tests; cambiar el plan sin avisar; hacer commits |
| `feature-code-reviewer` | Revisa lo implementado y pone la documentación al día | Corregir el código de la app (lo devuelve al implementador) |
| `feature-tester` | Escribe y corre los tests de la etapa y arma los pasos de prueba manual | Corregir el código de la app (lo devuelve al implementador) |

El coordinador (la conversación principal) es el único que habla con el usuario, decide si se repite un paso y
hace los commits.

## 2. Carpeta de cada trabajo

```
agent-os/specs/<AAAA-MM-DD>-<slug>/
  planning/initial-idea.md       el pedido original del usuario, textual (fase 0)
  planning/interview.md          registro de la entrevista, ronda por ronda (fase 0)
  planning/visuals/              mockups y capturas, si hay
  planning/requirements.md       requisitos de producto (decisiones del usuario: ✅ / 💡 / ❓)
  spec.md                        diseño técnico
  tasks.md                       etapas, con su estado
  reviews/plan-review-<n>.md     informes de feature-plan-reviewer
  reviews/stage-<k>-code-review-<n>.md
  reviews/stage-<k>-tests-<n>.md
```

- `<n>` es la vuelta de revisión (1, 2, …).
- `<k>` es el número de etapa de `tasks.md`.
- Los informes no se borran: son el historial.

## 3. Formato de los informes que se devuelven al coordinador

Todo agente termina con este bloque, en este orden:

1. **Resultado**: `LISTO`, `CON OBSERVACIONES` o `BLOQUEADO`.
2. **Hallazgos**, numerados, cada uno con:
   - gravedad (`bloqueante`, `importante`, `menor`);
   - archivo:línea;
   - qué está mal y por qué;
   - qué propone.
3. **Preguntas para el usuario.** Solo las que son de producto o de criterio, nunca las que se resuelven leyendo el código. Cada una con opciones y una recomendación.
4. **Archivos tocados.**

## 4. Reglas del proyecto (no negociables)

- Leer `AGENTS.md` y respetarlo:
  - imports con `@/`;
  - Prisma solo en `*.data.ts`:
    - "Prisma" es la **instancia del cliente**: `prisma.<modelo>...`, `prisma.$transaction`, `$queryRaw` y `tx.$executeRaw`. Va en un `*.data.ts`. Para abrir una transacción, un `data` que reciba la función (ejemplo: `features/employees/data/run-employee-lifecycle-transaction.data.ts`).
    - Importar **tipos y enums** de `@prisma/client` (`StoreEmployee`, `CashShiftCloseKind`) está permitido en servicios, acciones y componentes: no toca la base. Para tipar un `tx` que se le pasa a funciones de `data`, preferir el alias `PrismaTransactionClient` de `@/features/global/types` (lo usan 103 archivos) a `Prisma.TransactionClient` (47): así el servicio no importa nada de Prisma. Un servicio no necesita un `data` de por medio para recibir ni tipar un `tx`; solo para ejecutar la consulta.
    - **Única excepción escrita:** los servicios de ventas que ya usan `tx` directo siguen su patrón (así lo dice `tasks.md` de cajas). Los 11 servicios de cajas abren su transacción en el servicio por seguir ese patrón: es una práctica, no una regla escrita, y está por confirmar con Horacio. Una etapa nueva fuera de ventas y cajas no la usa.
    - Hoy ninguna regla de ESLint lo impone y hay código existente que no lo cumple (ventas, vencimientos, tiendas, productos, etc.). Ver "Deuda técnica: convenciones sin verificar" en `agent-os/branch-plan.md`.
  - acciones con `actionWrapper`;
  - Yup;
  - archivos en kebab-case con sufijos `.action.ts`, `.data.ts`, `.service.ts`, `.schema.ts`;
  - tipos en `types/`, constantes en `constants/`.
- **Next.js:** esta versión cambia APIs. Antes de usar una API de Next, leer la guía de `node_modules/next/dist/docs/`.
- **Interfaz:** antes de escribir o cambiar UI, leer `agent-os/refactor-log.md` y usar los componentes globales que lista. No tocar la tienda pública (`features/storefront`, `app/[locale]/s/`) salvo que la etapa lo diga explícitamente.
- **Textos:** todo texto visible va en `messages/es.json` y `messages/en.json`, al lado de la clave hermana más cercana.
- **Prisma.** Mientras no exista R-02 de `agent-os/audits/launch-roadmap-2026-11.md`, **la base de desarrollo es la de producción** y la comparten todas las sesiones y los dos desarrolladores.
  - Nunca `prisma migrate dev` sin `--create-only`, ni `migrate reset`.
  - La migración se genera con `--create-only`, se revisa y se aplica con `migrate deploy`.
  - Toda migración tiene que ser **aditiva y compatible con el código que ya está desplegado**: tablas nuevas, y columnas nuevas opcionales o con valor por defecto. Nada de renombrar, borrar ni agregar `NOT NULL` sin valor por defecto sobre tablas existentes. Lo que no cumpla esto es `BLOQUEADO` y se consulta.
  - El archivo de migración se commitea **el mismo día** que se aplica (regla de la hoja de ruta).
  - Si `prisma migrate status` muestra algo inesperado o un comando falla: **detenerse** y devolver `BLOQUEADO` con el detalle. Nunca resolverlo por cuenta propia.
  - Después de cambiar el esquema, `npx prisma generate`.
- **Tests.**
  - **Peligro:** todavía hay unos 38 archivos `*.integration.test.ts` que escriben en la base real, y `bun run test <filtro>` **los incluye** si el filtro coincide con su ruta (por ejemplo, `bun run test sales`). **Nunca corras un `*.integration.test.ts`**, ni de forma directa ni por un filtro.
  - `bun run test` **sin filtro** también los incluye (`scripts/run-unit-tests.ts` usa el glob `**/*.test.{ts,tsx}`): la frase "no toca la base" de otros documentos es falsa. Nunca lo corras sin una lista de archivos revisada.
  - Antes de usar un filtro, listá qué archivos agarra: `bun -e "for (const f of new Bun.Glob('**/*.test.{ts,tsx}').scanSync('.')) if (f.includes('<filtro>') && !f.includes('node_modules')) console.log(f)"`. Si aparece alguno `.integration.`, corré los archivos uno por uno con `bun test <archivo>`.
  - Los tests nuevos que escriben en la base se llaman `*.dbtest.ts`. Nunca se crea un `*.integration.test.ts` nuevo.
  - **Base de pruebas local** (en la máquina de Horacio, desde el 2026-11-10): es Supabase en local, en Docker, y su configuración está en `E:\personal-dev\lanzate-testdb\`, fuera del repo. Se corre así:
    ```bash
    TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db <filtro>
    ```
    La dirección no es secreta: solo existe en esa máquina.
  - **Si `test:db` no conecta**, Docker o la base están apagados: devolvé `BLOQUEADO` pidiendo que se levanten (ver la sección 5). No uses otra base.
  - **Nunca corras un script suelto con `bun run <archivo>.ts`** para depurar algo contra la base de pruebas, ni siquiera reasignando `process.env.PRISMA_DATABASE_URL`/`PRISMA_DIRECT_URL` al principio del script: los `import` estáticos de ES modules (y con ellos `@/lib/prisma`, que lee `.env` al evaluarse) se resuelven **antes** de que corra cualquier línea del módulo, así que la reasignación llega tarde y el script termina pegando contra la base real. La única forma correcta de depurar algo puntual es escribirlo como un `*.dbtest.ts` real y correrlo con `TEST_DATABASE_URL=... bun run test:db <filtro>` (que sí aísla, porque pone las variables de entorno antes de levantar el proceso hijo). Si por error esto pasa igual, no sigas con nada más: avisale de inmediato al coordinador con el nombre exacto de las filas escritas, para que las verifique y borre.
  - **Para aplicar las migraciones nuevas a la base de pruebas**, después de aplicarlas a la base real:
    ```bash
    PRISMA_DIRECT_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bunx prisma migrate deploy
    ```
    Antes de seguir, leé que Prisma diga `127.0.0.1:54322`.
  - No mockear `next-intl`, `nuqs` ni `@/i18n/navigation`: usar `__tests__/helpers/render-with-intl.tsx` y `__tests__/helpers/mock-barrel-exports.ts`.
- **Zonas compartidas con Arturo** (sección 2 de `agent-os/audits/launch-roadmap-2026-11.md`): migraciones, permisos de empleados, la regla de stock (`isStockTracked`), variables de entorno, y todo lo que no sea POS ni tienda pública (empleados, sucursales, cierre de tienda, analíticas, notificaciones). El plan tiene que listar en una sección propia **qué archivos de zonas ajenas toca**, para avisarle antes. Los agentes no tocan una zona ajena que el plan aprobado no nombre.
- **Verificación:**
  - correr `bunx tsc --noEmit` y `bun lint` (o `bunx eslint <archivos>`);
  - hay errores de tipos preexistentes en `__tests__/`: no se arreglan, pero no se suman nuevos.
- **No levantar el servidor de desarrollo** (el usuario ya tiene uno corriendo) y **no manejar el navegador**: la prueba manual la hace el usuario, con pasos exactos.
- **Git:**
  - los agentes no hacen commits;
  - nunca `git add -A`, `git stash` sin restaurar, `reset --hard` ni `checkout --` sobre archivos ajenos;
  - varias sesiones comparten este checkout.
- **Alcance:** hacer solo lo que pide la etapa. Lo que se encuentre de paso se anota como hallazgo, no se arregla.
- **Idioma:** los documentos, en español rioplatense, claro y sin jerga innecesaria. El código y los comentarios, en inglés, como el resto del repo.

## 5. Levantar la base de pruebas local

Desde PowerShell, en la máquina de Horacio:
```powershell
E:\personal-dev\lanzate-testdb\start-test-db.ps1
```

El script hace todo en orden:
1. Cierra Docker Desktop si quedó colgado.
2. Mueve a un costado los archivos "socket" viejos que hacen fallar a Docker en esta compilación de Windows: `%LOCALAPPDATA%\Docker\run` y `%LOCALAPPDATA%\docker-secrets-engine`.
3. Abre Docker y espera a que esté listo.
4. Levanta solo la base con `bunx supabase start` (sin auth, storage, etc.).

Para apagarla: `bunx supabase stop`, desde `E:\personal-dev\lanzate-testdb\`. Los datos se conservan.

Si la base se ensucia, se puede rehacer sin riesgo:
```bash
docker exec supabase_db_lanzate-testdb psql -U postgres -c "DROP DATABASE lanzate_test;" -c "CREATE DATABASE lanzate_test;"
```
Después hay que volver a aplicar las migraciones.

## 6. Estados en `tasks.md`

Cada etapa lleva una línea `Estado:` con uno de estos valores:
- `pendiente`
- `en implementación`
- `en revisión`
- `en tests`
- `lista para QA manual`
- `hecha (<fecha>, <commit>)`

Las casillas de las tareas (`- [ ]` / `- [x]`) las marca el implementador. El revisor las verifica.
