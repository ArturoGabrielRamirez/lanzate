# Política de Privacidad de Lanzate (propuesta 2026-12)

> **Versión provisoria, sin revisión profesional. No es asesoramiento legal.**

- **Versión:** `propuesta-2026-12 v1`.
- **Fecha:** 2026-12-12.
- **Base:** copia con cambios de `agent-os/legal/provisional/02-politica-de-privacidad.md`. No reemplaza ni edita el original y no se publica en `/es/legal`: la carga una persona a mano, y cada publicación obliga a volver a aceptar los Términos.
- **Criterio:** el texto dice solo lo que la aplicación hace hoy (verificado contra los informes de la auditoría legal 2026-12 y el código). Lo que depende de una función que todavía no existe, o de una brecha abierta, está redactado como futuro o en términos neutros, y lleva al lado un comentario HTML `<!-- depende de L-NN-xx -->` (invisible al leer, visible al editar).
- **Normas:** el cuerpo no cita artículos ni plazos legales sin comprobar. Lo comprobado y lo que queda para la abogada está en la sección final «Nota para el revisor».

## Qué cambia respecto de provisional/

La numeración de `provisional/02` cambia: se agregan las secciones 4 (perfil público), 5 (datos en el aparato) y 9 (otros países). Equivalencias: provisional 4 pasa a 6, 5 a 7, 6 a 8, 7 a 10, 8 a 11, 9 a 12, 10 a 13, 11 a 14 y 12 a 15.

