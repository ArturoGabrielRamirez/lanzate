# Etapas: auditoría legal completa de Lanzate

Plan aprobado: 2026-12-08 (con el contexto de la comisión de 2% a 1%, ver `spec.md` al final).

Leé `spec.md` de esta carpeta primero: tiene las reglas generales (sección 4), el formato del informe (sección 5), las preguntas y fuentes de cada área (sección 6), el reparto de subagentes (sección 7) y la verificación cruzada (sección 8). Este archivo solo ordena las etapas.

Trabajo **documental**: ninguna etapa toca código, base de datos ni `/es/legal`. Cada etapa se puede mergear por separado y deja el repo igual de sano (solo cambian documentos). Rutas relativas a la raíz del repo. En vez de «feature-tester», las comprobaciones de cada etapa las hace el coordinador con `Grep` y lectura (no hay tests de código), y la «prueba manual» es una revisión que hace Arturo leyendo el entregable.

Comprobación general de cada etapa (además de las suyas): `git status` muestra cambios **solo** en las rutas que la etapa nombra; ningún archivo de `agent-os/legal/01` a `05` ni de `agent-os/legal/provisional/` aparece modificado.

---

## Etapa 1: Preparación y línea base
Estado: hecha (2026-12-08; README con línea base v0.116.0 sobre `c9ce2b8bf`, acceso web verificado, mapa de 74 tablas y de 20 rutas y 7 crons; plantilla con los títulos de la sección 5)
**Depende de**: nada
**Quién la hace**: el coordinador (con un subagente para los mapas si hace falta).
**Objetivo**: fijar la versión auditada y dejar la plantilla, el índice y los mapas listos.
**Tamaño**: 1 a 2 sesiones (74 tablas, integraciones, crons y rutas de `app/api` con dueño).

**Tareas**
- [x] Anotar en `agent-os/audits/legal-2026-12/README.md` la versión (`package.json` de `dev`), el hash corto del commit de partida y la fecha. Esos datos no cambian durante la auditoría.
- [x] Dejar asentado en el README **si los agentes tienen acceso a la web** (probar abrir una fuente oficial, por ejemplo InfoLEG). Si no, toda norma queda `a confirmar` (spec regla 5) y se avisa a Arturo.
- [x] Crear `agent-os/audits/legal-2026-12/_plantilla-area.md` con la estructura exacta de la sección 5 del spec (11 títulos, leyenda, tablas vacías, definiciones de severidad y esfuerzo al pie).
- [x] Crear el índice en el README: una fila por informe (área, archivo, ola, estado, verificador) más la nota «no es asesoramiento legal» y la explicación de por qué no se usa tal cual `agent-os/audit-template.md` (D-2).
- [x] Armar la **lista de textos a cotejar** (en el README): cada documento de `agent-os/legal/01` a `05`, `provisional/01` a `03`, y las claves legales de `messages/es.json` y `messages/en.json` (`storefront.checkout.*`, cookies, registro, perfil público, Navi, WhatsApp), con una línea de qué área los cubre.
- [x] Armar el **mapa de tablas**: las 74 tablas de `prisma/schema.prisma` con una marca (datos de personas, dinero, contenido, otro) y el área dueña. Va en el README para que ninguna tabla quede sin dueño.
- [x] Armar el **mapa de integraciones, crons y rutas de `app/api`** en una sola tabla: proveedor o ruta, dónde se llama en el código (`Grep` de `lib/` y `features/*/services`; los 7 crons de `vercel.json`; cada carpeta de `app/api`), área dueña. Proveedores con nombre: Supabase (base, Auth, Storage y sus mails de `supabase/email-templates/`), Vercel (alojamiento, BotID), Resend, Mercado Pago, Google (Gemini por `@ai-sdk/google`, inicio de sesión), Meta (WhatsApp, Facebook), Open Food Facts y demás proveedores de códigos de barras, imágenes. Rutas sin dueño evidente ya asignadas: `app/api/auth/facebook` (área 7), `app/api/events/[id]/flyer` (área 6), `app/api/test-only/set-session` (área 7).
- [x] Anotar en el README el hecho de que `anonymize_pending_deletions()` es un job de `pg_cron` que se corre a mano (`supabase/migrations/add_deletion_cron.sql:88`) y que su estado en producción **no se verifica desde el repo**.

**Criterio de terminado**: el README existe; la versión y el commit están fijados; el acceso a la web está asentado; cada tabla, integración, cron y ruta de `app/api` tiene un área dueña (se verifica contando filas contra `Grep "^model " prisma/schema.prisma`, `ls app/api` y los crons de `vercel.json`); la plantilla tiene los 11 títulos de la sección 5.
**Comprobaciones de la etapa**: contar títulos de la plantilla; contar tablas del mapa contra el schema.
**Prueba manual (Arturo)**: leer el README y confirmar que la lista de textos y el mapa de tablas no omiten nada que él sepa que existe (por ejemplo, un proveedor que contrató y no figura).

---

## Etapas 2 a 5: Ola A (4 subagentes en paralelo)
Cada etapa es el informe de un área; se lanzan juntas, se revisan una por una y se mergean por separado o en un mismo PR, como prefiera Arturo. Todas las etapas de área usan el **formato del spec sección 5** y el **criterio común de la sección 6**.

### Etapa 2: Área 1, datos personales y privacidad (dos pasadas: 1a y 1b)
Estado: hecha (2026-12-12)
**Depende de**: Etapa 1
**Quién la hace**: un subagente (A1), en dos pasadas seguidas sobre el mismo archivo; el coordinador revisa 1a antes de lanzar 1b.
**Tamaño**: 1 a 2 sesiones por pasada (la más larga de la ola A).
**Objetivo**: saber qué datos de personas guarda la app, dónde, por cuánto, quién los ve y cómo se corrigen, exportan o eliminan, contra lo que dicen los textos.

