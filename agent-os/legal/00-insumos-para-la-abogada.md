# Insumos para la revisión legal de Lanzate

> **BORRADOR sin revisión legal; no publicar hasta que lo revise un profesional matriculado.**
> Documento interno de trabajo. Preparado el 21/11/2026 a partir del código del producto (versión 0.108.1). Quien lo redactó no es abogado.

> **Actualizado el 2026-12-12 (auditoría legal 2026-12, etapa 16).** Versión provisoria, sin revisión profesional. No es asesoramiento legal.
>
> - **Qué es la auditoría:** una revisión del código y de los textos hecha sobre `dev` v0.116.0, con un informe adicional sobre el PR #595 (v0.117.0, offline y PWA). Las severidades son valoración de riesgo del proyecto, no dictamen jurídico. Quien la hizo no es abogado.
> - **Dónde está:** el consolidado está en `agent-os/audits/legal-2026-12/00-consolidado.md`. Los textos de `agent-os/legal/propuesta-2026-12/` son versiones provisorias para su revisión, no están publicados.
> - **Números clave del consolidado:** 131 brechas unidas (de 146 propuestas) más 7 del informe 09 del PR #595. Entre las 131: 33 «bloquea lanzar», 18 «bloquea cobrar», 51 «corregir pronto» y 29 «puede esperar». Las 7 del informe 09 no bloquean ni lanzar ni cobrar y no tuvieron segunda lectura todavía.
> - **Normas:** solo se comprobaron como fragmentos los arts. 2, 4, 5, 6, 9, 12, 14, 16 y 21 de la Ley 25.326 (consultados el 2026-12-08) y el art. 34 de la Ley 24.240, 10 días corridos (InfoLEG, 2026-12-12, vía resumidor; reconfirmar). Todo lo demás que se mencione queda «a confirmar».
> - **Cambios de la app desde v0.108.1 que importan** (seis filas nuevas del Registro de `06`): PR #560 (v0.109.1, banner de cookies guarda la elección y el aviso del checkout), PR #563 (v0.110.1, mail de restablecer contraseña por `/auth/confirm`), PR #590 y #592 (v0.115.0 y v0.115.1, redirecciones de login y cookie técnica `lz-auth-redirect-hop`), PR #591 (v0.115.0, menú «Iniciar sesión» en la tienda pública), PR #594 (v0.116.0, perfil público `/u/[username]` con actividad social, me gusta por variante y tabla `LikeEvent`) y PR #595 (v0.117.0, service worker, catálogo y cola de ventas en el aparato, cierre de sesión local).
> - **Qué se corrigió en este documento** (todo lo previo se conserva; lo que cambió lleva «antes decía» o «agregado el 2026-12-12»): §3 y §5 con los datos y terceros que faltaban (capa social, registro de baja, terceros desde el navegador); §6 con el banner de cookies de hoy (hallazgo L-02-11), con el arrepentimiento que ya existe y con el estado real de la anonimización y de los 7 años. No se reescribió ningún párrafo: el texto original de §6 sigue igual y cada corrección va en una nota debajo («antes decía» o «aclaración»). Las preguntas nuevas están en `07` (59 a 97).
> - **Sigue sin actualizarse** (se mantiene como estaba el 21/11/2026): §1, §2, §4, §7 y la tabla de plazos. El inventario no se reescribió completo; los datos listados abajo en «Agregado el 2026-12-12» se suman al de §3.

## 1. Qué es Lanzate

Lanzate es una plataforma web (SaaS) argentina para que comercios y emprendedores armen su tienda online y su punto de venta. Cada comercio ("la Tienda") crea una o más tiendas con subdominio propio, carga productos y stock por sucursal, vende por la tienda pública (online) y por el punto de venta en el local (POS, que funciona también sin conexión), maneja cajas y turnos de caja, pedidos, reembolsos, cancelaciones y empleados con permisos. Incluye un asistente con inteligencia artificial ("Navi") dentro de la app y un bot de WhatsApp que atiende consultas de los compradores sobre productos, precios y stock de una tienda.

Titular: [COMPLETAR: razón social, CUIT, domicilio legal, mail de contacto legal].