| # | Dónde (en esta propuesta) | Qué cambia | Brecha |
|---|---|---|---|
| 1 | Encabezado | Leyenda de versión provisoria, versión, fecha y esta tabla. Se quita el aviso «Puede cambiar después de una revisión legal y cuando se constituya la sociedad» del cuerpo y se lo reemplaza por el criterio de arriba | spec §9 |
| 2 | 1.1 | Se quita «su Decreto reglamentario 1558/2001 y las normas que dicte la AAIP» (no comprobado: va a la nota para el revisor). Queda la Ley 25.326 (comprobada en fragmentos) con nota al pie | L-01-30 |
| 3 | 3.1 Datos de la cuenta | Se aclara que el inicio de sesión con Facebook no está disponible hoy y se deja solo Google | L-02-05, L-07-08 |
| 4 | 3.1 Seguridad y registros | Se corrige: el registro de actividad hoy NO guarda IP ni navegador; la IP y el navegador de alta se guardan al crear la cuenta, antes de la pantalla de aceptación, y la baja guarda además el motivo escrito | L-01-03, L-01-02, L-01-01, L-01-18 |
| 5 | 3.1 Aceptación de los Términos | Se dice que se guarda solo la última versión aceptada y su fecha (sin historial ni IP del acto) y que la Política no se versiona aparte | L-01-09, L-04-02 |
| 6 | 3.1 Colaboradores | Se quita «notas» (ninguna pantalla las usa) y se dice quién ve el sueldo | L-01-14 |
| 7 | 3.1 Perfil público | Se quita «opcional» y se remite a la nueva sección 4 | L-01-06, L-06-04 |
| 8 | 3.1 Avatar generado | Se informa que el avatar generado por DiceBear usa el email completo como semilla y la dirección se guarda como foto pública | L-01-26, L-02-06 |
| 9 | 3.1 Códigos de verificación | Se nombra la tabla de códigos de un solo uso (con el email, sin borrado automático) | L-07-06, L-01-27 |
| 10 | 3.1 Asistente Navi | «Mensajes y fotos» pasa a «mensajes de texto»; se agregan el escaneo de productos (foto) y «crear con IA» (descripción libre) | L-01-32, L-08-12 |
| 11 | 3.2 Compradores | Se agregan arrepentimientos y el hash de IP en pedidos y arrepentimientos (sin plazo) y se precisa qué ve WhatsApp | L-01-17, L-01-23, L-08-03 |
| 12 | 3.3 Visitantes | Se quita la frase absoluta «no usa herramientas de terceros»: se nombran los terceros que el navegador contacta (DiceBear, Unsplash, `staticimgly.com`) y se remite a Cookies | L-01-31, L-02-06 |
| 13 | 4 (nueva) | Perfil público, seguidores, reseñas y me gusta: qué se publica, qué valores nacen por defecto, qué ve un extraño aunque el perfil sea privado, el historial de me gusta (`LikeEvent`) y que no hay comentarios | L-01-06, L-06-04, L-01-07, L-06-07, L-06-10 |
| 14 | 5 (nueva) | Datos guardados en su aparato: carrito, panel sin conexión (páginas, catálogo, email), cola de ventas con datos de compradores, qué se borra al cerrar sesión y qué no, sin cifrado | L-09-02, L-09-04, L-09-05, L-09-07 |
| 15 | 6 (antes 4) | Se quita la etiqueta «[validar base]» y las categorías de base legal sin comprobar: cada fin se explica en palabras simples. Se agregan el escaneo y «crear con IA» como usos de IA, y los mails de bienvenida y acompañamiento (sin enlace de baja hoy) | L-08-12, L-01-33 |
| 16 | 6.7 (antes 4.7) | Se corrige el punto doble defectuoso y se redacta en futuro el consentimiento y la baja para mails comerciales (hoy no se envían) | L-01-33 |
| 17 | 6 (aviso al comprador) | El checkout todavía no muestra un enlace a esta Política: se redacta como compromiso futuro | L-01-10 |
| 18 | 7 (antes 5) | Se completa la lista de terceros con el dato exacto que recibe cada uno: se agregan DiceBear, Unsplash, `staticimgly.com`, Google Maps (solo panel interno), los mails de autenticación de Supabase, la casilla de soporte y BotID; se quita Facebook como proveedor de inicio de sesión | L-01-31, L-01-16, L-01-19, L-02-05 |
| 19 | 7 (Mercado Pago y Resend) | Se precisa que a Mercado Pago de la venta no se envían datos del comprador y que el mail de la suscripción lleva el email del titular; los mails de pedidos salen con la marca Lanzate | L-01-31, L-01-19 |
| 20 | 8 (antes 6) | Se quita «mediante los contratos y las condiciones de servicio... un nivel de protección adecuado, conforme al artículo 12»: nada en el código lo sostiene. Se pasa a texto neutro y el artículo 12 va a la nota para el revisor. Se quita «Estados Unidos o la Unión Europea» como regiones afirmadas | L-01-29, L-08-10 |
| 21 | 9 (nueva) | Otros países: la Plataforma no distingue país, el canal es el mismo y no se afirma que se aplique ninguna norma extranjera | L-01-29, L-01-25 |
| 22 | 10.1 | Cuenta activa: se aclara que no hay purga automática por inactividad | R-01-01 |
| 23 | 10.2 (baja) | Se quita «las fotos de perfil se eliminan» y «bloqueada por el plazo que Lanzate defina» como promesas; se describe qué se anonimiza, qué se conserva y que la anonimización es un proceso a cargo del titular, sin prometer fecha exacta. Se aclara que durante los 30 días el perfil sigue público y la suscripción sigue vigente | L-01-20, L-01-22, L-01-01, L-01-02, L-06-13 |
| 24 | 10.2 (bloqueo) | Se quita la mención a un plazo de bloqueo de 7 años y a su atribución al RGPD: hoy es solo una fecha interna que nada aplica. El plazo va a la nota para el revisor | L-01-21 |
| 25 | 10.3 | Registros de ventas y pagos: se quita «10 años según el art. 328 del Código Civil y Comercial» (no comprobado: va a la nota). Se dice que hoy no tienen plazo automático y que Lanzate definirá y publicará uno. Se agregan Payment e Invoice con nombre, email y CUIT | L-01-23, L-05-15 |
| 26 | 10.4 y 10.5 | Navi: se quita «se cierran por inactividad y se resumen» (nada cierra por inactividad y no se generan resúmenes) y se dice que la limpieza por plan existe en el código pero todavía no está programada. WhatsApp: se dice que no se borra nunca hoy | L-01-24, L-08-04, L-08-13, L-08-03 |
| 27 | 10.6 | Otros datos con o sin plazo (registro de actividad, me gusta, códigos de verificación, hash de IP) y datos de terceros proveedores según cada proveedor | L-01-23, L-01-17, L-06-07, L-07-06 |
| 28 | 10.7 (antes 7.6) | Datos del aparato: se reemplaza «hasta que se sincronicen o usted borre los datos» por la descripción de la sección 5 | L-09-04, L-09-02 |
| 29 | 11 (antes 8) | Derechos: se quitan los plazos «10 días corridos y 5 días hábiles» y «artículo 14 inciso 3» del cuerpo (van, con su fuente, a la nota para el revisor); queda «dentro de los plazos legales». No se promete exportación ni formulario; se explica qué se puede hacer hoy en la app y qué se atiende por email | L-01-25, L-01-28 |
| 30 | 11.4 y 11.5 | «Lanzate derivará el pedido» pasa a «le indicaremos a qué tienda dirigirse» (no hay mecanismo ni registro de derivación). El comprador invitado se atiende por email. La fecha de nacimiento no se corrige en la app: se pide por email | L-01-25 |
| 31 | 11.6 (antes 8.5) | Se quita el rótulo «Texto obligatorio a validar»; se reescribe la leyenda en palabras simples (acceso gratuito a intervalos no menores a seis meses, salvo interés legítimo, y reclamo ante la AAIP). La redacción oficial exacta va a la nota para el revisor. No hay inscripción de bases declarada | L-01-30, L-01-25 |
| 32 | 11 (contacto) | Se mantiene la casilla del titular pero se dice que es un canal por email, sin formulario, y que se prevé un canal de la marca | L-01-28 |
| 33 | 12 (antes 9) | Seguridad: solo medidas verificadas; se quita la promesa de «lo informaremos según lo exija la normativa» y se promete solo lo que se puede cumplir (tomar medidas razonables, comunicar a las personas afectadas cuando corresponda y trabajar en un procedimiento escrito) | L-07-10 |
| 34 | 13 (antes 10) | IA y WhatsApp: se ordena por función (Navi, escaneo, crear con IA, WhatsApp); qué recibe Google y qué no (el teléfono no va a Google; Navi no recibe fotos ni datos personales de compradores); aviso de que Lanzate informará el plan contratado y el uso para entrenamiento cuando lo confirme; el bot todavía no avisa en el primer mensaje que es una IA ni enlaza esta Política (futuro) | L-08-02, L-08-03, L-08-09, L-01-32 |
| 35 | 14 (antes 11) | Menores: se aclara que la edad es una declaración sin verificación documental y que no se guarda la fecha de un menor; «los eliminaremos» pasa a «tomaremos medidas» | L-01-12 |
| 36 | 15 (antes 12) | Cambios: se quita la promesa de aviso por email con anticipación (no existe el mecanismo) y se redacta en futuro; se dice que la aceptación solo registra la última versión de los Términos | L-01-09, L-04-02 |
| 37 | Pie | Se agregan «Nota para el revisor» (normas, plazos y decisiones abiertas) y «Comprobaciones hechas» | spec §9 |

---

## 1. Quién es responsable

1.1. Esta Política explica cómo Horacio Gutierrez Estevez, monotributista, CUIT 20-34369053-4, con domicilio en Abasto, calle 46 n.º 284, Lote 58, La Plata (código postal 1903) ("Lanzate"), trata los datos personales en la plataforma Lanzate, conforme a la Ley 25.326 de Protección de los Datos Personales[^ley]. La Agencia de Acceso a la Información Pública (AAIP) es la autoridad de control en la materia.

1.2. Contacto para temas de privacidad: horacio.estevez@gmail.com. Hoy es una casilla de correo del titular, sin formulario en la Plataforma. <!-- depende de L-01-28 -->

1.3. Esta Política se aplica también cuando una persona usa la Plataforma desde otro país (ver la sección 9).

## 2. A quién se aplica y qué papel cumple Lanzate

En Lanzate hay tres tipos de personas, y el papel de Lanzate cambia según el caso:

