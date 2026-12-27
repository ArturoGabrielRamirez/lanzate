# Derecho de arrepentimiento

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

Versión: `propuesta-2026-12 v1`. Fecha: 2026-12-12.

Base: `agent-os/legal/05-arrepentimiento.md` (borrador; no existe versión provisional de este texto). Este archivo es una copia con cambios; no reemplaza nada ni se publica por sí solo. Los comentarios HTML `<!-- depende de L-NN-xx -->` marcan frases que dependen de una brecha abierta o de algo que la auditoría no pudo verificar y se quitan al publicar. Los datos del titular de Lanzate están según `provisional/README.md` y no se repiten acá.

Este documento tiene tres partes: (A) la página pública de arrepentimiento que cada tienda muestra, (B) el papel de Lanzate y (C) lo que la Plataforma hace hoy y lo que se prevé sumar.

## Qué cambia respecto de agent-os/legal/05

| # | Cambio | Sección | Brecha que lo motiva |
|---|---|---|---|
| 1 | Se reemplaza el rótulo «BORRADOR sin revisión legal» por la leyenda estándar, la versión y la fecha, y se agregan los comentarios `<!-- depende de L-NN-xx -->`. | Encabezado | regla de la propuesta |
| 2 | Sale del cuerpo el bloque «Normas consultadas el 21/11/2026» (Ley 24.240, Código Civil y Comercial, Disposición 954/2025). Lo comprobado (Ley 24.240, art. 34, 10 días corridos) queda con URL y fecha en la nota al pie; lo demás pasa a la nota para el revisor. | Encabezado, Nota | regla de la propuesta |
| 3 | El plazo queda en «10 días corridos» sin decir desde cuándo corre. El borrador decía «desde que recibió el producto o desde que contrató el servicio, lo que ocurra último»; la app cuenta hoy desde el pedido y no registra la entrega. Las dos lecturas van a la nota. | A.1, Nota | L-03-16 |
| 4 | La promesa «dentro de las 24 horas le confirmaremos la recepción y le indicaremos cómo devolver el producto» se reemplaza por lo que la app hace: el código se ve en pantalla y llega por mail, y la tienda revisa la solicitud. Sin plazo de respuesta. | A.2 | L-03-06 |
| 5 | Se corrigen los datos del formulario: nombre y email son obligatorios, el número de pedido y el comentario son opcionales. El borrador decía «email o teléfono». | A.2 | A-03-15 (informe 03) |
| 6 | Se aclara que el aviso a la tienda por mail y en sus notificaciones se da solo si la solicitud se pudo vincular a un pedido pagado de esa tienda con el mismo email. El resto queda registrada pero la tienda la ve solo si abre el panel. | B.2, C.1 | L-03-06 |
| 7 | La tienda hoy no puede cambiar el estado de una solicitud, responder ni rechazarla con motivo desde el panel, que es de solo lectura; el comprador no recibe aviso de resolución. Se redacta lo que existe y el resto como futuro. | B.2, C.1, C.4 | L-03-06, L-03-12 |
| 8 | A.4 (reintegro): se quita la afirmación de que Lanzate o la app aseguran el reintegro y se mantiene lo que la página pública dice hoy. Los gastos de devolución a cargo de la tienda y el reintegro del envío original van a la nota para el revisor como punto a validar. | A.3, A.4, Nota | L-03-06 |
| 9 | A.5: la excepción de contenido digital ya descargado se mantiene como información al comprador, y se aclara que la app no la aplica ni la comprueba y que no pide consentimiento antes de la descarga. La excepción legal exacta pasa a la nota. | A.5 | L-03-09 |
| 10 | A.6: los datos de la tienda (razón social, CUIT, email, teléfono) pasan de campos entre corchetes a campos «(la tienda completa acá)». Se aclara que la app hoy no guarda razón social ni CUIT de la tienda. | A.6 | L-03-03 |
| 11 | La parte B deja de afirmar que Lanzate envía «los avisos por email a la tienda y al comprador» como regla general: se describe el recibo con el código al comprador y el aviso a la tienda solo cuando la solicitud está vinculada a un pedido. | B.2 | L-03-06, L-03-12 |
| 12 | B.3: el contacto de Lanzate deja de ser un campo de email a completar y remite a la casilla de soporte de Lanzate. Se mantiene que Lanzate intenta contactar a la tienda sin asumir su obligación, y la mención de los organismos de defensa del consumidor. | B.3 | L-03-10 |
| 13 | B.4: la suscripción paga de Lanzate (botón de arrepentimiento y baja del propio Lanzate) se deja como tema aparte y se redacta como pendiente, sin afirmar que exista (hoy no hay botón de baja de la suscripción dentro de la app). | B.4 | L-05-01 |
| 14 | La Parte C del borrador (propuesta funcional «sin código») se rehace como «lo que hace hoy» y «lo que se prevé», redactada en futuro para lo que no existe: enlace en el encabezado y desde el seguimiento y «Mis pedidos», estados y respuesta en el panel, mail de cada cambio de estado, aviso a la tienda de todas las solicitudes, aviso de 24 horas sin respuesta, cálculo del plazo desde la entrega. | C | L-03-05, L-03-06, L-03-12, L-03-16 |
| 15 | C.1: se describe dónde está hoy el enlace (pie de la tienda, o franja con solo el enlace si la tienda apagó el pie, y mail de confirmación del pedido con el pedido precargado). No se afirma que esté visible desde la primera pantalla ni en el encabezado ni en el seguimiento. | C.1 | L-03-05 |
| 16 | C.2: el borrador decía «protección anti-bots y límite de envíos por IP». Se deja el límite por IP y por email, que existe; sobre el control anti-bots se dice solo que no está en la lista de rutas protegidas, a modo informativo. | C.2 | L-07-09 |
| 17 | C.3: se mantiene que el sistema registra la solicitud con código, lo muestra y lo envía por mail al comprador. Se quita que «se avisa a la tienda por email y en sus notificaciones» con carácter general, y se aclara que el sistema no rechaza por fuera de plazo y solo marca la solicitud. | C.3 | L-03-06, L-03-16 |
| 18 | Los mails que la Plataforma envía al comprador (recibo del código, confirmación del pedido) salen hoy en español. | C.3 | H-C-17 |
| 19 | La sección «Puntos a validar por la abogada» sale del cuerpo y pasa a la «Nota para el revisor». En el cuerpo ya no hay normas sin comprobar. | Nota | regla de la propuesta |

