# Etapa 3b (bienvenida general y diálogo previo a crear la tienda): tests, vuelta 1

Resultado: **LISTO**. Estado de la etapa: `lista para QA manual`. Sin hallazgos bloqueantes ni importantes (2 menores y 1 aclaración abajo).

El árbol también tiene la etapa 4 sin commitear (se prueban juntas); no se tocó código de la app ni nada de la 4, solo se corrieron sus tests como regresión.

## Tests escritos o actualizados

Nuevos:

- `__tests__/features/stores/components/store-model-dialog.test.tsx` (21 casos). Reales: intl, gestor de guías, `OnboardingUserContext`, marca, `CreateStoreProvider`, `CreateStoreFormDialog` y el diálogo. Reemplazado: `CreateStoreFormContent` (un marcador dentro del `DialogContent` real; no se cargan los cinco pasos ni la acción).
  - Aparece: sin tienda propia, sin marca, sin borrador y con `userId`; la marca no se escribe solo por mostrarla; no reclama el gestor (`activeId` sigue en `null`).
  - No aparece: con `hasOwnStore`, con marca puesta, con borrador (`basicInfo.name`) y con `userId` vacío (en esos casos abre el formulario directo). Un nombre en blanco no es borrador.
  - «Crear mi tienda»: cierra la guía y abre el formulario **una sola vez** y **después** del cierre; la marca queda escrita; la siguiente apertura va directo al formulario.
  - «Ahora no», Esc, X y clic afuera: no abren el formulario y escriben la marca; después el próximo clic abre el formulario directo.
  - Diagrama: título e intro; tres cajas en orden tienda → sucursal → caja, una frase por caja (y no las ajenas); badge «Principal» solo en la sucursal y «Opcional» solo en la caja; `rounded-none`; foco en el botón principal; `onDismiss` antes que `onStart`, una vez; «Ahora no» nunca llama a `onStart`.
- `__tests__/features/dashboard/welcome-to-store-model.test.tsx` (7 casos). Reales: `DashboardWelcomeDialog`, `CreateStoreForm` (con un botón con `ONBOARDING_IDS.firstStoreButton` como trigger, como el hero), gestor, marcas. Reemplazados: `next/image` y el contenido del formulario.
  - El «Crear mi tienda» de la bienvenida abre el diálogo nuevo y **no** el formulario (marca de la bienvenida escrita, marca del diálogo nuevo todavía no).
  - El «Crear mi tienda» del diálogo nuevo abre el formulario, una vez; «Ahora no» no lo abre y el botón del hero abre después el formulario directo.
  - Con la marca del diálogo nuevo puesta, la bienvenida lleva directo al formulario.
  - Nunca están los dos diálogos a la vez; «Ahora no» en la bienvenida no abre nada y el botón del hero muestra después el diálogo nuevo.
- `__tests__/features/stores/stores-list-shortcut-store-model.test.tsx` (4 casos). Atajo N: `StoresListKeyboardShortcutsProvider` real con su `CreateStoreForm` oculto; `react-hotkeys-hook` reemplazado con el mismo patrón de los otros tests de atajos (se llama a mano el callback de `n`). Sin tienda: abre la guía una sola vez y no el formulario; su «Crear mi tienda» abre el formulario una vez; con marca o con tienda propia, el formulario directo. Se pudo montar sin esfuerzo desmedido.
- `__tests__/features/onboarding/guides/store-model-messages.test.ts` (17 casos). Paridad es/en de `welcome.*`, `storeModel.*`, `concept.storeBranch.*` (incluida `optionalBadge`) y `storeBranch.*`: mismas claves (y son las esperadas), no vacías, mismos `{marcadores}` y `<etiquetas>`, sin Markdown. Además: los tres títulos de la bienvenida, la nota con «(opcional)» / «(optional)», los badges, la frase de la caja con «opcional» y `storeCreated.created` sin cambios (es y en).

Actualizados:

