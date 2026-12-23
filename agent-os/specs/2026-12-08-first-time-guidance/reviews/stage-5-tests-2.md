# Etapa 5, vuelta 2: tests y prueba manual (ajustes de stage-5-manual-1)

## Tests escritos o actualizados

| Archivo | Casos |
|---|---|
| `__tests__/features/stores/create-store-steps-guidance.test.tsx` (reescrito) | Paso 1: una sola alerta con la nota fusionada («Solo el nombre es obligatorio…» + sucursal principal en `<strong>`, sin `<b>` crudo, nota una sola vez); ya no está el texto viejo de `basicInfo.description`; «caja principal (opcional)» es/en; el «?» existe y no hay diálogo al inicio. Diálogo del «?» (sobre un diálogo padre): abre con intro y diagrama storeBranch (nombres, badges, hints), 2 diálogos, va en portal (no en línea); «Entendido» cierra solo la ayuda; Esc cierra solo la ayuda y el padre y lo escrito en «Nombre» siguen. Paso 4: sin `branchSetupHint`; hint azul antes de la alerta amarilla. |
| `__tests__/features/stores/components/first-product-callout.test.tsx` | Se sumó: el botón tiene las clases del `Button` de tamaño por defecto (distintas de `xs`). |
| `__tests__/features/stores/branch-setup-checklist-part.test.tsx` (nuevo) | `part` all/setup/payment (qué se dibuja, nada si no corresponde, un aviso por sucursal sin medios, el aviso no tiene botón «No mostrar más» y la tarjeta de configuración sí); `statuses` (no llama a la acción; `[]` no dibuja nada; sin `statuses` llama una vez; error o sin payload no dibuja). |
| `__tests__/features/products/components/create-product-form-content.test.tsx` | Reemplazado el caso «ghost» por: botón `outline` `sm` con `ml-auto` (mismas clases que el `Button` global de referencia, distinto de primary y de ghost); `classNames.content` = `mr-4`. |
| `__tests__/features/products/components/create-product-form-dialog-on-created.test.tsx` | Sin cambios: sigue pasando (el cambio no lo toca). |
| `__tests__/features/onboarding/guides/store-model-messages.test.ts` | Nuevo bloque: `fields.branchSetupHint` y `steps.basicInfo.description` ya no existen en es ni en en; `basicInfo.title` se mantiene; `onboarding.guides.dialog.close` = «Entendido» / «Got it» (claves de `dialog`: `close` y `later` en ambos idiomas); la nota fusionada empieza con la idea del nombre en es y en. |

No se escribió test de la página de Operaciones («una sola llamada a la acción»): es un componente async con muchas dependencias (sesión, datos de tienda, MP, turnos) y mockearlo sería frágil. Queda cubierto por el paso manual 4 y por el test de `statuses` (con `statuses` el componente no llama a la acción).

## Corridas

Ver el bloque final del informe del coordinador; resumen:
- Cada archivo nuevo o tocado con `bun test <archivo>`: todos en verde (steps-guidance 10, first-product-callout 8, checklist-part 11, create-product-form-content 15, dialog-on-created 3, store-model-messages 22, messages-parity 5, guides-messages 8).
- `bunx tsc --noEmit`: limpio.
- `bunx eslint` sobre los 5 archivos de test: limpio (se aplicó `--fix` al nuevo por orden de imports).
- dbtests: no aplican (sin base en esta vuelta).
- Regresión: archivos de stores, products, onboarding y cash-registers que tocan estos componentes, uno por uno (ver resultado abajo).

## Hallazgos

Ninguno bloqueante. Notas:
- `StoreFulfillmentStep` emite avisos `act(...)` en los tests (ya ocurría antes con el mismo paso); no afectan el resultado.
- `branch-setup-checklist-shell` lee `localStorage` como global desnudo; el test lo define a partir de `window.localStorage` (happy-dom no lo expone como global).

## Pasos manuales (solo lo que cambió)

Usuario: dueño de una cuenta nueva (sin productos, sin métodos de pago en la sucursal) con la app ya levantada.

1. **Crear tienda, paso 1.** Ir a la lista de tiendas y abrir «Crear tienda».
   - Se ve UNA sola alerta amarilla arriba: «Solo el nombre es obligatorio: lo demás lo configurás después desde tu panel. Tu tienda arranca con una **sucursal principal** … (opcional) …». No hay una segunda alerta azul.
   - Escribí algo en «Nombre». Tocá el «?» de la alerta: se abre un diálogo sobre el del formulario (el de atrás se oscurece), con título «¿Qué es la sucursal principal?», la introducción, el diagrama tienda / sucursal / caja (badges Principal y Opcional) y el botón «Entendido».
   - «Entendido» cierra solo la ayuda. Abrilo otra vez y apretá Esc: cierra solo la ayuda, el formulario sigue abierto con el nombre escrito. Probalo también clic afuera. En el celular (o ventana angosta) se ve como panel inferior y también se cierra solo la ayuda.
   - Cambiá a inglés (`/en`): «Only the name is required…», «What is the main branch?», botón «Got it».
2. **Crear tienda, paso 4 (retiro/envío).** Avanzá hasta el paso 4. Arriba el mensaje azul (hint del paso); NO aparece la frase «Podés configurar la dirección y los horarios de tu sucursal principal…». Apagá el envío con retiro encendido para que aparezca el aviso amarillo «al menos una»: tiene que quedar debajo del azul, uno bajo el otro.
3. **Operaciones sin productos** (`/es/stores/<subdominio>/operations`). La tarjeta «Cargá tu primer producto»: el botón «Crear producto» tiene el alto normal (no el chico), ícono de paquete, sin estilos raros. Probá hover y tab.
4. **Orden en Operaciones.** El/los avisos amarillos «"<sucursal>" no tiene metodos de pago configurados» van a todo el ancho, justo debajo de la tarjeta «Cargá tu primer producto» (si ya hay producto, debajo de las tarjetas de turnos viejos/arriba del panel). La tarjeta «Completa la configuración…» sigue en la grilla junto al panel, y se puede minimizar y descartar («No mostrar más»); el aviso de pagos no se puede descartar. Con una segunda sucursal sin medios: un aviso por sucursal. Configurá los medios de pago desde el botón del aviso: al guardar, el aviso desaparece. Verificá que no hay un hueco vacío si no hay avisos. Con la tienda ya completa, no sobra espacio.
5. **Toast del primer producto.** Con la tienda sin productos, creá el primer producto (botón de la tarjeta o desde Productos). Al guardar, el toast verde muestra el mensaje a la izquierda y el botón «Ver producto» (contorno, tamaño chico) pegado a la derecha, con espacio visible entre el texto y el botón. Probá en ancho de celular: que el texto largo no pise el botón. Clic en «Ver producto»: el toast se cierra y abre el detalle del producto. Crear un segundo producto: el toast sale sin botón.
6. **Modo avión del navegador** (opcional, solo para el 4): con la página de Operaciones guardada, el botón de los avisos de pago aparece deshabilitado con su tooltip, como antes.

## Resultado de la regresión

80 archivos de stores, products, onboarding, cash-registers, dashboard y operations corridos uno por uno. Todos en verde salvo 3 que no tienen relación con esta etapa (ninguno de los archivos de la app que prueban está en el diff de la etapa):
- `__tests__/features/employees/employees-list-filters.test.tsx` (avatares de empleados, clases),
- `__tests__/features/employees/employees-list.test.tsx` (idem),
- `__tests__/features/global/components/section-page-frame-and-header.test.tsx` (margen del marco de sección).
Parecen aserciones de estilos de otras ramas de refactor de UI; hay que mirarlas aparte.
