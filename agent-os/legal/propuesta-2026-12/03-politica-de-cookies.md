# Política de Cookies de Lanzate

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

Versión: `propuesta-2026-12 v1`. Fecha: 2026-12-12.

Base: `provisional/03-politica-de-cookies.md` (última actualización 23 de noviembre de 2026). Este archivo es una copia con cambios; no reemplaza nada ni se publica por sí solo. Los comentarios HTML `<!-- depende de L-NN-xx -->` marcan frases que dependen de una brecha abierta o de algo que la auditoría no pudo verificar y se quitan al publicar.

## Qué cambia respecto de provisional/

| # | Cambio | Sección | Brecha que lo motiva |
|---|---|---|---|
| 1 | Se agrega una sección nueva que cuenta lo que hace hoy el aviso de cookies: dónde aparece, qué guarda, qué equivale cerrar con la X y que la elección vive solo en cada navegador y host, sin fecha ni versión. | 2 | L-02-01, L-02-02, L-02-08 |
| 2 | Se aclara que el aviso hoy no se muestra en las páginas de las tiendas. Lo que se agregaría (aviso y enlace en la tienda) queda redactado como futuro, en la sección de cambios previstos. | 2.3, 9 | L-02-01 |
| 3 | La casilla «Funcionales» deja de presentarse como un control que decide algo: se dice que hoy las preferencias de la sección 4.2 se guardan aunque la casilla no esté marcada. Desaparece el marcador de punto a validar de `provisional/03` (línea 37) y se lo reemplaza por este texto neutro. Lo que se agregaría (que la casilla controle lo guardado) queda como futuro. | 2.2, 4.2, 9 | L-02-02 |
| 4 | Se agrega que retirar el consentimiento o desmarcar «Funcionales» no borra lo ya guardado y cómo borrarlo a mano. | 3, 7 | L-02-08 |
| 5 | Las cookies pasan de una lista de categorías a una tabla con nombre exacto, para qué sirve, quién la pone y duración (9 cookies). | 4.1 | L-02-03, L-02-04 |
| 6 | Se agregan las cookies que faltaban: estado y marca de cierre del traspaso de sesión a la tienda, `lz-auth-redirect-hop`, `deletion_pending` y `store_sidebar_collapsed`; y se aclara que cada tienda tiene su propia sesión. | 4.1 | L-02-03 |
| 7 | Se agrega la tabla de claves de almacenamiento del navegador con nombre exacto (20 claves, más la base IndexedDB), que antes se resumía en cuatro renglones. Entran los atajos de teclado, el chat de Navi, los borradores de campañas, la memoria de sucursal, tienda y caja del punto de venta, el turno de caja, el identificador del dispositivo del punto de venta, el aviso posterior a la compra y la lista de configuración de sucursal. | 4.2 | L-02-04 |
| 8 | Se dice que el contenido de la conversación con Navi queda en la pestaña del navegador y que el identificador del dispositivo del punto de venta es persistente. | 4.2 | L-02-04 |
| 9 | Se corrige el alcance del control anti-bots: el texto decía «en el checkout y en la página del pedido»; se dice que el control se inicia al cargar las páginas de Lanzate y que se aplica a pedidos de invitado, pago con Mercado Pago y arrepentimiento. Si el proveedor guarda cookies propias no está verificado: queda neutro. | 4.1 | L-02-07 |
| 10 | Se retira a Facebook como proveedor de inicio de sesión: hoy está deshabilitado. Se deja una frase en futuro por si se habilita. | 6 | L-02-05 |
| 11 | Sección nueva «Terceros que reciben datos desde su navegador»: DiceBear (el avatar generado lleva hoy el email del usuario en la dirección, dicho sin minimizarlo), Unsplash, `staticimgly.com` (quitar fondo) y Google Maps (solo en el panel interno de sucursales, es un `<iframe>`). Se aclara que las tipografías no se piden a Google. La corrección del avatar queda como futuro. | 6 | L-02-06, L-01-31 |
| 12 | Sección nueva «Datos que quedan en el aparato y uso sin conexión» (personal de la tienda): service worker, Cache Storage, IndexedDB `lanzate_offline` y `lanzate_pos`, claves `pos:*`. | 5 | L-09-04, L-09-05 |
| 13 | Sección nueva dentro de la anterior: qué se borra al cerrar sesión y qué queda (cola de ventas con pendientes, chat de Navi, otras claves, imágenes guardadas, cierres que no pasan por el botón, cierre sin red). Se retira la frase «hasta que usted borre los datos del navegador» como única forma de limpieza. | 5.2 | L-02-09, L-09-01, L-09-02, L-09-03, L-09-06 |
| 14 | Se agrega que las páginas, el catálogo y la sesión local guardados para trabajar sin conexión no están cifrados. | 5.3 | L-09-07 |
| 15 | Sección nueva «Cambios previstos», redactada en futuro: aviso en la tienda, casilla que controle lo guardado, borrado al retirar el consentimiento, fecha y versión de la elección, avatar sin email, limpieza más completa al cerrar sesión. | 9 | L-02-01, L-02-02, L-02-06, L-02-08, L-09-02, L-09-06 |
| 16 | El enlace «Preferencias de cookies» se describe como existente solo en el pie de la página de inicio y sus páginas públicas; no se afirma que esté en todas las pantallas. | 3 | L-02-01 |
| 17 | La Política deja de remitir a un mail personal: el contacto remite a la Política de Privacidad. Los artículos y plazos sin comprobar no van en el cuerpo (`provisional/03` no los tenía; la nota final lista las normas pendientes). | 10, Nota | regla de la propuesta |
| 18 | Se actualizan las referencias desactualizadas: el enlace de preferencias ya existe (el borrador `legal/03` lo daba por inexistente) y la elección ya se guarda desde «Aceptar todo». | 3 | L-02-10, L-02-11 |