- `__tests__/features/onboarding/guides/concept-explainer.test.tsx` (`storeBranch`): badge «Opcional» en ambos tamaños; tres cajas en una sola columna (`flex-col`, sin grilla), con flecha entre cada par (caja, flecha, caja, flecha, caja); «Principal» en la sucursal y «Opcional» en la caja, una vez cada uno.
- `__tests__/features/onboarding/guides/concept-help-button.test.tsx`: `storeBranch` muestra las tres cajas con badges y frases; el panel de `storeBranch` también está acotado a `max-h-[30dvh]` con scroll.
- `__tests__/features/stores/create-store-steps-guidance.test.tsx`: la nota del paso 1 dice «una caja principal (opcional)» (es y en); el «?» muestra también el badge «Opcional».
- `__tests__/features/dashboard/dashboard-welcome-dialog.test.tsx`: los tres puntos nuevos (títulos exactos y frases, tres ítems de lista). Los casos de marca, Esc, X y `click()` siguen.

Aclaración sobre los nombres de la tarea: `create-store-form-content.test.tsx` y `store-basic-info-step.test.tsx` no existen en el repo. Lo que cubre esas áreas y se corrió es `create-store-form-first-store.test.tsx` y `create-store-steps-guidance.test.tsx`.

## Corridas

Siempre archivo por archivo con `bun test <archivo>`; ningún `*.integration.test.ts`, ningún `bun run test` con filtro, ninguna base.

- Nuevos y actualizados de la 3b: 21 + 7 + 4 + 17 + 24 + 11 + 7 + 13 = todos pasan, 0 fallan.
- Regresión, 41 archivos (etapas 1, 2A, 2B, 3, 3b y 4 más products y stores relacionados), todos con 0 fallas. Algunos números: `onboarding-auto-start` 39, `store-created-guide-provider` 25, `product-model-dialog` 19, `create-store-form-first-store` 16, `use-first-time-guide` 15, `guide-dialog` 13, `guide-manager-provider` 12, `use-onboarding-tour` 9, `add-product-button-gate` 7, `private-shell` 17. `__tests__/features/products/components/product-model-card.test.tsx` no existe (apareció en un informe viejo); no es una falla.
- `__tests__/features/dashboard/integration.test.tsx` no se corrió a propósito (el nombre es de los que la guía manda a evitar).
- `bunx eslint` sobre los ocho archivos de test: limpio.
- `bunx tsc --noEmit`: sin errores en los archivos tocados, y 0 errores fuera de `__tests__/`.
- dbtests: no aplican (la etapa es solo cliente, sin servidor ni Prisma).

## Hallazgos

1. **menor**, `features/onboarding/guides/components/concept-help-button.tsx` (panel `max-h-[30dvh]`): el diagrama de tres cajas es más alto que el viejo; en pantalla baja la caja «Opcional» queda fuera de la vista inicial (hay scroll interno). Los tests solo fijan que el panel está acotado y con scroll; si molesta se decide mirando la pantalla (prueba manual, paso 8). Propuesta: si molesta, subir a `max-h-[40dvh]` solo para `storeBranch` (y ajustar la línea del test que busca `30dvh` para ese caso).
2. **menor**, límite de happy-dom: Enter sobre el botón principal, el aspecto real, el foco visible, el scroll y el comportamiento sin conexión no se pueden comprobar en test. El foco se prueba por `document.activeElement`. Quedan en la prueba manual.

Sin hallazgos bloqueantes: ningún test mostró un error de la app.

## Prueba manual conjunta, etapas 4 y 3b (la hace el usuario)

Para lo que es solo de la 4 (A a G: primer diálogo de producto con pestañas, otras formas de cerrar, casos donde no aparece, «?» del paso 3, toast con «Ver producto» y banner, foco de la bienvenida, es/en y tema) se sigue `reviews/stage-4-tests-2.md`, sección «Prueba manual», **sin repetirla acá**. Abajo, el orden, la preparación de la cuenta y los pasos de la 3b.

### Orden recomendado

1. **Primero la 3b, con la cuenta SIN tienda y SIN productos** (pasos 1 a 7 de abajo). Es la que necesita la cuenta vacía.
2. Al terminar el paso 3 (crear la tienda hasta «Tu tienda está lista»), la cuenta pasa a tener una tienda con 0 productos: **ahí mismo** hacer la 4 (A a E de `stage-4-tests-2.md`), que pide una tienda con 0 productos.
3. Volver a la 3b para lo que necesita una tienda ya existente: segunda tienda sin diálogo y tarjeta «Crear tienda» de la grilla (pasos 5 y 6).
4. Cerrar con el «?» en pantalla baja, móvil, idiomas y tema (pasos 8 a 10), y la parte F y G de la 4 (bienvenida y es/en/tema).

