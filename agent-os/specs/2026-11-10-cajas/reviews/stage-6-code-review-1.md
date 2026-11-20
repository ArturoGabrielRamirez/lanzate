# Revisión de código — Etapa 6, vuelta 1

Pantalla de cajas (spec §6.3, §7, §4.1, §4.2, §4.17, §4.18). Rama `feature/cash-registers-settings-screen`, árbol de
trabajo contra `HEAD` (nada commiteado). Fecha: 2026-11-12.

## Resultado

**CON OBSERVACIONES** — un hallazgo importante (falta el `revalidatePath` de 4.1, que las etapas 3 a 5 dejaron
anotado para esta etapa) y cuatro menores. La etapa queda **en revisión**.

La pantalla en sí está bien: guard, permisos, bandera, bloqueos y navegación cumplen el spec. No encontré errores de
comportamiento ni fugas de datos.

## Qué verifiqué

Leí los 13 archivos nuevos completos y el diff de los 15 modificados, más lo que importan
(`list-store-cash-registers.data.ts`, `ensure-main-cash-register.data.ts`, `get-store-cash-settings.data.ts`,
`get-cash-actor-context.service.ts`, `get-store-access-context.data.ts`, los tres esquemas de los formularios y las
acciones que llama la pantalla).

Herramientas, corridas por mí:
- `bunx tsc --noEmit`: sin errores.
- `bunx eslint` sobre los archivos de la etapa y todo `features/cash-registers`: un solo error,
  `features/stores/types/components.ts:16` (`LucideIcon` sin uso), que ya estaba en `HEAD` (hallazgo 4).
- Claves de mensajes: las 59 claves `errors.*`, `success.*` y `store.*` que aparecen en `features/cash-registers`
  existen en `es.json` y en `en.json`, y el bloque `store.cashRegisters` tiene las mismas claves en los dos idiomas.
- No corrí tests (los corrió el coordinador: `cash-registers` 91/91, `sidebar` 11/11, `i18n` 7/7).

### Los nueve puntos que pidió el coordinador

1. **`revalidatePath` contra `router.refresh()`.** Para lo que hace la pantalla hoy, alcanza: el único lector de
   estos datos es la propia pantalla, y `router.refresh()` vuelve a pedirla al servidor después de cada cambio. Pero
   es un hallazgo a corregir ahora (hallazgo 1): 4.1 lo lista como efecto, y cuatro acciones tienen un comentario
   que lo dejó para esta etapa y que ahora dice algo falso.
2. **`errors.required`.** Está bien ubicada y no había otra clave para reusar. Los esquemas usan claves completas
   (`errors.cashRegisters.amountInvalid`), así que `errors.required` tiene que estar en la raíz de `errors`. Todas
   las demás claves `required` del archivo son de un campo puntual ("El email es obligatorio"). Dato que el
   implementador no mencionó: **no es solo de cajas**. `features/sales/schemas/order-management.schema.ts` y
   `update-order-fulfillment.schema.ts` ya la usaban sin que existiera, así que esos formularios de ventas ahora
   muestran "Este campo es obligatorio." en vez de la clave cruda. Es una mejora, pero toca ventas: lo anoté en
   `spec.md` (11.1 y "Lo que cambió al implementar").
3. **Guard de la página contra el de la acción.** Equivalentes, y el de la página es más estricto:

   | Chequeo | `listStoreCashRegistersAction` | `page.tsx` |
   |---|---|---|
   | Sesión | `requireAuth` | `requireAuth` |
   | Tienda existe y no está cerrada | sí | sí (`notFound()`) |
   | Dueño | sí | sí |
   | `can_supervise_cash_registers` | sí | sí |
   | `can_manage_branches` | sí | sí |
   | Bandera (4.18) | **no** | sí |

   No hay fuga: el `storeId` sale del contexto de acceso, no de la URL; `viewerIsSupervisor` aplica la regla del
   cierre ciego (un `can_manage_branches` que no supervisa recibe `lastClosedCash: null` en las cajas en uso); el
   nombre del cajero respeta `isAnonymized`. La página hermana de Empleados usa el mismo patrón (guard en la página,
   lectura directa de datos), así que no es una convención rota. Queda una acción sin uso y sin bandera
   (hallazgo 2).