## 2. Los tres roles

1. **Lanzate (la plataforma):** provee el software. No vende los productos de las tiendas, no fija sus precios, no entrega la mercadería y no recibe el dinero de las ventas (salvo su comisión; ver punto 4).
2. **Dueño de tienda (vendedor) y sus empleados:** contratan el servicio con Lanzate (plan gratuito o pago). El dueño es quien vende al comprador final, fija precios, condiciones de venta y política de devoluciones, y cobra. Puede invitar empleados (gerentes o empleados) con permisos por función.
3. **Comprador final:** compra en la tienda pública (como invitado o con cuenta de Lanzate) o en el local. Su relación de consumo es con la Tienda.

## 3. Inventario de datos personales (según el esquema de base de datos)

- **Cuentas de usuario (dueños, empleados y compradores con cuenta):** email, nombre de usuario, nombre visible, foto y banner, biografía, ubicación (opcional), preferencias de privacidad del perfil público, versión de términos aceptada, IP y navegador al registrarse (se guarda la IP en claro), datos de inicio con Google o Facebook (proveedores OAuth), historial de cambio de email, seguidores, "me gusta" y reseñas de productos.
- **Empleados:** rol, permisos, puesto, área, **salario**, fecha de alta y baja, notas internas. Invitaciones por email.
- **Compradores en pedidos:** nombre, email, teléfono, dirección de entrega (cuando hay envío), notas del pedido, método de pago elegido, y un **hash (HMAC) de la IP** del comprador en pedidos online, usado solo para limitar pedidos falsos (no se guarda la IP en claro).
- **Pagos:** identificadores de pago de Mercado Pago, montos, estados, reembolsos. Lanzate **no guarda datos de tarjetas**.
- **Datos que la Tienda publica de sí misma:** teléfono, email, dirección y horarios de sucursales; datos bancarios para transferencias (alias, CBU, banco, titular, CUIT) que se muestran al comprador.
- **Cajas:** quién abrió y cerró cada turno, conteos, diferencias y sus motivos, retiros, pagos a proveedores (nombre del proveedor), gastos con comprobante adjunto. Permite evaluar el desempeño de cada cajero.
- **Asistente IA (Navi):** conversaciones y fotos enviadas por usuarios de la app; resúmenes de contexto.
- **WhatsApp:** número de teléfono del comprador que escribe al bot y el texto de cada mensaje.
- **Registros:** registro de actividad con IP y navegador; registro del proceso de baja de cuenta.
- **Suscripciones de Lanzate:** plan, estado, pagos, comprobantes internos con nombre, email y CUIT opcional del dueño.

**Agregado el 2026-12-12 (v0.116.0 y v0.117.0):**

