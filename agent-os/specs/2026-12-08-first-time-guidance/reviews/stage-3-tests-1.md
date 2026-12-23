# Etapa 3 (G2 y G7): tests, vuelta 1

Fecha: 2026-12-12. Resultado: **CON OBSERVACIONES** (1 hallazgo importante en el código, con un test que falla a propósito).

## Tests escritos

| Archivo | Casos |
|---|---|
| `__tests__/helpers/navigation-harness.tsx` (nuevo) | Ayuda de tests: router con espía de `push` y pathname que el test puede cambiar, sobre los contextos de Next. Sin mockear `next-intl` ni `@/i18n/navigation`. |
| `__tests__/features/onboarding/guides/onboarding-provider.test.tsx` (arreglado) | Ahora renderiza con `render-with-intl`. Antes fallaba 9/9 porque `OnboardingProvider` monta `StoreCreatedGuideProvider`. Ahora 9/9. |
| `__tests__/features/onboarding/guides/store-created-guide-provider.test.tsx` (nuevo, 21) | reserva con prioridad 5; un tour que se vuelve elegible no arranca encima; el tour gana recién al liberar; `cancel` libera y no marca; `show` abre con nombre, dirección, «Ver mi tienda» (enlace `https://<sub>.lanzate.app`, `_blank`), «Copiar enlace» e «Ir a mi tienda»; `show` reclama si nadie reservó; no navega ni libera sola (30 s con timers falsos); Esc, X y clic afuera marcan y liberan al instante; «Ir a mi tienda» marca, hace push a `/es/stores/<sub>` y libera solo cuando cambia el pathname (desde `/dashboard` y desde `/stores`; una ruta que cambió antes del pedido no cuenta); el tour que espera detrás arranca recién al cambiar la ruta; el temporizador de 10 s libera (9.999 ms no, 10.000 ms sí); se cancela al liberar por navegación, con `cancel` y al desmontar (`jest.getTimerCount()` en 0); camino corto de `releaseOnNavigation`; fuera del proveedor las cuatro funciones son inertes. |
| `__tests__/features/stores/create-store-form-first-store.test.tsx` (nuevo, 16) | Primera tienda: mantiene el turno mientras la acción está pendiente y un tour no se lo saca; paso 1 inválido no reserva ni llama a la acción; subdominio en minúsculas; éxito sin marca: muestra la pantalla, cierra el formulario, no navega, no hay toast, conserva el turno; error: cancela, toast, sin pantalla; subdominio duplicado: cancela, vuelve al paso 1 con el mensaje «taken»; la acción lanza: cancela y toast genérico; tras un fallo el tour puede tomar el turno; éxito sin `payload`: toast + sin pantalla. Primera tienda con la marca puesta: toast `createdWithBranch` + push + conserva el turno hasta que cambia la ruta, texto «redirigiendo», reserva y cancela en error. Segunda tienda: nunca reserva, toast + push, sin pantalla, no marca la bandera, un error no toca al gestor (un tour en espera conserva su turno). |
| `__tests__/features/stores/create-store-steps-guidance.test.tsx` (nuevo, 5) | Paso 1: la nota con `<b>` se ve como `<strong>` y sin etiquetas sueltas; botón «?» con su nombre accesible y diagrama cerrado al inicio; al tocarlo abre el diagrama compacto (nombres e insignia, sin pistas); el panel queda dentro del paso (`portal={false}`). Paso 4: muestra `branchSetupHint`. |
| `__tests__/features/onboarding/guides/concept-explainer.test.tsx` (nuevo, 3) | `storeBranch` full (nombres, insignia y las dos pistas), tamaño por defecto = full, compact (sin pistas). |
| `__tests__/features/stores/branches-list.test.tsx` (2 casos nuevos) | Insignia «Principal» solo si `branch.isMain`. |

Límites, dichos con claridad:
- **El formulario de crear tienda no se monta entero.** Son reales el gestor de guías, `StoreCreatedGuideProvider` con su pantalla, el contexto de usuario, intl, el router y el pathname, y el diálogo. Se reemplazan: `useCreateStoreContext` (valores fijos, paso 1 válido), los cinco pasos y el encabezado (nulos) y el `Stepper` (un botón que llama a `onFinalStepCompleted`, que es el disparador real). `createStoreAction` y `toast` son mocks. Los pasos 1 y 4 se prueban aparte, reales, en `create-store-steps-guidance.test.tsx`.
- **El orden exacto «reservar antes de la acción» no se puede observar** desde fuera (el estado se confirma después del render). Se prueba lo que importa: mientras la acción está pendiente el turno ya es de la pantalla y un tour que reclama no lo gana.
- **El diseño visual, el foco y los `pointer-events` reales** (hallazgo 3 de la revisión) y el recorte del «?» dentro del diálogo no se ven en happy-dom: van a la prueba manual.
- `next/image` no hizo falta (ningún SVG importado).

