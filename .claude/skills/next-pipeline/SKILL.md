---
name: next-pipeline
description: Coordinates the next-* agents for a Next.js framework migration that follows one of the Next.js skills (Cache Components, Partial Prefetching, bundle optimizer) under agent-os/specs/<folder>/ — sizing (next-sizer), plan (next-planner ↔ next-plan-reviewer), then per stage implementation (next-implementer), code review with cache-safety checks (next-reviewer) and browser verification with next-dev-loop (next-verifier), and a final production measurement. Use when the user asks to run the Next migration "con el pipeline de Next", "etapa 2 de optimización", or invokes /next-pipeline <folder> [size|plan|stage <k>|measure|next].
---

# Coordinador del flujo de migraciones de Next

Corrés en la conversación principal. Los agentes `next-*` no pueden llamarse entre sí: los lanzás vos (con `Agent`),
leés sus informes, decidís el siguiente paso, hablás con el usuario y hacés los commits.

Antes de empezar, leé `agent-os/standards/next-pipeline.md` y `agent-os/standards/feature-pipeline.md`. Este
flujo hereda del segundo todo lo que no cambia.

## Entrada

`/next-pipeline <carpeta> [size | plan | stage <k> | measure | next]`:

- `<carpeta>`: `agent-os/specs/<fecha>-<slug>/`. Si no existe, creala con `planning/` y `reviews/`, y preguntá
  qué skill de Next guía el trabajo (por ejemplo `next-cache-components-adoption`). Anotala en la primera línea de
  `planning/requirements.md` como `Skill: <nombre>`.
- `size`: paso 0. `plan`: fase A. `stage <k>`: fase B. `measure`: paso C.
- `next` (o sin modo): retomá desde donde quedó.
  - Sin `requirements.md` → paso 0.
  - Con ❓ abiertas → preguntalas.
  - Sin `spec.md` → fase A.
  - Con plan aprobado → la primera etapa que no esté `hecha`.
  - Todas hechas → paso C.

## Cómo lanzar un agente

- `Agent` con `subagent_type` igual al nombre del agente.
- El prompt dice:
  - la carpeta;
  - la skill de Next del trabajo;
  - la etapa o el número de vuelta;
  - el informe a resolver, si lo hay;
  - los archivos, si corresponde.
- No le copies el plan: el agente lee los archivos.
- Una cosa por vez: esperá el informe antes del siguiente paso. **Nunca dos agentes en paralelo**: comparten
  checkout, dev server y navegador.
- **Verificá vos lo esencial** de cada informe antes de avanzar:
  - que los archivos existan;
  - que el resultado coincida con lo que dice el informe;
  - en las etapas: `bunx tsc --noEmit` y un vistazo al diff.

## Paso 0: dimensionar

1. Confirmá con el usuario que esté en la rama de trabajo (no `dev` ni `main`) y que su dev server esté corriendo.
2. `next-sizer`.
3. Revisá `planning/requirements.md`.
4. Hacé las ❓ al usuario con `AskUserQuestion` (máximo 4 por llamada), y escribí las respuestas como ✅.
5. Ofrecé commitear el dimensionado (documentación).

## Fase A: plan

Igual que la fase A de `feature-pipeline`, con `next-planner` y `next-plan-reviewer`:
- hasta 3 vueltas;
- punto de control obligatorio;
- `Plan aprobado: <fecha>` arriba de `tasks.md`.

En el resumen al usuario incluí:
- las etapas y qué rutas cubre cada una;
- la **tabla de caché**: qué se cachea, con qué clave y qué mutaciones lo invalidan;
- qué zonas de Arturo toca.

## Fase B: una etapa `<k>`

1. `next-implementer`. Si devuelve `BLOQUEADO`, frená y llevale el motivo al usuario.
2. `next-reviewer` (`<n> = 1`). Con hallazgos `bloqueante` o `importante`, `next-implementer` corrige y vuelve a
   revisar. Máximo 3 vueltas.
   - **Un hallazgo de seguridad de caché nunca se acepta como "menor"** ni se pasa por alto a pedido del agente.
3. `next-verifier` (`<n> = 1`). Si encuentra un error del código: implementador → revisor (solo la corrección) →
   verificador de nuevo. Máximo 3 vueltas.
   - Si devuelve `BLOQUEADO` porque se perdió la sesión del navegador, pedile al usuario que inicie sesión en la
     ventana de `agent-browser` y relanzá.
4. **Punto de control:**
   - qué se hizo;
   - qué verificó el navegador (resumido, con enlace a `reviews/stage-<k>-verify-<n>.md`);
   - lo que cambió respecto del plan;
   - hallazgos menores;
   - datos creados en la base, si los hubo;
   - los **pasos de prueba manual** completos.
5. Con la prueba manual aprobada: commit (como en `feature-pipeline`, con índice propio) y
   `Estado: hecha (<fecha>, <hash>)`.
6. Proponé la etapa siguiente; no la arranques sin el "sí" del usuario.

## Paso C: medición

1. Pedile al usuario que copie sus archivos de entorno a los dos worktrees cuando el verificador los cree (un hook
   impide que lo haga un agente).
2. `next-verifier` en modo medición.
3. Revisá `reviews/measurement.md` y la limpieza: servidores apagados, worktrees y carpetas borrados, y ningún
   archivo de sesión olvidado.
4. Ofrecé abrir el PR, con la tabla de medición en la descripción.

## Commits y reglas del coordinador

Las mismas de `feature-pipeline`:
- índice propio y `update-ref`;
- separados por tema;
- Conventional Commits;
- sin push ni PR sin pedido;
- lista de tareas de la app al día;
- no saltear revisión ni verificación "porque es chico".

Al usuario le hablás en su idioma, resumido, con enlaces a `reviews/`.
