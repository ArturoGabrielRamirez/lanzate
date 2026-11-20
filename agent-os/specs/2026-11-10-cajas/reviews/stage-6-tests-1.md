# Tests — Etapa 6, vuelta 1

Fecha: 2026-11-12. Alcance: pruebas unitarias de la pantalla y navegación de Cajas. No se modificó código de aplicación, no se corrieron pruebas de base de datos ni `*.integration.test.ts`, y no se hicieron commits.

## Resultado

**LISTO.** Se escribieron y ejecutaron los tests focalizados para los criterios de la etapa. La corrida final pasó 19/19 archivos y 122/122 tests; TypeScript y ESLint focalizado también pasaron. No se corrieron pruebas de base de datos ni `*.integration.test.ts`. Horacio confirmó el 2026-11-12 que completó la prueba manual y que todo funcionó. La etapa queda **hecha**, pendiente de commits e integración.

No se detectó en la lectura estática un fallo de aplicación que corresponda reportar como hallazgo bloqueante. La acción de listado que aparecía en la revisión de código vuelta 2 fue eliminada por el coordinador, según el contexto recibido; no forma parte del alcance de estos tests.

## Tests escritos y cobertura

- `__tests__/features/cash-registers/cash-registers-menu-visibility.test.tsx`
  - Entrada de escritorio visible para dueño, `can_manage_branches` y `can_supervise_cash_registers` en una tienda de prueba.
  - Entrada oculta si no hay ninguno de los permisos o si la tienda está fuera de la bandera, también para el dueño.
  - Entrada móvil visible/oculta de acuerdo con el gate recibido por el panel.
- `__tests__/features/cash-registers/cash-registers-screen.test.tsx`
  - Quien solo supervisa ve Cajas, retirar y aportar, pero no el panel de ajustes ni crear/renombrar/archivar.
  - Quien puede configurar ve el panel y sus acciones, pero no las acciones de supervisión.
  - En modo `DISABLED` se ofrece retirar, pero no aportar.
  - Fila `PLAN_BLOCKED`: muestra su estado, permite retirar a quien supervisa y no ofrece aportar.
  - Fila `IN_USE`: no ofrece movimientos entre turnos.
- `__tests__/features/cash-registers/store-cash-settings.schema.test.ts`
  - Tolerancia `0` aceptada; tolerancia negativa rechazada.
  - Umbral `null` (valor que representa el campo vacío) conserva el aviso apagado; umbral `0` rechazado.

## Comandos y resultados

- `bun run test cash-registers store-sidebar sidebar-products opening-hours-ux-i18n sales-messages-i18n` — **19/19 archivos y 122/122 tests pasaron**. El runner excluye `*.dbtest.ts` e `*.integration.test.ts`.
- `bunx tsc --noEmit` — **pasó**, sin errores.
- `bunx eslint __tests__/features/cash-registers/cash-registers-menu-visibility.test.tsx __tests__/features/cash-registers/cash-registers-screen.test.tsx __tests__/features/cash-registers/store-cash-settings.schema.test.ts` — **pasó**, sin errores.
- `git diff --check` — **pasó**, sin errores de whitespace.

Los filtros de i18n fueron específicos para evitar `__tests__/features/auth/workflows/translation-switching.integration.test.tsx`. No se corrieron `*.dbtest.ts` ni se consultó `TEST_DATABASE_URL`, según el alcance pedido.

## Hallazgos y limitaciones

No quedan hallazgos de tests abiertos. La primera corrida encontró problemas en los tests nuevos (limpieza del DOM entre casos, mocks incompletos y expectativas de rutas localizadas); se corrigieron y la corrida final pasó completa.

## Pasos exactos de QA manual para Horacio

Usar el servidor de desarrollo ya levantado, en español, y la tienda de prueba `lo-de-mauri` (FREE). No cambiar la bandera global ni usar una tienda real para activar Cajas.

1. **Pantalla y ajustes — dueño**
   - Ruta: `/es/stores/lo-de-mauri/operations/cash-registers`.
   - Entrar como dueño y confirmar que ve la fila de Caja principal, el estado, el efectivo y el panel de ajustes.
   - Poner modo **Opcional**, tolerancia `0`, cierre ciego prendido y dejar vacío **Avisar egresos desde**. Guardar y comprobar que el guardado termina sin error y que el umbral queda apagado al recargar.
   - Cambiar tolerancia a `-0,01`: el control no debe permitir el valor por debajo de cero. Volver a una tolerancia válida.
2. **Límite FREE y estado bloqueado**
   - En la misma tienda, intentar crear `Mostrador 2` en la sucursal principal. Confirmar que aparece el aviso del límite FREE y no se crea.
   - Si la tienda ya tiene una fila bloqueada por el plan, comprobar que muestra **Bloqueada por el plan**, ofrece retirar si hay efectivo, y no ofrece aportar. Si no hay fila bloqueada disponible, dejar el estado cubierto por el test unitario; no alterar el plan de la cuenta.
3. **Permisos de supervisión**
   - Cerrar sesión y entrar con un empleado de prueba que tenga únicamente **Supervisar cajas** para estos permisos. Abrir la misma ruta.
   - Confirmar que ve la entrada Cajas y las cajas, pero no el panel de ajustes ni Nueva caja, Renombrar o Archivar.
   - En una caja libre con efectivo, comprobar que ve **Retirar efectivo** y **Aportar efectivo**.
   - Como dueño, cambiar a **Sin cajas** y volver con el empleado: confirmar que **Aportar efectivo** desaparece. Retirar sigue disponible si la caja tiene efectivo.
4. **Movimientos y refresco**
   - Como dueño en modo Opcional, en Caja principal libre, aportar `$5.000` con un motivo identificable. Confirmar el éxito y que el efectivo de la fila aumenta `$5.000` luego del refresco.
   - Retirar `$2.000` con motivo. Confirmar que el efectivo baja `$2.000` y que al recargar la pantalla el saldo se conserva.
   - Volver a modo **Sin cajas** y probar aportar: no debe aparecer el botón. No intentar una escritura por URL/API.
5. **Navegación móvil y visual**
   - En el navegador del celular (o emulación móvil), abrir el panel de Operaciones. Con el dueño o el empleado supervisor, confirmar que aparece Cajas; con un empleado sin los dos permisos, confirmar que no aparece.
   - Revisar escritorio y móvil: títulos, columnas/filas, etiquetas de estado, botones y ausencia de desbordes. Repetir con ventana estrecha y ancha.
6. **Ruta fuera de la bandera**
   - Como dueño de una tienda real, confirmar que no aparece Cajas en la navegación y que abrir directamente `/es/stores/<subdominio-real>/operations/cash-registers` devuelve no encontrado. No cambiar ajustes ni intentar operaciones de escritura allí.

**Resultado QA manual (2026-11-12):** Horacio informa que completó las pruebas manuales y que todo funciona. Aprobada.

## Archivos tocados

- `__tests__/features/cash-registers/cash-registers-menu-visibility.test.tsx`
- `__tests__/features/cash-registers/cash-registers-screen.test.tsx`
- `__tests__/features/cash-registers/store-cash-settings.schema.test.ts`
- `agent-os/specs/2026-11-10-cajas/tasks.md`
- `agent-os/specs/2026-11-10-cajas/reviews/stage-6-tests-1.md`