1. **Titulares de tienda y sus colaboradores (empleados y gerentes):** Lanzate es **responsable** de los datos de sus cuentas, porque los trata para prestarles el servicio que contrataron.
2. **Compradores de las tiendas:** cuando una persona compra en una tienda, la tienda es quien decide para qué usa sus datos (vender, entregar, cobrar, atender reclamos). Respecto de esos datos, Lanzate actúa como **prestador de servicios de tratamiento por cuenta de la tienda** (encargado): los guarda y procesa siguiendo las instrucciones de la tienda y solo para prestarle el servicio. Para lo relativo a esos datos, el comprador puede dirigirse a la tienda o escribir a Lanzate, que le indicará a qué tienda dirigirse (ver la sección 11). <!-- depende de L-01-25 -->
3. **Usuarios con cuenta propia en Lanzate que compran en tiendas:** Lanzate es responsable de los datos de la cuenta (perfil, pedidos agrupados en "Mis pedidos", seguidores, "me gusta", reseñas), y la tienda es responsable de los datos de cada pedido que recibe.

## 3. Qué datos tratamos

### 3.1. Titulares de tienda y colaboradores

- **Fecha de nacimiento y aceptación de los Términos:** se piden en la pantalla de aceptación de los Términos para comprobar, por declaración suya, que es mayor de 18 años. Si la fecha indica que es menor, no se guarda. Se guarda la fecha de nacimiento y, de la aceptación, solo la última versión de los Términos aceptada y su fecha: no hay un historial de aceptaciones, no se guarda la IP del acto y la Política de Privacidad no se versiona por separado. <!-- depende de L-01-09 -->
- **Datos de la cuenta:** email, nombre de usuario, nombre visible, contraseña (la gestiona nuestro proveedor de autenticación; no la vemos), o los datos básicos que entregue Google si inicia sesión con Google. El inicio de sesión con Facebook no está disponible hoy.
- **Perfil público:** foto, banner, biografía, ubicación y la configuración de qué mostrar. Qué se publica y con qué valores nace está en la sección 4.
- **Avatar generado:** si elige un avatar generado por el servicio DiceBear, su dirección de email completo viaja a ese servicio para dibujarlo, y la dirección web resultante, que contiene ese email, se guarda como su foto de perfil, que es pública. <!-- depende de L-01-26 --> Hasta que se corrija, le recomendamos subir una foto en lugar de elegir un avatar generado.
- **Datos de la tienda:** nombre, logo, descripción, sucursales con teléfono, email, dirección y horarios; datos bancarios o de cobro que la tienda decide mostrar a sus compradores (alias, CBU, banco, titular, CUIT).
- **Datos de colaboradores que carga el titular:** rol, permisos, puesto, área, salario y fechas de alta y baja. El sueldo es visible para quien tenga el permiso de administrar empleados. <!-- depende de L-01-14 -->
- **Operación:** ventas, cobros, reembolsos, cajas y turnos (quién abrió y cerró, conteos, diferencias y motivos), movimientos, gastos y comprobantes adjuntos, pagos a proveedores.
- **Suscripción y pagos a Lanzate:** plan, estado, identificadores de pago de Mercado Pago y, cuando existan comprobantes, nombre, email y CUIT si lo informa.
- **Conexión con Mercado Pago:** identificador de la cuenta de vendedor y credenciales de acceso, guardadas cifradas.
- **Seguridad y registros:**
  - IP y navegador al registrarse: se guardan al crear la cuenta, antes de que pase por la pantalla de aceptación de los Términos. <!-- depende de L-01-02 -->
  - IP y navegador al pedir la baja de la cuenta, junto con el motivo que usted escriba (obligatorio, de al menos 10 caracteres). Se guardan en su cuenta y se copian a un registro del proceso de baja. <!-- depende de L-01-01 -->
  - Registro de actividad de la tienda: qué acción se hizo, quién y cuándo. Hoy **no** guarda IP ni navegador. <!-- depende de L-01-03 -->
  - Códigos de verificación de un solo uso, que se envían por email cuando una cuenta que ingresa solo con Google debe confirmar su identidad para pedir la baja: se guardan con su email y vencen a los 10 minutos, pero hoy las filas no se borran automáticamente. <!-- depende de L-07-06, L-01-27 -->
  - Solicitudes de cambio de email: se guardan el email anterior y el nuevo.
- **Asistente "Navi":** los mensajes de texto que envíe al asistente y sus respuestas. Navi no recibe fotos. Además, si usa el escaneo de productos, la foto que suba, y si usa "crear con IA", la descripción que escriba (ver la sección 13).

### 3.2. Compradores de las tiendas

- **Datos del pedido:** nombre, email, teléfono, dirección de entrega (si pide envío), notas, productos, montos, método de pago elegido y estado del pago.
- **Arrepentimiento:** si ejerce el arrepentimiento, los datos que cargue en esa solicitud.
- **Pagos con Mercado Pago:** identificadores de la operación. **Lanzate no recibe ni guarda datos de tarjetas**; los ingresa el comprador en Mercado Pago. A Mercado Pago, para el pago de una venta, Lanzate no le envía nombre, email ni teléfono del comprador.
- **Prevención de fraude:** un código derivado de la dirección IP (hash), que no permite recuperar la IP, para limitar pedidos falsos; se guarda en el pedido y en la solicitud de arrepentimiento. El pedido de invitado, los pagos de la tienda y el arrepentimiento usan además un control automático anti-bots de nuestro proveedor de alojamiento. <!-- depende de L-01-17 -->
- **Productos digitales:** registro de descargas.
- **Consultas por WhatsApp:** número de teléfono y el texto de los mensajes intercambiados con el asistente de la tienda (ver la sección 13).
- **Ventas en el local:** los datos que la tienda cargue en el punto de venta (por ejemplo, nombre, email o teléfono del cliente). Si el punto de venta pierde la conexión, esos datos pueden quedar guardados en el aparato (ver la sección 5).
- **Aviso en la compra:** esta Política también se aplica a quien compra sin crear una cuenta. Lanzate incorporará en el proceso de compra un aviso con el enlace a esta Política. <!-- depende de L-01-10 -->

### 3.3. Visitantes

Preferencias guardadas en el navegador (ver Política de Cookies). Hoy Lanzate no usa herramientas de analítica ni de publicidad de terceros. Al mostrar ciertas imágenes o funciones, su navegador contacta a terceros que se nombran en la sección 7 (por ejemplo DiceBear, Unsplash o el servicio que entrega los modelos de la función "quitar fondo"), que pueden ver su IP y su navegador. <!-- depende de L-01-31 -->

## 4. Perfil público, seguidores, reseñas y me gusta

