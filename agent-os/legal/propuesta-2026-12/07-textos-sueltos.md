# Textos sueltos de Lanzate (microtextos de pantalla, mensajes y avisos)

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

Versión: `propuesta-2026-12 v1`. Fecha: 2026-12-12.

Base: no hay texto previo en `provisional/`. Este archivo reúne los textos cortos que la auditoría pide y que hoy no existen en ninguna pantalla, mail ni mensaje. No reemplaza nada ni se publica por sí solo. Cada sección dice dónde va el texto, qué función de la app lo respalda o de qué brecha depende, y el texto en español y, cuando es de pantalla, en inglés (la app tiene `es` y `en`).

Convenciones:

- Los comentarios HTML `<!-- depende de L-NN-xx -->` marcan frases que describen algo que la app todavía no hace o que la auditoría no pudo verificar. Se quitan solo cuando el código lo permita.
- Lo que va entre llaves, como `{enlace a la Política de Privacidad}`, lo completa quien copia el texto con el dato real de la pantalla. Los datos del titular son los de `provisional/README.md` y no se repiten acá.
- El registro de estos textos es formal y en tercera persona o de «usted». La app hoy usa «vos» en muchas pantallas; unificar el tratamiento es una decisión pendiente (ver «Decisiones abiertas»).
- Los textos no citan normas ni plazos legales. Lo que haya que contrastar con una norma está en la «Nota para el revisor» al final.

## Qué cambia respecto de provisional/

Todas las secciones son textos nuevos: no hay una versión anterior en `provisional/` que se modifique.

| # | Cambio | Sección | Brecha que lo motiva |
|---|---|---|---|
| 1 | Nuevo: aviso de edad mínima en el registro y en la pantalla de aceptación, y aviso de la condición de edad en me gusta, seguir y reseñar (futuro). | 1 | L-01-11, L-01-12, L-06-06 |
| 2 | Nuevo: primer mensaje del bot de WhatsApp (qué es, qué datos trata, enlace a la Política, cómo pedir la baja o el borrado), con las partes futuras marcadas. | 2 | L-08-02, L-08-03, L-01-24 |
| 3 | Nuevo: leyenda fija de IA en el panel de Navi, aviso previo a los cambios de precio y stock, y avisos del escaneo de producto y de «crear con IA». | 3 | L-08-01, L-08-09, L-08-12 |
| 4 | Nuevo: textos de los interruptores del perfil público que dicen qué se publica y con qué valores nace cada uno. | 4 | L-01-06, L-06-04, L-06-07, L-06-10 |
| 5 | Nuevo: botón y confirmación de baja de la suscripción, con las dos opciones de efecto como alternativas, y frase para el mail de activación. | 5 | L-05-01, L-05-02, L-05-07 |
| 6 | Nuevo: pantalla y mail de baja de cuenta que dicen con exactitud qué se anonimiza y qué se conserva, sin «eliminado permanentemente». | 6 | L-01-20, L-01-21, L-01-22, L-01-23 |
| 7 | Nuevo: botón «Denunciar» (futuro) y aviso de pedido de retiro por el contacto mientras la herramienta no exista. | 7 | L-06-01 |
| 8 | Nuevo: textos de «Mi plan» (precio, renovación, baja, comisión) y tooltip del POS corregido. | 8 | L-05-08, L-05-09, L-05-16 |
| 9 | Nuevo: aviso corto de ley aplicable y de transferencias para titulares y compradores de otros países. | 9 | L-04-17, L-01-29 |
| 10 | Nuevo: línea de «quién es el titular» en el pie de Lanzate y de la tienda, y aviso del checkout con enlace a la Política. | 10 | L-04-08, L-01-10 |

---

## 1. Edad mínima

### 1.1 Aviso en el registro

- **Dónde va:** pantalla de registro, debajo del botón de crear cuenta.
- **Qué lo respalda:** el registro hoy no tiene casilla ni aviso (A-01-50). La persona es enviada a la pantalla de aceptación después de confirmar su correo, donde se le pide la fecha de nacimiento (A-01-50, A-01-54). El mínimo es de 18 años (`MINIMUM_AGE`). Por eso el texto es un aviso informativo y no una aceptación.
- **Depende de:** la ubicación del aviso exige un cambio de pantalla <!-- depende de L-01-11 -->.

**es**

> Lanzate es solo para personas mayores de 18 años. Después de confirmar su correo le pediremos su fecha de nacimiento y la aceptación de los Términos y Condiciones y de la Política de Privacidad.

**en**

> Lanzate is only for people aged 18 or over. After you confirm your email we will ask for your date of birth and for you to accept the Terms and Conditions and the Privacy Policy.

### 1.2 Aviso en la pantalla de aceptación

- **Dónde va:** pantalla de aceptación de términos, junto al campo de fecha de nacimiento (hoy solo se muestra si la cuenta todavía no tiene una guardada).
- **Qué lo respalda:** se pide la fecha una sola vez, se aceptan de 18 a 120 años, se guarda sin hora y, si indica un menor, no se guarda (A-01-54). La fecha no está en los campos del perfil público (A-01-56) pero sí viaja en la ficha completa del usuario que ven empleados e invitantes (A-01-56). Se anula al anonimizar la cuenta (A-01-90). No se verifica con documento y puede reintentarse (A-01-55).

**es**

> Indique su fecha de nacimiento. Lanzate es solo para personas mayores de 18 años. Se trata de una declaración suya: Lanzate no la comprueba con un documento. Si la fecha indica que es menor de 18 años, no se guarda y no podrá continuar. La fecha no se muestra en su perfil público y se borra si su cuenta se anonimiza.

**en**

> Enter your date of birth. Lanzate is only for people aged 18 or over. This is your own statement: Lanzate does not check it against an ID document. If the date shows you are under 18, it is not saved and you will not be able to continue. The date is not shown on your public profile and is erased if your account is anonymized.

### 1.3 Mensaje al ser rechazado por edad

- **Dónde va:** error de validación de la pantalla de aceptación.

**es**

> No podemos continuar: para usar Lanzate hay que ser mayor de 18 años.

**en**

> We cannot continue: you must be over 18 to use Lanzate.

### 1.4 Aviso al entrar a una tienda con sesión