## 1. Qué son las cookies y el almacenamiento del navegador

1.1. Las cookies son pequeños archivos que un sitio guarda en su navegador. Además de cookies, Lanzate usa otras formas de guardar información en su dispositivo: el almacenamiento local del navegador (localStorage y sessionStorage), bases de datos del navegador (IndexedDB) y, en el área privada de las tiendas, el almacenamiento de archivos del navegador (Cache Storage) que administra un service worker. En esta Política llamamos "cookies" a todas estas tecnologías.

1.2. Esta Política forma parte de la Política de Privacidad de Lanzate.

1.3. Hoy Lanzate no tiene dominio propio por tienda. Cada sitio (el principal y cada tienda en su subdirección) guarda sus propias cookies y su propio almacenamiento: lo que se guarda en un sitio no lo ve el otro.

## 2. Qué hace hoy el aviso de cookies

2.1. Al ingresar a la página principal, al inicio de sesión, al registro, a las páginas legales públicas, a un perfil público o a una página no encontrada, un aviso le permite aceptar todo o elegir categorías. Las categorías del aviso son cuatro: necesarias, funcionales, analíticas y marketing.

2.2. Lo que hace el aviso hoy:

1. «Aceptar todo» guarda como aceptadas las necesarias y las funcionales.
2. Cerrar el aviso con la X equivale a elegir solo las necesarias, y el aviso no vuelve a aparecer en ese navegador.
3. «Personalizar» y «Guardar preferencias» guardan lo que usted tildó. Las casillas de analíticas y marketing están bloqueadas porque Lanzate hoy no las usa.
4. El aviso guarda su elección en este navegador (claves `cookie-consent` y `cookie-preferences`, ver 4.2), sin fecha ni versión de la Política. Si cambia la Política, el aviso no vuelve a preguntar por sí solo.
5. **La casilla «Funcionales» hoy no cambia lo que se guarda.** Las preferencias de la sección 4.2 se guardan en su navegador aunque esa casilla no esté marcada, y también se guardan antes de que usted responda el aviso. <!-- depende de L-02-02 -->

2.3. **El aviso hoy no se muestra en las páginas de las tiendas** (donde viven el carrito, la sesión de la tienda, la marca de cierre de sesión y el control anti-bots) ni en el panel de administración. Como la elección se guarda por sitio, la que usted hace en el sitio principal no vale en una tienda. <!-- depende de L-02-01 -->

2.4. Qué se agregaría en la tienda se explica en la sección 9, como cambio previsto.