4. **`ensureMainCashRegisterData` en el render.** Aceptable.
   - Orden de bloqueos: tienda `KEY SHARE` → sucursal `KEY SHARE` → advisory de la sucursal → cuenta → insert. Es la
     fila de 4.0.
   - Bandera: solo la llama `getCashRegistersScreenData`, y solo la llama la página después de
     `canSeeCashRegistersScreen`. En una tienda fuera de la bandera no se llega.
   - Es idempotente (el advisory serializa dos renders a la vez), corre solo para sucursales activas sin ninguna
     caja activa, y un fallo no rompe la pantalla. 4.2 pide que corra "en la pantalla de cajas". Un `prefetch` del
     enlace puede dispararla antes del clic, sin consecuencias.
5. **`canSeeCashRegistersScreen` y los índices.** Es la única que decide, en los tres lugares. En una tienda real:
   la entrada no aparece (escritorio y celular) y la ruta da `notFound()`. Índices del submenú de Operaciones:
   Inicio 0, Sucursales 1, Empleados 2, **Cajas 3**, Proveedores, Pedidos. Los filtros 1 y 2 siguen bien. "Cajas" se
   filtra por `href`. `getSubNavButtons` no arma la entrada si no recibe la etiqueta, así que `StoreAdminSidebar`
   (código muerto) no la muestra.
6. **Archivos de navegación de más.** Los seis son necesarios y mínimos (detalle en `spec.md` §11.1, ya
   actualizada): `layout.tsx` (dos props), el registrador y `bottom-nav-store.constants.tsx` (llevan
   `showCashRegisters` al panel del celular), los dos de tipos (props opcionales) y `use-store-page-header-data.ts`
   (sin eso, el título de la pantalla sería el genérico de la tienda).
7. **Botones por permiso.** Bien, leído en `cash-register-row.tsx` y `cash-registers-page-content.tsx`:
   - solo supervisa: ve las filas, "Retirar efectivo" (caja sin turno y con efectivo, también bloqueada por el plan
     y en cualquier modo) y "Aportar efectivo" (solo caja libre y modo distinto de "Sin cajas"); no ve el panel,
     "Nueva caja", renombrar ni archivar; ve el modo como un `Badge`;
   - solo `can_manage_branches`: panel, crear, renombrar, archivar; sin retirar ni aportar;
   - caja bloqueada por el plan: `Badge` de aviso, sin "Aportar".

   El servidor vuelve a chequear cada acción (etapa 5).
8. **Error de eslint de `LucideIcon`.** Confirmado que ya estaba en `HEAD` (hallazgo 4).
9. **`loading.tsx` y la ruta hija de la etapa 13.** Anotado en la tarea de la página del detalle, en la etapa 13 de
   `tasks.md`, junto con el mismo efecto en el encabezado (hallazgo 5).

### Casos borde que seguí

- Monto 0 en retirar o aportar: el esquema lo rechaza (`moreThan(0)`).
- Retirar más de lo que hay: lo frena el diálogo, y si la pantalla está vieja, el servidor bajo el bloqueo de la caja.
- Tolerancia vacía: obligatoria. Umbral vacío: se manda `null` (aviso apagado).
- Pasar a "Sin cajas" con turnos abiertos, crear una caja de más en FREE, archivar con efectivo: el mensaje del
  servidor llega al `toast` con sus valores (`messageValues`).
- Dos renders a la vez sobre una sucursal sin caja: una sola "Caja principal".
- Fecha de apertura: zona fija, sin error de hidratación.

### Fidelidad al plan

Las siete casillas están hechas. De 6.3 faltan cerrar un turno ajeno, la tarjeta de más de 24 h y el historial, que
`tasks.md` ya asigna a la etapa 13.