**Tareas**
- [ ] **Pasada 1a** (preguntas 1, 2, 5, 7, 8, 10, 11 y 12 del spec): crear `agent-os/audits/legal-2026-12/01-datos-personales.md` con el inventario por tabla, IP y navegador, archivos, empleados, aceptación de términos, edad mínima, mails de autenticación y ubicación y teléfonos del perfil público.
- [ ] **Pasada 1b** (preguntas 3, 4, 6, 9 y 13): en el mismo archivo, baja y retención, terceros, derechos de las personas, AAIP y transferencias, comunicaciones comerciales y baja de mails.
- [ ] Inventario por tabla con datos personales (`User`, `UserDeletionLog`, `ActivityLog`, `Order`, `StoreEmployee`, `StoreInvitation`, `EmailChangeRequest`, `Notification`, `PublicRateLimit`, `AiConversation`, `WhatsappSession`, `ProductLike`, `StoreLike`, `LikeEvent`, `UserFollow`, `ProductReview`, `WithdrawalRequest`, `CashShift` y relacionadas, `StoreExpense`, el resto que el mapa de la etapa 1 marque): columna, finalidad, visibilidad, retención, `onDelete` hacia `User`, línea del schema. Incluir `User.birthDate` (`:307`) como dato personal, con `features/legal/utils/age.ts` y el test de edad de `accept-terms`.
- [ ] Recorrer la baja de cuenta de punta a punta en `features/profile/`, en los crons de `app/api/profile/*` y `app/api/billing/cancel-anonymized-subscriptions` y en `supabase/migrations/add_deletion_cron.sql` (`anonymize_pending_deletions()`, `:88`; bloqueo de 7 años `:147`; auditoría en el `INSERT INTO "user_deletion_logs"` de `:151`); listar qué queda sin anonimizar y por qué.
- [ ] Asentar que `cleanup_user_references` y `cleanup_expired_retention` **no existen** (solo plan pendiente: `agent-os/branch-plan.md:429`, `agent-os/audits/custom-payment-methods-and-customer-accounts.md:56`), con la búsqueda hecha en `supabase/`, `prisma/migrations/` y el código.
- [ ] Marcar **«activo en producción: no verificado, depende de la consola de Supabase»** (programación de producción comentada en `:168-176`, la de prueba activa en `:181-191`) y cotejar los 7 años de bloqueo con `02`, `provisional/02` y los demás textos.
- [ ] Revisar `supabase/email-templates/` (6 plantillas y su `README.md`): datos que llevan y quién los envía (Supabase Auth, no Resend).
- [ ] Inventario de IP y navegador (todos los campos y todos los lugares donde se escriben) y de archivos en almacenamiento (qué buckets, qué se sube).
- [ ] Tabla de terceros con nombre (Supabase, Vercel y BotID, Resend, los mails de Supabase Auth, Mercado Pago, Google por `@ai-sdk/google` y por el inicio de sesión, Meta, proveedores de códigos de barras e imágenes): qué dato exacto va a cada proveedor, con la llamada que lo envía.
- [ ] Cotejo con `00 §3 y §5`, `02` y `provisional/02`: toda diferencia es una fila de la matriz.
- [ ] Sección «Otros países» (RGPD y otras, transferencias, representante, derechos de personas de otros países), con la regla 5.

**Criterio de terminado**: criterio común del spec sección 6 y, además: cada tabla marcada «datos de personas» en el mapa de la etapa 1 para el área 1 figura en la sección 2 del informe; existe una tabla «retención por dato» con valor real o `no verificado`; el informe tiene las dos pasadas (1a y 1b) y el estado del cron de anonimización figura como `no verificado` si Arturo no lo confirmó.
**Tests de la etapa**: el coordinador cuenta las tablas del mapa contra las del informe; abre 5 `archivo:línea` al azar; ejecuta `Grep` de `ipAddress|userAgent|clientIpHash|ip_address` y comprueba que cada coincidencia del código está en el informe.
**Prueba manual (Arturo)**: leer el resumen ejecutivo y la sección 7 («Para la abogada») y decir si algún dato que sabe que se guarda falta; y mirar en la consola de Supabase (`cron.job`) si `anonymize-deletions` está programado en producción y si queda activo el de prueba, y pasárselo al coordinador para completar el «no verificado».

### Etapa 3: Área 2, cookies y almacenamiento del navegador
Estado: hecha (2026-12-12)
**Depende de**: Etapa 1
**Objetivo**: inventario real y completo de cookies y almacenamiento local, cotejado con la Política de Cookies y el banner.

**Tareas**
- [ ] Escribir `agent-os/audits/legal-2026-12/02-cookies-y-almacenamiento.md` respondiendo las 6 preguntas del área 2.
- [ ] Tabla de cookies: nombre, dominio, duración, atributos, finalidad, categoría del banner, evidencia (`features/auth/constants/store-session.constants.ts`, `proxy.ts`, `lib/supabase/*`, lo que aparezca con `Grep "cookies\(\)|document.cookie|set-cookie"`).
- [ ] Tabla de `localStorage` y `sessionStorage`: cada clave encontrada con `Grep` (unos 40 archivos lo mencionan; recontar con `Grep` en `app`, `features`, `lib`, `components` y `hooks`, sin tests: el último recuento dio 37), finalidad, duración, si es esencial.
- [ ] Revisar scripts y dependencias de terceros en layouts de `app/[locale]/` y `package.json` (solo lectura) y en el checkout con Mercado Pago.
- [ ] Verificar el comportamiento real del banner (`cookie-banner.tsx`, `cookie-consent.ts`): qué condiciona, qué pasa si se cierra sin elegir, cómo se retira el consentimiento; y dónde se monta (plataforma, tienda pública, dominio propio).
- [ ] Cotejar con `03`, `provisional/03` y `00 §6`.
- [ ] «Otros países»: consentimiento previo y categorías en la UE y otros (regla 5).

**Criterio de terminado**: criterio común y: toda clave de `localStorage` y `sessionStorage` del código aparece en la tabla (el coordinador compara contra su propio `Grep`), y toda cookie del texto legal está comprobada en el código o marcada «el texto la menciona y el código no la usa».
**Tests de la etapa**: contraste del `Grep` global de `localStorage|sessionStorage|document.cookie` contra la tabla; comprobar que `cookie-consent` y `cookie-preferences` figuran con su comportamiento real.
**Prueba manual (Arturo)**: abrir la tienda y la plataforma con las herramientas del navegador y comparar las cookies que ve con la tabla (anotar cualquiera que falte).