### Preparar una cuenta SIN tienda y SIN productos

Las marcas viven en `localStorage` del navegador: `onboarding-tour-completed-guide-welcome-dialog-<userId>`, `...guide-store-model-dialog-<userId>` y las de la 4 (`guide-product-model-dialog`, `guide-product-created-callout`), más la de «Tu tienda está lista» (`guide-store-created`).

- Hace falta una cuenta propietaria **sin ninguna tienda propia**. La tienda de `qa-guias-nueva` ya existe y el usuario ya borró una vez la tienda anterior. **No borrar ninguna tienda, ni sus productos, sin aprobación expresa.** Opciones, de la menos a la más riesgosa:
  1. **Recomendada: otra cuenta nueva** (otro mail), sin tienda. No toca nada existente y la cuenta es «reciente», que es lo que muestra la bienvenida.
  2. Una cuenta de empleado sin tienda propia (sirve para probar los puntos de entrada sin crear nada; el empleado no debería poder crear si no tiene permiso: si el botón no está, anotarlo y seguir con la opción 1).
  3. Solo si aprueba borrar `qa-guias-nueva`: borrarla desde su pantalla de zona de peligro (ya se hizo una vez), y después limpiar las marcas. No borrar productos sueltos ni otras tiendas.
- Limpiar las marcas de esta cuenta en la consola del navegador y recargar con F5:
  `Object.keys(localStorage).filter(k => /guide-(welcome-dialog|store-model-dialog|store-created|product-model-dialog|product-created-callout)/.test(k)).forEach(k => localStorage.removeItem(k))`
- Para repetir un paso de la 3b sin volver a crear una tienda, basta borrar `guide-welcome-dialog` y/o `guide-store-model-dialog` y recargar (siempre que la cuenta siga sin tienda propia).
- Tener a mano una segunda cuenta o ventana privada para el paso 7 (otro navegador sin marcas).

### Pasos de la 3b

Cuenta nueva (o limpia) sin tienda, `es`, tema claro.

1. **Bienvenida general** (`/es/dashboard`, dueño sin tienda, sin marcas). Aparece «¡Qué bueno tenerte en Lanzate!» con el párrafo general y **tres puntos**, con sus íconos: «Una tienda online para tus clientes», «Un lugar para vender en el mostrador», «Todo tu negocio ordenado en un solo panel», cada uno con su frase. El foco está en «Crear mi tienda» (anillo visible). Esquinas rectas. No hay tour ni otro diálogo a la vez.
2. **Diálogo previo.** Apretar «Crear mi tienda» de la bienvenida: la bienvenida se cierra y aparece «Antes de crear tu tienda» (**no** el formulario). Ver tres cajas en columna con flechas: «Tienda» → «Sucursal» con badge «Principal» → «Caja» con badge «Opcional», una frase en cada una (la de la caja dice que es opcional). Esquinas rectas, nada cortado. El foco está en «Crear mi tienda».
3. **Del diálogo al formulario.** Apretar «Crear mi tienda» del diálogo: se cierra y se abre el formulario de crear tienda, **una sola vez**, sin parpadeo ni dos diálogos juntos. Completar y crear: sale «Tu tienda está lista», con el texto de siempre («Creamos su sucursal principal … y su caja principal.»). Confirmar que no cambió. En este punto hacer la parte de la etapa 4 (orden recomendado, punto 2).
4. **Cierres sin crear** (cuenta sin tienda; borrar `guide-welcome-dialog` y `guide-store-model-dialog`, recargar). Con la bienvenida cerrada con «Ahora no», apretar el botón del hero para abrir el diálogo previo y probarlo en tandas, con las marcas limpias cada vez:
   - «Ahora no»; **Esc**; la **X**; un clic **afuera**.
   - En las cuatro: el diálogo se cierra y **no** se abre el formulario. Apretar de nuevo el botón del hero: abre el formulario **directo**, sin diálogo (la marca quedó escrita). Verificar en `localStorage` que existe `...guide-store-model-dialog-<userId>`. Y que al recargar no vuelve.
   - **Bienvenida con la marca puesta:** dejar `guide-store-model-dialog` puesta, borrar solo `guide-welcome-dialog`, recargar: «Crear mi tienda» de la bienvenida lleva **directo al formulario**.