## Hallazgos

1. **Importante** — `features/cash-registers/actions/update-store-cash-settings.action.ts:38`,
   `create-cash-register.action.ts:27`, `open-cash-shift.action.ts:40`, `close-cash-shift.action.ts:47`.
   - **Qué está mal:** 4.1 pide `revalidatePath` de la pantalla de cajas. Esas cuatro acciones tienen el comentario
     "No cash-registers screen yet (stage 6): nothing to revalidate". La pantalla ya existe y ninguna acción de
     cajas revalida. Hoy no se nota porque la pantalla llama a `router.refresh()`, pero abrir y cerrar turno se van
     a llamar desde el POS (etapas 9 y 10), donde nadie refresca esta ruta.
   - **Qué tiene que cambiar el implementador:** agregar el `revalidatePath` de la pantalla en las acciones que
     cambian lo que muestra (ajustes, crear, renombrar, archivar, retirar, aportar, abrir y cerrar turno) y sacar
     los cuatro comentarios. Ojo con la trampa de `agent-os/refactor-log.md` §7: con rutas dinámicas va el patrón
     entero con sus `[param]` y el tipo `'page'`; conviene una constante en `features/cash-registers/constants/`. El
     `router.refresh()` de la pantalla puede quedar.
2. **Menor** — `features/cash-registers/actions/list-store-cash-registers.action.ts`. Sin llamador, sin la bandera y
   con el guard repetido a mano. Propongo que use `canSeeCashRegistersScreen`, o borrarla con sus tests si la
   etapa 13 no la usa.
3. **Menor** — `features/cash-registers/components/admin/cash-settings-panel.tsx:37-47,98-107`. El formulario no
   toma los ajustes nuevos que llegan por un `router.refresh()` (dos personas configurando a la vez), y el umbral
   deja escribir 0 y avisa recién al guardar. Propongo un `reset` cuando cambian los ajustes recibidos y el
   formulario no tiene cambios, y un mínimo de 0,01 en el umbral.
4. **Menor** — `features/stores/types/components.ts:16`. `LucideIcon` importado y sin uso. Anterior a esta etapa
   (está en `HEAD`). No se arregla dentro de cajas; avisarle a Arturo.
5. **Menor** — `app/[locale]/(private)/stores/[subdomain]/operations/cash-registers/loading.tsx`. Se va a aplicar
   también a `shifts/[shiftId]`. Lo resuelve la etapa 13 (anotado en su tarea).

Los menores quedaron en `HALLAZGOS.md`. El importante también, como abierto.

## Preguntas para el usuario

Ninguna.

## Documentación actualizada en esta revisión

- `tasks.md`: `Estado` de la etapa 6 (sigue en revisión, con el resultado); casillas verificadas; paso 2 de la prueba
  manual con la decisión de Horacio (a mano solo FREE en `lo-de-mauri`; PRO queda cubierto por tests); nota heredada
  en la etapa 13.
- `spec.md`: fila "Navegación de la tienda" de 11.1 con los seis archivos que faltaban, fila nueva "Mensajes
  compartidos", y el bloque "Etapa 6" en "Lo que cambió al implementar".
- `HALLAZGOS.md`: cinco entradas nuevas.
- `agent-os/refactor-log.md`: una fila en el historial (pantalla nueva armada con componentes globales; sin versión
  todavía).
- `agent-os/audits/*.md` y `docs/*.md`: nada que actualizar. Las notas de "cuando exista el cierre de caja" de
  `pos-point-13-later-payments.md` son de la etapa 8a.

## Archivos tocados

- `agent-os/specs/2026-11-10-cajas/reviews/stage-6-code-review-1.md` (nuevo)
- `agent-os/specs/2026-11-10-cajas/tasks.md`
- `agent-os/specs/2026-11-10-cajas/spec.md`
- `agent-os/specs/2026-11-10-cajas/HALLAZGOS.md`
- `agent-os/refactor-log.md`