## 3. Cómo cambiar su elección

3.1. Puede volver a abrir el aviso desde el enlace «Preferencias de cookies» del pie de la página de inicio y de las páginas públicas que usan ese pie. Hoy no hay un enlace equivalente dentro de las tiendas ni del panel de administración. <!-- depende de L-02-01 -->

3.2. **Cambiar la elección no borra lo ya guardado.** Si desmarca «Funcionales», el aviso guarda la nueva elección pero no elimina las claves que ya están en su navegador. Para borrarlas puede borrar los datos del sitio desde la configuración de su navegador. Tenga en cuenta que si borra los datos del sitio también se borrará su carrito, la elección de cookies y, en el punto de venta, las ventas que todavía no se hayan sincronizado. <!-- depende de L-02-08 -->

## 4. Qué guardamos

### 4.1. Cookies

Las cookies de la Plataforma son las de la tabla. Lanzate hoy no usa cookies analíticas ni de marketing, y no usa cookies de zona horaria.

| Nombre | Para qué sirve | Quién la pone | Duración |
|---|---|---|---|
| `sb-<identificador>-auth-token` (puede partirse en `.0`, `.1`) | Mantiene su sesión abierta y protege su cuenta. Cada sitio (el principal y cada tienda) tiene la suya. | Supabase, nuestro proveedor de autenticación, desde el sitio visitado | 400 días, según la configuración por defecto de la librería |
| `sb-<identificador>-auth-token-code-verifier` | Verificador del inicio de sesión con Google. | Supabase | Se elimina al terminar el inicio de sesión |
| `NEXT_LOCALE` | Recuerda el idioma. La pone el sitio y también el navegador cuando usted cambia de idioma. | Lanzate (next-intl) | Hasta que se cierra la sesión del navegador |
| `__Host-lz-store-session-state` (en desarrollo local, `lz-store-session-state`) | Estado del traspaso de su sesión a una tienda. | Lanzate, desde el sitio de la tienda | 30 minutos |
| `__Host-lz-store-logout` (en desarrollo local, `lz-store-logout`) | Marca que usted cerró sesión en la tienda a propósito, para ofrecerle «Continuar como» en lugar de reiniciar la sesión solo. | Lanzate, desde el sitio de la tienda | 7 días |
| `lz-auth-redirect-hop` | Corta bucles de redirección entre el inicio de sesión y la página a la que quería entrar. | Lanzate | 30 segundos |
| `deletion_pending` | Marca que su cuenta tiene una baja pendiente; el sistema la lee para guiarle. | Lanzate | 31 días |
| `store_sidebar_collapsed` | Recuerda si el menú lateral de la tienda y del perfil está plegado. | Lanzate, desde su navegador | 1 año |
| Control anti-bots (BotID) | Detecta bots en pedidos de invitado, en el pago con Mercado Pago y en el arrepentimiento. El control se inicia al cargar las páginas de Lanzate, no solo en esos pasos. Si el proveedor guarda cookies o datos propios en su navegador, esta Política lo indicará cuando se pueda comprobar. <!-- depende de L-02-07 y A-02-09: no verificado --> | Vercel, nuestro proveedor de alojamiento | Ver la nota anterior |

Las cookies de sesión, la verificación del inicio con Google, el idioma, el estado y la marca del traspaso, el salto de inicio de sesión, la baja pendiente y el control anti-bots las presentamos como necesarias. `store_sidebar_collapsed` es una preferencia (funcional).

### 4.2. Almacenamiento del navegador

Estas son las claves que Lanzate guarda en su navegador. Salvo que se diga otra cosa, duran hasta que usted borre los datos del sitio. Las que dicen «pestaña» duran hasta que cierra esa pestaña.

**Necesarias**