4.1. **Con qué valores nace su perfil.** Al crear la cuenta, los cinco interruptores del perfil nacen **activados**: perfil público, mostrar actividad, mostrar ubicación, mostrar me gusta y mostrar comentarios. La ubicación solo se publica si usted la cargó. Puede cambiar cada interruptor en cualquier momento desde la configuración del perfil. <!-- depende de L-01-06 -->

4.2. **Qué ve cualquier persona, sin sesión, en su perfil `/u/<usuario>`:**
- Siempre, aunque el perfil sea privado: foto de perfil, banner, nombre visible, nombre de usuario y, si el interruptor está activado, la ubicación. La biografía y la foto pueden aparecer además en la vista previa que se genera al compartir el enlace, y los buscadores pueden indexar la página. <!-- depende de L-01-07 -->
- Si el perfil es público: biografía, fecha de alta ("miembro desde"), cantidad de seguidores y de seguidos, cantidad de me gusta y las pestañas de actividad.
- Si "mostrar actividad" está activado: reseñas aprobadas, tiendas abiertas, **compras completadas (nombre de la tienda y fecha)** y seguimientos aceptados. Las compras hechas en el punto de venta de una tienda se asocian al perfil cuya cuenta tiene el mismo email que el cajero escribió, sin verificación. <!-- depende de L-01-08, L-06-04 -->

4.3. **Seguidores.** Si el perfil es público, quien lo sigue queda aceptado de inmediato; si es privado, la solicitud queda pendiente. Hoy la pantalla para ver y responder esas solicitudes no está visible en la aplicación. <!-- depende de L-06-05 --> No se puede seguir una cuenta anonimizada.

4.4. **Me gusta.** Se guarda qué productos y tiendas le gustan, para mostrarlos y contarlos. Además, cada vez que da o quita un me gusta se agrega un registro con quién, a qué y cuándo (un historial de me gusta). Hoy ese historial no se muestra ni se usa para ninguna función, no tiene un plazo de borrado y no se elimina cuando la cuenta se anonimiza. Lanzate definirá y publicará para qué lo usa y por cuánto tiempo, o dejará de guardarlo por persona. <!-- depende de L-06-07 -->

4.5. **Reseñas.** El título y el texto de una reseña aprobada se muestran con su nombre de usuario en la página del producto. Hoy la aplicación no tiene una pantalla para crearlas ni para retirarlas, por lo que una reseña ya publicada no se puede borrar desde la cuenta: puede pedirlo por email. <!-- depende de L-06-03, L-06-13 -->

4.6. **Comentarios.** El interruptor y la pestaña de "Comentarios" existen en el perfil, pero hoy no hay comentarios en la aplicación. <!-- depende de L-06-10 -->

4.7. **Edad.** La edad de 18 años se declara al aceptar los Términos. Dar un me gusta, seguir o ver perfiles solo exige tener una sesión iniciada. <!-- depende de L-06-06 -->

## 5. Datos guardados en su aparato

Para que la Plataforma funcione, y en particular el panel de ventas sin conexión, se guardan datos en su navegador. Los detalles de cookies y almacenamiento están en la Política de Cookies; acá se explica qué datos personales incluyen.

5.1. **Tienda pública:** el carrito (productos, cantidades, precios, la sucursal elegida y el tipo de entrega), hasta que compre o lo quite, lo que puede tardar días.

5.2. **Panel para titulares y colaboradores.** Cuando una persona entra al panel, la Plataforma descarga y guarda en ese aparato, de forma automática, una copia de lo necesario para trabajar sin conexión, y pide al navegador que no la borre: <!-- depende de L-09-05 -->
- copias de páginas del panel, que pueden mostrar su nombre o email en el saludo y cifras de la tienda;
- su email, su identificador, sus tiendas y su rol; el catálogo (nombres, códigos, precios y stock por sucursal), los medios de pago y las sucursales;
- el turno de caja en curso (movimientos, nombres de proveedores, pagos pendientes);
- una cola de ventas hechas sin conexión, que puede incluir **nombre, email, teléfono, dirección y notas de compradores**, hasta que se envíen al servidor.

5.3. **Qué se borra al cerrar sesión.** Al cerrar sesión desde el botón del panel se borran las copias de páginas, el catálogo, la sesión local y el turno de caja. Si hay ventas pendientes de enviar, el cierre le avisa y, si decide cerrar igual, **la cola de ventas se conserva en el aparato, con los datos de los compradores, sin un plazo de vencimiento**, hasta que se envíe o usted borre los datos del navegador. Además, el chat de Navi de la pestaña, el caché de imágenes y algunas preferencias del navegador no se borran al cerrar sesión. Si la sesión termina por otra vía (por ejemplo, borrando las cookies), las copias de páginas pueden quedar hasta que se visite una página pública de la Plataforma. <!-- depende de L-09-01, L-09-02, L-09-06 --> Si el cierre se hace sin conexión, es solo local y no revoca la sesión en el servidor. <!-- depende de L-09-03 -->

5.4. Estos datos están guardados en claro, sin cifrado propio de la Plataforma, y la protección es la del navegador y del aparato. Si usa un aparato compartido o prestado, cierre sesión y borre los datos del sitio al terminar. <!-- depende de L-09-07 -->

## 6. Para qué usamos los datos

1. **Prestar el servicio contratado** (crear y administrar cuentas, tiendas, ventas, cobros, cajas y pedidos).
2. **Procesar pagos** de suscripciones y ventas con Mercado Pago.
3. **Enviar mails operativos** (códigos de verificación, restablecer contraseña, confirmaciones, pedidos, invitaciones, alertas de stock o de caja, resúmenes que la tienda active, aviso de baja de cuenta). Lanzate envía además un mail de bienvenida a cada cuenta nueva y un aviso al crear su primer producto; hoy los mails no incluyen un enlace de baja ni una preferencia para elegir cuáles recibir. <!-- depende de L-01-33 -->
4. **Seguridad y prevención de fraude** (registro de IP al alta y a la baja, registro de actividad, control anti-bots, límites de uso): para proteger la Plataforma y a sus usuarios.
5. **Cumplir obligaciones legales**, contables y fiscales, y responder a autoridades.
6. **Asistentes con inteligencia artificial:** responder las consultas que el usuario le hace a Navi, leer la foto de un producto en el escaneo, armar un producto a partir de una descripción ("crear con IA"), y responder a los compradores que escriben al WhatsApp de una tienda. Se usan cuando el usuario los abre o los usa, o cuando un comprador escribe al WhatsApp de una tienda. <!-- depende de L-08-12 -->
7. **Comunicaciones comerciales de Lanzate:** hoy Lanzate no envía comunicaciones comerciales ni tiene lista de espera ni novedades. Si más adelante las envía, lo hará solo con su consentimiento y con una forma de darse de baja. <!-- depende de L-01-33 -->