- **Capa social:** seguidores y seguidos (`UserFollow`), me gusta de productos y de tiendas (`ProductLike`, ahora por variante, y `StoreLike`) y reseñas de productos (`ProductReview`: título, texto, puntaje). La página pública `/u/[username]` muestra el perfil con un feed de actividad armado en el servidor, que incluye compras completadas (tienda y fecha). El perfil nace público; los interruptores de privacidad tienen todos valor `true` por defecto (L-01-06, L-06-04).
- **`LikeEvent`:** historial de quién dio me gusta a qué (usuario, tienda, producto, variante, acción, fecha), sin IP ni navegador, **sin clave foránea a propósito**, sin plazo ni purga, anunciado en el código para analítica y una futura «reputación» (L-06-07).
- **Registro de baja (`user_deletion_logs`):** IP, navegador y motivo escrito por la persona; no se borran (L-01-01, L-01-02). También quedan emails en `otp_codes` y `email_change_requests` (L-01-20, L-07-06).
- **Datos que viajan al navegador:** las páginas de empleados e invitaciones envían la fila completa de `User` (fecha de nacimiento, IP de alta) a quien las abre (L-01-04, L-01-05); el email de quienes eligieron un avatar de DiceBear queda en una URL de ese tercero (L-01-26). El PR #594 recortó la fila de `User` solo en el perfil público.
- **Mails sin baja:** bienvenida y primer producto, enviados sin forma de darse de baja (L-01-33); mail de confirmación de pedido al comprador, también invitado (PR `order-confirmation-email`, ver `06` §14.4).
- **En el aparato del local (PR #595):** service worker con páginas del panel guardadas, catálogo y medios de pago en el aparato, cola de ventas pendientes con nombre, email, teléfono, dirección y notas del comprador sin vencimiento, y cierre de sesión local sin revocación en el servidor (informe 09, L-09-01 a L-09-07).
- Sobre IA y WhatsApp: se guardan conversaciones y mensajes (`AiConversation`, `AiMessage`, `WhatsappSession`, `WhatsappMessage`) sin plazo ni uso declarado (L-08-03 a L-08-05).

## 4. Flujos de dinero

1. **Suscripción del dueño a Lanzate (planes pagos):** débito recurrente mensual vía suscripciones de Mercado Pago, cobrado por Lanzate. Hoy no hay botón para que el dueño cancele la suscripción dentro de la app.
2. **Ventas online cobradas con Mercado Pago:** cada Tienda conecta **su propia cuenta** de Mercado Pago (OAuth). El pago se acredita en la cuenta del vendedor y Mercado Pago retiene para Lanzate una comisión ("marketplace fee") solo en el plan gratuito. Hoy es un porcentaje del total más IVA; **va a cambiar** (decisión pendiente), por eso los borradores remiten a la página de planes.
3. **Cobro con QR de Mercado Pago en el local:** mismo esquema de cuenta propia del vendedor.
4. **Efectivo, transferencia, tarjeta con posnet propio, "otros" métodos y cuenta corriente:** el dinero nunca pasa por Lanzate; la plataforma solo registra lo que la Tienda declara.
5. **Reembolsos:** la Tienda puede reembolsar total o parcialmente; los de Mercado Pago se piden por API a Mercado Pago, los demás se registran (y si son en efectivo, salen de la caja). Se puede volver a poner en stock lo devuelto.

## 5. Terceros que reciben datos

Supabase (base de datos, autenticación, archivos), Vercel (alojamiento, ejecución y verificación anti-bots "BotID" en el checkout), Mercado Pago (pagos, suscripciones, cuentas de vendedores), Google (modelos Gemini para el asistente y el bot; inicio de sesión con Google), Meta (WhatsApp Cloud API; inicio de sesión con Facebook), Resend (envío de mails), Open Food Facts, UPCitemdb y ez-catalog (solo reciben códigos de barras, sin datos personales). Varios están fuera de Argentina: hay **transferencia internacional de datos**. Región de los servidores de Supabase: [COMPLETAR].

**Agregado el 2026-12-12 (área 1 de la auditoría, L-01-29, L-01-31):** además de los listados, reciben datos desde el navegador del visitante DiceBear (avatares, con el email como semilla), Unsplash y `staticimgly.com`; Google Maps solo en el panel interno del personal; y los mails de Supabase Auth y la casilla de soporte. La Política de Privacidad (`02` §5) tampoco los nombra. No hay en el repositorio la región de los servidores, cláusulas ni consentimiento para estas transferencias (L-01-29).

## 6. Qué existe hoy en la app

- Términos, Privacidad y Cookies de la plataforma: páginas públicas que muestran el texto cargado desde un editor interno. Cada publicación de Términos sube la versión y obliga a todos los usuarios a re-aceptar antes de seguir.
- Por tienda existe un solo tipo de documento: "Condiciones de venta", que el comprador ve y acepta en el checkout y en el pie de la tienda. No existen todavía política de devoluciones por tienda ni botón de arrepentimiento.
  - *Actualizado el 2026-12-12, antes decía:* «No existen todavía política de devoluciones por tienda ni botón de arrepentimiento.» Desde los PR #568 y #570 (25/11/2026) existe un formulario de solicitudes de arrepentimiento y un panel de la tienda para verlas; el enlace está solo en el pie o en una franja de la tienda, no en el encabezado ni desde el seguimiento del pedido (L-03-05). La política de devoluciones por tienda como documento aparte no se volvió a verificar en esta actualización.
- Banner de cookies con cuatro categorías (necesarias, funcionales, analíticas, marketing). Hoy la elección se guarda pero **no condiciona nada**: la app no carga cookies analíticas ni de marketing.
  - *Actualizado el 2026-12-12, antes decía:* «Hoy la elección se guarda pero no condiciona nada.» Hoy (L-02-11, A-02-41, A-02-42): el banner dice «Usamos cookies y almacenamiento local necesarios para que el sitio funcione (sesión, seguridad, idioma y carrito) y para recordar algunas preferencias. Hoy no usamos cookies de analítica ni de publicidad.»; analíticas y marketing figuran bloqueadas con «No se usan por ahora»; «Aceptar todo» guarda necesarias y funcionales; cerrar con la X guarda solo las necesarias y marca la elección como hecha, y el banner no vuelve a aparecer. La casilla «Funcionales» sigue sin controlar nada (L-02-02). La tienda pública no tiene banner aunque guarda carrito, sesión por tienda y marca de cierre (L-02-01). La app guarda además claves del navegador y del aparato que la Política de Cookies no lista (L-02-03, L-02-04; PR #595 en el informe 09).
- Baja de cuenta con 30 días de gracia y anonimización automática del usuario; se conserva un registro por 7 años. Los pedidos conservan nombre, email y teléfono del comprador.
  - *Aclaración del 2026-12-12 (sin cambiar lo anterior):* la anonimización depende de una función SQL (`anonymize_pending_deletions()`) cuya programación de producción está comentada en el repositorio y la de prueba figura activa; si corre en producción no está verificado y depende de la consola de Supabase (L-01-22). Los 7 años son solo una fecha de bloqueo que nada aplica, y el código y el mail la atribuyen al RGPD sin base verificada (L-01-21). Las pantallas y el mail de baja dicen «eliminados permanentemente» o «anonimizada» pero se conservan datos (L-01-20).

## 7. Preguntas abiertas prioritarias

1. ¿Lanzate es **encargado del tratamiento** (por cuenta de cada Tienda) respecto de los datos de los compradores, o corresponsable? ¿Conviene un anexo de tratamiento de datos en los Términos?
2. ¿Aplica a Lanzate el **botón de baja de servicios** (Disposición 954/2025 de la Subsecretaría de Defensa del Consumidor y Lealtad Comercial, que reemplazó a las Resoluciones 316/2018 y 424/2020) para la suscripción de los dueños? ¿Los dueños pueden ser "consumidores"?
3. ¿Quién tiene que ofrecer el **botón de arrepentimiento** en cada tienda pública: la Tienda (proveedor) o también Lanzate como plataforma? ¿Basta con que Lanzate lo provea como función?
4. Responsabilidad de Lanzate frente al comprador (Ley 24.240, cadena de comercialización): cómo acotarla válidamente.
5. Transferencia internacional (Supabase, Vercel, Google, Meta, Resend): ¿alcanza con consentimiento y cláusulas, o hay que adoptar modelos contractuales aprobados por la autoridad?
6. Plazos de retención: los 7 años del código ¿están bien fundados? ¿Qué hacer con nombre, email y teléfono de compradores en pedidos viejos? Ver la tabla de plazos al final de este documento.
7. Facturación: los comprobantes de suscripción que emite la app no son facturas electrónicas con CAE. ¿Cómo debe facturar Lanzate su suscripción y su comisión?
8. Identificación del vendedor: las tiendas públicas no muestran razón social ni CUIT del vendedor. ¿Es obligatorio y quién debe exigirlo?
9. Inscripción de bases de datos ante la AAIP: ¿cuáles hay que registrar y quién (Lanzate y/o cada Tienda)?
10. Estado del proyecto de reforma de la Ley 25.326 (ver documento 02).

## 8. Documentos entregados

- 01 Términos y Condiciones de la plataforma (Lanzate y dueño de tienda)
- 02 Política de Privacidad
- 03 Política de Cookies
- 04 Devoluciones y cambios (marco de la plataforma + plantilla para tiendas)
- 05 Derecho de arrepentimiento
- 06 Propuesta de cambios en la app (interno, técnico)

## Plazos de conservación: qué está respaldado (consultado el 22/11/2026)

| Plazo | Fuente | Estado |
|---|---|---|
| 10 años libros y documentación contable | Código Civil y Comercial, art. 328; guía de obligaciones de ARCA | Respaldado por fuentes; confirmar alcance sobre comprobantes de venta |
| Datos personales: sin plazo fijo, por finalidad; la supresión no procede si hay obligación legal de conservar | Ley 25.326, art. 4 inc. 3 y art. 16 inc. 5 | Respaldado |
| 5 años de prescripción fiscal | Ley 11.683 | Sin fuente verificada; no usar hasta confirmar |
| 3 años de prescripción en consumo | Ley 24.240, art. 50 (versión Ley 26.361); modificado por Ley 26.994 | A confirmar: hay debate sobre qué plazo corre hoy |
| 2 años remitos y órdenes de compra | RG 1415 (fuente secundaria) | A confirmar |
| 7 años (hoy en el código, tras la baja de cuenta) | Ninguna norma verificada | Revisar; propuesta: 10 años solo para lo contable y anonimizar los datos personales de pedidos pasado un plazo razonable |

Decisiones del titular del 22/11/2026: aviso de 30 días para cambios de comisión y términos; la comisión se devuelve proporcionalmente en reembolsos (a confirmar con Mercado Pago); botón de baja de la suscripción hacia la gestión en Mercado Pago (a investigar); razón social y CUIT de las tiendas, para después, junto con la integración con ARCA.

## Preguntas adicionales para la abogada (22 y 23/11/2026)

1. **Forma de la titularidad.** Hoy el proyecto figura a nombre de una sola persona (monotributista), pero hay **dos cofundadores** que comparten la tenencia, los cargos y las ganancias. Los dos quieren constituir una **sociedad (SAS)** en lugar de operar como persona humana. ¿Cómo conviene hacerlo, en qué plazo, y qué acuerdo de socios hace falta (aportes, reparto, salida de un socio, propiedad intelectual del código y de la marca)?
2. **Marca.** Se va a inscribir la marca "Lanzate" (INPI). ¿A nombre de quién conviene registrarla: de la sociedad una vez constituida, o de una persona y luego ceder?
3. **Domicilio.** El domicilio real del titular quedaría público en los Términos y la Privacidad. ¿Se puede usar un domicilio legal alternativo (estudio, oficina virtual)? ¿Qué exige la normativa de comercio electrónico respecto de identificar al proveedor?
4. **Inscripción previa a cobrar.** El monotributo del titular está dado de baja de manera temporal y se regularizará en pocos días. ¿Qué implica publicar los textos y operar la beta (sin cobro) antes de reactivarlo, y desde qué momento hace falta estar inscripto para cobrar suscripciones o comisiones?
5. **Jurisdicción.** Se propone "tribunales ordinarios del Departamento Judicial de La Plata" (domicilio del titular). ¿Es adecuada para el vínculo con titulares de tienda, y qué ocurre con compradores consumidores?

## Preguntas adicionales de cobertura (23/11/2026)

6. **Enlace a defensa del consumidor.** ¿La normativa de comercio electrónico exige mostrar en el sitio el enlace o la leyenda del organismo de defensa del consumidor (nacional y provincial)? ¿Dónde, y con qué texto, tanto en Lanzate como en cada tienda?
7. **Precios, ofertas y cupones.** Las tiendas pueden crear campañas, descuentos y cupones. ¿Qué exige la ley sobre cómo se muestran los precios, el precio anterior y la duración de las ofertas, y qué cláusula conviene para trasladar esa responsabilidad a la tienda (cláusula 11.4 de los Términos)?
8. **Edad.** Los Términos exigen ser mayor de 18 años. ¿Alcanza una casilla de declaración al registrarse, o conviene otro método? Para compradores menores que compran en una tienda, ¿qué riesgo hay y cómo se trata?
9. **Compradores con cuenta.** Se agregó la cláusula 3.1 bis para quienes se registran solo a comprar. ¿Es suficiente o conviene un texto propio?
10. **Importación masiva.** Se agregó la cláusula 11.3 (garantía de derechos sobre lo importado). ¿Es suficiente?