- **Dónde va:** pantalla de aceptación cuando se llega desde el inicio de sesión en una tienda (el traspaso de sesión exige haber aceptado los términos y tener fecha de nacimiento, A-06-17 y su verificación: `issue-store-session.service.ts`, comprobación `needsTermsAcceptance`).

**es**

> Para iniciar sesión en una tienda primero debe completar este paso en Lanzate: aceptar los Términos y la Política de Privacidad e indicar su fecha de nacimiento.

**en**

> To sign in to a store you must first complete this step in Lanzate: accept the Terms and the Privacy Policy and enter your date of birth.

### 1.5 Condición de edad al dar me gusta, seguir o reseñar (futuro)

- **Dónde va:** mensaje cuando una acción social se rechaza por falta de la compuerta de edad.
- **Por qué es futuro:** hoy me gusta, seguir y reseñar solo piden sesión, y `/u` no exige edad (A-06-17, L-06-06). El texto describe la compuerta que se agregaría.

**es**

> <!-- depende de L-06-06 --> Para dar me gusta, seguir o reseñar necesita una cuenta de una persona mayor de 18 años que haya completado la aceptación de los Términos.

**en**

> <!-- depende de L-06-06 --> To like, follow or review you need an account that belongs to a person over 18 and has completed the acceptance of the Terms.

---

## 2. WhatsApp: primer mensaje del bot

- **Dónde va:** primer mensaje que envía el bot a un número nuevo, hoy `ONBOARDING_MESSAGE` en `features/whatsapp-bot/constants/whatsapp.constants.ts`. El bot responde solo en español, por eso no hay versión en inglés.
- **Qué lo respalda (hoy):**
  - El primer mensaje solo se envía cuando no se resuelve la tienda; cuando sí se resuelve, el bot responde directo y no hay ningún aviso (A-08-17).
  - Se guardan el número tal como lo manda Meta y el texto de cada mensaje y respuesta, sin plazo (A-08-15).
  - A Gemini (Google) se envían el texto y el historial de los últimos 10 mensajes, no el número (A-08-14).
  - El bot es de solo lectura: consulta productos y sucursales de la tienda, no crea pedidos ni cobra (A-08-19).
  - No existe baja, STOP ni canal propio (A-08-18).
- **Lo que no existe todavía:** el aviso en sí, la baja por mensaje, el plazo de conservación y la purga de los mensajes. Esas partes están marcadas.
- **Dónde falta código:** que el aviso se envíe también cuando la tienda sí se resuelve y no solo cuando falta <!-- depende de L-08-02 -->.

### 2.1 Primer mensaje

**es**

> Hola, soy Navi, un asistente automático de Lanzate que funciona con inteligencia artificial. Mis respuestas las genera una IA y pueden tener errores.
>
> Esta conversación ocurre en WhatsApp, un servicio de Meta. Para responderle, Lanzate guarda su número de teléfono y el texto de los mensajes, y envía el texto a un proveedor de IA (Google). Solo consulto información pública de la tienda; no hago compras ni cobros.
>
> Más información en la Política de Privacidad: {enlace a la Política de Privacidad}.
>
> Para pedir la baja o el borrado de sus datos, escriba a {contacto de privacidad según provisional/README.md}. <!-- depende de L-08-03 --> También puede escribir BAJA en este chat para dejar de usar el servicio.
>
> Para empezar, escríbame el subdominio de la tienda que quiere consultar (por ejemplo: *mi-tienda*).

### 2.2 Respuesta a «BAJA» (futuro)

<!-- depende de L-08-03 -->

**es**

> Listo. Dejamos de responderle por este chat y borramos su número y el historial de esta conversación. Si más adelante quiere volver a usar el servicio, escríbanos de nuevo.

### 2.3 Conservación (futuro)

<!-- depende de L-01-24 -->

Frase para agregar al primer mensaje cuando el titular fije un plazo y exista la purga:

**es**

> Los mensajes se conservan por {plazo que fije el titular} desde su última actividad y luego se borran.

### 2.4 Notas del texto

- «Cuenta de Meta»: el número del bot es una cuenta de WhatsApp Business de Meta. El texto dice «WhatsApp, un servicio de Meta» y no nombra datos de la cuenta.
- No se afirma que Meta o Google no usen los datos para otros fines: el plan de Google y el uso para entrenar no están verificados <!-- depende de L-08-09 -->.
- No se habla de menores ni de otros países: el bot no controla edad ni prefijo (A-08-21, A-08-22).

---

## 3. IA en Navi, escaneo de producto y «crear con IA»

### 3.1 Leyenda fija del panel de Navi

- **Dónde va:** panel de Navi, visible en el chat (no solo la primera vez), con enlace a la Política de Privacidad. Hoy no hay ninguna leyenda de IA, de posibles errores ni de tercero (A-08-11).
- **Qué lo respalda:** Navi usa Google Gemini (A-08-01). Recibe el texto del mensaje, los últimos 15 mensajes, el nombre y el ID de la tienda y los permisos del usuario (A-08-03). Puede crear y editar productos, incluido el precio y el stock, con permiso por rol, sin confirmación previa, y deja registro en el registro de actividad (A-08-13). Los prompts hoy le ordenan no presentarse como IA (A-08-12).
- **Depende de:** que la leyenda se agregue a la pantalla y que el prompt deje de prohibir decir «IA» <!-- depende de L-08-01 -->.

**es**

> Navi es un asistente de inteligencia artificial y puede equivocarse. Puede crear y modificar productos, incluidos el precio y el stock, según sus permisos; esos cambios quedan en el registro de actividad. Revise siempre lo que hace antes de confiar en el resultado. Sus mensajes se procesan con un proveedor externo de IA (Google). Más información en la {Política de Privacidad}.

**en**

> Navi is an artificial intelligence assistant and can make mistakes. It can create and change products, including price and stock, according to your permissions; those changes are recorded in the activity log. Always check what it did before relying on the result. Your messages are processed by an external AI provider (Google). More information in the {Privacy Policy}.

### 3.2 Aviso antes de un cambio de precio o stock (futuro)

- **Dónde va:** mensaje de Navi o diálogo de confirmación cuando va a modificar precio o stock.
- **Por qué es futuro:** hoy no hay confirmación; el prompt manda ejecutar sin pedirla cuando hay un único producto (`build-system-prompt.service.ts:89`, A-08-13).

**es**

> <!-- depende de L-08-01 --> Voy a cambiar {campo} de «{producto}» de {valor actual} a {valor nuevo}. ¿Confirma el cambio?