No vendemos datos personales. No usamos los datos de los compradores de una tienda para fines propios de Lanzate ni para ofrecérselos a otras tiendas.

## 7. Con quién compartimos datos

Compartimos datos solo con proveedores que necesitamos para prestar el servicio, que los tratan por nuestra cuenta. Para cada uno, el dato exacto que recibe:

1. **Supabase:** base de datos con todos los datos de la Plataforma (cuentas, pedidos, empleados, conversaciones); autenticación (su email y contraseña al registrarse o reautenticarse, y su identidad de Google); archivos (avatares, banners, logos, imágenes y videos de productos, comprobantes de gastos y códigos QR de cobro). Los archivos se sirven mediante direcciones web: trate los comprobantes y los QR como accesibles para quien tenga el enlace. <!-- depende de L-07-12 --> Supabase envía además los mails de autenticación (confirmación de registro, invitación, código, cambio de correo, restablecer contraseña), que llevan su email, y el proveedor de correo que usa para eso no está documentado hoy. <!-- depende de L-01-16 -->
2. **Vercel:** alojamiento y ejecución de la Plataforma, y el control anti-bots (BotID), que corre en el navegador y verifica en el servidor los pedidos de invitado, los pagos de la tienda y el arrepentimiento. Los registros técnicos de la plataforma (IP, dirección visitada, navegador) los define ese proveedor.
3. **Mercado Pago:** cobros de suscripciones y de ventas, reembolsos y conexión de cuentas de vendedores. Para la suscripción recibe el email del titular. Para una venta recibe el producto, el monto y una referencia del pedido, y no recibe nombre, email ni teléfono del comprador. Lanzate lee de Mercado Pago el email de quien pagó para mostrárselo al titular de la tienda en "Mi cuenta de MP" y en la conciliación de caja.
4. **Google:** modelos de inteligencia artificial (Gemini), que reciben lo que se explica en la sección 13; inicio de sesión con Google, que entrega email, nombre y foto.
5. **Meta (WhatsApp Cloud API):** mensajería del bot de WhatsApp. Recibe el número del comprador y el texto de las respuestas, y entrega a Lanzate el número y el texto de los mensajes.
6. **Resend:** envío de los mails de la Plataforma. Recibe destinatario, asunto y contenido de cada mail (por ejemplo, nombre, email y seguimiento del pedido que se envía al comprador, que sale con la marca Lanzate en nombre de la tienda, o nombre, email y mensaje del formulario de contacto, que llega a la casilla de soporte de Lanzate). Los mails cargan el logo desde el dominio de Lanzate y no identifican al titular en el pie. <!-- depende de L-01-19 -->
7. **Bases de datos de productos** (Open Food Facts, UPCitemdb, ez-catalog): reciben solo códigos de barras, y una dirección de contacto de Lanzate en la identificación de la consulta; no reciben datos de personas.
8. **DiceBear:** recibe su email completo cuando abre el selector de avatar (la Plataforma pide al servicio una vista de cada estilo) y, si elige uno, cada persona que vea su avatar pide la imagen al servicio con esa dirección. <!-- depende de L-01-26 -->
9. **Unsplash:** si elige uno de los banners predefinidos, el navegador de quien ve su perfil pide la imagen a ese servicio, que ve su IP y su navegador.
10. **Servicio de modelos de la función "quitar fondo"** (`staticimgly.com`): la imagen se procesa en su navegador y no sale, pero el navegador descarga los modelos desde ese servicio, que ve su IP y su navegador.
11. **Google Maps:** en el panel interno de sucursales (que ve el personal de la tienda, no los visitantes) se muestra un mapa con la dirección de la sucursal, que se envía a Google, junto con la IP y el navegador de quien abre esa pantalla.

Además:

- **Cada tienda** accede a los datos de los pedidos y consultas que recibe, y a los datos de sus colaboradores.
- **Autoridades** cuando lo exija la ley o una orden judicial.

## 8. Transferencias internacionales

Los proveedores de la sección 7 pueden alojar o procesar datos fuera de Argentina. Lanzate usa sus servicios con las condiciones estándar de cada uno y todavía no tiene confirmada la región de cada servicio ni un mecanismo específico por proveedor, ni le pide una aceptación aparte por este motivo. Cuando lo confirme, lo informará en esta Política. <!-- depende de L-01-29, L-08-10 --> Si tiene dudas sobre el destino de sus datos, puede escribir al contacto de la sección 1.

## 9. Otros países

9.1. La Plataforma está disponible en español y en inglés y hoy no pide ni guarda el país de cada persona, de cada tienda ni de cada pedido: cualquier persona puede registrarse o comprar desde cualquier país. <!-- depende de L-01-29 -->

9.2. Los datos se tratan desde Argentina y por los proveedores de la sección 7. Lanzate no afirma que se aplique a cada caso ninguna ley de otro país; evaluará caso por caso cada pedido de una persona que resida fuera de Argentina.

9.3. Si reside en otro país y quiere ejercer los derechos que su ley local le reconozca (acceso, supresión, entre otros), escriba al contacto de la sección 1 indicando su país. Hoy es el mismo y único canal para todas las personas. <!-- depende de L-01-25 -->

## 10. Cuánto tiempo guardamos los datos

Lanzate guarda los datos mientras los necesita para el servicio y para atender obligaciones. Para varios datos **hoy no hay un plazo automático de borrado**; en esos casos se dice así, y Lanzate definirá y publicará los plazos.

10.1. **Cuenta activa:** mientras la cuenta exista. Hoy no hay una purga automática de cuentas inactivas.

10.2. **Baja de cuenta.** Al pedir la baja, hay un período de gracia de 30 días corridos para arrepentirse. Durante ese período, las tiendas dejan de mostrarse al público, **pero su perfil público sigue visible y la suscripción sigue vigente** hasta que el proceso de baja se complete. <!-- depende de L-06-13, L-05-07 -->