| Clave | Para qué sirve |
|---|---|
| `cookie-consent` y `cookie-preferences` | Su elección del aviso de cookies, para no volver a preguntarle. |
| `sf_cart_<tienda>` | El carrito de esa tienda: producto, variante, cantidad, precio, nombre, código, imagen y nombre de la campaña de oferta, más la sucursal elegida y el tipo de entrega. Queda hasta que compre o quite los productos, y puede quedar varios días. |
| `pos:cashShift:<usuario>:<tienda>` y `pos:openableRegisters:<tienda>:<sucursal>` | Solo personal de la tienda. Último turno de caja cargado (movimientos y pagos a proveedores) y lista de cajas, para operar sin conexión. El turno se reemplaza al cerrarse. |
| `lanzate.pos.deviceId` | Solo personal de la tienda. Identificador aleatorio y persistente del dispositivo; se envía al servidor con cada venta del punto de venta. |
| Base IndexedDB `lanzate_pos`, almacén `pending_orders` | Solo personal de la tienda. Ventas y operaciones de caja hechas sin conexión, hasta enviarlas. Las ventas pueden incluir nombre, email y teléfono del cliente si se cargaron en la venta. |

**Funcionales (preferencias)**

| Clave | Para qué sirve |
|---|---|
| `theme` | Tema claro, oscuro o del sistema. |
| `keyboard-shortcuts-storage` | Modo de ayuda de los atajos de teclado. |
| `lanzatito_panel_open` y `lanzatito-bubble-dismissed` | Si el panel del asistente "Navi" quedó abierto y si cerró su globo de bienvenida. |
| `navi_active_store` (pestaña) | La tienda con la que estaba conversando con Navi. |
| `lanzatito_chat_<tienda>` (pestaña) | **El contenido de la conversación con Navi** (sus mensajes, las respuestas y las tarjetas de producto), hasta que cierre la pestaña o limpie el chat. |
| `onboarding-tour-completed-<guía>-<usuario>` | Que terminó o salteó la guía de primeros pasos; la clave incluye su identificador de usuario. |
| `branch-setup-checklist-dismissed:<clave>` | Que cerró la lista de configuración de la sucursal. |
| `lanzate:imported-drafts:<tienda>` | Identificadores de los productos de la última importación desde un archivo. |
| `sale-event-draft-<tienda>` | Borrador del formulario de campaña (sin los productos), que se guarda en cada cambio. |
| `pos:lastBranch:<usuario>:<tienda>`, `pos:lastStore:<usuario>` y `pos:cashMode:<tienda>` | Solo personal de la tienda. Última sucursal, tienda y modo de caja del punto de venta. |
| `lanzate_banner_dismissed_<pedido>` | Que el comprador cerró el aviso posterior a su compra. |

Tal como se dijo en 2.2, hoy estas claves se guardan aunque la casilla «Funcionales» no esté marcada. <!-- depende de L-02-02 -->

### 4.3. Analíticas

Sirven para medir cómo se usa el sitio. **Hoy Lanzate no usa cookies analíticas.** Si en el futuro las incorporamos, solo se activarán si usted las acepta, y actualizaremos esta Política indicando el proveedor.

### 4.4. Marketing

Sirven para mostrar publicidad según sus intereses. **Hoy Lanzate no usa cookies de marketing ni de publicidad.** Si en el futuro las incorporamos, solo se activarán si usted las acepta.

## 5. Datos que quedan en el aparato y uso sin conexión (personal de la tienda)

5.1. Cuando una persona entra al panel de una tienda, Lanzate guarda en ese aparato una copia para poder trabajar sin conexión y pide al navegador que no la borre por su cuenta. No hay un interruptor ni un aviso previo para elegir si se guarda. <!-- depende de L-09-05; informe 09 sin verificación cruzada -->. Lo que se guarda:

1. **Páginas del panel** (Cache Storage, `lanzate-docs-v1` y `lanzate-meta-v1`): la página de inicio del panel, la de operaciones de la tienda (dueño) o la página de la tienda (empleado) y la de nueva venta, en cada idioma, de hasta 5 tiendas. La página de inicio puede incluir su nombre o su email en el saludo. No se guardan las páginas de pedidos con datos de compradores. También se guarda el identificador del dueño de esas páginas y el idioma.
2. **Archivos y pantalla sin conexión** (Cache Storage, `lanzate-static-<versión>` y `lanzate-offline-<versión>`): archivos estáticos de la versión y la pantalla «sin conexión».
3. **Imágenes** (Cache Storage, `lanzate-images-v1`): hasta 150 imágenes servidas por Lanzate (por ejemplo imágenes de productos y logos).
4. **Datos de trabajo** (IndexedDB `lanzate_offline`): su sesión local (identificador, **email**, idioma y tiendas con su rol), el catálogo (nombre, código, código de barras, precio de lista, **stock por sucursal** e imagen), medios de pago y sucursales de cada tienda, los productos más vendidos y las últimas ventas subidas (totales y número de orden).
5. **Ventas y cajas pendientes** (IndexedDB `lanzate_pos`): ver 4.2.
6. **Claves `pos:*`** (localStorage): ver 4.2.