**en**

> <!-- depende de L-08-01 --> I am about to change {field} of "{product}" from {current value} to {new value}. Do you confirm the change?

### 3.3 Cómo debe presentarse Navi si le preguntan

- **Dónde va:** instrucción de los prompts del panel y del bot (hoy dicen «nunca como IA», A-08-12).

**es (instrucción interna, no es texto de pantalla)**

> Si la persona pregunta qué eres, responde que eres Navi, un asistente de Lanzate que funciona con inteligencia artificial, y que puedes equivocarte.

<!-- depende de L-08-01 -->

### 3.4 Aviso en el escaneo de producto

- **Dónde va:** pantalla donde se sube la foto para el escaneo de producto.
- **Qué lo respalda:** la foto (JPEG, PNG, WebP o GIF, hasta 10 MB) se pasa en memoria a un modelo de Google y cuenta contra la cuota de IA; el servicio no la guarda ni guarda el resultado (A-08-05). Plan de Google y uso para entrenar: no verificado <!-- depende de L-08-09 -->.
- No se afirma nada sobre el uso para entrenar.

**es**

> La foto se envía a un proveedor externo de inteligencia artificial (Google) para reconocer el producto. Lanzate no la guarda como parte de este análisis. El resultado puede ser incorrecto: revise los datos antes de guardar. Evite fotografiar a personas o datos personales.

**en**

> The photo is sent to an external artificial intelligence provider (Google) to recognize the product. Lanzate does not store it as part of this analysis. The result may be wrong: check the data before saving. Avoid photographing people or personal data.

### 3.5 Aviso en «crear con IA»

- **Dónde va:** pantalla o diálogo de «crear con IA».
- **Qué lo respalda:** la descripción libre del vendedor se envía a un modelo de Google y cuenta contra la cuota de IA (A-08-06).

**es**

> El texto que escriba se envía a un proveedor externo de inteligencia artificial (Google) para proponer los datos del producto. La propuesta puede tener errores: revísela antes de guardar. No incluya datos personales de terceros.

**en**

> The text you write is sent to an external artificial intelligence provider (Google) to suggest the product details. The suggestion may contain errors: review it before saving. Do not include other people's personal data.

---

## 4. Perfil público y me gusta

- **Dónde va:** pantalla de edición del perfil (interruptores) y pantalla de privacidad del perfil. Hay dos grupos de claves de mensajes con textos distintos para los mismos interruptores (`messages/es.json:484-493` y `:8645-8654`); conviene que los dos usen estos textos.
- **Qué lo respalda:**
  - Los cinco interruptores (perfil público, actividad, ubicación, me gusta y comentarios) nacen en `true` (A-01-81, A-06-01).
  - Sin sesión se ve el encabezado siempre (avatar, banner, nombre visible, usuario y ubicación si está activa), y, si el perfil es público, también biografía, fecha de alta, contadores y pestañas (A-06-09).
  - Con el perfil privado el encabezado se sigue mostrando, y la biografía y el avatar se usan en la vista previa al compartir el enlace (A-01-83).
  - La actividad incluye reseñas aprobadas, tiendas abiertas, compras completadas (nombre de la tienda y fecha) y seguimientos aceptados (A-01-82, A-06-10). Las compras de caja se atribuyen al perfil cuyo correo coincide con el que escribió el cajero (A-01-85).
  - El contador de me gusta se muestra aunque el interruptor esté apagado; el interruptor solo gobierna la lista (A-06-09).
  - `LikeEvent` guarda quién dio o quitó un me gusta y cuándo, sin plazo ni lector (A-06-08).
  - La pestaña «Comentarios» y el interruptor `showComments` no controlan nada: los comentarios no existen (A-06-13).

### 4.1 Interruptor «Perfil público»

**es**

> **Perfil público.** Si está activo, cualquier persona, tenga o no cuenta, puede ver su biografía, la fecha en que se unió, sus contadores y lo que habilite abajo. Si lo desactiva, solo quienes lo siguen ven ese contenido. En ambos casos se siguen mostrando su foto, banner, nombre visible, nombre de usuario y ubicación (si la cargó), y al compartir el enlace puede aparecer su foto y su biografía. <!-- depende de L-01-07 -->

**en**

> **Public profile.** When on, anyone, with or without an account, can see your bio, the date you joined, your counters and whatever you enable below. When off, only people who follow you see that content. In both cases your photo, banner, display name, username and location (if you added one) are still shown, and when the link is shared your photo and bio may appear. <!-- depende de L-01-07 -->

### 4.2 Interruptor «Mostrar actividad»

**es**

> **Mostrar actividad.** Se publica en su perfil: las reseñas aprobadas que escribió, las tiendas que abrió, las compras completadas con el nombre de la tienda y la fecha, y los seguimientos aceptados. Las compras registradas en un punto de venta con el correo de su cuenta también aparecen.

**en**

> **Show activity.** The following are published on your profile: the approved reviews you wrote, the stores you opened, completed purchases with the store name and date, and accepted follows. Purchases recorded at a point of sale with your account email also appear.

### 4.3 Interruptor «Mostrar ubicación»

**es**

> **Mostrar ubicación.** Si cargó una ubicación, se publica en el encabezado de su perfil. Es un texto libre: escriba solo lo que quiera que vea cualquier persona.

**en**

> **Show location.** If you added a location, it is published in your profile header. It is free text: write only what you want anyone to see.

### 4.4 Interruptor «Mostrar me gusta»

- Hoy el contador total de me gusta se muestra siempre; el interruptor controla la lista (A-06-09).

**es**

> **Mostrar me gusta.** Si está activo, otras personas pueden ver la lista de productos y tiendas que le gustan. El número total de me gusta se muestra aunque desactive esta opción. Lanzate registra cada me gusta y cada vez que lo quita, con la fecha. <!-- depende de L-06-07 --> (la finalidad y el plazo de ese registro todavía no están definidos).

**en**

> **Show likes.** When on, other people can see the list of products and stores you like. The total number of likes is shown even if you turn this option off. Lanzate records each like and each time you remove it, with the date. <!-- depende de L-06-07 --> (the purpose and retention period of that record are not defined yet).

### 4.5 Interruptor «Mostrar comentarios»

- **Hoy:** la función no existe. El texto es neutro y debe retirarse junto con el interruptor y la pestaña cuando se oculten (L-06-10).