5. **Los cuatro puntos de entrada**, cada uno con `guide-store-model-dialog` borrada y sin tienda propia (recargar entre cada uno). En todos, el diálogo y después el formulario:
   - botón del hero del dashboard;
   - tarjeta de la primera tienda («FirstStoreCTA») en `/es/stores`;
   - atajo **N** en `/es/stores` (con el foco fuera de un campo de texto): el diálogo sale **una vez**, no dos;
   - tarjeta «Crear tienda» de la grilla: **solo existe cuando ya hay una tienda**, y ahí **no** debe mostrar el diálogo (va directo al formulario). Comprobarlo con la cuenta del paso 3 (ya con tienda).
6. **Segunda tienda sin diálogo.** Con la cuenta ya con una tienda propia, aunque se borren las marcas: desde `/es/stores`, botón o tarjeta «Crear tienda» y atajo N abren el formulario directo, sin diálogo. **No hace falta completarlo**: cerrar sin crear (si se crea otra tienda, anotarla para limpiar después, con aprobación).
7. **Borrador.** Con la marca borrada y sin tienda propia: abrir el diálogo, ir al formulario, escribir un nombre, cerrar sin crear y volver a abrir: va directo al formulario con el borrador, sin diálogo.
8. **«?» del paso 1 y pantalla baja.** En el formulario de crear tienda (paso 1), junto a la nota de la sucursal principal, apretar el «?»: se despliega en línea (no flota ni se recorta) el **mismo diagrama de tres cajas**. Con el panel abierto, achicar la ventana a unos 500-600 px de alto: el panel no pasa de ~30% de la altura de la pantalla y se desplaza por dentro; la caja «Opcional» queda **fuera de la vista inicial** y hay que desplazar. **Decidir si molesta.** Si molesta: pedir subir a `max-h-[40dvh]` solo para `storeBranch`. El título, el botón «?» y los botones de abajo siguen a la vista. Apretar el «?» de nuevo: se cierra.
9. **Nota del paso 1.** Dice «Tu tienda arranca con una **sucursal principal** (el local desde el que vendés) y una caja principal (opcional). Después podés sumar más.» («sucursal principal» en negrita, sin etiquetas visibles).
10. **«Tu tienda está lista»** (paso 3): sin cambios respecto de antes de la etapa.

### Idiomas, tema y dispositivos

- **es y en**: repetir 1, 2, 3 y 9 en `/en/...`. Textos en inglés, sin claves crudas (sin `onboarding.guides...`): «Create my store», «Before you create your store», badges «Main» y «Optional», puntos de la bienvenida en inglés. Para probar en inglés hay que borrar las marcas otra vez.
- **Claro y oscuro**: bienvenida, diálogo previo y panel del «?»: contraste de los badges, bordes de las cajas, foco visible, flechas visibles.
- **Móvil** (modo dispositivo, ~390 px): la bienvenida y el diálogo previo entran sin cortarse y sin scroll horizontal; las tres cajas en columna se leen completas; el badge pasa a otra línea si falta lugar; el diálogo del formulario sigue como hoja inferior; el «?» abre en línea y no se corta.
- **Varios dispositivos**: las marcas son por navegador. La misma cuenta, sin tienda, en otro navegador o en ventana privada vuelve a mostrar la bienvenida y el diálogo (esperado; no toca la base).
- **Sin conexión (modo avión del navegador)**, con el dashboard ya cargado y sin tienda: el botón del hero y «Crear mi tienda» de la bienvenida pueden estar deshabilitados o no abrir el formulario sin red (comportamiento ya existente); comprobar solo que no queda ningún diálogo roto, apilado ni error en la consola, y que con la red de vuelta el diálogo previo abre bien.
- **Impresión del ticket y mail**: no aplican a esta etapa.

### Qué mirar en la consola

Ningún error ni aviso de React (por ejemplo «Missing Description» de un diálogo) al abrir la bienvenida, el diálogo previo o el formulario.