La anonimización es un proceso que Lanzate ejecuta a su cargo después de vencido el período de gracia. Lanzate no promete una fecha exacta posterior a los 30 días. <!-- depende de L-01-22 --> Cuando se ejecuta:

- **Se anonimizan** en su cuenta: email y nombre de usuario (se reemplazan por marcadores), nombre visible, biografía, ubicación, fecha de nacimiento y los datos de la solicitud de baja de la cuenta; los interruptores del perfil se apagan y su perfil pasa a mostrar "Cuenta eliminada". Las invitaciones pendientes a su email se borran y se desactivan sus membresías como colaborador.
- **En tareas posteriores:** sus fotos de perfil y de banner se borran, sus tiendas se cierran, se cancela la suscripción en Mercado Pago, y se elimina su usuario de autenticación; entonces puede registrarse de nuevo con el mismo email como una cuenta nueva. <!-- depende de L-01-22 -->
- **Se conserva:**
  - el registro del proceso de baja, con la IP, el navegador y el motivo que usted escribió, y no tiene hoy un plazo de borrado; <!-- depende de L-01-01 -->
  - la IP y el navegador de alta y la versión y fecha de aceptación de los Términos; <!-- depende de L-01-02 -->
  - los pedidos, entregas y arrepentimientos con los datos de los compradores (ver 10.3);
  - los pagos y comprobantes de la suscripción con nombre, email y CUIT (ver 10.3);
  - el registro de actividad de las tiendas;
  - los títulos y textos de sus reseñas, sus me gusta, sus seguimientos y el historial de me gusta; <!-- depende de L-06-13, L-06-07 -->
  - sus conversaciones con Navi hasta que corra la limpieza (ver 10.4);
  - su email anterior y el nuevo en las solicitudes de cambio de email, y su email con los códigos de verificación de un solo uso; <!-- depende de L-01-27 -->
  - los datos de colaboradores que cargó un titular (puesto, sueldo, fechas), que quedan inactivos;
  - los archivos de sus tiendas (logos, banners, imágenes de productos y comprobantes), que no se borran con la baja.

La información anterior corrige la que se muestra hoy en algunas pantallas de la baja y en el mail final, que hablan de eliminación permanente; esos textos se van a ajustar. <!-- depende de L-01-20 --> La cuenta anonimizada no se reactiva. Lanzate hoy no aplica un plazo de bloqueo con efecto sobre la cuenta; si lo define, lo publicará. <!-- depende de L-01-21 -->

10.3. **Pedidos, pagos, cajas y facturación.** Los registros de ventas, pagos, cajas y facturación se conservan por el plazo que exijan las normas contables, fiscales y de defensa del consumidor. Los pedidos conservan nombre, email, teléfono y dirección del comprador para poder atender reclamos, aun si el comprador da de baja su cuenta. Hoy estos datos **no tienen un plazo automático de borrado ni se anonimizan después**, y lo mismo vale para los pagos y comprobantes de la suscripción, que guardan nombre, email y CUIT. Lanzate definirá y publicará el plazo. <!-- depende de L-01-23, L-05-15 -->

10.4. **Conversaciones con Navi.** Se guardan los mensajes completos. Una conversación se cierra cuando usted inicia una conversación nueva; no se cierran por inactividad y hoy no se generan resúmenes. El sistema tiene definido borrar las conversaciones cerradas pasado un plazo según el plan (7 días en FREE, 30 en PRO y 90 en ENTERPRISE), pero esa limpieza todavía no está programada para correr sola, por lo que hoy no hay un plazo automático. No hay una función para borrar una conversación desde la aplicación: puede pedirlo por email. <!-- depende de L-01-24, L-08-04, L-08-13 -->

10.5. **Conversaciones de WhatsApp.** Se guardan el número y el texto de los mensajes, y hoy no se borran nunca. Lanzate definirá y publicará un plazo. <!-- depende de L-01-24, L-08-03 -->

10.6. **Otros datos.** El código derivado de la IP de los pedidos y de los arrepentimientos no tiene plazo de borrado; el que se usa para limitar la frecuencia de pedidos se borra al pasar 24 horas. El registro de actividad, los me gusta y los códigos de verificación de un solo uso tampoco tienen hoy un plazo automático. <!-- depende de L-01-17, L-01-23, L-06-07, L-07-06 --> Los datos que guardan Supabase, Vercel, Resend, Google, Meta y Mercado Pago en sus propios sistemas se rigen por las condiciones de cada proveedor.

10.7. **Datos guardados en su aparato:** ver la sección 5.

## 11. Sus derechos

11.1. Usted puede pedir **acceso** a sus datos, su **rectificación**, **actualización** o **supresión**, y oponerse a ciertos tratamientos, escribiendo a horacio.estevez@gmail.com desde el email de su cuenta o acreditando su identidad. Respondemos dentro de los plazos legales. Hoy el pedido lo atiende una persona por email, sin formulario ni registro automático en la Plataforma. <!-- depende de L-01-25, L-01-28 -->

11.2. **Qué puede hacer desde la Plataforma:**
- ver su email, su perfil y sus pedidos ("Mis pedidos");
- editar nombre visible, biografía, ubicación, usuario, email, contraseña y los interruptores del perfil;
- quitar un seguimiento o un me gusta;
- pedir la baja de su cuenta desde la configuración.

11.3. **Qué hoy no tiene una función en la Plataforma** y se pide por email: una copia o exportación de sus datos (hoy no existe una descarga automática), corregir su fecha de nacimiento, borrar una conversación con Navi o retirar una reseña. No tiene pantalla propia para ver la IP y el navegador guardados ni el historial de me gusta. <!-- depende de L-01-25 -->

11.4. **Si usted es comprador de una tienda,** puede dirigirse a la tienda o escribir a Lanzate. Lanzate le indicará a qué tienda dirigirse; hoy no hay un mecanismo automático ni un registro de esas derivaciones. Quien compró sin cuenta (invitado) no tiene una pantalla para pedir acceso, corrección o borrado de su pedido: debe hacerlo por email. <!-- depende de L-01-25 -->

11.5. La supresión puede no proceder cuando debamos conservar datos por obligación legal o para la defensa de derechos; en ese caso le informaremos el motivo.

