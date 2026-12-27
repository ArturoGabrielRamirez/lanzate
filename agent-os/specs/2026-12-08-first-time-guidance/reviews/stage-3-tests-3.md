# Etapa 3 (G2 y G7): tests, vuelta 3

Resultado: LISTO. Sin hallazgos nuevos. Estado de la etapa: lista para QA manual.

Cambio de esta vuelta: la pantalla «Tu tienda está lista» reubicó los botones. «Copiar enlace» (CopyButton) es el `suffix` del Item «Tu tienda online»; «Ver tienda online» (enlace, `target=_blank`, ícono ExternalLink) va en el `start` del pie, a la izquierda; el botón principal pasó de «Ir a mi tienda» a «Administrar mi tienda».

## Tests (solo `__tests__/features/onboarding/guides/store-created-guide-provider.test.tsx`, ahora 25)

- Renombrados los nombres y comentarios que decían «Ir a mi tienda» (encabezado, el test del foco inicial y el `describe` de `releaseOnNavigation`). Los botones ya se buscaban por `text.view/copy/go` desde los mensajes.
- Nuevos (4), en `describe('the screen')`:
  1. «Copiar enlace» está dentro de `data-slot="item-suffix"`, en la misma fila que el texto de la dirección y el título «Tu tienda online», y no dentro del pie.
  2. «Ver tienda online» es un enlace dentro de `dialog-footer-start` (que está dentro del pie), con `href` `https://cafe-sol.lanzate.app`, `target="_blank"` y `rel` con `noopener` y `noreferrer`; el botón de copiar no está en ese slot.
  3. «Administrar mi tienda» está en `dialog-footer-actions` y no en `dialog-footer-start`.
  4. No hay una fila suelta de acciones: hay exactamente 3 botones/enlaces (sin contar la X), cada uno en el suffix del Item o en el pie; un solo pie; fuera del pie solo queda «Copiar enlace».

## Corridas (uno por uno con `bun test <archivo>`; ninguno `*.integration.test.ts`; sin `bun run test` con filtro)

Todos con 0 fallas.
- Etapa 1 y 2A: build-onboarding-steps 6, use-onboarding-tour 6, guide-dialog 11, guide-manager-provider 12, is-recent-account 7, onboarding-storage 10, use-first-time-guide 15, dashboard-welcome-dialog 10, logout-button 8, new-store-card.offline 7, store-stats-first-step 5, private-shell 17, first-store-cta 2.
- Etapa 3: store-created-guide-provider 25, onboarding-provider 9, concept-explainer 6, create-store-form-first-store 16, create-store-steps-guidance 5, branches-list 14.
- `bunx eslint` sobre el archivo tocado: limpio. `bunx tsc --noEmit`: sin errores en ese archivo.
- dbtests: no escritos (la etapa no toca transacciones ni restricciones) y `TEST_DATABASE_URL` no está definida; no se corrió `test:db`.

Límite: happy-dom no calcula el diseño, así que «a la izquierda en escritorio» y «en su propia fila a todo el ancho en celular» no se comprueban en tests (solo el slot y las clases del pie): van a la prueba manual.

## Hallazgos

Ninguno nuevo. Los menores de la revisión de código (dominio fijo `lanzate.app`, clave `store.create.form.messages.success` sin uso, JSDoc largo) siguen pendientes, sin cambios.

## Pasos de prueba manual (etapa 3, corregidos)

Usuario: cuenta **nueva, sin ninguna tienda** (dueña). Servidor ya levantado. Repetir en escritorio (>= 1024 px) y en celular (o ventana angosta), en `/es` y en `/en`.

Antes de empezar, con las herramientas del navegador, borrar en `localStorage` las claves `onboarding-tour-completed-guide-store-created-<userId>` (y `...-dashboard-<userId>`, `...-operations-<userId>` si querés ver los tours).

