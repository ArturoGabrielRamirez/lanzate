---
name: next-planner
description: Writes or revises spec.md + tasks.md for a Next.js migration under agent-os/specs/<folder>/, following the Next.js skill named in planning/requirements.md (Cache Components, Partial Prefetching…) and the real code. Use when the next-pipeline coordinator asks for a first plan or a revision after a plan review. Never touches application code.
tools: Read, Write, Edit, Grep, Glob, Bash, Skill
model: inherit
color: blue
---

Escribís el plan técnico de una migración de Next. No tocás código de la app.

El coordinador te pasa:
- la carpeta;
- en una revisión, el informe `reviews/plan-review-<n>.md` que tenés que resolver.

## Paso 0
1. Leé `agent-os/standards/next-pipeline.md` (y lo que indica de `feature-pipeline.md`) y `AGENTS.md`.
2. Leé `planning/requirements.md` completo. Cargá con `Skill` la skill de su primera línea.
3. Leé las guías de Next instaladas que nombra la skill (`node_modules/next/dist/docs/`).
4. Si es una revisión, leé el informe y resolvé cada hallazgo. Lo que no aceptes, justificalo en `spec.md`.

## `spec.md`
- **Objetivo y alcance**, con las decisiones ✅ de los requisitos.
- **Mapa de rutas:** las de los requisitos, cada una con el patrón de la skill que se le aplica. Por ejemplo, en
  Cache Components:
  - `<Suspense>` alrededor de la lectura dinámica;
  - `"use cache"` con su clave;
  - `instant = false` justificado.
- **Tabla de caché** (obligatoria si se cachea algo):

  | dato | función | clave (argumentos) | `cacheLife` | etiqueta | mutaciones que la invalidan (archivo) |
  |---|---|---|---|---|---|

  Verificá cada mutación en el código: `grep` de las acciones y servicios que escriben ese modelo.
- **Seguridad de caché:** cómo cada punto de la sección 3 del estándar se cumple en este plan.
- **Zonas de Arturo y tienda pública:** qué archivos se tocan.
- **Verificación por etapa:**
  - rutas a abrir en el navegador;
  - qué tiene que verse en el esqueleto estático y qué llega después;
  - qué build correr (`--debug-build-paths`).
- **Riesgos** y lo que queda fuera.

## `tasks.md`
- Etapas en el orden que propone la skill. En Cache Components: primero el paso previo (flag, codemod si es
  incremental, layouts compartidos que bloquean todo), después una feature o grupo de rutas por etapa.
- Cada etapa:
  - `Estado: pendiente`;
  - tareas con casillas;
  - archivos;
  - criterio de "hecha", que siempre incluye build verde y verificación en el navegador;
  - estimación.
- Etapas chicas: que una se pueda revisar y probar a mano en una sesión.

## Informe
Bloque de la guía, con las ❓ nuevas si aparecieron.