11.6. **Información sobre sus derechos.** Usted tiene derecho a pedir el acceso a sus datos personales en forma gratuita a intervalos no inferiores a seis meses, salvo que acredite un interés legítimo[^art14]. Si considera que se incumplen las normas de protección de datos personales, puede presentar un reclamo ante la AAIP, que es el organismo de control. Lanzate no declara hoy una inscripción de sus bases de datos ante la AAIP. <!-- depende de L-01-30 -->

## 12. Seguridad

Aplicamos medidas técnicas y organizativas razonables: credenciales de Mercado Pago cifradas; contraseñas gestionadas por el proveedor de autenticación; IP de compradores guardada solo como código no reversible; control anti-bots; control de acceso por permisos dentro de cada tienda, que seguimos revisando y ajustando; verificación de la firma de los mensajes que llegan de WhatsApp. <!-- depende de L-07-01, L-07-03, L-01-04 --> Ningún sistema es totalmente seguro. Si ocurriera un incidente que afecte sus datos, tomaremos las medidas razonables para contenerlo y comunicaremos lo ocurrido a las personas afectadas y a la autoridad cuando la ley lo exija. Lanzate trabajará en un procedimiento escrito de respuesta a incidentes; hoy no tiene un contacto de seguridad aparte y puede reportar cualquier problema al contacto de la sección 1. <!-- depende de L-07-10 -->

## 13. Inteligencia artificial y WhatsApp

13.1. **Navi (asistente del panel).** Se envía a un proveedor de modelos de inteligencia artificial (hoy, Google) el texto de sus últimos mensajes (hasta 15, de hasta 4.000 caracteres cada uno), un contexto con el nombre y el identificador de la tienda y los permisos del usuario, y los resultados de las consultas que Navi hace (productos con nombre, marca, precio y stock; sucursales con nombre y dirección; estadísticas de ventas). Navi no recibe fotos, y las consultas que usa no traen nombre, email, teléfono ni dirección de compradores. Le pedimos no incluir en la conversación datos sensibles ni datos de terceros que no sean necesarios. Navi puede crear y editar productos (incluidos precio y stock) según los permisos de su rol, y deja un registro en el registro de actividad. La respuesta de Navi puede ser incorrecta. <!-- depende de L-08-01 -->

13.2. **Escaneo de productos y "crear con IA".** La foto que usted suba en el escaneo (no se guarda en Lanzate) y la descripción libre de "crear con IA" se envían al mismo proveedor. No incluya datos personales en las fotos ni en las descripciones. <!-- depende de L-08-09, L-08-12 -->

13.3. **Bot de WhatsApp de una tienda.** Cuando un comprador escribe al número de WhatsApp de Lanzate, el texto de sus mensajes y los últimos 10 mensajes de la conversación se envían a Google para generar la respuesta; **el número de teléfono no se envía a Google**, pero sí a Meta, que entrega y recibe los mensajes. El bot solo procesa mensajes de texto, responde a lo que le escriben y no envía mensajes por su cuenta. Se guardan el número y el texto de los mensajes (ver 10.5) y el titular de la tienda no los ve. El bot todavía no avisa en el primer mensaje que es un asistente de inteligencia artificial, ni enlaza esta Política, ni ofrece una forma de pedir el borrado o de dejar de recibir respuestas: Lanzate incorporará ese aviso, y mientras tanto puede pedir la supresión de su número y sus mensajes escribiendo al contacto de la sección 1. <!-- depende de L-08-02, L-08-03 -->

13.4. **Condiciones del proveedor.** El plan contratado con Google y si ese proveedor usa los datos enviados para mejorar sus modelos todavía no están documentados. Lanzate lo informará en esta Política cuando lo confirme; mientras tanto, el uso que el proveedor haga de esos datos se rige por sus propias condiciones de servicio. <!-- depende de L-08-09 -->

## 14. Menores de edad

La Plataforma no está dirigida a menores de 18 años y no se permite que creen cuentas. La mayoría de edad se declara con la fecha de nacimiento al aceptar los Términos y no se verifica con un documento; si la fecha indica que es menor, no se guarda. Si detectamos que una cuenta pertenece a un menor, tomaremos las medidas necesarias para darla de baja.

## 15. Cambios a esta Política

Podemos actualizar esta Política. Publicaremos cada versión nueva en la Plataforma con su fecha. Lanzate incorporará un aviso por email y dentro de la Plataforma para los cambios relevantes. Hoy, al aceptar los Términos se guarda solo la última versión de los Términos aceptada y su fecha, sin historial, y una versión nueva de esta Política no obliga a aceptar de nuevo. <!-- depende de L-01-09, L-04-01 -->

---

## Nota para el revisor

Esta sección no es parte del texto que ve el público. Reúne lo que el cuerpo no afirma porque no está comprobado, y lo comprobado con su fuente.

### Normas comprobadas (fragmentos, no el texto completo)

Fuente: `https://www.argentina.gob.ar/normativa/nacional/ley-25326-64790/texto`, leída el 2026-12-08 y vuelta a abrir por la verificación cruzada el 2026-12-12. Son fragmentos citados por la herramienta de lectura, no el texto completo; no se afirma nada de lo que no figura en ellos.

[^ley]: Ley 25.326, arts. 2 (definición de dato personal), 4 inc. 1 (datos ciertos, adecuados, pertinentes y no excesivos), 4 incs. 5 y 7 (datos inexactos o incompletos deben suprimirse y sustituirse; los datos deben destruirse cuando dejen de ser necesarios o pertinentes; el inc. 5 trata de inexactitud, no fija un plazo de retención), 5 inc. 1 (consentimiento libre, expreso e informado), 6 (informar previamente en forma expresa y clara), 9 inc. 1 (medidas técnicas y organizativas), 12 incs. 1 y 2 (prohibición de transferir a países sin protección adecuada y cinco excepciones, entre las que no se lee «contrato» ni «consentimiento»), 14 incs. 2 y 3, 16 inc. 2 y 21 inc. 1. Fuente y fecha arriba.
[^art14]: Ley 25.326, art. 14 inc. 3: acceso gratuito a intervalos no inferiores a seis meses, salvo interés legítimo (comprobado, fragmento, 2026-12-08 y 2026-12-12). Art. 14 inc. 2: «dentro de los diez días corridos de haber sido intimado fehacientemente». Art. 16 inc. 2: «en el plazo máximo de cinco días hábiles de recibido el reclamo». Estos dos plazos están comprobados como fragmentos; desde cuándo corren y el resto de cada artículo queda a confirmar, por eso el cuerpo dice «dentro de los plazos legales».