### Etapa 4: Área 5, pagos y facturación
Estado: hecha (2026-12-12)
**Depende de**: Etapa 1
**Objetivo**: cotejar qué dicen los textos sobre planes, comisión, reembolsos y comprobantes con lo que hacen Mercado Pago y el sistema.

**Tareas**
- [ ] Escribir `agent-os/audits/legal-2026-12/05-pagos-y-facturacion.md` respondiendo las 10 preguntas del área 5.
- [ ] Recorrer el ciclo de la suscripción: alta, cobro, falla, baja (confirmar que no hay botón de baja: `Grep` de `cancelMercadoPagoPreapproval` y de las acciones de `features/billing/actions`).
- [ ] Trazar la comisión: dónde se calcula, dónde se muestra, qué pasa en un reembolso total y parcial (`features/marketplace/`, `process-mp-refund.action.ts`, `create-order-refund.action.ts`).
- [ ] Inspeccionar `generate-invoice-pdf.service.ts` y `Invoice`: texto del PDF, datos, leyenda de carácter del comprobante.
- [ ] Listar qué datos de pagadores se guardan (`OrderPayment`, `OrderPaymentWebhookEvent`, `Payment`) y la retención.
- [ ] Retención contable de las facturas y comprobantes de Lanzate (`Invoice`, `Payment`): plazo, qué pasa con ellos al dar de baja al titular, cruce con el área 1.
- [ ] Cotejar con `01` cl. 5 y 6, `provisional/01`, `04`, `00 §4`.
- [ ] «Otros países»: monedas, impuestos sobre servicios digitales, facturación a exterior, medios de pago locales (regla 5).

**Criterio de terminado**: criterio común y: las afirmaciones de `00 §4` (flujos de dinero 1 a 5) están todas confirmadas, corregidas o `no verificado`; la comisión tiene un cálculo trazado con archivo:línea o una marca explicando por qué no.
**Tests de la etapa**: el coordinador repite el `Grep` de «cancelar suscripción» y de `INV-` y compara con el informe; abre las 5 afirmaciones más graves.
**Prueba manual (Arturo)**: mirar el PDF de un comprobante de prueba y confirmar que lo que el informe dice que aclara es lo que se ve.

### Etapa 5: Área 7, seguridad, sesiones y cuentas
Estado: hecha (2026-12-12)
**Depende de**: Etapa 1
**Objetivo**: separar lo que los textos prometen sobre seguridad de lo que existe, sin pruebas de intrusión.

**Tareas**
- [ ] Escribir `agent-os/audits/legal-2026-12/07-seguridad-sesiones-y-cuentas.md` respondiendo las 10 preguntas del área 7.
- [ ] Listar cada promesa de seguridad de `01`, `02`, `provisional/01` y `provisional/02` y cotejarla (cierre de sesiones al cambiar la contraseña, traspaso de sesión por tienda, avisos).
- [ ] Mapa de permisos de empleados sobre datos de compradores y clientes (`features/employees/`, `features/access/`) y estado actual de lo que dijeron `ui-permissions-global.md` y `sales-a6-buyer-data-exposure.md`.
- [ ] Revisar los límites contra abuso (`PublicRateLimit`, BotID en `instrumentation-client.ts`) y los buckets o URLs de archivos (`app/api/storefront/downloads`, `oauth-photo`).
- [ ] Buscar en el repo un plan de incidentes, `security.txt`, contacto de seguridad y política de copias (marcar `no verificado` lo que depende de la consola).
- [ ] Revisar las rutas `app/api/auth/facebook` y `app/api/test-only/set-session` (403 en producción, `route.ts:9-10`) y los mails de `supabase/email-templates/` como canal de avisos de seguridad.
- [ ] Listar las variables de entorno de `.env.example` que sostienen promesas (solo nombres). **Prohibido leer `.env`.**
- [ ] «Otros países»: obligaciones de aviso de incidentes (a confirmar).

**Criterio de terminado**: criterio común y: cada promesa de seguridad de los textos tiene una fila con estado; no hay ningún valor de secreto en el informe (`Grep` en el archivo por patrones de claves, `sk_`, `eyJ`, `APP_USR`).
**Tests de la etapa**: `Grep` de secretos sobre el informe; el coordinador abre las filas de permisos de empleados.
**Prueba manual (Arturo)**: confirmar con la consola de Vercel y de Supabase lo que quedó `no verificado` (copias, secretos cargados, buckets y **si el job `anonymize-deletions` de `pg_cron` está activo en producción**, y no solo el de prueba de `add_deletion_cron.sql:181-191`) y pasarlo al coordinador para completarlo.

### Etapa 6: Verificación cruzada de la ola A
Estado: hecha (2026-12-12, verificadas las áreas 1, 2, 5 y 7: aprobadas con correcciones)
**Depende de**: Etapas 2, 3, 4 y 5 (en el orden mínimo, de 2, 3 y 4)
**Objetivo**: comprobar una muestra de cada informe de la ola A contra el código antes de que la ola B se apoye en ellos.

**Tareas**
- [ ] Lanzar 4 verificadores en paralelo (V1, V2, V5, V7), cada uno con su informe y la muestra del spec sección 8 (100% de bloquea lanzar y bloquea cobrar, 25% del resto con mínimo de 12 filas y ampliación antes de decidir si queda menos, la mitad negativas, 100% de las normas «comprobadas»). En el orden mínimo esta etapa corre **parcial**: V1, V2 y V5; el área 7 queda sin verificar.
- [ ] Cada verificador escribe solamente `agent-os/audits/legal-2026-12/verificacion/01-datos-personales-verif.md`, `02-...`, `05-...`, `07-...`.
- [ ] Aplicar el procedimiento del spec sección 8 punto 4: correcciones por el autor, re-chequeo de las filas corregidas y, si se pasa el umbral, repetir el área.
- [ ] Actualizar `Estado` de cada informe a `verificado` y el campo «Verificado por».