5.2. Qué se borra al cerrar sesión y qué queda. <!-- depende de L-09-04; informe 09 sin verificación cruzada -->

1. Al cerrar sesión desde el botón de la Plataforma se borran las páginas y datos guardados (Cache Storage de páginas, `lanzate_offline`) y todas las claves que empiezan con `pos:`. Si no hay ventas pendientes de enviar, también se borra `lanzate_pos`.
2. **Si hay ventas pendientes, la cola de ventas se conserva en el aparato** aunque cierre sesión, con los datos de clientes que contenga, y no tiene hoy un plazo de vencimiento. Se envía cuando esa misma cuenta vuelve a entrar. La Plataforma avisa que la cola se conservará. <!-- depende de L-09-02 -->
3. **No se borran al cerrar sesión**: el contenido del chat de Navi de la pestaña (`sessionStorage`), las claves de `localStorage` que no empiezan con `pos:` (guía de primeros pasos, borradores, identificador del dispositivo) ni las imágenes guardadas. Se vacían cuando se elimina la cuenta o cuando usted borra los datos del sitio. <!-- depende de L-09-06 -->
4. Si su sesión termina de otra forma (por ejemplo borra las cookies del navegador, la sesión vence o se cierra desde otro aparato), la limpieza ocurre cuando pasa por una página pública de Lanzate; hasta entonces, las páginas guardadas pueden seguir disponibles en ese aparato sin conexión. <!-- depende de L-09-01 -->
5. Si cierra sesión sin conexión, el cierre se hace solo en ese aparato: la sesión puede seguir vigente en el servidor hasta que venza. <!-- depende de L-09-03 -->
6. Al perder acceso a una tienda se borran del aparato las páginas guardadas de esa tienda. Al eliminar su cuenta, la Plataforma vacía además `lanzate_pos`, `localStorage` y `sessionStorage` del aparato. <!-- depende de L-09-04 -->

5.3. Lo guardado para trabajar sin conexión no está cifrado en el aparato. Si usa un aparato compartido o prestado, cierre sesión al terminar. <!-- depende de L-09-07 -->

## 6. Terceros que reciben datos desde su navegador

6.1. Lanzate hoy no carga scripts de analítica, publicidad ni píxeles de seguimiento, y no inserta botones ni formularios de pago de terceros en sus páginas. Las tipografías se sirven desde el propio dominio de Lanzate, no desde Google.

6.2. Cuando paga con Mercado Pago, o inicia sesión con Google, su navegador va a las páginas de esos proveedores, que usan sus propias cookies según sus políticas. Hoy el inicio de sesión con Facebook no está habilitado; si se habilita, esta Política se actualizará. <!-- depende de L-02-05 -->

6.3. Hay pedidos a terceros que hace su navegador al mostrar ciertas pantallas. Cada uno recibe como mínimo su dirección IP y datos técnicos del navegador:

1. **DiceBear (`api.dicebear.com`):** si usa un avatar generado, su navegador pide la imagen a DiceBear con una dirección que hoy **incluye su email como semilla**. Al abrir el selector de avatar, su navegador pide 30 imágenes de ejemplo a DiceBear, cada una con su email, aunque no elija ninguna. La dirección del avatar elegido queda guardada en su perfil y forma parte de las pantallas donde se muestra, de modo que quien vea su avatar hace que su navegador pida esa imagen a DiceBear con esa dirección. <!-- depende de L-02-06 -->
2. **Unsplash (`images.unsplash.com`):** imágenes de los 8 banners predefinidos del perfil. Se piden desde su navegador o desde el servicio de imágenes de Lanzate, según la pantalla.
3. **`staticimgly.com`:** cuando usa «quitar fondo», la imagen se procesa en su navegador, pero el navegador descarga los modelos de procesamiento de ese servicio, que recibe su dirección IP.
4. **Google Maps (`maps.google.com`):** solo en el panel interno de sucursales (lo ve el personal de la tienda). Se muestra un mapa dentro de un `<iframe>` con la dirección de la sucursal en la dirección web. Google puede guardar sus propias cookies al mostrarlo.

