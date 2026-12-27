# Requisitos legales para los comentarios de producto

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

| Campo | Valor |
|---|---|
| Versión | `propuesta-2026-12 v1` |
| Fecha | 2026-12-12 |
| Base | Informe del área 6 verificado (`agent-os/audits/legal-2026-12/06-contenido-de-usuarios-y-capa-social.md` y `verificacion/06-contenido-de-usuarios-y-capa-social-verif.md`, que manda sobre el informe), consolidado `00`, áreas 1 y 4, versión auditada v0.116.0 |
| Para quién | Horacio y Arturo, antes de escribir el modelo de datos de los comentarios |

**Esto es una lista de requisitos para diseñar, no un texto para publicar.** No elige tecnología ni dibuja pantallas (decisión D-9 de la spec). Nada de acá se carga en `/es/legal`.

## 0. Cómo leerlo

- Los comentarios de producto **no existen en el código** (A-06-13: Grep `^model .*(Comment|Report|Block|Flag)` en `prisma/schema.prisma`, 0 resultados; `showComments` solo se guarda y se dibuja como interruptor). Lo que se compara es la capa social que sí existe: `ProductReview`, `LikeEvent`, `UserFollow` y el perfil público.
- Cada tema tiene cuatro apartados: **Obligación o riesgo**, **Decisión de diseño antes del modelo de datos** (con su D-C de la sección 9.2 del informe 06), **Lo que repetiría la capa social actual** y **Pregunta para la abogada**.
- Normas: solo se cita lo comprobado. La Ley 25.326 (arts. 2, 4, 5, 6, 9, 12, 14, 16 y 21) se leyó como fragmentos en https://www.argentina.gob.ar/normativa/nacional/ley-25326-64790/texto el 2026-12-08 (área 1); acá se usan solo los arts. 4, 5, 6 y 16, por su tema, y el alcance exacto queda para la abogada. La Ley 24.240 art. 34 (InfoLEG, 2026-12-12, por resumidor) no aplica a comentarios. **Todo lo demás es `a confirmar`**: en esta redacción no se consultó la web.
- Las líneas de código vienen del informe 06 verificado; las que volví a leer hoy figuran en «Comprobaciones hechas». Lo que no se pudo comprobar dice `no verificado`.
- Los datos del titular no se repiten acá (están en `provisional/README.md`).

## 1. Quién puede comentar (cuenta, compra, edad)

**Obligación o riesgo**
- Quien publica un texto con su nombre de usuario deja un dato personal en la plataforma (Ley 25.326 art. 2 como definición, fragmento leído 2026-12-08). Si publica sin haber declarado edad, Lanzate no puede sostener lo que dicen sus textos: el borrador exige mayoría de 18 años (`01` cl. 3.1) y Privacidad dice que no se permite que menores creen cuentas (`02` §11). Norma sobre capacidad de menores: `a confirmar`.
- Comentario de un comprador que no compró: riesgo de reseña falsa y de responsabilidad de la tienda frente a otros consumidores. Directiva (UE) 2019/2161 y Ley 24.240 art. 40: `a confirmar`.
- La edad se comprueba hoy al aceptar términos y al traspasar la sesión a una tienda (`features/auth/services/issue-store-session.service.ts:124`), pero no en las acciones sociales llamadas con la sesión del dominio raíz (A-06-17; `features/auth/utils/require-auth.ts:30-57` solo verifica sesión).

**Decisión de diseño antes del modelo de datos** (D-C7, D-C16, D-C12)
- Si comenta cualquier cuenta o solo quien compró ese producto (y con pedido completado), y si el vínculo con la compra se guarda en el comentario.
- Que la compuerta de edad y de términos esté **del lado del servidor, en la acción que crea el comentario**, no solo en la redirección.
- Si el dueño y los empleados de la tienda pueden comentar sus propios productos (los me gusta los excluyen).
- Unicidad por persona e ítem y límite de frecuencia desde el diseño, y qué se hace con los comentarios de una cuenta que resulte ser de un menor.