**Criterio de terminado**: hay 4 informes de verificación (3 en el orden mínimo) con la tabla y la decisión; ningún informe de la ola A tiene filas `erróneas` sin corregir; los umbrales están asentados.
**Tests de la etapa**: el coordinador cuenta filas muestreadas contra el mínimo de 12; abre 3 verificaciones al azar y confirma que la evidencia del verificador es propia (no copia la del autor).
**Prueba manual (Arturo)**: leer el resumen de cada verificación y confirmar si acepta la decisión.

---

## Etapas 7 a 10: Ola B (4 subagentes en paralelo)
Reciben los informes ya verificados de la ola A como contexto (sin tratarlos como evidencia).

### Etapa 7: Área 3, compra en tienda (consumidor)
Estado: hecha (2026-12-12)
**Depende de**: Etapa 6
**Objetivo**: saber si el comprador recibe la información y los derechos que los textos le prometen.

**Tareas**
- [ ] Escribir `agent-os/audits/legal-2026-12/03-compra-en-tienda.md` respondiendo las 10 preguntas del área 3.
- [ ] Recorrer el flujo real del comprador: tienda, producto, carrito, checkout, confirmación, seguimiento, arrepentimiento (`features/storefront/`, `app/[locale]/s/[subdomain]/`, `features/withdrawal-requests/`).
- [ ] Comprobar el `fallbackContent` del diálogo de confirmación y la aceptación de condiciones; si se guarda la versión aceptada.
- [ ] Revisar el botón de arrepentimiento contra `05` y `agent-os/audits/withdrawal-button.md` (estado actual, no el planificado).
- [ ] Revisar todos los mails al comprador en `features/global/components/email-templates/` (contenido y datos).
- [ ] Marcar los cambios propuestos que caen en zona de Horacio (`features/storefront`, `app/[locale]/s/`).
- [ ] «Otros países»: consumidor extranjero, moneda, envíos, impuestos (regla 5).

**Criterio de terminado**: criterio común y: cada obligación de información previa listada en las preguntas tiene fila con estado; los mails están cada uno con sus datos.
**Tests de la etapa**: contraste de `Grep` de `SALES_TERMS`, `RETURNS_POLICY`, `arrepentimiento`, `withdrawal`; abrir las filas «bloquea lanzar».
**Prueba manual (Arturo)**: comprar en una tienda de prueba hasta la confirmación y ver si lo que el informe dice que aparece, aparece.

### Etapa 8: Área 4, titular de tienda frente a Lanzate (Términos)
Estado: hecha (2026-12-12)
**Depende de**: Etapa 6
**Objetivo**: cotejar lo que los Términos le prometen y le exigen al titular con lo que Lanzate hace y puede cumplir.

**Tareas**
- [ ] Escribir `agent-os/audits/legal-2026-12/04-terminos-titular-de-tienda.md` respondiendo las 10 preguntas del área 4.
- [ ] Extraer cada promesa y cada obligación de `01` y `provisional/01` y cotejarlas (planes, preaviso, baja, contenido, marcas, disponibilidad, soporte, tope, jurisdicción).
- [ ] Verificar la aceptación de versiones y el re-aceptado (`features/legal/services/accept-terms.service.ts`, `publish-legal-content.service.ts`).
- [ ] Revisar los pies de página de la landing y los datos del titular visibles.
- [ ] «Otros países»: titulares extranjeros, ley aplicable, jurisdicción, impuestos, representante (regla 5).

**Criterio de terminado**: criterio común y: cada cláusula numerada de `provisional/01` tiene una fila (cubierta, con brecha o neutra).
**Tests de la etapa**: contar cláusulas de `provisional/01` contra filas; abrir las filas «bloquea cobrar».
**Prueba manual (Arturo)**: revisar las brechas de planes y comisión contra lo que él sabe que se va a cobrar.

### Etapa 9: Área 6, contenido de usuarios y capa social
Estado: hecha (2026-12-12)
**Depende de**: Etapa 6
**Objetivo**: auditar la capa social que ya existe y reunir lo que hay que decidir antes de construir los comentarios.

**Tareas**
- [ ] Escribir `agent-os/audits/legal-2026-12/06-contenido-de-usuarios-y-capa-social.md` respondiendo las 9 preguntas del área 6.
- [ ] Leer `ProductLike`, `StoreLike`, `LikeEvent`, `UserFollow`, `ProductReview` (schema) y `features/likes`, `features/user-profile`, `app/[locale]/u/`: valores por defecto de privacidad, qué ve cada tipo de visitante, qué se puede ocultar.
- [ ] Documentar el `LikeEvent` (id de usuario sin clave foránea a propósito): qué dato personal queda tras la baja y por cuánto, remitiendo al área 1 para el análisis de datos.
- [ ] Buscar botón de denuncia, estados de moderación, contacto para retiro de contenido y edad mínima (con la búsqueda anotada); cruzar con el área 1 la edad (`User.birthDate`) y la ubicación y teléfonos del perfil público.
- [ ] Revisar `app/api/events/[id]/flyer/route.ts` (flyer de campañas) como contenido publicado por la tienda.
- [ ] Verificar si algo calcula perfiles, rankings o reputación hoy.
- [ ] Anotar en la sección 9 todo lo que sea para otra área.
- [ ] «Otros países» (derecho al olvido, contenido ilícito, menores; regla 5).

**Criterio de terminado**: criterio común y: `ProductReview`, `LikeEvent` y `UserFollow` tienen cada uno su fila de retención, visibilidad y baja de cuenta; el informe aclara que los comentarios no existen en el código (con la búsqueda).
**Tests de la etapa**: `Grep` de `report|denunci|moderat|block|bloque` en `features/likes`, `features/user-profile`, `app/[locale]/u/` comparado con las afirmaciones negativas; abrir las filas de privacidad por defecto.
**Prueba manual (Arturo)**: con una cuenta de prueba, ver el perfil público desde un navegador sin sesión y comparar lo que se ve con la tabla de visibilidad.