**es (mientras el interruptor exista)**

> **Comentarios.** Los comentarios en productos todavía no están disponibles. Esta opción no tiene efecto por ahora. <!-- depende de L-06-10 -->

**en (while the switch exists)**

> **Comments.** Comments on products are not available yet. This option has no effect for now. <!-- depende de L-06-10 -->

**es (cuando los comentarios existan)**

> <!-- depende de L-06-10 --> **Mostrar comentarios.** Si está activo, otras personas pueden ver los comentarios que escribió en productos, junto con su nombre de usuario.

**en (when comments exist)**

> <!-- depende de L-06-10 --> **Show comments.** When on, other people can see the comments you wrote on products, together with your username.

### 4.6 Valores por defecto

- **Dónde va:** línea fija encima de los interruptores y en el alta del perfil.

**es**

> Cuando crea su cuenta, su perfil es público y se muestran la actividad, la ubicación (si la carga) y los me gusta. Puede cambiar cada opción en cualquier momento.

**en**

> When you create your account, your profile is public and your activity, location (if you add one) and likes are shown. You can change each option at any time.

**es (variante si se decide que el perfil nazca privado)**

> <!-- depende de L-01-06 --> Cuando crea su cuenta, su perfil es privado y no se muestran la actividad, la ubicación ni los me gusta. Puede activar cada opción cuando quiera.

**en (variant if the profile is decided to start private)**

> <!-- depende de L-01-06 --> When you create your account, your profile is private and your activity, location and likes are not shown. You can turn each option on whenever you want.

---

## 5. Baja de la suscripción

- **Dónde va:** botón en «Mi plan» y diálogo de confirmación; frase del mail de activación; mail de confirmación de la baja.
- **Qué lo respalda:** hoy no hay botón de baja dentro de la app (A-05-03). Cuando Mercado Pago informa `cancelled` el plan baja a gratuito de inmediato (A-05-04). La suscripción es mensual con débito automático por Mercado Pago (A-05-01). El mail de activación dice que se puede «gestionar desde el panel» (A-05-03).
- **La decisión está abierta:** el efecto de la baja puede ser inmediato (coincide con el código de hoy) o al fin del período pagado (requiere cambiar el código). Las dos redacciones son alternativas y se elige una.

### 5.1 Botón

**es:** Cancelar suscripción <!-- depende de L-05-01 -->

**en:** Cancel subscription <!-- depende de L-05-01 -->

### 5.2 Diálogo de confirmación, alternativa A: efecto inmediato

(Coincide con lo que hace el código hoy: A-05-04.)

**es**

> **¿Cancelar su suscripción?**
> Se detendrá el débito automático en Mercado Pago y su cuenta pasará de inmediato al plan gratuito. Se aplicarán los límites del plan gratuito y, en los cobros con Mercado Pago, la comisión de Lanzate del plan gratuito. Puede volver a contratar un plan pago cuando quiera.
> Botones: **Cancelar suscripción** / Volver

**en**

> **Cancel your subscription?**
> The automatic debit in Mercado Pago will stop and your account will move to the free plan immediately. The free plan limits will apply and, for Mercado Pago payments, so will the Lanzate fee of the free plan. You can subscribe to a paid plan again whenever you want.
> Buttons: **Cancel subscription** / Go back

### 5.3 Diálogo de confirmación, alternativa B: al fin del período

(Requiere cambiar el código: hoy el plan baja al recibir `cancelled`, A-05-04 <!-- depende de L-05-02 -->.)

**es**

> **¿Cancelar su suscripción?**
> Se detendrá el débito automático en Mercado Pago y no se renovará. Conservará su plan actual hasta el {fecha de fin del período pagado}; después pasará al plan gratuito, con sus límites y su comisión de Lanzate en los cobros con Mercado Pago.
> Botones: **Cancelar suscripción** / Volver

**en**

> **Cancel your subscription?**
> The automatic debit in Mercado Pago will stop and it will not renew. You keep your current plan until {end date of the paid period}; after that you move to the free plan, with its limits and its Lanzate fee on Mercado Pago payments.
> Buttons: **Cancel subscription** / Go back

### 5.4 Mensaje de confirmación

**es:** Su suscripción fue cancelada. <!-- depende de L-05-01 -->

**en:** Your subscription was canceled. <!-- depende de L-05-01 -->

### 5.5 Frase del mail de activación

- Hoy el mail promete gestionar la suscripción «desde el panel» y el panel no tiene cómo (A-05-03).

**es (hasta que exista el botón)**

> El cobro se renueva todos los meses de forma automática por Mercado Pago. Para darse de baja, escriba a {contacto según provisional/README.md}. <!-- depende de L-05-01 -->

**en (until the button exists)**

> The charge renews automatically every month through Mercado Pago. To cancel, write to {contact according to provisional/README.md}. <!-- depende de L-05-01 -->

**es (cuando exista el botón)**

> El cobro se renueva todos los meses de forma automática por Mercado Pago. Puede cancelar la suscripción en cualquier momento desde Mi plan. <!-- depende de L-05-01 -->

**en (when the button exists)**

> The charge renews automatically every month through Mercado Pago. You can cancel the subscription at any time from My plan. <!-- depende de L-05-01 -->

### 5.6 Aviso cuando hay una baja de cuenta en curso

- **Dónde va:** en «Mi plan», si la cuenta tiene una baja pedida y una suscripción activa.
- **Qué lo respalda:** durante los 30 días de gracia el débito sigue; la suscripción se cancela recién cuando la cuenta se anonimiza (A-05-23, L-05-07).

**es**

> Pidió dar de baja su cuenta. Mientras no se complete, su suscripción sigue activa y se sigue cobrando. Si no quiere seguir pagando, cancele la suscripción antes. <!-- depende de L-05-07 -->

**en**

> You asked to delete your account. Until it is completed, your subscription stays active and keeps being charged. If you do not want to keep paying, cancel the subscription first. <!-- depende de L-05-07 -->

---

## 6. Baja de cuenta

