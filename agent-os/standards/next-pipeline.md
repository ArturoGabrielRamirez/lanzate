# Flujo de agentes para migraciones de Next (reglas comunes)

Este archivo lo leen **todos** los agentes `next-*` antes de hacer cualquier cosa. Lo coordina el skill
`next-pipeline` (`.claude/skills/next-pipeline/SKILL.md`), que corre en la conversación principal.

Es un flujo hermano de `feature-pipeline`, pensado para trabajos que siguen una skill de Next.js:
- **Cache Components:** `next-cache-components-adoption`, y después `next-cache-components-optimizer`.
- **Partial Prefetching:** `next-partial-prefetching-adoption` y `next-partial-prefetching-optimizer`.
- **Bundle:** `next-bundle-optimizer`.

Comparte con `feature-pipeline` la estructura de carpetas, los informes, los estados y las reglas del proyecto.
Cambia en tres cosas:
- los agentes **cargan la skill de Next** que corresponde;
- el verificador **maneja el navegador** (`next-dev-loop`);
- hay un paso de **dimensionado** (0) antes del plan y uno de **medición** (C) al final.

## 1. Reglas que se heredan

Leé `agent-os/standards/feature-pipeline.md` y aplicá completas las secciones 2 (carpeta), 3 (formato de los
informes), 4 (reglas del proyecto), 5 (base de pruebas) y 6 (estados). Hay **una excepción**: la regla "no manejar
el navegador" de la sección 4 no aplica a `next-verifier` ni a `next-sizer`, que siguen la sección 4 de este archivo.

## 2. Quién hace qué

| Agente | Skill que carga | Hace | Nunca hace |
|---|---|---|---|
| `next-sizer` | la del trabajo (por ejemplo `next-cache-components-adoption`) | Prende el flag en la rama, corre el build de diagnóstico y escribe `planning/requirements.md` con el mapa de rutas y las ❓ | Arreglar rutas; dejar el flag prendido sin avisar |
| `next-planner` | la del trabajo | Escribe y corrige `spec.md` y `tasks.md` siguiendo el flujo de la skill | Tocar código de la app |
| `next-plan-reviewer` | la del trabajo | Revisa el plan contra la skill, la doc de Next instalada, los requisitos y el código real | Editar el plan; tocar código |
| `next-implementer` | la del trabajo + `next-dev-loop` | Implementa **una** etapa siguiendo el ciclo de la skill | Escribir tests; cambiar el plan sin avisar; hacer commits |
| `next-reviewer` | la del trabajo | Revisa el código (reglas del proyecto + **seguridad de caché**, sección 3) y pone la documentación al día | Corregir código de la app |
| `next-verifier` | `next-dev-loop` (+ la del trabajo) | Corre tests, verifica la etapa **en el navegador** y arma la prueba manual. En el paso C, mide | Corregir código de la app |

El coordinador (la conversación principal) es el único que habla con el usuario, decide si se repite un paso y
hace los commits.

**Cómo se carga una skill:** con la herramienta `Skill` y el nombre exacto (`next-cache-components-adoption`,
`next-dev-loop`…). Si la herramienta no está disponible, leé `.claude/skills/<nombre>/SKILL.md` y sus
`references/`. El resultado es el mismo, pero anotalo en el informe.

## 3. Seguridad de caché (lo revisa `next-reviewer` en cada etapa)

Lanzate tiene varias tiendas, empleados con permisos y compradores. Un caché mal puesto **muestra datos de una
cuenta en otra**. Cualquiera de estos puntos es `bloqueante`:

1. **Funciones cacheadas:**
   - Una función con `"use cache"` no lee `cookies()`, `headers()`, la sesión de Supabase ni `requireAuth`, ni
     directamente ni a través de lo que llama.
   - Todo lo que distingue un dato de otro (tienda, sucursal, usuario, rol, idioma) **entra como argumento**, para
     que forme parte de la clave.
2. **Qué no se cachea:** lo privado (órdenes, caja, empleados, datos del comprador, montos, permisos) no se cachea
   "para todos". Si se cachea, la clave incluye la tienda **y** se verifica el permiso antes, fuera del caché.
3. **Invalidación:** cada mutación (server action o servicio) que cambia un dato cacheado lo invalida
   (`revalidateTag`, `updateTag` o la API que indique la doc instalada). El plan lista la tabla etiqueta →
   mutaciones.
4. **Excepciones de render:** `export const instant = false` o un `<Suspense>` alrededor de lo dinámico son
   decisiones de render, no de seguridad. Nunca reemplazan el chequeo de permisos.
5. **Tienda pública:** su caché ya existente (auditoría M28) no se toca salvo que la etapa lo diga.

## 4. Navegador y servidores

- **Dev server:** el del usuario, en `http://localhost:3000` (puerto en `.next/dev/lock`). **Nunca levantar otro**,
  ni mover o borrar `.next` mientras corre.
- **Navegador:** `agent-browser`, como indica `next-dev-loop`.
  - Sesión fija para todo el flujo: `agent-browser session id --scope worktree --prefix next-dev-loop`, pasada
    con `--session` en cada comando.
  - Esa sesión tiene la cuenta de prueba del usuario, con la tienda `optimization-store`. Si la sesión se perdió
    (te lleva a `/login`), devolvé `BLOQUEADO` pidiendo que el usuario inicie sesión. **Nunca escribas
    credenciales.**
  - **La base es la de producción:** navegar y leer, sí. **No crees, edites ni borres datos** salvo en
    `optimization-store` y solo si la etapa lo pide. Si algo se creó sin querer, avisalo en el informe con qué
    y dónde.
  - No cierres la sesión del navegador al terminar (se perdería el login). Antes de leer la consola, limpiala
    (`console --clear`), así no se confunde con errores de ediciones intermedias.
- **Builds de producción** (paso 0 y paso C):
  - siempre en un `git worktree` dentro del scratchpad, con `next start` en puertos distintos de 3000
    (3101 y 3102);
  - el usuario copia los archivos de entorno, porque un hook bloquea a los agentes;
  - al terminar: apagar los servidores, `git worktree remove --force` y borrar las carpetas (en Windows, con el
    prefijo `\\?\` si las rutas son largas).

## 5. Pasos del flujo

| Paso | Qué sale | Punto de control con el usuario |
|---|---|---|
| 0. Dimensionar (`next-sizer`) | `planning/requirements.md` con el mapa de rutas que bloquean, agrupadas por causa, y las ❓ | Responder las ❓ |
| A. Plan (`next-planner` ↔ `next-plan-reviewer`, hasta 3 vueltas) | `spec.md`, `tasks.md`, `reviews/plan-review-<n>.md` | Aprobar el plan |
| B. Etapa `<k>` (`next-implementer` → `next-reviewer` → `next-verifier`) | código + `reviews/stage-<k>-code-review-<n>.md`, `reviews/stage-<k>-verify-<n>.md` | Prueba manual y OK al commit |
| C. Medición (`next-verifier`) | `reviews/measurement.md`: builds de producción base vs. rama, con `scripts/perf/measure-cold-loads.mjs` | OK al PR |

## 6. Informe del verificador

`reviews/stage-<k>-verify-<n>.md` tiene que incluir:
- tests escritos y corridos (salida resumida);
- **verificación en el navegador**, por ruta tocada:
  - URL;
  - qué se ve en el esqueleto estático y qué llega después (Suspense);
  - errores de consola y de `get_errors`;
  - resultado de `get_compilation_issues`;
- `next build` de la etapa (con `--debug-build-paths` si alcanza), con el resultado;
- datos creados o modificados, si los hubo;
- los pasos de prueba manual para el usuario.