### Etapa 10: Área 8, asistente de IA y WhatsApp
Estado: hecha (2026-12-12)
**Depende de**: Etapa 6
**Objetivo**: saber qué datos van a los proveedores de IA y a WhatsApp, cuánto se guardan y qué se le avisa a la persona.

**Tareas**
- [ ] Escribir `agent-os/audits/legal-2026-12/08-ia-y-whatsapp.md` respondiendo las 8 preguntas del área 8.
- [ ] Trazar lo que se envía al proveedor de IA (Google Gemini, por `@ai-sdk/google`, `package.json:17`) desde `app/api/ai/chat` y `features/ai-assistant/services` (campos, fotos, contexto). Plan contratado y uso para entrenamiento: `no verificado`, a confirmar con el titular.
- [ ] Verificar qué purga `app/api/ai/evict` y la retención de `AiConversation`, `AiMessage` y de las fotos en almacenamiento.
- [ ] Trazar el bot de WhatsApp (`app/api/whatsapp/webhook`, `features/whatsapp-bot`): datos guardados, primer mensaje, corte del servicio.
- [ ] Anotar como `no verificado` lo que depende de la configuración del proveedor (plan, uso para entrenamiento) y pasarlo a la lista del titular; cotejar con las preguntas 50 y 51 de `07`.
- [ ] «Otros países» (transparencia de IA, datos de usuarios de la UE; regla 5).

**Criterio de terminado**: criterio común y: cada dato enviado a un proveedor figura con el archivo y la línea de la llamada; las promesas de `02` sobre IA y WhatsApp están cotejadas.
**Tests de la etapa**: `Grep` de los clientes de IA y de Meta en `lib/` y `features/`; comparar con la tabla de terceros del área 1.
**Prueba manual (Arturo)**: enviar un mensaje de prueba al bot y a Navi y ver qué aviso aparece; compararlo con el informe.

### Etapa 11: Verificación cruzada de la ola B
Estado: hecha (2026-12-12)
**Depende de**: Etapas 7, 8, 9 y 10
**Objetivo**: igual que la etapa 6, para las áreas 3, 4, 6 y 8.

**Tareas**
- [ ] Lanzar 4 verificadores (V3, V4, V6, V8) con la muestra del spec sección 8.
- [ ] Cada uno escribe solo su `verificacion/NN-...-verif.md`.
- [ ] Aplicar correcciones y umbrales; actualizar el estado de los informes a `verificado`.

**Criterio de terminado**: 4 informes de verificación; ninguna fila `errónea` sin corregir.
**Tests de la etapa**: igual a la etapa 6.
**Prueba manual (Arturo)**: igual a la etapa 6.

---

## Etapa 12: Consolidado
Estado: hecha (2026-12-12; falta segunda lectura del coordinador sobre L-09-01 a L-09-07)
**Depende de**: Etapas 6 y 11 (o de las áreas del orden mínimo, ver spec sección 12; en ese caso el consolidado corre parcial, solo con las áreas hechas)
**Objetivo**: una matriz única «texto dice / app hace / brecha» con severidad y esfuerzo, sin contradicciones entre áreas.

**Tareas**
- [ ] Repartir las secciones 9 («hallazgos para otra área») de los 8 informes: pasar cada ítem al área dueña **por el coordinador, con el mismo método (una segunda pasada corta del agente dueño si hace falta)**, nunca editando el informe ajeno sin pasar por su dueño.
- [ ] Escribir `agent-os/audits/legal-2026-12/00-consolidado.md`: resumen ejecutivo (cinco líneas), tabla global de brechas (ID, área, texto dice, app hace, brecha, severidad, esfuerzo, tipo, rama propuesta), conteo por severidad y por área, y la lista de lo `no verificado`.
- [ ] Fijar la severidad de cada brecha (regla del spec 5.1: ante la duda, la más grave) y rotularla como valoración de riesgo del proyecto.
- [ ] Controlar la coherencia: dos informes que dicen cosas incompatibles sobre la misma tabla o función se resuelven con `Grep` y se corrige el que esté mal.
- [ ] Comparar `git log` desde el commit fijado en la etapa 1 sobre las rutas auditadas y anotar «cambios posteriores» (qué entró a `dev` y a qué brechas afecta).
- [ ] Sección «Qué se puede cobrar o abrir hoy»: lista de condiciones para abrir al público y para cobrar, tomadas de las severidades.
- [ ] Sección «Otros países»: matriz transversal (qué cambia por país o región y qué brecha lo sostiene).
- [ ] Toda severidad elevada (`bloquea lanzar` o `bloquea cobrar`) que no haya pasado por una verificación de área se verifica con `Grep` y lectura **antes de cerrar** el consolidado.
- [ ] Si una severidad depende de una norma `a confirmar`, la fila dice «condicionada a confirmar la norma».
- [ ] Marcar en el consolidado las brechas que **tocan la tienda pública** (zona de Horacio) y las compartidas (migraciones, permisos, `.env`).

**Criterio de terminado**: toda fila de la sección 3 de cada informe de área tiene su fila en el consolidado (se verifica con conteo por ID); todas las brechas tienen severidad y esfuerzo; no hay dos filas que se contradigan; las referencias normativas del consolidado son las de los informes (ninguna nueva sin fuente).
**Tests de la etapa**: contar IDs `L-NN-xx` en los 8 informes contra el consolidado; `Grep` de «bloquea» y revisar que cada una tiene el arreglo propuesto; releer los 5 ítems más graves contra el código.
**Prueba manual (Arturo)**: leer la sección «Qué se puede cobrar o abrir hoy» y decir si coincide con su idea; ajustar severidades con él **solo si hay desacuerdo** (queda anotado quién cambió qué).

---

## Etapa 13: Propuesta de textos
Estado: hecha (2026-12-12; 6 textos y README; sin segunda lectura de un verificador, solo los chequeos de Grep y las 5 comprobaciones de cada redactor)
**Depende de**: Etapa 12
**Objetivo**: dejar textos provisorios mejorados, que digan solo lo que la app hace o se redacten como futuro.