---

# Parte A. Página pública «Arrepentimiento de compra» (por tienda)

## 1. Su derecho

Si compró en (la tienda completa acá: nombre de la tienda) a distancia (por nuestra tienda online, por teléfono o por mensajería), tiene derecho a arrepentirse de la compra **dentro de los 10 días corridos** que la ley prevé para ese derecho. No necesita dar explicaciones y no tiene ningún costo para usted. Este derecho no puede ser dejado sin efecto por ninguna cláusula. <!-- depende de L-03-16: desde cuándo corre el plazo se explica en la nota para el revisor -->

## 2. Cómo ejercerlo

1. Complete el formulario de esta página. **No necesita tener cuenta ni iniciar sesión.**
2. Indique su nombre y el email con el que compró. Si lo tiene, indique también el número de pedido; si no lo recuerda, cuéntenos en el comentario qué compró, la fecha aproximada y el medio de pago.
3. Al enviar, verá en pantalla un **código de solicitud** y le enviaremos el mismo código por email. Guárdelo: es su constancia.
4. La tienda revisa su solicitud y le indica cómo devolver el producto. <!-- depende de L-03-06: la tienda no puede responder desde la app y el comprador no recibe aviso de resolución; la respuesta la da la tienda por fuera -->

## 3. Devolución del producto

1. Debe poner el producto a nuestra disposición en el estado en que lo recibió. La tienda le indicará cómo: (la tienda completa acá: retiro en domicilio, entrega en local o envío con etiqueta que le enviamos).
2. Los gastos de devolución están a cargo de la tienda.

## 4. Reintegro