## Corridas

Archivo por archivo con `bun test <archivo>` (sin filtros, sin `*.integration.*`):

| Archivo | Resultado |
|---|---|
| onboarding-provider.test.tsx | 9 pasan |
| store-created-guide-provider.test.tsx | 20 pasan, **1 falla** (Esc, ver hallazgo 1) |
| create-store-form-first-store.test.tsx | 16 pasan |
| create-store-steps-guidance.test.tsx | 5 pasan |
| concept-explainer.test.tsx | 3 pasan |
| branches-list.test.tsx | 14 pasan |
| Vecinos del área: guide-dialog (11), guide-manager-provider (12), use-first-time-guide (15), is-recent-account (7), onboarding-storage (10), build-onboarding-steps (6), use-onboarding-tour (6), dashboard-welcome-dialog (10) | todos pasan |

- Base de datos: dbtests no escritos (la etapa no toca transacciones, bloqueos ni restricciones) y `TEST_DATABASE_URL` no está definida; no se ejecutó `test:db`.
- `bunx eslint --fix` sobre los 7 archivos de test: sin errores ni avisos.
- `bunx tsc --noEmit`: sin errores en los archivos de test tocados.

## Hallazgos

1. **importante** | `features/onboarding/guides/providers/store-created-guide-provider.tsx:195-202` (`CopyButton` con `tooltip`, dentro de un `Dialog` de Radix).
   - Entrada: abrir la pantalla «Tu tienda está lista» y apretar Esc una vez.
   - Esperado (spec: Esc marca, cierra y libera al instante): la pantalla se cierra.
   - Obtenido en el test: no se cierra y no se marca la bandera. El foco inicial cae en el botón «Copiar enlace», su tooltip se abre por el foco (`data-state="instant-open"`) y el primer Esc lo gasta cerrando el tooltip. El segundo Esc sí cierra (test `Esc pressed twice` pasa).
   - Test que lo prueba: `the screen > Esc marks the flag, closes and releases the turn right away` (queda fallando, no se acomodó).
   - Propuesta: que el foco inicial no caiga en el botón de copiar (`onOpenAutoFocus` del `DialogContent` hacia el botón primario «Ir a mi tienda», o el orden de los botones), o no abrir el tooltip por foco. Es lo que hay que mirar primero en la prueba manual (paso 6) porque en un navegador real puede variar.
2. **menor** | `store-created-guide-provider.test.tsx`: los avisos «not wrapped in act» de Radix (Presence, Popper) salen en la consola; no afectan el resultado.
3. Pendiente, sin cambios: hallazgos menores 1, 2 y 4 de la revisión de código (dominio fijo `lanzate.app`, clave `store.create.form.messages.success` sin uso, JSDoc largo).

## Preguntas para el usuario

Ninguna.

## Pasos de prueba manual

Usuario: cuenta **nueva, sin ninguna tienda** (dueña). Servidor ya levantado. Repetir en escritorio (>= 1024 px de ancho) y en celular (o ventana angosta), en `/es` y en `/en`.

Antes de empezar, con las herramientas del navegador, borrar en `localStorage` las claves `onboarding-tour-completed-guide-store-created-<userId>` (y `...-dashboard-<userId>`, `...-operations-<userId>` si querés ver los tours).