1. Entrar a `/es/dashboard`. Tocar «Crear mi tienda». Se abre el formulario.
2. **Paso 1 (Datos):** ver la nota azul con Building2: «Tu tienda arranca con una **sucursal principal** (...) y una caja principal. Después podés sumar más.» con «sucursal principal» en negrita y sin etiquetas visibles. A la derecha, el botón «?».
3. Tocar el «?»: en escritorio se abre un panel pegado al botón; en celular, una hoja desde abajo. Ver el diagrama compacto con textos de apoyo: «Tu tienda» con su frase, «Sucursal principal» con la insignia «Principal» y su frase, y «Caja principal» con su frase. Las tres cajas con **esquinas rectas**, en claro y oscuro, en escritorio y celular. Que el panel no se recorte por el borde del diálogo, no quede tapado ni haga scroll raro, tampoco en celular angosto. Cerrarlo con Esc (escritorio) o deslizando (celular) sin cerrar el formulario. En `/en`, las frases en inglés.
4. Completar nombre (el subdominio se arma solo) y avanzar. **Paso Entrega:** ver el texto chico «Podés configurar la dirección y los horarios de tu sucursal principal más tarde desde el panel de tu tienda.»
5. Terminar con «Crear tienda». Mientras crea, **no tiene que arrancar ningún tour** ni aparecer la bienvenida.
6. **Pantalla «Tu tienda <nombre> está lista»:** el formulario se cierra y se abre la pantalla justo después.
   - Textos: título con el nombre, «Creamos su sucursal principal <nombre> y su caja principal.», fila «Tu tienda online» con «Ya existe en <sub>.lanzate.app.» y fila «Siguiente paso» con «Completá la dirección y los horarios de tu sucursal.»
   - **Ícono de copiar:** un botón con ícono (sin texto) **a la derecha de la fila «Tu tienda online»**, junto a la dirección. No tiene que haber una fila suelta de botones debajo de las filas. Pasar el mouse o enfocarlo con Tab: tooltip «Copiar enlace». Al tocarlo: se copia `https://<sub>.lanzate.app` (pegar en la barra para comprobar) y el ícono cambia a «copiado» un momento. Con una dirección larga, el texto se parte (no desborda) y el ícono no se achica ni se corta.
   - **Pie, escritorio:** «Ver tienda online» (botón con contorno e ícono de enlace externo) **a la izquierda** del pie, y «Administrar mi tienda» (botón principal, relleno) **a la derecha**. Al hacer clic en «Ver tienda online» se abre `https://<sub>.lanzate.app` en otra pestaña y la pantalla sigue abierta y sin marcar (en desarrollo puede apuntar a producción, hallazgo menor 1 de la revisión).
   - **Pie, celular:** «Ver tienda online» en **su propia fila, a todo el ancho**, y «Administrar mi tienda» en otra fila, también a todo el ancho. Ninguno se corta ni se superpone.
   - **No tiene que redirigir sola.** Esperar 15 segundos: sigue ahí.
   - La pantalla tiene que ser clickeable (no quedó `pointer-events: none` en el cuerpo) y el foco debe estar dentro: el anillo de foco inicial está en **«Administrar mi tienda»**, no en el ícono de copiar, y no aparece el tooltip de copiar al abrir.
   - **Esc una sola vez** tiene que cerrarla. Si hace falta apretar dos veces, anotarlo. Probar también cerrar con la X y con un clic afuera: cada cierre sin navegar, sin tours encima de inmediato, y la pantalla no vuelve a abrirse al reintentar.
   - **«Administrar mi tienda»:** cierra y navega a `/es/stores/<sub>`. Con Enter sobre el foco inicial hace lo mismo. Mientras navega, no tiene que arrancar ningún tour; al llegar, la página de la tienda carga normal, sin foco ni scroll bloqueado.
   - Tab recorre: ícono de copiar, «Ver tienda online», «Administrar mi tienda» (y la X), sin salir del diálogo.
   - En `/en` los nombres de los botones están en inglés.
7. Después de llegar a la tienda, volver a `/es/dashboard`: ver si el dashboard ya no muestra el hero de «crear tu primera tienda». Si sigue mostrándolo, recargar y anotarlo: es lo pendiente de la etapa 2B (`router.refresh()`).
8. **Camino con la marca puesta:** con la marca `guide-store-created` ya puesta y la cuenta otra vez sin tienda, crear una tienda: toast «Tienda creada con su sucursal principal», texto «redirigiendo» y navegación a la tienda, **sin** pantalla de «lista» y sin tour encima durante la navegación.
9. **Segunda tienda en adelante:** con la cuenta que ya tiene tienda, crear otra: solo el toast nuevo y la navegación, sin pantalla ni tours.
10. **Errores:** crear una tienda con un subdominio que ya existe: vuelve al paso 1 con «ese subdominio ya está en uso» y no queda ningún turno tomado.
11. **Sin conexión (modo avión):** con el formulario abierto, activar modo avión y tocar «Crear tienda»: toast de error genérico, el botón se vuelve a habilitar y no queda ninguna pantalla ni turno tomado. Con la pantalla «lista» abierta, en modo avión: copiar sigue funcionando (es local) y «Ver tienda online» abre una pestaña con el error del navegador, sin romper la pantalla.
12. **Etiqueta «Principal»:** en `/es/operations/branches` de una tienda con 2 o más sucursales, solo la principal lleva la insignia «Principal» (contorno, junto al nombre; el nombre largo se corta con puntos y la insignia no se achica). Cambiar la principal con «Marcar como principal» y ver que la insignia se mueve.
13. Visual: en escritorio y celular, que la pantalla «lista» y el diálogo del formulario no se corten, el texto largo de la dirección se parta y el modo oscuro se vea bien.

Repetir la prueba con la misma cuenta:
- Borrar en `localStorage` las claves de ese usuario (`onboarding-tour-completed-guide-store-created-<userId>`, `...-dashboard-<userId>`, `...-operations-<userId>`). Recargar limpia además la memoria de la sesión.
- Para volver a «cuenta sin tienda» hay que borrar de la base **solo lo que cuelga de la tienda creada** (solo si el prefijo es `qa_`/`qa-offline-`, base sin lanzar): las filas de `Branch`, `CashRegister` y las demás tablas con `storeId` igual al de esa tienda, y al final la fila `Store`. Nunca filtrar sin `storeId`. Si hay dudas, preguntar antes de borrar.