Le reintegraremos el total pagado, incluido el envío original, por el mismo medio de pago que usó. Si pagó con Mercado Pago, el reintegro lo acredita Mercado Pago en sus plazos. El plazo de reintegro lo define la tienda (la tienda completa acá). Cuando la tienda reembolse o cancele el pedido, le avisará por el medio que informe (la tienda completa acá). <!-- depende de L-03-12: la app no envía mail al comprador al reembolsar o cancelar -->

## 5. Casos en que no aplica

1. Productos perecederos o que ya fueron usados o consumidos.
2. Las otras excepciones que prevé la ley según los productos de la tienda (la tienda completa acá: por ejemplo, productos hechos a medida o personalizados, contenido digital ya descargado). Para productos digitales, hoy la app no pide un consentimiento antes de la descarga ni comprueba si el enlace ya fue usado; la tienda informa su criterio acá. Se prevé que la app informe y pida el consentimiento antes de la descarga. <!-- depende de L-03-09 -->
3. Compras realizadas en forma presencial en nuestros locales, salvo que la tienda decida ofrecerlo igualmente.

## 6. Contacto

(la tienda completa acá: nombre de la tienda) · (la tienda completa acá: razón social, si la tienda la informa) · (la tienda completa acá: CUIT) · (la tienda completa acá: email) · (la tienda completa acá: teléfono). La app hoy no guarda razón social ni CUIT de la tienda ni los muestra al comprador; el pie de la tienda muestra el contacto y el horario de su sucursal principal. <!-- depende de L-03-03 -->

---

# Parte B. Quién responde

1. **La tienda** es la proveedora frente al consumidor: acepta la devolución y reintegra el dinero. Es quien debe cumplir con el derecho de arrepentimiento.
2. **Lanzate** provee la herramienta: la página, el formulario, el registro de la solicitud y el código, que se muestra en pantalla y se envía por email al comprador. Cuando la solicitud se puede vincular a un pedido pagado de esa tienda con el mismo email, Lanzate avisa a la tienda por email al dueño y por notificación a quienes pueden actualizar pedidos. Las demás solicitudes quedan registradas y la tienda las ve en el listado de solicitudes de su panel, sin aviso. Lanzate no decide sobre la solicitud ni reintegra dinero. <!-- depende de L-03-06 -->
3. Si la tienda no responde, el comprador puede escribir a la casilla de soporte de Lanzate que figura en la Política de Privacidad y Lanzate intentará contactarla, sin que eso implique que asuma la obligación de la tienda. También puede acudir a los organismos de defensa del consumidor. <!-- depende de L-03-10: hoy esta mención está solo en la página de arrepentimiento -->
4. Para las suscripciones pagas que Lanzate vende a los titulares de tienda, Lanzate prevé ofrecer su propia vía de arrepentimiento y de baja. Hoy esa vía no está descrita en este documento y se trata aparte. <!-- depende de L-05-01 -->

---

# Parte C. Lo que la Plataforma hace hoy y lo que se prevé sumar

## C.1. Dónde aparece el enlace y qué ve la tienda

Hoy:

1. En cada tienda pública, un enlace «Botón de arrepentimiento» en el pie. Si la tienda apagó el pie, se muestra una franja con solo ese enlace (en ese caso el pie, incluido el enlace a los términos de venta, no se muestra). Lleva a la página de arrepentimiento de la tienda (`/s/{tienda}/withdrawal`).
2. En el mail de confirmación del pedido, un enlace a la misma página con el pedido precargado.
3. El panel de la tienda tiene un listado y un detalle de las solicitudes, solo de lectura, con marcas «Sin respuesta +24 h», «Fuera de plazo» y «Email distinto».

Se prevé, sin fecha comprometida:

4. Un enlace también en el encabezado o en el menú de la tienda, y desde la página de seguimiento del pedido y desde «Mis pedidos» con el pedido precargado. <!-- depende de L-03-05 -->
5. Acciones en el panel para marcar una solicitud como en curso, resuelta o rechazada con motivo, y para responder al comprador. <!-- depende de L-03-06 -->
6. Un mail al comprador cuando cambie el estado de su solicitud, y cuando la tienda cancele o reembolse su pedido. <!-- depende de L-03-12 -->
7. Aviso a la tienda de todas las solicitudes, también las que no se pudieron vincular a un pedido. <!-- depende de L-03-06 -->