1. Entrar a `/es/dashboard`. Tocar «Crear mi tienda» (o el botón de crear tienda). Se abre el formulario.
2. **Paso 1 (Datos):** ver la nota azul con Building2: «Tu tienda arranca con una **sucursal principal** (...) y una caja principal. Después podés sumar más.» con «sucursal principal» en negrita y sin etiquetas visibles. A la derecha, el botón «?».
3. Tocar el «?»: en escritorio se abre un panel pegado al botón; en celular, una hoja desde abajo. Ver el diagrama compacto: «Tu tienda» arriba, y debajo «Sucursal principal» con la insignia «Principal» y «Caja principal», sin textos de ayuda. **Que el panel no se recorte** por el borde del diálogo del formulario ni quede tapado, ni haga scroll raro. Cerrarlo con Esc (escritorio) o deslizando (celular) sin cerrar el formulario. En `/en`, mismos textos en inglés.
4. Completar nombre (el subdominio se arma solo) y avanzar. **Paso Entrega:** ver el texto chico «Podés configurar la dirección y los horarios de tu sucursal principal más tarde desde el panel de tu tienda.»
5. Terminar con «Crear tienda». Mientras crea, **no tiene que arrancar ningún tour** (ni el del dashboard ni el de operaciones) ni aparecer la bienvenida.
6. **Pantalla «Tu tienda <nombre> está lista»** (hallazgo 3 de la revisión): el formulario se cierra y se abre la pantalla justo después.
   - Ver el título con el nombre, «Creamos su sucursal principal <nombre> y su caja principal.», «Ya existe en <sub>.lanzate.app.» y «Completá la dirección y los horarios de tu sucursal.»
   - **No tiene que redirigir sola.** Esperar 15 segundos: sigue ahí.
   - Que la pantalla sea clickeable (botones responden, no quedó `pointer-events: none` en el cuerpo) y que el foco esté dentro. Si no responde nada, es el hallazgo 3: avisar.
   - **Esc una vez:** tiene que cerrarla (hallazgo 1 de este informe: si hace falta apretar dos veces, anotarlo). Probar también cerrar con la X y con un clic afuera. Cada cierre: sin navegar, sin tours encima inmediatamente, y la pantalla no vuelve a abrirse al reintentar.
   - «Ver mi tienda»: abre `https://<sub>.lanzate.app` en otra pestaña (en desarrollo puede apuntar a producción, hallazgo menor 1 de la revisión). «Copiar enlace»: copia esa dirección; ver el cambio visual de copiado. Pegar en la barra para comprobar.
   - «Ir a mi tienda»: cierra y navega a `/es/stores/<sub>`. Mientras navega, no tiene que arrancar ningún tour; al llegar, la página de la tienda carga normal, sin foco ni scroll bloqueado.
7. Después de llegar a la tienda, volver a `/es/dashboard`: ver si el dashboard ya no muestra el hero de «crear tu primera tienda» (el dashboard se re-renderiza tras la revalidación). Si sigue mostrando el hero o los datos de «sin tienda», recargar y anotarlo: es lo pendiente de la etapa 2B (`router.refresh()`).
8. **Camino con la marca puesta:** con la marca `guide-store-created` ya puesta (se puso en el paso 6) y la cuenta otra vez sin tienda, crear una tienda: tiene que verse el toast «Tienda creada con su sucursal principal», el texto «redirigiendo» y la navegación a la tienda, **sin** pantalla de «lista», y sin tour encima durante la navegación.
9. **Segunda tienda en adelante:** con la cuenta que ya tiene tienda, crear otra: solo el toast nuevo y la navegación, sin pantalla ni tours.
10. **Errores:** crear una tienda con un subdominio que ya existe: tiene que volver al paso 1 con «ese subdominio ya está en uso» y no quedar ningún turno tomado (después de cancelar, el tour del dashboard puede arrancar normalmente al recargar si corresponde).
11. **Sin conexión (modo avión):** con la pantalla del formulario abierta, activar modo avión y tocar «Crear tienda»: tiene que salir el toast de error genérico, el botón debe volver a habilitarse y no quedar ninguna pantalla ni turno tomado.
12. **Etiqueta «Principal»:** ir a `/es/operations/branches` (lista de sucursales) de una tienda con 2 o más sucursales: solo la sucursal principal lleva la insignia «Principal» (contorno, junto al nombre, el nombre largo se corta con puntos y la insignia no se achica). Cambiar la principal con «Marcar como principal» y ver que la insignia se mueve.
13. Visual: en escritorio y celular, que la pantalla «lista» y el diálogo del formulario no se corten, el texto largo de la dirección se parta (no desborde) y el modo oscuro se vea bien.

Repetir la prueba con la misma cuenta:
- Borrar en `localStorage` las claves de ese usuario (`onboarding-tour-completed-guide-store-created-<userId>`, `...-dashboard-<userId>`, `...-operations-<userId>`). Un recargo de la página limpia además la memoria de la sesión.
- Para volver a «cuenta sin tienda» hay que borrar de la base **solo lo que cuelga de la tienda creada** (y solo si el prefijo es `qa_`/`qa-offline-`, base sin lanzar): las filas de `Branch`, `CashRegister` y las demás tablas con `storeId` igual al de esa tienda, y al final la fila `Store` de esa tienda (identificada por su subdominio). Nunca filtrar sin `storeId`. Si hay dudas, preguntar antes de borrar.