**Lo que repetiría la capa social actual**
- `createReviewAction` pide solo sesión (`features/products/actions/create-review.action.ts:46`), igual que los me gusta (`features/likes/services/toggle-variant-like.service.ts:27` solo mira disponibilidad y si es personal de la tienda) y seguir. Brecha L-06-06 (con L-01-12).
- Error de identificador: la acción le pasa al servicio el id de Supabase (`create-review.action.ts:50`) y el servicio lo compara con `Order.userId`, que es el id de `User` (`create-review.service.ts:26`; `prisma/schema.prisma:296-297`). La comprobación de compra fallaría siempre y la reseña se guardaría con el id equivocado. Brecha L-06-03 (lectura de esquema, sin prueba de ejecución).
- El servicio dice validar que el pedido esté completado y el código no lo mira (`create-review.service.ts:11` frente a `:19-33`). L-06-03.

**Pregunta para la abogada**
- ¿Se permite comentar a adolescentes con autorización, o se exige 18 en toda la capa social, y cómo se hace cumplir (declaración, compuerta en el servidor)? (06 §7 pregunta 4; parcial en 07 #14.)

## 2. Edición y borrado (por la persona, por la tienda, por Lanzate)

**Obligación o riesgo**
- La persona pide rectificar o suprimir lo que publicó: Ley 25.326 art. 16 (fragmento leído 2026-12-08; alcance a confirmar). RGPD art. 17: `a confirmar`.
- Si se guarda el historial de ediciones, cada versión es un dato personal con su propio plazo (Ley 25.326 art. 4, fragmento leído, sobre finalidad y conservación).
- Que la tienda o Lanzate puedan ocultar o borrar un comentario necesita base en los Términos (`01` cl. 11.2, 14.2 y 20.5 lo prometen: «retirar o deshabilitar», «suspender»), y hoy la app no tiene esa herramienta (A-06-14; L-06-02, L-04-10).

**Decisión de diseño antes del modelo de datos** (D-C8, D-C4, D-C2)
- Ventana de edición, marca «editado», y si se conservan versiones anteriores y cuánto.
- Borrado por la persona: borrar el texto o dejar un marcador sin texto; qué pasa con respuestas que cuelguen de él.
- Borrado o retiro por la tienda y por Lanzate: son acciones distintas, con estado propio, motivo, responsable y fecha, y el autor las ve (ver tema 3).
- Quién puede borrar de verdad (borrado físico) y quién solo ocultar.

**Lo que repetiría la capa social actual**
- `ReviewStatus` tiene `PENDING`, `APPROVED` y `REJECTED` (`prisma/schema.prisma:55-59`) y **nadie lo mueve**: no hay `update` ni `delete` de `productReview` en el código (A-06-04, Grep `productReview\.(update|updateMany|delete|deleteMany|upsert)`: 0). Una reseña solo llega a `APPROVED` editando la base. L-06-02, L-06-03.
- No hay edición ni borrado por la persona: la reseña tiene `updatedAt` (`schema.prisma:1413`) pero ninguna acción que la modifique. L-06-13.
- El estado no distingue «rechazada por moderación» de «retirada por denuncia» ni guarda motivo, responsable o fecha. L-06-02.

**Pregunta para la abogada**
- ¿Puede la tienda editar o borrar reseñas de sus propios productos, o solo ocultarlas con motivo? (06 §7 pregunta 2, segunda parte.)

## 3. Denuncia y retiro (canal, plazo, aviso a quien comentó)

**Obligación o riesgo**
- Si Lanzate aloja contenido de terceros, puede ser responsable desde que sabe que es ilícito y no actúa. Régimen argentino de intermediarios (fallo «Rodríguez c/ Google», Ley 26.032, Ley 24.240 art. 40): `a confirmar`. UE, DSA arts. 11 a 17 (punto de contacto, mecanismo de notificación, motivación): `a confirmar`. EE. UU., DMCA 17 U.S.C. 512 y Sección 230 CDA: `a confirmar`. Brasil, Marco Civil art. 19: `a confirmar`.
- Los textos ya prometen un canal: el borrador de `01` cl. 20.6 habla de un botón «Denunciar» que no existe (el propio texto lo marca «hoy inexistente») y la versión provisoria remite a una casilla personal con plazo «razonable» (`provisional/01:179`; T-06-08). L-06-01, L-04-10.
- Falta aviso a quien comentó cuando se le retira algo: sin aviso y sin forma de responder, el retiro se vuelve arbitrario. Obligación específica: `a confirmar`.

**Decisión de diseño antes del modelo de datos** (D-C6, D-C4, D-C13)
- Tabla propia de denuncias: denunciante opcional (canal que funcione sin cuenta), motivo, comentario denunciado, estado, resolución, responsable, fechas.
- Plazo de respuesta y de acción, que se decide con la abogada y se escribe en los Términos (cl. 20.6) solo cuando la app lo cumpla.
- Avisos: al denunciante (recibido y resuelto), al autor (qué se retiró y por qué, con forma de reclamar), a la tienda. Cada mail nuevo se anota en el Registro de `agent-os/legal/06` (D-C13).
- Qué se conserva de lo retirado (prueba) y por cuánto (tema 7).

**Lo que repetiría la capa social actual**
- No hay botón ni categoría de denuncia: `features/global/constants/contact-categories.ts:1-9` tiene 7 categorías sin denuncia; el pie de la tienda solo trae el arrepentimiento y las condiciones de venta (`features/storefront/components/storefront-footer.tsx:125`); no hay nada en `app/[locale]/u` (A-06-14). L-06-01.
- El único canal es el formulario de contacto, que manda nombre, email y mensaje dentro de la URL del botón del mail de soporte y no pone máximo al mensaje (`features/global/components/email-templates/ContactNotificationEmail.tsx:20-27`; `features/landing/schemas/contact-form.schema.ts:10`). Si se reusa para denuncias, se repite. L-06-12.
- Lanzate no puede suspender nada desde la app: `Store.isEnabled` lo escribe el dueño (`features/stores/actions/update-store-general-settings.action.ts:30`) y el cierre de la tienda (`features/stores/data/delete-store.data.ts:44`); ninguna ruta lo hace por orden de Lanzate (A-06-14, corregido por la verificación). L-06-02.

**Pregunta para la abogada**
- ¿Qué procedimiento mínimo, plazo y registro corresponden para denuncias de contenido de usuarios? ¿Alcanza una casilla con plazo definido o hace falta botón y formulario? (06 §7 pregunta 1; parcial en 07 #20.)

## 4. Moderación (previa o posterior, quién, registro)

**Obligación o riesgo**
- El borrador de `01` cl. 20.1 dice que Lanzate «no revisa de manera previa» el contenido de las tiendas, y cl. 20.5 le da facultad de revisar y retirar ante un reclamo (T-06-06, T-06-07). Si los comentarios se moderan antes de publicarse, Lanzate pasa a controlar el contenido y eso cambia el discurso de responsabilidad del tema 6. Alcance: `a confirmar`.
- Si modera la tienda y no Lanzate, hay riesgo de que oculte solo lo negativo (reseñas falsas por omisión). Norma de transparencia de reseñas (Directiva UE 2019/2161): `a confirmar`.
- Hace falta un registro de qué se moderó, por quién y por qué, tanto para responder a un reclamo como para demostrar que se actuó.

**Decisión de diseño antes del modelo de datos** (D-C5, D-C4)
- Moderación previa o posterior, y de quién: Lanzate, la tienda, ambas. Si hay cola, quién la ve.
- Estados y transiciones permitidas por actor, con motivo, responsable y fecha obligatorios.
- Reglas objetivas de qué se oculta (contenido ilícito, datos personales de terceros, spam) escritas antes de construir, para que el registro tenga con qué compararse.

**Lo que repetiría la capa social actual**
- Las reseñas nacen `PENDING` (`prisma/schema.prisma:1409`), o sea moderación previa de hecho, **sin cola ni persona asignada** (A-06-04). Si se enciende la interfaz sin resolver esto, las reseñas quedan trabadas o hay que aprobarlas a mano en la base. L-06-03.
- Ninguna acción deja registro de quién cambió un estado (no hay escritor, A-06-04). L-06-02.

**Pregunta para la abogada**
- Si la tienda modera las reseñas de sus productos, ¿cambia la responsabilidad de Lanzate y de la tienda? (06 §7 pregunta 2.)

## 5. Menores

**Obligación o riesgo**
- La edad mínima es 18 (`features/legal/constants/age.constants.ts:2`) y Privacidad promete eliminar datos de un menor detectado (`02` §11, T-06-11). Regímenes de otros países: RGPD art. 8 (edad de consentimiento entre 13 y 16 según el Estado), COPPA (menores de 13), LGPD art. 14, Código Civil y Comercial arts. 25 y 26 (Argentina): todos `a confirmar`.
- La declaración de edad no se verifica y la cuenta se crea antes de la pantalla de edad (L-01-11, L-01-12).
- Un comentario de un menor, o un comentario que habla de un menor (foto, nombre), es un dato más sensible; norma: `a confirmar`.

**Decisión de diseño antes del modelo de datos** (D-C12, D-C7)
- Qué hacer con los comentarios de una cuenta que resulte ser de un menor (ocultar, borrar, avisar al adulto responsable) y cómo se detecta.
- Si se permite que un menor lea comentarios aunque no pueda escribir.
- Que el modelo permita ocultar en bloque todo lo de una cuenta sin borrar el resto de la cuenta.

**Lo que repetiría la capa social actual**
- La compuerta de edad no existe en `/u` (`app/[locale]/u/layout.tsx:32-69`), ni en los me gusta o seguir ni en `createReviewAction`; el perfil nace público (`prisma/schema.prisma:331-335`). L-06-06, L-01-06.
- Falta mencionar, como matiz de la verificación, que sí hay compuerta al traspasar la sesión a una tienda (`issue-store-session.service.ts:116-126`): sirve para el dominio de la tienda, no para el dominio raíz.

**Pregunta para la abogada**
- Los mismos puntos de la pregunta del tema 1: edad en la capa social y qué hacer con la cuenta de un menor. (06 §7 pregunta 4.)

## 6. Responsabilidad (autor, tienda, plataforma; qué decir en los Términos)

**Obligación o riesgo**
- La cl. 15.2 (c) y 15.5 de `01` limitan la responsabilidad de Lanzate por «contenido cargado por el Titular» y cl. 20.1 y 20.2 le atribuyen al Titular los textos de su tienda (T-06-05, T-06-06). **Ningún texto cubre el contenido de compradores** (L-06-09): no hay licencia sobre lo que escriben, reglas de uso para ellos, ni quién responde.
- Responsabilidad del proveedor frente al consumidor (Ley 24.240 art. 40) y frente a terceros por contenido ajeno: `a confirmar`.
- El interruptor de la pantalla promete «Mostrar comentarios» (T-06-12, T-06-13): un texto que anuncia una función inexistente es una promesa sin respaldo (L-06-10).

**Decisión de diseño antes del modelo de datos** (D-C17, D-C11)
- Qué licencia se pide al autor (alcance, plazo, que pueda revocarla al borrar) y dónde se acepta.
- Qué rol tiene la tienda frente a los comentarios de su producto (moderadora, solo lectora) y qué dice cada texto.
- Largo máximo, si hay adjuntos o enlaces y qué se hace con datos personales dentro del texto, porque eso define qué se puede prometer.
- Que ningún texto de los Términos o de Privacidad afirme algo del comentario hasta que la función exista (se redacta como futuro).

**Lo que repetiría la capa social actual**
- Reseñas sin ninguna cláusula: `02` §2 punto 3 solo las nombra como dato de la cuenta (T-06-09) y §3.1 ubica el perfil público solo bajo titulares (T-06-10). L-06-09.
- Título y cuerpo de la reseña son texto libre, sin máximo (`prisma/schema.prisma:1407-1408`). D-C11.

**Pregunta para la abogada**
- ¿Qué licencia, quién responde (autor, tienda, Lanzate) y qué dice la cl. 15.2 (c) para alcanzar el contenido de compradores? (06 §7 pregunta 2.)

## 7. Retención (baja de cuenta, historial, copias)

**Obligación o riesgo**
- Conservar datos personales más tiempo del necesario para su finalidad contradice la Ley 25.326 art. 4 (fragmento leído 2026-12-08; alcance a confirmar). Supresión a pedido: art. 16 (fragmento leído). Derecho al olvido en la UE y Brasil: RGPD art. 17 y LGPD art. 18, `a confirmar`.
- Los textos dicen que la baja anonimiza (T-01-17, T-01-18), pero `User` nunca se borra, solo se anonimiza (A-01-96), y la anonimización depende de un SQL manual cuyo estado en producción no es verificable (L-01-22).
- El texto del comentario puede contener datos personales (nombre propio, teléfono, otro comprador) y no se puede limpiar con anular campos del perfil.
- Copias de seguridad y registros de denuncia: plazo y alcance, `a confirmar`; no verificado qué copias hace el proveedor de base.

**Decisión de diseño antes del modelo de datos** (D-C2, D-C3, D-C10, D-C1, D-C8)
- Baja de cuenta: borrar el texto, conservarlo sin autor o conservarlo con autor, y qué pasa durante los 30 días de gracia (hoy el perfil sigue público).
- `onDelete` hacia `User`, `Product`, `Order` y `Store`: `Cascade`, `SetNull` o `Restrict`. Un producto con comentarios no debería poder borrarse en silencio; los me gusta lo resolvieron con `Restrict` y obligando a archivar.
- Autor: clave foránea o solo id, y si se guarda una copia del nombre. Tres patrones conviven hoy (H-C-21) y hay que elegir uno.
- Plazo y purga desde el día uno para comentarios borrados, ocultos y denunciados, versiones de edición y registros de denuncia; y si salen en copias.

**Lo que repetiría la capa social actual**
- `ProductReview` tiene `Cascade` hacia producto, pedido, ítem y usuario (`prisma/schema.prisma:1416-1419`); como `User` no se borra, los `Cascade` no actúan hoy y sí ante un borrado duro. Tras la baja, el título y el cuerpo siguen publicados con el autor ocultado y no hay pantalla para borrarlos (A-06-05, A-06-12). L-06-13.
- `LikeEvent` no tiene clave foránea a propósito (`schema.prisma:1810-1815`), sobrevive a todo con el `userId`, sin plazo ni purga ni lector (A-06-08; R-01-16). L-06-07.
- La baja solo apaga las tiendas (`features/profile/services/deletion.service.ts:82-93`): el perfil sigue público durante la gracia. L-06-13.

**Pregunta para la abogada**
- ¿Qué se debe hacer con las reseñas y me gusta de quien se da de baja (borrar, anonimizar, conservar por interés legítimo de la tienda y de otros consumidores), también durante la gracia? (06 §7 pregunta 5.) Y, para el historial por persona: ¿finalidad y plazo razonables o anonimizar al dar de baja? (06 §7 pregunta 7.)

## 8. Privacidad (visibilidad, perfil público, datos mostrados)

**Obligación o riesgo**
- Información y consentimiento al publicar: Ley 25.326 arts. 5 y 6 (fragmentos leídos 2026-12-08; alcance a confirmar). Hoy los interruptores no dicen lo que publican (L-06-04).
- Si «Mostrar comentarios» nace activo y el perfil nace público, los comentarios aparecerían ante cualquiera el día que existan, sin una decisión de la persona.
- Indexación en buscadores y vista previa en redes: un comentario con el nombre visible puede quedar fuera de control. Qué indexan hoy los buscadores de `/u`: no verificado.

**Decisión de diseño antes del modelo de datos** (D-C9, D-C11, D-C1)
- `showComments` debe nacer `false` o pedir elección explícita; el valor por defecto se decide una vez para toda la capa social junto con L-01-06.
- Qué ve un anónimo, un seguidor, el dueño y la tienda del producto; qué nombre se muestra (usuario, nombre visible, «anónimo»).
- Si el comentario aparece en el feed de actividad, en los metadatos de la página y en la lista de me gusta, y si se puede indexar.
- Qué datos viajan al navegador: lista explícita de campos, nunca la fila completa.

**Lo que repetiría la capa social actual**
- Los cinco interruptores nacen `true` (`prisma/schema.prisma:331-335`; migración `20260711000001_add_user_public_profile`). `showComments` nace `true` y hoy no controla nada (`schema.prisma:335`; `features/user-profile/constants/public-profile.constants.ts:29`). L-06-10, L-01-06.
- El interruptor y la pestaña «Comentarios» anuncian una función inexistente (`features/user-profile/components/profile-tabs.tsx:190-193`). L-06-10.
- La página de producto manda la fila completa de la reseña al navegador (`app/[locale]/s/[subdomain]/products/[slug]/page.tsx:165,221-226`, según A-06-05) y la acción pública de paginar no pone tope a `limit` (`features/products/actions/get-product-reviews.action.ts:35-44`). L-06-11.
- Perfil privado igual muestra avatar, banner, nombre y ubicación, y la bio y el avatar van a los metadatos; el feed incluye compras completadas con tienda y fecha (A-06-09, A-06-10). L-01-07, L-06-04, L-01-08 (compras de punto de venta atribuidas por email).

**Pregunta para la abogada**
- ¿Es válido que el perfil nazca público con compras completadas visibles, o se exige elección previa? ¿Qué deben decir los interruptores? (06 §7 pregunta 3; ya figura en el área 1.)

## 9. Elaboración de perfiles o «reputación»

**Obligación o riesgo**
- Una puntuación de personas calculada desde comentarios, reseñas o me gusta y visible para tiendas es elaboración de perfiles. Ley 25.326 art. 4 (finalidad, fragmento leído) y art. 6 (información, fragmento leído). RGPD arts. 21 y 22 (oposición, decisiones automatizadas): `a confirmar`.
- La reputación está anunciada (`agent-os/refactor-log.md:513` y cierre de `:329`; PS-05) y nadie la declara en los textos.
- Derecho a corregir un dato malo y a oponerse: hay que poder dárselo antes de construir (Ley 25.326 art. 16, fragmento leído).

**Decisión de diseño antes del modelo de datos** (D-C14, D-C16)
- Decidir **si** los comentarios alimentan alguna puntuación de personas. Si la respuesta es no, escribirlo y no guardar nada con ese fin.
- Si es sí: base, aviso, forma de oponerse y de corregir, quién lo ve y qué decisiones se toman con eso, antes del modelo.
- Separar los datos de calidad de contenido (utilidad de un comentario) de los de reputación de personas.

**Lo que repetiría la capa social actual**
- `LikeEvent` se guarda «para analítica y, más adelante, una reputación» (`prisma/schema.prisma:1810-1812`) sin lector, sin plazo y sin texto que lo declare (A-06-08, A-06-19). L-06-07, L-06-08.
- La reputación de compradores no existe en el código hoy (A-06-19, Grep `reputation|reputaci|ranking|recommend|recomend|trending`: ninguna coincidencia calcula algo sobre una persona). No hay brecha de código, hay una decisión pendiente. L-06-08.

**Pregunta para la abogada**
- Reputación de compradores visible para tiendas: ¿qué base, aviso, oposición y corrección hacen falta, y los me gusta pueden ser insumo? (06 §7 pregunta 6.)

## 10. Otros países

**Obligación o riesgo**
- El código no distingue el país de la persona: `User` no tiene país, la moneda por defecto es `ARS` (`prisma/schema.prisma:1175`) y los idiomas son `es` y `en` (`i18n/routing.ts:20`). Es un hallazgo en sí (sección 4 del informe 06): un comentario se publica para todo el mundo y no se sabe si el autor o el comentado es de la UE o Brasil.
- Aviso y acción en la UE (DSA arts. 11 a 17), supresión (RGPD art. 17, LGPD art. 18), menores (RGPD art. 8, COPPA, LGPD art. 14), reseñas de consumidores (Directiva UE 2019/2161), representante y punto de contacto (RGPD art. 27, DSA art. 11): todos `a confirmar`.
- Los comentarios están en el idioma del autor; el texto legal es único en español (L-04-16).

**Decisión de diseño antes del modelo de datos** (D-C15)
- Guardar el idioma del comentario (como la columna pendiente de textos legales) y evaluar si hace falta un dato de país o de región del autor para aplicar reglas distintas. No se elige cómo.
- Decidir si el producto se ofrece a personas de la UE: si no, escribirlo; si sí, sumar representante y punto de contacto.
- Que el canal de denuncia funcione en los dos idiomas de la interfaz.

**Lo que repetiría la capa social actual**
- Nada distingue país ni idioma de lo publicado (reseñas y perfiles), y la moneda y el idioma de los textos legales son fijos (sección 7 del consolidado, «Contenido de usuarios» y «Menores»). L-06-01, L-06-06, L-06-07, L-06-13.

**Pregunta para la abogada**
- Con usuarios de la UE y de otros países con perfiles públicos y reseñas, ¿hace falta representante, punto de contacto o mecanismos de aviso propios? (06 §7 pregunta 8.)

## 11. Decisiones para Arturo y Horacio

Cada una se toma **antes de escribir el modelo de datos**. La referencia es la sección 9.2 del informe 06.

1. Autor: clave foránea a `User` o solo un id, qué nombre se muestra y si se guarda copia (D-C1).
2. Qué pasa con el comentario cuando el autor se da de baja: borrar el texto, conservarlo sin autor o con autor (D-C2).
3. `onDelete` hacia `User`, `Product`, `Order` y `Store`, y si un producto con comentarios se archiva en vez de borrarse (D-C3).
4. Estados del comentario y quién los mueve (tienda, Lanzate, autor), con motivo, responsable y fecha obligatorios (D-C4).
5. Moderación previa o posterior, y de quién; si hay cola (D-C5).
6. Tabla de denuncias, canal sin cuenta, plazos y avisos al denunciante, al autor y a la tienda (D-C6).
7. Quién puede comentar: compra verificada o cualquier cuenta; si el dueño y empleados quedan excluidos; compuerta de edad y de términos en el servidor (D-C7).
8. Edición y borrado por la persona: ventana, marca «editado» y si se guarda historial de versiones y cuánto (D-C8).
9. Valor por defecto de `showComments` (`false` o elección explícita), qué ve cada tipo de visitante y si hay indexación o feed (D-C9; junto con L-01-06).
10. Retención de comentarios borrados, ocultos y denunciados, de versiones y de registros, y si salen en copias (D-C10).
11. Contenido del texto: largo máximo, adjuntos, enlaces, y qué hacer con datos personales dentro del texto (D-C11).
12. Qué hacer con los comentarios de una cuenta que resulte ser de un menor (D-C12).
13. Qué mails y notificaciones nuevas se envían (tienda, autor, denunciante) y su anotación en el Registro de `agent-os/legal/06` (D-C13).
14. Si los comentarios, reseñas o me gusta alimentan una reputación de personas; si la respuesta es no, quitar el comentario de `LikeEvent` que la anuncia (D-C14; L-06-08).
15. Idioma por comentario y si hace falta dato de país; si se ofrece a la UE (D-C15).
16. Límites contra abuso: unicidad por persona e ítem, frecuencia, protección contra bots en el formulario de denuncia (D-C16).
17. Qué licencia se pide y qué rol tiene la tienda frente a los comentarios, para pasarle a la abogada (D-C17).
18. Qué se hace con las reseñas ya existentes y con la interfaz de reseñas: no encenderla antes de resolver 1 a 17, y corregir primero el id de `createReviewAction` (L-06-03).
19. Ocultar el interruptor y la pestaña «Comentarios» hasta que existan (L-06-10; decisión 4 del consolidado).
20. Qué procedimiento escrito de retiro rige hasta que exista la herramienta (L-06-02).

## 12. Solo con abogada

1. Procedimiento mínimo, plazo y registro de aviso y retiro de contenido de usuarios, y si alcanza una casilla o se necesita botón y formulario (06 §7 pregunta 1; 07 #20).
2. Licencia sobre el contenido de compradores, quién responde (autor, tienda, Lanzate) y redacción de la cl. 15.2 (c) (06 §7 pregunta 2).
3. Si la tienda puede moderar, editar o borrar reseñas de sus productos y qué cambia en la responsabilidad (06 §7 pregunta 2).
4. Perfil público por defecto: consentimiento previo o valor por defecto, y qué deben decir los interruptores (06 §7 pregunta 3).
5. Menores en la capa social: adolescentes con autorización o 18 para todo, y qué hacer con la cuenta de un menor (06 §7 pregunta 4; 07 #14).
6. Baja de cuenta y contenido ya publicado, incluida la gracia de 30 días (06 §7 pregunta 5).
7. Reputación de compradores: base, aviso, oposición y corrección; uso de los me gusta como insumo (06 §7 pregunta 6).
8. Historial de me gusta por persona: finalidad y plazo, o anonimizar al dar de baja (06 §7 pregunta 7).
9. Usuarios de la UE y de otros países: representante, punto de contacto, mecanismos de aviso (06 §7 pregunta 8).
10. Régimen argentino de intermediarios: desde qué aviso responde Lanzate y qué efecto tiene moderar (relacionado con 1 y 3; normas del tema 3 todas `a confirmar`).
11. Aviso al autor cuando se le retira un comentario: si es obligatorio y qué debe decir (tema 3).
12. Conservación de lo retirado y de los registros de denuncia como prueba, y alcance de las copias de seguridad (tema 7).

## 13. Cruce con las brechas del área 6

| Tema | Brechas L-06-xx / L-01-xx |
|---|---|
| 1 Quién puede comentar | L-06-03, L-06-06, L-01-11, L-01-12 |
| 2 Edición y borrado | L-06-02, L-06-03, L-06-13, L-04-10 |
| 3 Denuncia y retiro | L-06-01, L-06-02, L-06-12, L-04-10 |
| 4 Moderación | L-06-02, L-06-03, L-06-09 |
| 5 Menores | L-06-06, L-01-06, L-01-11, L-01-12 |
| 6 Responsabilidad | L-06-09, L-06-10, L-06-03, L-06-14 (nota menor de material descargado) |
| 7 Retención | L-06-07, L-06-13, L-01-20, L-01-22, L-01-23 (retención de pedidos como contexto) |
| 8 Privacidad | L-06-04, L-06-05, L-06-10, L-06-11, L-01-06, L-01-07, L-01-08 |
| 9 Perfiles o reputación | L-06-07, L-06-08 |
| 10 Otros países | L-06-01, L-06-06, L-06-07, L-06-13, L-04-16 |

Brechas del área 6 sin tema propio: ninguna (L-06-14 solo toca el material del flyer, que no es un comentario; se deja en el tema 6 como referencia).

## 14. Comprobaciones hechas

Hechos sobre el código que volví a leer hoy (2026-12-12) al escribir este archivo:

| # | Hecho | Comprobación |
|---|---|---|
| 1 | `ProductReview` nace `PENDING`, tiene `Cascade` hacia producto, pedido, ítem y usuario, y es única por usuario e ítem | `prisma/schema.prisma:1409,1416-1419,1422` |
| 2 | `LikeEvent` no tiene clave foránea y su comentario cita la «reputación» | `prisma/schema.prisma:1810-1812,1816-1823` |
| 3 | `createReviewAction` pasa `authUser.id` y el servicio lo compara con `order.userId` | `features/products/actions/create-review.action.ts:46,50`; `features/products/services/create-review.service.ts:26`; el servicio no mira el estado del pedido (`:19-33` frente al comentario `:11`) |
| 4 | Los cinco interruptores del perfil nacen `true`, incluido `showComments` | `prisma/schema.prisma:331-335`; `features/user-profile/constants/public-profile.constants.ts:29` |
| 5 | Rechazar una solicitud de seguimiento borra la fila y la campana de solicitudes está oculta | `features/global/data/manage-follow-request.data.ts:24-26`; `features/user-profile/constants/edit-profile.constants.ts:4` |
| 6 | La baja solo apaga `storefrontEnabled` de las tiendas | `features/profile/services/deletion.service.ts:82-93` |
| 7 | El pie de la tienda trae solo el arrepentimiento y las condiciones de venta, y el contacto no tiene categoría de denuncia | `features/storefront/components/storefront-footer.tsx:125`; `features/global/constants/contact-categories.ts:1-9` |
| 8 | La edad se exige al traspasar sesión a una tienda | `features/auth/services/issue-store-session.service.ts:116-126` |

Comprobaciones de formato (Grep sobre este archivo, 2026-12-12): 0 guiones largos, 0 marcas de texto pendiente, 10 temas con sus 4 apartados cada uno (10 coincidencias por cada título de apartado).

No verificado: reseñas, perfiles o seguimientos reales en la base de producción; qué indexan los buscadores de `/u`; copias de seguridad del proveedor; si hay un procedimiento de retiro fuera del repo; normas de otros países (no se consultó la web en esta redacción).