- **Dónde va:** zona de peligro del perfil (descripción y diálogo de confirmación), pantalla «Datos eliminados» y mail «Tu cuenta fue eliminada». Reemplazan los textos que hoy dicen «eliminados permanentemente» (`messages/es.json:7123,7146,7167`; `DeletionExecutedEmail.tsx`).
- **Qué lo respalda (A-01-87 a A-01-96):**
  - La baja pide un motivo y confirma la identidad; guarda la dirección IP, el navegador y el motivo, y manda un mail de recepción. Hay 30 días de gracia en los que se puede cancelar. Al pedirla, las tiendas dejan de mostrarse al público.
  - Al anonimizar: el correo y el nombre de usuario se reemplazan por marcadores; se borran el nombre visible, la biografía, la ubicación, la fecha de nacimiento y los datos de la solicitud de la cuenta; los interruptores del perfil se apagan; se cierran las tiendas, se desconecta Mercado Pago y se cancela la suscripción; se borran avatar y banner y el usuario de acceso.
  - Se conserva: la ficha de la cuenta anonimizada con la fecha, la versión y los datos de registro de la aceptación de términos; el registro de la baja, con IP, navegador y motivo; los pedidos y datos de compradores de sus tiendas; los pagos y comprobantes de suscripción; las reseñas, los me gusta y los seguimientos; el registro de actividad; las conversaciones de Navi hasta su limpieza; y los archivos de las tiendas (logos, fotos de productos y comprobantes).
  - Los plazos de conservación no están definidos <!-- depende de L-01-23 -->. El bloqueo por años de la cuenta es solo una fecha que nada aplica, por eso el texto no lo menciona <!-- depende de L-01-21 -->.
  - La programación en producción de la anonimización no está verificada <!-- depende de L-01-22 -->: no se puede prometer que ocurre sola.

### 6.1 Descripción de la zona de peligro

**es**

> Si pide la baja de su cuenta, durante 30 días podrá cancelar el pedido. En ese período sus tiendas dejan de mostrarse al público y su perfil público sigue visible. <!-- depende de L-06-12 --> Pasado ese plazo, su cuenta se anonimiza: eso no se puede deshacer. Más abajo se explica qué se borra y qué se conserva.

**en**

> If you request the deletion of your account, you can cancel the request for 30 days. During that period your stores stop being shown to the public and your public profile remains visible. <!-- depende de L-06-12 --> After that, your account is anonymized: this cannot be undone. Below we explain what is erased and what is kept.

### 6.2 Diálogo de confirmación

**es**

> **Confirmar la baja de la cuenta**
>
> **Qué se anonimiza o se borra:** su correo y su nombre de usuario se reemplazan por marcadores; se borran su nombre visible, su biografía, su ubicación, su fecha de nacimiento, su foto de perfil y su banner; se apagan las opciones de su perfil público; se cierran sus tiendas, se desconecta Mercado Pago y se cancela su suscripción; y se borra su acceso a Lanzate.
>
> **Qué se conserva:** los pedidos y los datos de compradores de sus tiendas, los pagos y comprobantes de su suscripción, sus reseñas, me gusta y seguimientos, el registro de actividad, los datos del registro y de la aceptación de los Términos, el registro de esta solicitud (incluida la dirección IP, el navegador y el motivo que escriba) y los archivos de sus tiendas. Se conservan por el plazo que indica la Política de Privacidad. <!-- depende de L-01-23 -->
>
> **Suscripción:** si tiene una suscripción, el cobro continúa hasta que su cuenta se anonimice, salvo que la cancele antes. <!-- depende de L-05-07 -->
>
> Esta acción no se puede deshacer una vez pasados los 30 días.

**en**

> **Confirm account deletion**
>
> **What is anonymized or erased:** your email and username are replaced by placeholders; your display name, bio, location, date of birth, profile photo and banner are erased; your public profile options are turned off; your stores are closed, Mercado Pago is disconnected and your subscription is canceled; and your access to Lanzate is erased.
>
> **What is kept:** orders and buyer data from your stores, payments and invoices of your subscription, your reviews, likes and follows, the activity log, registration and Terms acceptance records, the record of this request (including the IP address, browser and the reason you write) and your stores' files. They are kept for the period set out in the Privacy Policy. <!-- depende de L-01-23 -->
>
> **Subscription:** if you have a subscription, the charge continues until your account is anonymized, unless you cancel it first. <!-- depende de L-05-07 -->
>
> This action cannot be undone after the 30 days.

### 6.3 Pantalla «Datos eliminados» (reemplaza «Toda tu información personal ha sido anonimizada…»)

**es**

> **Su cuenta fue anonimizada**
> Anonimizamos sus datos personales de la cuenta, como se explicó al pedir la baja. Algunos datos se conservan, entre ellos los pedidos de sus tiendas, los pagos y comprobantes de su suscripción y el registro de esta baja, por el plazo que indica la Política de Privacidad. <!-- depende de L-01-23 -->
> Si tiene preguntas, escriba a {contacto de privacidad según provisional/README.md}.

**en**

> **Your account was anonymized**
> We anonymized the personal data of your account, as explained when you requested deletion. Some data is kept, including the orders of your stores, the payments and invoices of your subscription and the record of this deletion, for the period set out in the Privacy Policy. <!-- depende de L-01-23 -->
> If you have questions, write to {privacy contact according to provisional/README.md}.

### 6.4 Mail «Su cuenta fue anonimizada» (reemplaza «fue eliminada permanentemente»)

- Hoy el mail dice «eliminada permanentemente» y cita una norma y un plazo (`DeletionExecutedEmail.tsx:22-27`); ambos se retiran. Que el mail se envíe depende de que la tarea programada corra <!-- depende de L-01-22 -->.

**es**

> **Su cuenta de Lanzate fue anonimizada**
>
> Anonimizamos los datos personales de la cuenta asociada a {email}. Algunos datos se conservan, como los pedidos de sus tiendas, los pagos y comprobantes de su suscripción y el registro de la baja, por el plazo que indica la Política de Privacidad. <!-- depende de L-01-23 -->
>
> Si quiere volver a usar Lanzate, puede crear una cuenta nueva con el mismo correo.

**en**

> **Your Lanzate account was anonymized**
>
> We anonymized the personal data of the account associated with {email}. Some data is kept, such as the orders of your stores, the payments and invoices of your subscription and the record of the deletion, for the period set out in the Privacy Policy. <!-- depende de L-01-23 -->
>
> If you want to use Lanzate again, you can create a new account with the same email.

### 6.5 Mail de recepción de la solicitud (frase para agregar)

**es**