**Tareas** (hasta 3 redactores en paralelo, cada uno un archivo)
- [ ] `agent-os/legal/propuesta-2026-12/README.md`: qué es, versión, leyenda, tabla «archivo, base, qué cambia», y cómo se pasa un texto aprobado a `provisional/` (en una rama aparte, publicación manual, re-aceptación; nada desde agentes).
- [ ] `01-terminos-y-condiciones.md`, `02-politica-de-privacidad.md` y `03-politica-de-cookies.md`: partir de la copia de `provisional/`, aplicar cada cambio del consolidado clasificado como «texto», con la tabla «Qué cambia respecto de provisional/» (ID de brecha).
- [ ] **Artículos y plazos de `provisional/`** (en `provisional/02`: Ley 25.326, Decreto 1558/2001, art. 12, art. 14 inc. 3, art. 328 del CCyC, 10 días corridos, 5 días hábiles): lo comprobado contra la fuente se deja con URL y fecha en la nota al pie; lo no comprobado pasa a la nota para el revisor y el cuerpo queda neutro. Cada movimiento es una fila de la tabla «Qué cambia respecto de provisional/».
- [ ] Los datos del titular (CUIT, domicilio, mail personal de `provisional/README.md`) se copian **solo** a `01` y `02` de la propuesta; el resto de los archivos y los informes dicen «datos del titular según `provisional/README.md`».
- [ ] `04-devoluciones-por-tienda.md` y `05-arrepentimiento.md`: partir de `04` y `05`, ajustados a lo que el área 3 comprobó que existe.
- [ ] `07-textos-sueltos.md`: avisos de edad mínima, WhatsApp (primer mensaje), IA, perfil público y me gusta, baja de suscripción, retiro de contenido, otros países.
- [ ] Cada texto con la leyenda de versión provisoria y fecha; referencias normativas solo en la nota para el revisor al pie y solo con fuente o `a confirmar` (spec sección 9).
- [ ] Cada cambio que depende de una función que **no existe** se redacta como futuro o neutro, con la marca de dependencia («depende de L-NN-xx»).

**Criterio de terminado**: 7 archivos más README; cada cambio tiene ID de brecha; `Grep` de `[COMPLETAR]` y de «a confirmar» en el cuerpo (no al pie) da cero; `git status` no muestra cambios en `01` a `05` ni en `provisional/`.
**Tests de la etapa**: para cada texto, tomar 5 afirmaciones de «lo que la app hace» y comprobarlas contra el informe de área verificado; `Grep` de guiones largos (debe dar cero).
**Prueba manual (Arturo)**: leer los textos de Términos y Privacidad como si fuera un titular y un comprador, y anotar lo que no se entiende.

---

## Etapa 14: Requisitos legales para el diseño de los comentarios
Estado: hecha (2026-12-12; falta la prueba manual de Arturo: pasarle el documento a Horacio)
**Depende de**: Etapa 12 (área 6 verificada)
**Objetivo**: lista de lo que hay que decidir y cumplir antes de construir los comentarios.

**Tareas**
- [ ] Escribir `agent-os/legal/propuesta-2026-12/06-requisitos-legales-para-comentarios.md` con una sección por tema: quién puede comentar (cuenta, compra, edad), edición y borrado (por la persona, por la tienda, por Lanzate), denuncia y retiro (canal, plazo, aviso a quien comentó), moderación (previa o posterior, quién, registro), menores, responsabilidad (autor, tienda, plataforma; qué decir en los Términos), retención (qué pasa al dar de baja, historial, copias), privacidad (visibilidad, perfil público, datos mostrados), elaboración de perfiles o «reputación», otros países.
- [ ] Para cada tema: qué obligación o riesgo hay (con fuente o `a confirmar`), qué decisión de diseño hay que tomar antes del modelo de datos, y la brecha de la capa social actual que se repetiría (`LikeEvent`, `ProductReview`).
- [ ] Cierre con una lista numerada de decisiones y una de «solo con abogada».
- [ ] Sin elegir tecnología ni diseñar la interfaz (D-9).

**Criterio de terminado**: los 8 temas de la requirement (quién puede comentar, edición y borrado, denuncia y retiro, moderación, menores, responsabilidad, retención) están, con las decisiones y las preguntas para la abogada; cada afirmación normativa tiene fuente o `a confirmar`.
**Tests de la etapa**: cruzar cada tema con las brechas del área 6 del consolidado; cero guiones largos.
**Prueba manual (Arturo)**: pasarle el documento a Horacio y confirmar que sirve para empezar a diseñar.

---

## Etapa 15: Registro de `06` y sección de cambios recomendados
Estado: hecha (2026-12-12; 7 filas nuevas y sección 16 con 98 recomendaciones (la 15 pasó a ser la de offline de dev); el número de PR de la fila de Facebook no se pudo confirmar y quedó como observación)
**Depende de**: Etapa 12 (la parte 1 no depende de la auditoría y puede hacerse antes)
**Objetivo**: dejar el Registro al día con lo ya hecho y llevar lo que la auditoría recomienda a una sección propia, sin mezclar historial con recomendaciones.

El Registro de `06` es historial de cambios **hechos**, como `agent-os/refactor-log.md` (D-14). Se hace en dos partes.

