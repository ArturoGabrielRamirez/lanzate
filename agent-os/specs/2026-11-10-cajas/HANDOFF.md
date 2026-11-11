# Cajas: por dónde va el trabajo (para retomar)

Este archivo se actualiza en cada paso. Si una IA nueva retoma, que lea esto primero y después siga las instrucciones de "Cómo retomar".

## Estado actual

- **Fecha:** 2026-11-11.
- **Fase:** plan **aprobado** por Horacio. **Etapas 1 y 2 hechas.** Lo próximo es la **etapa 3** de `tasks.md` (servidor: abrir y ver el turno), a la espera del "sí" de Horacio para arrancarla.
- **Etapa 1 — hecha (2026-11-11).** Esquema, migración, bandera, "Caja principal" y límites por plan.
  - Commits: `51cc12412` (docs del plan), `e8316551f` (esquema + migración), `9b2985f7` (código), `14ce5874` (tests), `9ad1d77a` (docs).
  - Migración aplicada a la base real y a `lanzate_test`. Tienda de prueba: `lo-de-mauri` (`cmva86xjc001hbsj6uowcj0t2`).
  - Revisión de código: LISTO. Tests: LISTO (28 unitarios + 6 de base). Prueba manual aprobada por Horacio.
  - **Aparte, fuera de cajas:** 3 dbtests de tiendas viejos (`branch-limits`, `data-and-services`, `branch-store.service`) fallan desde antes de esta etapa. Van en una rama aparte, `fix/stale-db-tests-stores`, avisando a Arturo.
- **Etapa 2 — hecha (2026-11-11).** Permisos de caja (`can_operate_cash_register`, `can_record_cash_movements`, `can_supervise_cash_registers`), con preajustes por rol, ocultos sin la bandera.
  - Commits: `37e64742` (código), `6f4560f8` (tests). Falta el commit de documentación de esta vuelta (este mismo commit).
  - Revisión de código: 2 vueltas — la 1 encontró un hallazgo **importante** (ensanchar `StoreEmployeePermissions` rompía `tsc` en 10 fixtures de employees/analytics/product-expiry), el implementador lo corrigió y la vuelta 2 confirmó LISTO. Tests: LISTO. Prueba manual aprobada por Horacio.
  - **Hallazgos menores de ambas etapas:** en `HALLAZGOS.md`, en esta misma carpeta — no se repiten acá.
- **Rama real: `feature/v-checkout-counter`, no `refactor/sales-general`.** Esta sección decía antes "rama `refactor/sales-general`, sin push" — era un error: el checkout de la máquina de Horacio tenía (y tiene) `feature/v-checkout-counter` activa desde antes de que empezara cajas, y los 7 commits de cajas (`51cc12412` a `449dd53fe`) quedaron arriba de esa rama, no de `refactor/sales-general`. `feature/v-checkout-counter` tiene, además de cajas, otros 45 commits ajenos (PRs ya mergeados de otro trabajo: variantes, auditoría de sucursal implícita, etc.) por encima de `refactor/sales-general`. Nunca se había pusheado antes. **Decisión del usuario (2026-11-11):** pushearla tal cual, con todo ese historial incluido, en vez de mover los commits de cajas a otra rama.
- **Push:** `feature/v-checkout-counter` pusheada a origin el 2026-11-11 (primera vez).
- **Integrado a `dev`:** PR #524 (`feature/v-checkout-counter` → `dev`) mergeado el 2026-11-11T14:57:59Z. Merge limpio, verificado: `git diff` entre la punta de la rama y `dev` después del merge, vacío. Las etapas 1 y 2 de cajas ya están en `dev`.
- **Pendiente con el usuario:** el "sí" para arrancar la etapa 3, y en qué rama (con `feature/v-checkout-counter` ya mergeada a `dev`, conviene decidir si la etapa 3 arranca una rama nueva desde `dev` o sigue sobre la misma).

## Cómo retomar

1. Leer, en este orden:
   - `planning/requirements.md`: las decisiones de producto, cerradas;
   - `agent-os/standards/feature-pipeline.md`: las reglas del flujo y de la base;
   - `tasks.md`: la etapa siguiente es la primera que no dice `hecha`;
   - `HALLAZGOS.md`: los hallazgos menores acumulados de todas las etapas (no bloquean, pero conviene saber qué hay pendiente y qué ya se decidió).
2. **Si la herramienta tiene los agentes del proyecto** (Claude Code con `.claude/agents/feature-*.md` y el skill `.claude/skills/feature-pipeline/SKILL.md`; ojo, `.claude/` está en `.gitignore` y solo existe en la máquina de Horacio): correr `/feature-pipeline agent-os/specs/2026-11-10-cajas next`.
3. **Si no los tiene**, seguir el mismo orden a mano para cada etapa:
   1. implementar la etapa (sin tests);
   2. revisar el diff contra `spec.md` y actualizar la documentación;
   3. escribir y correr los tests;
   4. pasarle al usuario los pasos de prueba manual;
   5. commitear con su OK.
   
   Los informes se guardan en `reviews/stage-<k>-*.md`.
4. **Reglas que no se negocian:**
   - La base de desarrollo **es la de producción**. Las migraciones se crean con `--create-only`, el usuario revisa el SQL y recién después se aplican con `migrate deploy`. Nunca `migrate dev` ni `reset`.
   - **Nunca** correr `*.integration.test.ts`.
   - Los `*.dbtest.ts` se corren solo contra la base local: `TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db <filtro>`. Se levanta con `E:\personal-dev\lanzate-testdb\start-test-db.ps1`.
   - Los commits se hacen con un índice de git propio (ver el skill o la sección de commits de `.claude/agents/sales-audit-point.md`), porque otras sesiones comparten este checkout.
   - No levantar el servidor de desarrollo ni manejar el navegador: la prueba manual la hace Horacio.

## Historial

| Fecha | Qué pasó |
|---|---|
| 2026-11-10 | Requisitos cerrados (4 rondas de preguntas). Se crearon los agentes `feature-*` y el skill coordinador |
| 2026-11-10 | Plan escrito y revisado 3 veces (`reviews/plan-review-1.md` a `-3.md`), con 21 etapas y unos 37,5 días |
| 2026-11-10 | Base de pruebas local armada (Supabase en Docker, `lanzate_test`, 100 migraciones aplicadas) |
| 2026-11-10 | Plan aprobado por Horacio |
| 2026-11-11 | Etapa 1 hecha: revisión de código y tests LISTO, prueba manual aprobada, commits `9b2985f7` (código) y `14ce5874` (tests). Se creó `HALLAZGOS.md` para registrar hallazgos menores de todas las etapas |
| 2026-11-11 | Etapa 2 hecha: 1 hallazgo importante en la revisión (corregido), tests LISTO, prueba manual aprobada, commits `37e64742` (código) y `6f4560f8` (tests) |
| 2026-11-11 | Se detectó que el trabajo está commiteado sobre `feature/v-checkout-counter` (nunca pusheada), no sobre `refactor/sales-general`. Horacio decidió pushear esa rama tal cual |
| 2026-11-11 | `feature/v-checkout-counter` pusheada a origin por primera vez, con las etapas 1 y 2 de cajas |