> Recibimos su pedido de baja. Tiene 30 días para cancelarlo; vencido ese plazo, la cuenta se anonimiza y no se puede deshacer. Si tiene una suscripción, el cobro continúa hasta entonces, salvo que la cancele antes. <!-- depende de L-05-07 -->

**en**

> We received your deletion request. You have 30 days to cancel it; after that, the account is anonymized and this cannot be undone. If you have a subscription, the charge continues until then unless you cancel it first. <!-- depende de L-05-07 -->

---

## 7. Retiro de contenido y denuncias

### 7.1 Aviso mientras no exista la herramienta

- **Dónde va:** pie de las páginas `/u/<usuario>`, de la tienda pública y de la página de contacto.
- **Qué lo respalda:** no hay botón ni modelo de denuncias ni moderación en la app (A-06-14). El contenido de las tiendas se publica sin revisión previa (A-06-18). El contacto de los textos hoy es una casilla personal del titular; usar la casilla que se defina para denuncias <!-- depende de L-06-01 -->. Que Lanzate pueda retirar el contenido hoy exige un procedimiento manual sobre la base <!-- depende de L-06-02 -->.

**es**

> Lanzate no revisa el contenido antes de que se publique. Si encuentra contenido que considera ilícito o que afecta sus derechos, puede pedir que se retire escribiendo a {contacto de denuncias según provisional/README.md}. Indique el enlace al contenido, qué es y por qué pide su retiro.

**en**

> Lanzate does not review content before it is published. If you find content you consider unlawful or that affects your rights, you can request its removal by writing to {reporting contact according to provisional/README.md}. Please include the link to the content, what it is and why you ask for its removal.

### 7.2 Botón «Denunciar» (futuro)

<!-- depende de L-06-01 -->

**es:** Denunciar

**en:** Report

### 7.3 Formulario de la denuncia (futuro)

<!-- depende de L-06-01 -->

**es**

> **Denunciar contenido**
> Cuéntenos qué contenido quiere denunciar y por qué. Indique el enlace y describa el motivo. Si quiere que le respondamos, deje un correo de contacto; es opcional.
> Campos: enlace del contenido (se completa solo si se llega desde el botón), motivo, correo de contacto (opcional).
> Botón: **Enviar denuncia**

**en**

> **Report content**
> Tell us what content you want to report and why. Include the link and describe the reason. If you want us to reply, leave a contact email; it is optional.
> Fields: content link (filled in automatically if you come from the button), reason, contact email (optional).
> Button: **Send report**

### 7.4 Confirmación (futuro)

<!-- depende de L-06-01 -->

**es**

> Recibimos su denuncia. La vamos a evaluar y, si corresponde, retiraremos o limitaremos el contenido.

**en**

> We received your report. We will evaluate it and, if appropriate, remove or restrict the content.

---

## 8. Comisión y planes en «Mi plan»

### 8.1 Qué muestra hoy

| Pantalla | Qué muestra hoy | Evidencia |
|---|---|---|
| Tarjeta de plan en «Mi plan» | El precio mensual en pesos (por ejemplo «ARS 10.000 / mes»). No dice si incluye IVA, ni que se renueva automáticamente, ni cómo se da de baja. No lista la comisión. | A-05-02, A-05-12 |
| Tarjeta de conexión con Mercado Pago (dueño) | «Comisión Lanzate» con el porcentaje tomado de la constante del plan, o «Sin comisión (plan PRO)». | A-05-12 |
| POS, junto al QR | La comisión del plan, como un porcentaje con signo más. | A-05-12 |
| Tooltip de la tarjeta de conexión | «Solo aplica al QR generado en caja. Efectivo, transferencia y alias no tienen comisión. Con plan PRO o ENTERPRISE esta comisión no aplica.» Es incorrecto: la comisión también se aplica a los pagos de la tienda online. | A-05-11, verificación de L-05-09 |

### 8.2 Texto para la tarjeta de plan

- **Dónde va:** tarjeta de cada plan en «Mi plan».
- **Qué lo respalda:** el alta crea una suscripción mensual con débito automático por Mercado Pago (A-05-01).
- **Decisiones abiertas:** si el precio incluye IVA o se suma, y desde cuándo (régimen impositivo del titular, L-05-16); si el IVA de la comisión se suma al porcentaje (A-05-11, A-05-24). Hasta decidirlo, mantener la frase del IVA como variable.

**es**

> {precio} por mes, {IVA incluido | más IVA}. La suscripción se renueva automáticamente cada mes con débito en Mercado Pago hasta que usted la cancele. <!-- depende de L-05-16 --> Puede darse de baja en cualquier momento desde Mi plan. <!-- depende de L-05-01 -->

**en**

> {price} per month, {VAT included | plus VAT}. The subscription renews automatically every month by debit in Mercado Pago until you cancel it. <!-- depende de L-05-16 --> You can cancel at any time from My plan. <!-- depende de L-05-01 -->

### 8.3 Texto de comisión por plan

- **Dónde va:** línea en cada tarjeta de plan y en «Mi plan» (que hoy remiten a «Mi plan» para ver la comisión y ahí no figura, L-05-08).
- **Qué lo respalda:** la comisión sale de una constante por plan; el plan gratuito tiene una comisión y PRO y ENTERPRISE no (A-05-11). Se calcula sobre el importe de cada cobro con Mercado Pago, en el QR del POS y en la tienda online (A-05-11, verificación de L-05-09). Efectivo, transferencia y alias no pasan por ese cálculo. Mercado Pago descuenta además su propia comisión (documentación de Mercado Pago, sección «No verificado» del informe 05). El porcentaje no se escribe a mano: debe leerse de la misma constante que ya usan las otras pantallas <!-- depende de L-05-08 -->.

**es (plan gratuito)**

> Comisión de Lanzate: {porcentaje del plan, tomado de la constante}{, más IVA si corresponde} sobre cada cobro con Mercado Pago, tanto por el QR del punto de venta como en la tienda online. Mercado Pago cobra además su propia comisión. Los cobros en efectivo, por transferencia o por alias no tienen comisión de Lanzate. <!-- depende de L-05-16 -->

**es (planes PRO y ENTERPRISE)**

> Sin comisión de Lanzate sobre sus cobros con Mercado Pago. Mercado Pago cobra su propia comisión.

**en (free plan)**

> Lanzate fee: {plan percentage, taken from the constant}{, plus VAT if applicable} on each Mercado Pago payment, both through the point of sale QR and in the online store. Mercado Pago charges its own fee as well. Cash, transfer and alias payments have no Lanzate fee. <!-- depende de L-05-16 -->