6.4. Estos proveedores están fuera de Argentina. Qué datos recibe cada uno y con qué base se envían se explica en la Política de Privacidad.

## 7. Qué pasa si retira su consentimiento

7.1. El aviso guarda la nueva elección, pero la Plataforma hoy no deshace lo que ya guardó con la anterior (ver 3.2). <!-- depende de L-02-08 -->

7.2. Las cookies y claves que presentamos como necesarias no pueden desactivarse desde el aviso.

## 8. Cookies de terceros

Cuando usted va a una página de Mercado Pago o de Google, esas páginas pertenecen a esos proveedores y usan sus propias cookies, según sus políticas.

## 9. Cambios previstos

Estos puntos describen lo que se evalúa agregar. No describen lo que la Plataforma hace hoy.

1. Mostrar el aviso de cookies y el enlace «Preferencias de cookies» dentro de las tiendas. <!-- depende de L-02-01 -->
2. Hacer que la casilla «Funcionales» controle lo que se guarda, o presentar esas preferencias como necesarias y retirar la casilla. <!-- depende de L-02-02 -->
3. Borrar lo ya guardado cuando se retira el consentimiento, y guardar la fecha y la versión de la elección para volver a preguntar si cambia la Política. <!-- depende de L-02-08 -->
4. Generar el avatar sin usar su email como semilla. <!-- depende de L-02-06 -->
5. Limpiar más datos del aparato al cerrar sesión (el chat de Navi, las imágenes guardadas) y fijar un plazo para la cola de ventas pendientes. <!-- depende de L-09-02 y L-09-06 -->

Si alguno de estos cambios se hace, se publicará una nueva versión de esta Política.

## 10. Contacto

Para consultas, use los datos de contacto del titular que figuran en la Política de Privacidad.

## Comprobaciones hechas

Cinco afirmaciones de «lo que la app hace», contra el informe verificado o el código (2026-12-12):

1. «La casilla Funcionales no cambia lo que se guarda»: `isCookieCategoryAllowed` solo aparece definida en `features/global/utils/cookie-consent.ts:85` (Grep sobre `app`, `features`, `lib`, sin llamadores fuera de tests); confirmada por la verificación V2 de `02` (L-02-02).
2. «Facebook está deshabilitado»: `features/auth/components/FacebookAuthButton.tsx:55` depende de `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED === 'true'`; verificación V2 de `02` (P-09).
3. «Google Maps es un `<iframe>` con la dirección en la URL y solo en el panel interno»: `features/stores/components/branch-hero-card.tsx:14,21` (`https://maps.google.com/maps?q=<dirección>&output=embed`); verificación V2 de `01` (A-01-123) y de `02` (A-02-33).
4. «El avatar generado lleva el email como semilla»: `features/global/utils/dicebear.ts:3` (`seed=${encodeURIComponent(email)}`); verificación V2 de `02` (L-02-06, 30 URLs al abrir el selector).
5. «Al cerrar sesión se borran `lanzate_offline` y las claves `pos:*`, y `lanzate_pos` solo sin pendientes»: `git show origin/dev:features/offline/utils/list-clear-targets.ts` (`databases` siempre `lanzate_offline`, `lanzate_pos` solo sin `keepQueue`; `localStorageKeys` los que empiezan con `pos:`); informe `09` (A-09-04 a A-09-06). El informe 09 no tiene verificación cruzada.

También se comprobó contra el informe verificado `02`: duraciones de `__Host-lz-store-session-state` (1800 s), `__Host-lz-store-logout` (604800 s), `lz-auth-redirect-hop` (30 s), `deletion_pending` (31 días) y `store_sidebar_collapsed` (365 días, `features/global/constants/section-layout.constants.ts:40`).

