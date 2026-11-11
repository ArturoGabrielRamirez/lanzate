# Cajas: por dónde va el trabajo (para retomar)

Este archivo se actualiza en cada paso. Si una IA nueva retoma, que lea esto primero y después siga las instrucciones de "Cómo retomar".

## Estado actual

- **Fecha:** 2026-11-10.
- **Fase:** plan **aprobado** por Horacio. Lo próximo es la **etapa 1** de `tasks.md` (esquema, migración, bandera, "Caja principal" y límites).
- **Paso en curso:** ninguno. La etapa 1 todavía no arrancó.
- **Commits del trabajo:** ninguno todavía. Los documentos del plan están en el árbol de trabajo, sin commitear, en la rama `refactor/sales-general`.
- **Pendiente con el usuario:** ninguno.

## Cómo retomar

1. Leer, en este orden:
   - `planning/requirements.md`: las decisiones de producto, cerradas;
   - `agent-os/standards/feature-pipeline.md`: las reglas del flujo y de la base;
   - `tasks.md`: la etapa siguiente es la primera que no dice `hecha`.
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