**en (PRO and ENTERPRISE plans)**

> No Lanzate fee on your Mercado Pago payments. Mercado Pago charges its own fee.

### 8.4 Tooltip del POS (corregido)

- **Dónde va:** clave `commissionTooltip` (`messages/es.json:3038`, `messages/en.json:3029`).

**es**

> La comisión de Lanzate se aplica a los cobros con Mercado Pago: el QR generado en caja y los pagos de la tienda online. Efectivo, transferencia y alias no tienen comisión de Lanzate. Con plan PRO o ENTERPRISE esta comisión no aplica.

**en**

> The Lanzate fee applies to Mercado Pago payments: the QR generated at the register and online store payments. Cash, transfer and alias have no Lanzate fee. On the PRO or ENTERPRISE plan this fee does not apply.

### 8.5 Qué no se escribe

- No se escribe el porcentaje de comisión en ningún texto: el valor del plan gratuito está por cambiar y la clave `commissionNote` con el porcentaje escrito a mano no la usa ningún código (A-05-12).
- No se dice qué pasa con la comisión en un reembolso: el código no la recalcula y la doc de Mercado Pago no se pudo reproducir (A-05-14, A-05-16).

---

## 9. Otros países

- **Dónde va:** aviso corto en el registro de titulares de tienda, en la configuración de la tienda y en el pie del checkout (versión para compradores).
- **Qué lo respalda:** el código no distingue país ni moneda: los planes están en pesos argentinos, los pedidos se crean con moneda fija en pesos, el POS rechaza pagos con Mercado Pago en otra moneda y no existe campo de país ni de condición fiscal (A-05-22). Dónde se alojan los datos (regiones) no está verificado <!-- depende de L-01-29 -->.
- **Lo que no se afirma:** que Lanzate cumpla normas de otros países, que los proveedores estén en un lugar determinado ni que existan contratos o cláusulas de transferencia.

### 9.1 Para titulares de tienda

**es**

> Lanzate es operada desde Argentina y sus planes y cobros están en pesos argentinos. Los Términos se rigen por la ley aplicable que ellos indican. Si usted vende o reside en otro país, es responsable de cumplir las normas que le correspondan allí por su actividad. Los datos que se cargan en Lanzate pueden ser tratados por proveedores externos ubicados fuera de su país; más información en la Política de Privacidad. <!-- depende de L-01-29 -->

**en**

> Lanzate is operated from Argentina and its plans and payments are in Argentine pesos. The Terms are governed by the applicable law they state. If you sell from or live in another country, you are responsible for complying with the rules that apply to your activity there. The data you enter in Lanzate may be processed by external providers located outside your country; more information in the Privacy Policy. <!-- depende de L-01-29 -->

### 9.2 Para compradores

**es**

> Esta tienda funciona con Lanzate, que es operada desde Argentina. Los precios se muestran y se cobran en pesos argentinos. Sus datos pueden ser tratados por proveedores externos ubicados fuera de su país; más información en la Política de Privacidad de Lanzate. <!-- depende de L-01-29 -->

**en**

> This store runs on Lanzate, which is operated from Argentina. Prices are shown and charged in Argentine pesos. Your data may be processed by external providers located outside your country; more information in the Lanzate Privacy Policy. <!-- depende de L-01-29 -->

---

## 10. Pie de la tienda y de Lanzate; aviso del checkout

### 10.1 Línea de «quién es el titular»

- **Dónde va:** pie de las páginas de Lanzate (landing y áreas públicas), de los mails y de la tienda pública.
- **Qué lo respalda:** el titular de Lanzate no figura hoy en el pie, la landing ni los mails (L-04-08). Los datos del titular son los de `provisional/README.md`; no se copian acá.
- **Depende de:** el cambio de pie en la tienda pública (zona de Horacio) y de lo que se decida cuando se constituya la sociedad <!-- depende de L-04-08 -->.

**es (pie de Lanzate)**

> Lanzate es operada por {datos del titular según provisional/README.md}. Contacto: {contacto según provisional/README.md}.

**en (Lanzate footer)**

> Lanzate is operated by {owner details according to provisional/README.md}. Contact: {contact according to provisional/README.md}.

**es (pie de la tienda)**

> Esta tienda funciona con Lanzate, plataforma operada por {datos del titular según provisional/README.md}. La venta es entre usted y {nombre de la tienda}, responsable de esta tienda. <!-- depende de L-04-08 -->

**en (store footer)**

> This store runs on Lanzate, a platform operated by {owner details according to provisional/README.md}. The sale is between you and {store name}, which is responsible for this store. <!-- depende de L-04-08 -->

### 10.2 Aviso del checkout

- **Dónde va:** junto al botón de confirmar el pedido, para compradores invitados y con cuenta.
- **Qué lo respalda:** hoy el checkout no enlaza la Política de Privacidad ni muestra leyenda de datos, y no se guarda qué versión de las condiciones vio el comprador (A-01-57, A-01-58). El pedido lleva datos del comprador a la tienda y, si paga con Mercado Pago, a ese proveedor. Que haya una casilla o que se guarde la versión es un cambio de código <!-- depende de L-01-10 -->.

**es**

> Al confirmar el pedido, sus datos (nombre, correo, teléfono y dirección, si corresponde) se usan para gestionarlo. Los recibe {nombre de la tienda}, que es responsable de su compra, y Lanzate, que presta la plataforma; si paga con Mercado Pago, también lo recibe ese proveedor. Más información en la Política de Privacidad de Lanzate: {enlace a la Política de Privacidad}. <!-- depende de L-01-10 -->

**en**

> When you confirm the order, your data (name, email, phone and address, if applicable) is used to handle it. It is received by {store name}, which is responsible for your purchase, and by Lanzate, which provides the platform; if you pay with Mercado Pago, that provider receives it as well. More information in the Lanzate Privacy Policy: {link to the Privacy Policy}. <!-- depende de L-01-10 -->

---

## Comprobaciones hechas

Cinco afirmaciones de «lo que la app hace» comprobadas contra el informe verificado o el código el 2026-12-12 (solo lectura).