## C.2. Formulario

1. Campos: nombre y email (obligatorios); número de pedido y comentario (opcionales; el comentario admite hasta 1000 caracteres).
2. Sin inicio de sesión ni registro. Hay un límite de solicitudes por IP y por email. El envío llama a una verificación anti-bots, pero la ruta del formulario no figura en la lista de rutas protegidas de la herramienta. <!-- depende de L-07-09; solo informativo -->
3. Si llega desde el enlace del mail de confirmación, el pedido viene precargado.

## C.3. Al enviar

1. Se guarda una **solicitud de arrepentimiento** vinculada a la tienda (y al pedido, si se pudo identificar) con fecha y hora.
2. Se genera un **código único** que empieza con `ARR-`, que se muestra en pantalla y se envía por email al comprador en el momento. Si el mail falla, el código igual se muestra en pantalla. El mail sale hoy en español. <!-- depende de H-C-17 -->
3. Para encontrar el pedido, el sistema usa el número que usted indicó o, si no hay, el único pedido online de los últimos 30 días con ese email.
4. El sistema nunca rechaza una solicitud por fuera de plazo: solo la marca como «fuera de plazo». Esa marca se calcula desde la fecha de finalización o de creación del pedido, no desde la entrega, que la app no registra. <!-- depende de L-03-16 -->

## C.4. Panel de la tienda

Hoy el panel solo muestra las solicitudes. Se prevé sumar los estados «recibida», «en curso», «resuelta» y «rechazada con motivo», un acceso al pedido para **cancelar** o **reembolsar** con las funciones que ya existen (reembolso total o parcial, devolución al stock, reembolso por Mercado Pago) y un aviso si la solicitud lleva 24 horas sin respuesta. <!-- depende de L-03-06 -->

## C.5. Lo que no se hace en esta etapa

Logística de devolución, cálculo automático del plazo desde la fecha de entrega real (hoy la entrega no siempre se registra con fecha), reembolso automático sin intervención de la tienda.

---

## Comprobaciones hechas

Cinco afirmaciones de «qué hace la app» tomadas de este archivo y comprobadas el 2026-12-12 (solo lectura):

1. **Nombre y email obligatorios; pedido y comentario opcionales; límite de 1000 caracteres** (A.2, C.2). Informe 03, A-03-15 (verificado por V3). `features/withdrawal-requests/constants/withdrawal-request.constants.ts` (`MAX_WITHDRAWAL_COMMENT_LENGTH = 1000`, `MAX_WITHDRAWAL_REQUESTS_PER_IP_PER_HOUR`, `MAX_WITHDRAWAL_REQUESTS_PER_EMAIL_PER_DAY`).
2. **Código `ARR-` más 8 caracteres, en pantalla y por mail, y si el mail falla igual sale en pantalla** (A.2, C.3). `withdrawal-request.constants.ts:14-15` (`WITHDRAWAL_CODE_PREFIX`, `WITHDRAWAL_CODE_LENGTH`); informe 03, A-03-16; texto `messages/es.json` claves `confirmation.emailSent` y `confirmation.emailNotSent` (líneas 8008 y 8009).
3. **El enlace está en el pie o en una franja y no en el encabezado ni en el seguimiento** (C.1). Informe 03, A-03-12 y A-03-13, confirmado por V3 con búsqueda propia; `features/storefront/components/storefront-footer.tsx:125` muestra `withdrawalLink`.
4. **El panel es solo lectura y avisa solo las solicitudes verificadas** (B.2, C.1, C.4). Informe 03, A-03-17 y A-03-18, confirmado por V3: `withdrawalRequest` solo tiene `count`, `create`, `findFirst` y `findMany` en todo el repo; `features/withdrawal-requests/actions/` tiene un solo archivo (`create-withdrawal-request.action.ts`).
5. **La ruta del formulario no está en la lista de BotID** (C.2). `instrumentation-client.ts:15-23`: la lista `protect` trae `/checkout` y `/orders/*` (POST) y sus variantes, y no `/withdrawal`. Informe 03, A-03-30; el comportamiento real de `checkBotId` en rutas no listadas sigue sin verificar.