**Parte 1: registrar lo ya hecho desde v0.108.1**
- [ ] Revisar `git log --merges v0.108.1..HEAD` y `agent-os/refactor-log.md` y listar lo mergeado que toca lo legal (regla de `AGENTS.md`: datos personales, cookies, sesiones, mails, pagos, proveedores) y **no** está en el Registro. Hoy el Registro tiene 6 filas (store-session-handoff x2, password-change-sessions, order-confirmation-email, PR #568 y #570, PR #587 de Facebook); la edad mínima y la baja de `birth_date` ya están en `06 §12` (v0.110.0, PR #562; v0.110.2, PR #567).
- [ ] Agregar una fila por cada cambio faltante, con rama o PR. Candidato principal: lo **realmente nuevo** del PR #594 (`refactor/style-polish`, v0.116.0; verificado contra `git show v0.108.1:prisma/schema.prisma` y `refactor-log.md:329`): modelos `StoreLike` y `LikeEvent` (historial sin clave foránea al usuario) y `ProductLike.variantId` (migraciones `20261208120000_add_likes` y `20261208130000_likes_per_variant`), `features/likes`, el **feed público de actividad armado en el servidor con compras completadas** (`getPublicActivityService`; dato nuevo que ningún texto menciona), la privacidad de seguidores y de «Me gusta» decidida en el servidor y el recorte de los datos del usuario en la página pública (exposición de email y datos de baja, commit `173e54710`). Texto legal que toca: Privacidad (datos nuevos, feed público, retención de `LikeEvent`) y Términos (contenido de usuarios). **No** registrar como cambio desde v0.108.1: `UserFollow`, `ProductLike` y `app/[locale]/u/` ya existían en ese tag (3 archivos); `00` a `06` no los mencionan, y eso se anota como brecha para las áreas 1 y 6, no como fila del Registro.
- [ ] Evaluar y registrar solo si tocan lo legal estos candidatos (números confirmados con `git log --merges`): PR #560 (v0.109.1, banner de cookies y aviso del checkout, sin fila hoy), PR #563 (v0.110.1, ruta `/auth/confirm` del mail de restablecer contraseña), PR #590 a #592 (redireccionamientos de login) y PR #591 (menú de invitado de la tienda, v0.115.0).
- [ ] Confirmar en GitHub el número de PR de la fila de Facebook deshabilitado (`06:18` dice #587, pero #587 es `fix/login-redirect-param`). Si está mal, anotarlo como observación en la fila nueva o en el informe, **sin reescribir la fila existente**.
- [ ] Si una fila necesita explicación, sumar una sección numerada al final de `06` (siguiente número libre) y apuntarla desde la fila; estado «anotado».

**Parte 2: recomendaciones de la auditoría**
- [ ] Crear en `06` una sección nueva **«15. Cambios recomendados por la auditoría 2026-12»** (después de la 14), con tabla propia: una fila por cada brecha del consolidado de tipo «código» o «código + texto» (ID de brecha, qué se recomienda cambiar en la app, texto legal que toca, rama propuesta del `99-plan-de-ramas.md`, estado «recomendado»).
- [ ] Agregar **una sola fila** al Registro que apunta a la sección 15 («Auditoría legal 2026-12, recomendaciones: ver §15», estado «anotado»).
- [ ] Regla de uso, escrita al comienzo de la sección 15: **al mergear cada rama de arreglo, su fila pasa de la sección 15 al Registro** con rama o PR, como cualquier otro cambio hecho.
- [ ] No reescribir las 6 filas existentes ni las secciones 1 a 14. Debajo de «Relevado el 21/11/2026 sobre v0.108.1» agregar una línea «Registro ampliado el <fecha> con la auditoría legal de v0.116.0».

**Criterio de terminado**: lo mergeado desde v0.108.1 que toca lo legal está en el Registro con rama o PR (en particular lo nuevo del PR #594); cada brecha de tipo código del consolidado tiene fila en la sección 15 citando su ID; el Registro tiene la fila única que apunta a ella; las filas anteriores no cambiaron (`git diff` solo muestra líneas agregadas en `06`).
**Tests de la etapa**: `git diff --stat agent-os/legal/06...` solo con adiciones; contar filas de la sección 15 contra brechas de tipo código; confirmar con `git log` que cada fila de la parte 1 cita una rama o PR existente.
**Prueba manual (Arturo)**: revisar las filas de la parte 1 (que sean fieles a lo hecho) y las de la sección 15 (marcar las que no quiere anotar).

---

## Etapa 16: Actualización de `00` y `07`
Estado: hecha (2026-12-12; 39 preguntas nuevas, 59 a 97, ubicadas por tema en A a G, I y J)
**Depende de**: Etapas 12 y 14 (y 13 si hay preguntas nuevas que salgan de los textos)
**Objetivo**: llevar el inventario a v0.116.0 y dejar la lista corta para la abogada.

**Tareas**
- [ ] `agent-os/legal/00-insumos-para-la-abogada.md` (se edita **en el lugar**, D-11; `07:4` recomienda enviarlo junto con `01` a `05`, y el recuadro permite distinguir lo ya visto): agregar al comienzo un recuadro «Actualizado el <fecha> sobre v0.116.0» con la lista de qué se modificó. Actualizar §3 (inventario de datos: capa social, `LikeEvent`, perfil público, reseñas, cualquier tabla nueva del mapa), §5 (terceros según el área 1) y §6 (qué existe hoy, con cookies reales del área 2). **No** borrar el texto previo: reemplazar solo lo que cambió y dejar lo viejo entre una nota «antes decía» cuando sea relevante.
- [ ] `agent-os/legal/07-preguntas-para-la-abogada.md`: marcar con estado («sigue abierta», «resuelta por la auditoría con evidencia», «cambió el contexto») las **58 preguntas existentes (secciones A a H; hoy G es «Cookies y almacenamiento en el navegador» y H «Sobre las versiones provisorias»)**, sin renumerarlas ni reusar letras; agregar las preguntas nuevas de las secciones «Para la abogada» de los 8 informes y del documento de comentarios, **solo las que requieren criterio profesional**, **numeradas desde la 59**; una sección nueva **«I. Capa social y contenido de usuarios»** y otra **«J. Usuarios de otros países»** (con las preguntas de RGPD, transferencias, ley aplicable, consumidor extranjero, impuestos y representante). Actualizar la fecha de la cabecera.
- [ ] Indicar en 07, por cada pregunta nueva, el ID de brecha o el informe donde sale.
- [ ] Revisar que 07 sea una **lista corta**: si hay temas que se resuelven con decisión del titular o con la prueba del código, no entran.

**Criterio de terminado**: `00` tiene el recuadro de actualización y cubre toda tabla marcada «datos de personas» del mapa de la etapa 1; `07` tiene las 58 preguntas con estado, las secciones A a H intactas, y las nuevas numeradas desde la **59** en las secciones I y J, con origen.
**Tests de la etapa**: contar tablas del mapa contra el inventario de `00`; contar preguntas (58 con estado, nuevas desde la 59, sin números ni letras repetidos); `git diff` de `00` solo con el recuadro y bloques que cambiaron; cero guiones largos en lo agregado.
**Prueba manual (Arturo)**: leer 07 y decir cuántas preguntas se llevaría a la abogada y si falta alguna.

---

## Etapa 17: Plan de ramas y cierre
Estado: hecha (2026-12-12; controles finales limpios; falta el informe final y el push con OK de Arturo)
**Depende de**: Etapas 12 a 16
**Objetivo**: ordenar las correcciones en ramas aparte para aprobar, y cerrar la rama.

**Tareas**
- [ ] Escribir `agent-os/audits/legal-2026-12/99-plan-de-ramas.md`: una tabla con rama (nombre en inglés, descriptivo; sin `tanda-N`), qué brechas resuelve (IDs), tamaño (S, M, L), orden, dependencias entre ramas, zonas ajenas que toca (tienda pública, migraciones, permisos de empleados, `.env`) y si necesita decisión de Arturo, de Horacio o de la abogada.
- [ ] Orden sugerido: primero lo que «bloquea lanzar», después lo que «bloquea cobrar» (y fecha objetivo contra la hoja de ramas), después «corregir pronto» y «puede esperar». Agrupar por tema para que cada rama sea revisable.
- [ ] Una sección «Solo documentos» con lo que se resuelve publicando un texto o cargando un dato (no requiere rama de código).
- [ ] Actualizar `README.md` de la auditoría: estado cerrado de cada informe, enlace al consolidado y al plan.
- [ ] Control final: `git diff --stat` (y `git diff --name-only`) contra la rama base: solo aparecen rutas de `agent-os/audits/legal-2026-12/`, `agent-os/legal/propuesta-2026-12/`, `agent-os/legal/00`, `06`, `07` y esta carpeta de spec; **ni `01` a `05`, ni `provisional/`, ni código**. Más `git status --short` para confirmar que los dos PDF de `agent-os/legal/` siguen sin agregar.
- [ ] Control final de calidad: `Grep` de guiones largos y de «a confirmar» faltantes en los entregables; `Grep` de datos sensibles (patrones de claves) en toda la carpeta nueva.
- [ ] Anotar el resultado en el informe final al usuario, con las preguntas para él (si surgieron) y las condiciones para mergear.

**Criterio de terminado**: el plan existe con todas las brechas asignadas a una rama o a «solo documentos»; los controles dieron limpio.
**Tests de la etapa**: contar brechas del consolidado contra filas del plan; los dos controles de `git diff` y de `Grep`.
**Prueba manual (Arturo)**: aprobar, reordenar o descartar ramas; decidir cuál sigue.

---

## Estimación

**Unidad: 1 sesión = una ola de hasta 4 agentes en paralelo, más la revisión del coordinador** (aprox. medio día de trabajo efectivo; no incluye la lectura de Arturo ni la espera de aprobaciones). Una ola de 4 áreas en paralelo cuenta como las sesiones de su área más larga, no la suma.

| Etapa | Sesiones (mín. a máx.) | Cómo sale |
|---|---|---|
| 1 Preparación | 1 a 2 | la hace el coordinador solo (74 tablas, integraciones, crons y rutas) |
| 2 a 5 Ola A | 2 a 4 | el área 1 son dos pasadas en serie (1a y 1b), 1 a 2 sesiones cada una; las áreas 2, 5 y 7 corren en paralelo dentro de esas sesiones |
| 6 Verificación A | 1 | 4 en paralelo |
| 7 a 10 Ola B | 1 a 2 | la más larga de las áreas 3, 4, 6 y 8 |
| 11 Verificación B | 1 | 4 en paralelo |
| 12 Consolidado | 2 | |
| 13 Textos | 2 | hasta 3 en paralelo |
| 14 Requisitos de comentarios | 1 | |
| 15 Registro de 06 | 1 | |
| 16 `00` y `07` | 1 a 2 | |
| 17 Plan de ramas y cierre | 1 | |
| **Total** | **14 a 19 sesiones** | suma de las filas (mínimo 1+2+1+1+1+2+2+1+1+1+1 = 14; máximo 2+4+1+2+1+2+2+1+1+2+1 = 19); calendario aprox. 7 a 10 días de trabajo |

Supuestos:
- Cada área, salvo la 1 (ya partida en 1a y 1b), cabe en una sesión de un agente; si no, se hace la segunda pasada del spec sección 7.
- La verificación de normas requiere acceso a la web para abrir las fuentes oficiales; si no hay, todo lo normativo queda `a confirmar` (el resto del trabajo no cambia).
- Lo que depende de las consolas de Vercel y Supabase lo trae Arturo; queda `no verificado` hasta entonces.
- `dev` no cambia de forma importante durante la auditoría; si cambia, se absorbe en «cambios posteriores» (etapa 12).
- Sin plazo (requisitos §3): si hay que acortar, el orden mínimo está en el spec sección 12.

## Orden mínimo si no entra todo

Es el mismo que el de la sección 12 del spec (D-13):

1. Etapa 1 (preparación).
2. Etapas 1 a 4: etapa 2 (área 1, 1a y 1b), etapa 3 (área 2, cookies, barata) y etapa 4 (área 5). La etapa 5 (área 7) queda para después.
3. Etapa 6 **parcial** (depende solo de 2, 3 y 4): verificación de las áreas 1, 2 y 5.
4. Etapas 7 y 8 (áreas 3 y 4) con la etapa 11 **parcial** (solo esos dos). **Si hay presupuesto, también la etapa 10 (área 8, IA y WhatsApp) con su verificación.**
5. Etapa 12 **parcial**: consolidado con las áreas hechas y las brechas «bloquea lanzar» y «bloquea cobrar».
6. Etapa 15, parte 1 (registrar lo ya hecho, en particular lo nuevo del PR #594).
7. Etapa 16, solo `07` (lista corta para la abogada).

Quedan para después las áreas 6 y 7 (y la 8 si no hubo presupuesto), la propuesta de textos, los requisitos de comentarios, la parte 2 de la etapa 15, `00` y el plan de ramas completo.