### Movimientos de normas y plazos que el cuerpo ya no afirma

| Dónde estaba en `provisional/02` | Qué se hizo | Estado |
|---|---|---|
| `:9` Decreto 1558/2001 y «normas que dicte la AAIP» | Se quitó del cuerpo | A confirmar (no se consultó el texto del decreto ni de las disposiciones de la AAIP) |
| `:80` art. 12 (transferencias «adecuadas mediante contratos») | Se quitó la afirmación y el artículo. Queda comprobado solo el fragmento citado arriba | A confirmar: texto completo del art. 12, qué países se consideran adecuados, qué cláusulas modelo y qué mecanismo aplica, y cómo se informa |
| `:86` art. 328 del CCyC y «10 años» | Se quitó del cuerpo | A confirmar (no se consultó la norma ni el alcance para cada tipo de registro) |
| `:93` plazos de 10 días corridos y 5 días hábiles | Se quitaron del cuerpo; quedan como fragmento comprobado arriba | A confirmar desde cuándo corren y a qué pedidos aplican cada uno |
| `:101` art. 14 inc. 3 y leyenda AAIP | Se reescribió en palabras simples (sección 11.6) | A confirmar: texto oficial exacto de la leyenda que exige la AAIP y dónde debe mostrarse (registro, checkout) |
| `:85` «bloqueada por el plazo que Lanzate defina» y el código/mail con «7 años... RGPD Art. 17» | Se quitó el plazo y la atribución al RGPD | A confirmar si existe una obligación que sostenga un bloqueo, sobre qué dato (cuenta, registro de baja, pedidos) y por cuánto |

### Decisiones y datos abiertos, para el titular y la abogada

1. **Anonimización en producción** (L-01-22): qué hay en `cron.job` en la consola de Supabase; hasta verificarlo, el texto la presenta como proceso a cargo del titular.
2. **Plazos de conservación** de pedidos, arrepentimientos, pagos y comprobantes, registro de actividad, registro de baja, IP y navegador de alta, `LikeEvent`, conversaciones de WhatsApp, `otp_codes`, `EmailChangeRequest` y la cola del aparato (L-01-01, L-01-02, L-01-23, L-05-15, L-06-07, L-08-03, L-09-02).
3. **Derechos:** procedimiento interno, casilla de la marca, exportación y respuesta a compradores invitados (L-01-25, L-01-28).
4. **Inscripción de bases ante la AAIP** (L-01-30) y quién la haría.
5. **Transferencias internacionales:** región de cada proveedor y mecanismo (L-01-29, L-08-10).
6. **Google (Gemini):** plan contratado y uso para entrenamiento (L-08-09).
7. **Proveedor de correo de Supabase Auth** y vencimientos de enlaces y códigos (L-01-16).
8. **Valores por defecto del perfil** y compras completadas en el feed (L-01-06); avatar DiceBear con el email (L-01-26) y migración de los ya guardados.
9. **Otros países:** RGPD (arts. 3(2), 6, 8, 17, 20, 27 y 45), LGPD y otras: no se afirma nada de ellas en el cuerpo. EUR-Lex devolvió la página vacía el 2026-12-08.
10. **Mails de bienvenida y de primer producto:** si son operativos o necesitan baja (L-01-33).
11. **Datos en el aparato:** si la precarga automática y la persistencia pedida al navegador necesitan información previa o elección (L-09-05), y plazo de la cola (L-09-02).
12. **Titular provisorio:** al constituirse la sociedad hay que actualizar nombre, CUIT, domicilio y contacto y publicar una versión nueva.
13. **Correcciones menores heredadas de `provisional/02`:** punto doble defectuoso en `:57` y `:87` (corregidos), y la etiqueta «[validar base]» de `:54` (quitada).
14. **Cambios de la app que el texto anticipa en futuro** y que hay que hacer antes de publicarlo como cumplido: aviso en el checkout y en el primer mensaje de WhatsApp, forma de darse de baja de mails, plazo de la cola, casilla de la marca. Si no se hacen, el texto debe seguir en futuro.

---

## Comprobaciones hechas

Cinco afirmaciones de «lo que la app hace hoy», contrastadas con el informe verificado y con el código el 2026-12-12 (solo lectura).

| # | Afirmación del texto | Dónde se comprobó | Resultado |
|---|---|---|---|
| 1 | Los cinco interruptores del perfil nacen activados (4.1) | `prisma/schema.prisma:331-335` (`@default(true)` en `profileIsPublic`, `showActivity`, `showLocation`, `showLikedProducts`, `showComments`); informe 01 A-01-81 y 06 A-06-01, verificados | confirmada |
| 2 | El registro de actividad hoy no guarda IP ni navegador (3.1) | Grep `ipAddress` en `features` y `app` (sin tests): solo `insert-activity-log.data.ts`, el tipo, la baja y el callback de Facebook, ningún llamador de actividad lo pasa; informe 01 A-01-33 y verificación 01 (3.1) | confirmada |
| 3 | El email completo es la semilla del avatar de DiceBear (3.1, 7.8) | `features/global/utils/dicebear.ts:2-4` (`seed=${encodeURIComponent(email)}`); informe 01 A-01-121 verificado | confirmada |
| 4 | La limpieza de conversaciones de Navi no está programada y los plazos son 7, 30 y 90 días (10.4) | `features/ai-assistant/constants/ai-assistant.constants.ts:40-44` (`RETENTION_DAYS`); `vercel.json` no lista `/api/ai/evict` (siete tareas, ninguna de IA); informe 01 R-01-14 y 08 A-08-09 | confirmada |
| 5 | Los registros de WhatsApp no se borran nunca y el historial de me gusta no se lee (10.5, 4.4) | `features/whatsapp-bot/constants/whatsapp.constants.ts:7-12` («the records are never deleted»); Grep `likeEvent` en `app`, `features` y `lib`: solo `toggle-variant-like.data.ts` y `toggle-store-like.data.ts` (escritura); informe 08 A-08-15 y 06 A-06-08 | confirmada |

Cierre con Grep sobre este archivo: marcadores de completar pendientes, la expresión de duda normativa fuera de la nota para el revisor, guion largo y guion medio: cero en el cuerpo.