---

## Nota para el revisor

Esta sección no es parte del texto que ve el público. Reúne lo que el cuerpo no cita porque no está comprobado, y lo que debe decidir una persona con matrícula.

**Fuente comprobada.** Ley 24.240, art. 34 (revocación de la aceptación): 10 días corridos contados desde la fecha en que se entregue el bien o se celebre el contrato, lo último que ocurra, para los casos de los arts. 32 y 33. Texto actualizado de InfoLEG, `https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/638/texact.htm`, leído el 2026-12-12 a través de un resumidor automático de páginas, no del texto crudo; reconfirmar con el texto crudo. La página de `argentina.gob.ar` muestra el texto original de 1993 con 5 días y no debe usarse.

**Punto de partida del plazo (L-03-16), dos lecturas.**
1. La fuente: desde la entrega del bien o la celebración del contrato, lo último que ocurra.
2. La app: desde el pedido. `isWithdrawalLate` usa `completedAt ?? createdAt` del pedido, que no es una fecha de entrega registrada. Hoy solo marca «fuera de plazo»; nunca rechaza. La brecha es cómo se acredita la entrega cuando la plataforma no la registra. El cuerpo queda neutro hasta decidirlo.

**Normas y puntos a confirmar con la abogada** (salieron del cuerpo):
1. Disposición 954/2025 de la Subsecretaría de Defensa del Consumidor y Lealtad Comercial: el borrador original la presentaba como norma que derogó la Resolución 424/2020 y la 316/2018, con visibilidad del enlace «desde el primer acceso», sin registración previa y código dentro de las 24 horas. Texto no consultado en esta auditoría; confirmar el texto oficial, sus requisitos de ubicación, el plazo de 24 horas y si fue modificada (L-03-05, L-03-06).
2. Código Civil y Comercial, arts. 1110 y siguientes y art. 1116 (revocación, excepciones, contenido digital): texto no consultado. Validar que la lista de A.5 coincida con las excepciones (L-03-09).
3. Alcance: ¿aplica a todas las tiendas o solo a ventas a distancia a consumidores? Muchas tiendas venden sobre todo en el local y usan la tienda online como catálogo. ¿Qué pasa con pedidos hechos online y retirados en el local?
4. Compradores no consumidores (tiendas mayoristas): ¿puede la tienda desactivar el botón?
5. Quién está obligado: ¿basta con que la tienda tenga el botón o alcanza también a Lanzate como plataforma? ¿Puede Lanzate exigir a las tiendas que lo mantengan activo?
6. Ubicación: ¿cumple un enlace en el pie o en la franja, o tiene que estar en la primera pantalla y en el encabezado, y con qué tamaño? (L-03-05)
7. Dato obligatorio: hoy el email es obligatorio en el formulario por decisión de diseño. Si la norma impide exigir «otro trámite», ¿es válido exigirlo?
8. Si la tienda no responde, ¿qué obligación tiene Lanzate, más allá de ofrecer una casilla de soporte? ¿Qué pasa con las solicitudes que no se pudieron vincular a un pedido y que nadie mira? (L-03-06)
9. Gastos de devolución a cargo de la tienda y reintegro del envío original (A.3 y A.4): lo dicen el borrador y la página pública de la app. La fuente leída no respalda ese punto (gastos de devolución, carácter no dispensable y prueba de la entrega quedaron sin confirmar). Validar si se mantiene.
10. Suscripción de Lanzate: si los titulares pueden ser consumidores, Lanzate necesita su propio botón de arrepentimiento y de baja para los planes pagos (L-05-01; el documento 01 de la propuesta lo trata).
11. Compradores extranjeros: el texto solo cita el plazo argentino (L-03-15, fuera del alcance de esta propuesta).
12. Protección anti-bots (L-07-09): el formulario llama a `checkBotId()` pero la ruta no figura en la lista de rutas protegidas. Es un dato técnico; la corrección es de código (`fix/auth-hardening`) y el comportamiento real en producción no se verificó.