| # | Afirmación usada en un texto | Dónde se usa | Comprobada contra | Resultado |
|---|---|---|---|---|
| 1 | El mínimo de edad es 18 y la fecha de nacimiento se pide en la pantalla de aceptación. | 1.1, 1.2 | `features/legal/constants/age.constants.ts` (`MINIMUM_AGE = 18`); informe 01 A-01-54; verificación 01 | Coincide. |
| 2 | El traspaso de sesión a una tienda exige haber pasado la pantalla de aceptación y tener fecha de nacimiento. | 1.4 | `features/auth/services/issue-store-session.service.ts:124` llama `needsTermsAcceptance`; informe 06 A-06-17 y su verificación | Coincide. |
| 3 | Los cinco interruptores del perfil nacen activados. | 4.6 | `prisma/schema.prisma:331-335` (`@default(true)` en `profileIsPublic`, `showActivity`, `showLocation`, `showLikedProducts`, `showComments`) | Coincide. |
| 4 | El plan gratuito tiene comisión y PRO y ENTERPRISE no, y el valor sale de una constante. | 8.3 | `features/marketplace/constants/commission.constants.ts:15-17` (`FREE` con valor, `PRO: 0`, `ENTERPRISE: 0`); informe 05 A-05-11 | Coincide. No se transcribió el valor. |
| 5 | Hoy el primer mensaje del bot solo se envía cuando falta la tienda, y no hay aviso de privacidad ni de IA. | 2 | `features/whatsapp-bot/constants/whatsapp.constants.ts:30-31` (`ONBOARDING_MESSAGE`: «Soy Navi, el asistente de Lanzate»); informe 08 A-08-17 y verificación 08 | Coincide. |
| 6 | Navi puede cambiar precio y stock sin confirmación previa. | 3.1, 3.2 | `features/ai-assistant/services/build-system-prompt.service.ts:89` («llamá directamente a `edit_product` sin pedir confirmación»); informe 08 A-08-13 | Coincide. |
| 7 | El tooltip del POS dice «Solo aplica al QR generado en caja» y la comisión también aplica a la tienda online. | 8.1, 8.4 | `messages/es.json:3038`; verificación 05 de L-05-09 (ambos caminos llaman a `createMpPaymentLinkService`) | Coincide. |

Pendiente de comprobar por quien publique: que las claves `messages/` citadas (`es.json:484-493`, `:8645-8654`, `:7123,7146,7167`) sigan en esas líneas en la rama donde se copie; los números de línea son de la base auditada. Lo que describen los informes como «no verificado» (programación de la anonimización en producción, plan de Google, regiones de los proveedores) no se afirma en ningún texto.

## Decisiones abiertas

1. Tratamiento de «usted» o de «vos» en las pantallas (hoy la app usa «vos» en muchas).
2. Efecto de la baja de la suscripción: inmediato (alternativa A) o al fin del período (alternativa B) y qué pasa con lo ya cobrado del período (L-05-02).
3. Si el precio de los planes incluye IVA o se suma, y si el IVA de la comisión se suma al porcentaje (L-05-16, A-05-24).
4. Valores por defecto del perfil: público (hoy) o privado (L-01-06), y qué mostrar con perfil privado (L-01-07).
5. Plazo de conservación de mensajes de WhatsApp, de me gusta (`LikeEvent`) y de los datos que se conservan tras la baja de cuenta (L-01-24, L-06-07, L-01-23).
6. Contacto de privacidad, de denuncias y de baja: casilla propia de la marca o la del titular (L-06-01, L-01-25).
7. Si Navi pide confirmación antes de cambiar precio o stock, o solo se agrega la leyenda (L-08-01).

## Nota para el revisor

Esta sección es la única que nombra normas y plazos. Todo lo que sigue figura **a confirmar** salvo que se indique lo contrario; no se citó ninguna norma de memoria como firme.

- **Edad mínima de 18 años (sección 1):** es la regla de la app (`MINIMUM_AGE`) y de la cláusula 3.1 de los Términos. Si corresponde un tratamiento distinto para personas de 13 a 17 años, o si la edad para contratar en otros países difiere, a confirmar con la abogada. La declaración de edad no se verifica y puede reintentarse (L-01-12).
- **Aviso de privacidad en el primer mensaje del bot, en el checkout y en el registro (secciones 1, 2 y 10):** si la normativa de protección de datos personales exige un contenido mínimo del aviso (finalidad, responsable, derechos, plazos) y un consentimiento previo para el bot, a confirmar con la abogada. Si el registro de bases de datos ante la autoridad de control corresponde, a confirmar (L-01-30).
- **IA (sección 3):** si hay una obligación de informar que se interactúa con una IA y de supervisión humana de acciones automatizadas, a confirmar. El plan de Google y el uso de los datos para entrenar no están verificados (L-08-09).
- **Baja de cuenta y conservación (sección 6):** el código y el mail citan hoy una base legal del reglamento europeo y un bloqueo de siete años sin base verificada (L-01-21, `deletion.constants.ts:55`, `DeletionExecutedEmail.tsx:26-27`). Se retiraron del cuerpo. Si la abogada confirma un plazo de conservación para pedidos, comprobantes y registros, se escribe en la Política de Privacidad y estos textos remiten a ella. Si corresponde el derecho de supresión de datos y los límites para conservar, a confirmar.
- **Baja de la suscripción (sección 5):** si el efecto de la baja y el reembolso de lo ya cobrado están regulados para contratos a distancia o de consumo (incluido el derecho de revocar), a confirmar (L-05-01, L-05-02).
- **Precio, IVA y renovación (sección 8):** si hay obligación de mostrar el precio final con impuestos y de informar la renovación automática y la forma de baja, a confirmar (L-05-16). El régimen impositivo del titular (monotributo o responsable inscripto) decide si el IVA se suma a la comisión y no está verificado.
- **Denuncias y retiro (sección 7):** si hay un procedimiento mínimo de aviso y retiro y plazos de respuesta para una plataforma que aloja contenido de terceros, a confirmar (L-06-01, L-06-02). Los textos no prometen plazo.
- **Otros países (sección 9):** si la ley argentina es aplicable a titulares y compradores de otros países, y qué normas de protección del consumidor o de datos de esos países alcanzan a Lanzate, a confirmar. Las transferencias internacionales no tienen región, contratos ni cláusulas verificados en el repositorio (L-01-29).
- **Titular en el pie (sección 10):** si hay obligación de mostrar la identificación del proveedor en el sitio y en los mails, a confirmar (L-04-08).