## Nota para el revisor

Esta nota no forma parte del texto para el público.

1. **Qué se publica y cuándo.** Nada de este archivo se carga en `/es/legal`. La sección 5 (uso sin conexión) describe código de `origin/dev` (PR #595, v0.117.0) que no está en la rama de la auditoría; solo corresponde publicarla cuando esa versión esté desplegada. El informe `09` no tiene verificación cruzada: todos los comentarios `depende de L-09-xx` deben revisarse antes de publicar.
2. **Decisiones abiertas para la abogada** (preguntas 53 a 57 de `07-preguntas-para-la-abogada.md` e informe `02` sección 7, informe `09` sección 6):
   1. Si las preferencias «funcionales» (tema, atajos, Navi, guía, borradores, memorias del punto de venta) pueden presentarse como necesarias o si hay que condicionarlas a la casilla (L-02-02).
   2. Si en Argentina alcanza un aviso informativo o hace falta consentimiento previo, y de quién es la responsabilidad en las tiendas (L-02-01).
   3. Si guardar en cualquier aparato una copia de páginas, catálogo, precios, stock y email, de forma automática, puede considerarse estrictamente necesario sin aviso previo (L-09-05).
   4. Qué plazo máximo se acepta para la cola de ventas con datos de compradores tras cerrar sesión (L-09-02) y cómo comunicar el cierre solo local sin conexión (L-09-03).
   5. Qué se puede decir sobre la seguridad de lo guardado en el aparato sin cifrado (L-09-07).
   6. Si cerrar el aviso con la X equivale a «solo necesarias» de forma válida (pregunta 55).
3. **Clasificación de `NEXT_LOCALE`.** El texto provisorio la llama «necesaria» y esta propuesta la mantiene así; el informe `02` la ubica como funcional. Decidirlo junto con el punto 2.1.
4. **BotID.** Si Vercel guarda cookies o almacenamiento propios y cuándo se inyecta su script no se pudo verificar (código minificado; `02` A-02-09 y A-02-30). Hasta comprobarlo con el navegador (prueba manual de la etapa 3) o la documentación de Vercel, la tabla 4.1 no da duración para esa fila.
5. **Valores de cookies.** Las duraciones de `sb-*` (400 días) y `NEXT_LOCALE` salen del código de las librerías, no de las herramientas del navegador (`02` sección 6). Confirmar con la prueba manual.
6. **Unsplash y optimizador.** No está verificado en cada pantalla si la imagen la pide el navegador o el servicio de imágenes de Lanzate; el texto dice ambas opciones. `staticimgly.com` y Google: qué registran (IP) no está verificado, queda fuera del repo.
7. **Normas.** El cuerpo no cita artículos. Comprobado: Ley 25.326, art. 2 (dato personal: «Información de cualquier tipo referida a personas físicas o de existencia ideal determinadas o determinables») y art. 5 (apertura: «El tratamiento de datos personales es ilícito cuando el titular no hubiere prestado su consentimiento libre»), fragmentos leídos el 2026-12-08 y 2026-12-12 en `https://www.argentina.gob.ar/normativa/nacional/ley-25326-64790/texto`; que una cookie o clave sea «dato personal» es criterio de la abogada. A confirmar y sin citar en el cuerpo: Directiva 2002/58/CE art. 5(3) y Reglamento (UE) 2016/679 arts. 4(11) y 7 (EUR-Lex no cargó), Ley 13.709/2018 de Brasil, leyes estatales de EE. UU. y de otros países, y la regla de transferencias a terceros (art. 12 de la Ley 25.326, solo leída como fragmento). Cada una se agregaría al cuerpo solo si se comprueba contra la fuente.
8. **Datos del titular.** El contacto remite a la Política de Privacidad; los datos del titular están en `provisional/README.md`.
9. **Dato personal en el avatar (L-02-06).** El texto dice lo que pasa hoy sin minimizarlo; el fondo (Privacidad, migración de los `avatarUrl` ya guardados) es del área 1 y de la rama `fix/dicebear-avatar-without-email`. Si se corrige antes de publicar, cambiar 6.3.1 y quitar el punto 4 de la sección 9.
