# Propuesta de cambios en la app para los documentos legales

> Documento interno técnico. No es un texto legal. Depende de las respuestas de la abogada a los puntos a validar de los documentos 01 a 05. Recordatorio de `AGENTS.md`: la tienda pública (`features/storefront`, `app/[locale]/s/`) no se toca sin acordarlo; varios de estos cambios caen ahí, así que conviene una rama propia acordada con el equipo.

Relevado el 21/11/2026 sobre v0.108.1.

## Registro de cambios de la app que tocan lo legal

Una fila por cambio, como el historial de `agent-os/refactor-log.md`. Estado: **anotado** (está acá, la abogada todavía no lo vio) o **enviado** (ya se lo pasamos en la lista de diferencias). Cuando conteste, la lista de diferencias sale de las filas en «anotado». Si el cambio necesita explicación, va en una sección numerada abajo y la fila apunta a ella.

| Fecha | Versión, rama o spec | Qué cambió en la app | Texto legal que toca | Estado |
|---|---|---|---|---|
| 29/11/2026 | `2026-11-26-store-session-handoff` | Cada tienda tiene su propia sesión (cookies por subdominio) y dos cookies técnicas nuevas (estado del inicio de sesión, 30 min; marca de cierre de sesión `lz-store-logout`, 7 días) | Cookies (doc. 03, sección 2.1) | anotado (§14.1) |
| 29/11/2026 | `2026-11-26-store-session-handoff` | Pantalla «Continuar como» al volver a una tienda tras cerrar sesión | Privacidad (informar, sin cambio de texto) | anotado (§14.2) |
| 28/11/2026 | `2026-11-28-password-change-sessions`, v0.112.1 | Cambiar o recuperar la contraseña cierra todas las otras sesiones de la cuenta | Privacidad (seguridad) y Términos (deber de proteger la contraseña) | anotado (§14.3) |
| 26/11/2026 | `order-confirmation-email` | Mail de confirmación de pedido al comprador, también invitado | Privacidad (finalidades y base legal de los mails transaccionales) | anotado (§14.4) |
| 25/11/2026 | PR #568 y #570 | Formulario y panel de solicitudes de arrepentimiento | Doc. 05 y sección 13 | anotado (§13, §14.5) |
| 02/12/2026 | PR #587 (sección 14) | Inicio de sesión con Facebook deshabilitado hasta verificar la empresa en Meta | Privacidad y Cookies (nombran a Facebook/Meta) | anotado (§14.6) |
| 12/12/2026 | `2026-12-08-first-time-guidance` / `feature/first-time-guidance` | Marcas de "ya vi esta guía" en `localStorage` (almacenamiento del navegador, por usuario, sin datos personales más que el id de cuenta en el nombre de la clave). Siguen el formato de la marca del recorrido que ya existía (`onboarding-tour-completed-<guía>-<id>`). Verificado en el código: al **eliminar la cuenta** se vacía todo `localStorage` (`clear-device-after-account-deletion.ts`), así que se borran; al **cerrar sesión** solo se borran las claves `pos:*` (`list-clear-targets.ts`), así que estas marcas quedan en el aparato, igual que la del recorrido de hoy | Cookies/almacenamiento (doc. 03) y Privacidad; ver §15, que ya describe el almacenamiento local | anotado (§15) |
| 27/12/2026 | `2026-12-12-restrict-unauthenticated-actions`, v0.119.1 a v0.119.4 (PR #601 a #606) | Seguridad y acceso a datos: Navi, tiendas y cuota solo con sesión y solo conversaciones propias; mail de soporte solo para agentes de Lanzate; comprobantes de suscripción solo para su dueño; analítica con permiso `can_view_reports`; historial y estado de suscripción solo propios; `oauth-photo` pide sesión, tope de 2 MiB, hasta 3 redirecciones validadas y solo imágenes; se quita `logPlanChangeAction` | Privacidad (02, seguridad y control de acceso; sin cambio de texto) | anotado |
| 23/11/2026 | PR #560, v0.109.1 | El banner de cookies guarda la elección y el aviso del checkout deja de prometer una política inexistente | Cookies (doc. 03) y Privacidad (aviso en el checkout; ver auditoría L-01-10, L-02-01) | anotado |
| 23/11/2026 | PR #563, v0.110.1 | El mail de restablecer contraseña enlaza a la ruta `/auth/confirm` y se verifica en el servidor | Privacidad (mails transaccionales y seguridad) | anotado |
| 07/12/2026 | PR #590 y #592, v0.115.0 y v0.115.1 | Redirecciones de login: un host de tienda ya no sirve otra tienda y el login conserva el destino al cancelar con Google; cookie técnica de salto `lz-auth-redirect-hop` (30 s) | Cookies (doc. 03: cookie no listada, ver auditoría L-02-03) | anotado |
| 07/12/2026 | PR #591, v0.115.0 | La tienda pública muestra a quien no inició sesión un menú «Iniciar sesión» | Privacidad (informar, sin cambio de texto) | anotado |
| 08/12/2026 | PR #594, v0.116.0 | Perfil público `/u/[username]` con actividad social (compras completadas y seguimientos), me gusta por variante (tabla `LikeEvent`, sin plazo ni lector) y datos recortados al navegador | Privacidad (sección nueva de perfil público y me gusta) y Términos (contenido de usuarios); ver auditoría L-01-06, L-06-04, L-06-07 | anotado |
| 12/12/2026 | PR #595, v0.117.0 | Offline y PWA: service worker, catálogo y cola de ventas guardados en el aparato, cierre de sesión local | Cookies (almacenamiento en el aparato) y Privacidad (datos en el aparato); ver auditoría informe 09, L-09-01 a L-09-07 | anotado |
| 12/12/2026 | Auditoría legal 2026-12, recomendaciones | 98 brechas de código o de código y texto recomendadas, agrupadas en ramas tentativas; ninguna implementada | Todos los textos (ver §16) | anotado (§16) |
| 12/12/2026 | `feature/commission-1-percent` | La comisión del plan FREE baja de 2% a 1% (constante, tarjeta de Mercado Pago y POS); PRO y ENTERPRISE siguen en 0%. Los enlaces de pago ya creados conservan el monto de comisión con que se generaron hasta que vencen | Términos (cl. 6.2 y 7.4: no escriben el porcentaje, sin cambio de texto); «Mi plan» y página de planes cuando existan (ver §16, L-05-08) | anotado |

Observación (auditoría legal 2026-12, 12/12/2026): la fila de Facebook cita el PR #587, pero #587 es `fix/login-redirect-param`; no se pudo confirmar en el repositorio cuál es el PR correcto. Confirmarlo en GitHub. La fila existente no se reescribe. Las seis filas de arriba se agregaron el 12/12/2026 desde `git log --merges v0.108.1..origin/dev`; el PR #594 también recortó la fila de `User` que viajaba al navegador en el perfil público (commit `173e54710`), pero las páginas de empleados e invitaciones siguen enviando la fila completa (L-01-04).

## 1. Nuevo tipo de documento por tienda: política de devoluciones (y arrepentimiento)

Hoy cada tienda tiene un único documento, `SALES_TERMS` ("Condiciones de venta").

1. `prisma/schema.prisma`: sumar `RETURNS_POLICY` al enum `StoreLegalDocType` (hoy solo `SALES_TERMS`). La tabla `store_legal_contents` ya es única por `[storeId, docType]`, no hace falta tabla nueva. Migración con `prisma migrate` en la base de prueba, nunca `migrate dev/reset` sobre la compartida.
2. `features/stores/schemas/store-legal-content.schema.ts`: agregar `docType` al esquema (hoy solo `storeId` y `content`).
3. `features/stores/actions/update-store-legal-content.action.ts`: recibir `docType` en lugar de fijar `StoreLegalDocType.SALES_TERMS` (línea 65).
4. `features/stores/actions/get-store-legal-content.action.ts` y `features/stores/data/get-store-legal-content.data.ts`: ya reciben `docType`; revisar.
5. `features/stores/components/settings/legal/store-legal-edit-form.tsx` y `app/[locale]/(private)/stores/[subdomain]/settings/legal/page.tsx`: selector de documento (Condiciones de venta / Devoluciones y cambios) y botón "Usar plantilla" que precarga la Parte B del documento 04 con los campos entre corchetes.
6. La plantilla: nuevo archivo de constantes, por ejemplo `features/stores/constants/store-legal-templates.ts`, con el texto aprobado por la abogada (en `messages/` si se traduce).
7. `features/stores/types/store-legal-content.types.ts`: props del formulario con `docType`.

## 2. Mostrar la política de devoluciones al comprador

1. `features/storefront/components/storefront-footer.tsx`: hoy pide solo `SALES_TERMS` y muestra un `LegalContentDialog`. Pedir también `RETURNS_POLICY` y mostrar un segundo enlace "Devoluciones y cambios".
2. `app/[locale]/s/[subdomain]/checkout/page.tsx` y `features/storefront/components/checkout-form.tsx`: el diálogo de confirmación muestra las condiciones de venta. Sumar un enlace a la política de devoluciones (no hace falta mostrarla completa) y al botón de arrepentimiento.
3. `messages/es.json` (`storefront.checkout.confirmationDialog.fallbackContent`): el texto actual dice "aceptás ... la política de devoluciones vigente" aunque la tienda no tenga ninguna publicada. Cambiarlo para que no mencione una política inexistente, o mostrar la de la plantilla por defecto si la abogada lo aprueba.
4. Hoy el footer solo se muestra si el tema tiene `showFooter`. Los enlaces legales (y el de arrepentimiento) deberían verse aunque el footer esté apagado: moverlos a una franja mínima siempre visible en `features/storefront/components/storefront-layout.tsx`.

## 3. Botón y página de arrepentimiento

Propuesta funcional en el documento 05, Parte C. Cambios técnicos:

1. `prisma/schema.prisma`: modelo nuevo `WithdrawalRequest` (tienda, pedido opcional, nombre, email, teléfono, mensaje, código único, estado, fechas de respuesta y resolución, hash de IP). Sumar `WITHDRAWAL_REQUESTED` a `NotificationType`.
2. Ruta pública nueva: `app/[locale]/s/[subdomain]/arrepentimiento/page.tsx` (y su equivalente en dominio propio; revisar cómo resuelve hoy `checkout`).
3. Acción pública sin sesión con BotID y límite por IP, como `features/storefront/orders/actions/create-guest-storefront-order.action.ts`. Sumar la ruta a `instrumentation-client.ts` (lista `protect` de BotID) y usar `PublicRateLimit`.
4. Enlace visible desde la primera pantalla en `features/storefront/components/storefront-header.tsx`.
5. Enlace con el pedido precargado en la página de seguimiento: `features/storefront/components/order-tracking-client.tsx` y `app/[locale]/s/[subdomain]/orders/[orderId]`.
6. Mails nuevos en `features/global/components/email-templates/`: código de solicitud al comprador y aviso a la tienda. **Hoy no existe un mail de confirmación de pedido al comprador** (solo de descarga digital y de reserva vencida); si se agrega, debe llevar el enlace de arrepentimiento.
7. Panel de la tienda: lista de solicitudes con estado, enlazada al detalle del pedido para usar las funciones existentes de cancelar y reembolsar (`features/sales/actions/cancel-order.action.ts`, `features/sales/actions/create-order-refund.action.ts`, `features/marketplace/actions/process-mp-refund.action.ts`).
8. Un permiso para gestionarlas (probablemente reusar `can_process_refunds`).

## 4. Baja de la suscripción de Lanzate (si la abogada confirma que aplica)

1. Hoy no hay botón para cancelar el plan pago: `features/billing/utils/cancelMercadoPagoPreapproval.ts` existe pero solo lo usa `features/billing/services/cancel-anonymized-subscriptions.service.ts`.
2. Nueva acción `features/billing/actions/cancel-subscription.action.ts` que use esa utilidad, y botón "Cancelar suscripción" visible en `features/billing/components/subscription-status-card.tsx`, sin pasos extra, con código de confirmación por mail.
3. Enlace "Botón de baja" y "Botón de arrepentimiento" de Lanzate en los pies de la landing.

## 5. Links legales en pies de página

1. `features/layout/components/landing-footer.tsx` y `features/landing/components/industrial/landing-footer.tsx`: ya enlazan Términos, Privacidad y Cookies. Sumar "Devoluciones" (marco de la Parte A del documento 04), "Preferencias de cookies" (reabre el banner) y, si aplica, botones de baja y arrepentimiento de Lanzate.
2. `features/layout/constants/routes.ts`: constantes de las nuevas rutas.
3. Datos del titular de Lanzate (razón social, CUIT, domicilio, contacto) en el pie de la landing.

## 6. Banner de cookies

Archivo: `features/global/components/cookie-banner/cookie-banner.tsx`, textos en `messages/es.json` (clave `cookie`) y los demás idiomas.

1. **Texto:** hoy dice "Usamos cookies propias y de terceros para mejorar tu experiencia y analizar el tráfico de nuestro sitio". No hay analítica. Propuesta: "Usamos cookies y almacenamiento local necesarios para que el sitio funcione (sesión, seguridad, idioma y carrito) y para recordar algunas preferencias. Hoy no usamos cookies de analítica ni de publicidad."
2. **Categorías analíticas y marketing:** ocultarlas mientras no haya nada que activar, o dejarlas con la aclaración "No usamos esta categoría por ahora".
3. **"Aceptar todo" no guarda preferencias:** `closeWithExit('true')` solo guarda `cookie-consent`, no `cookie-preferences`. Guardar todas en `true` al aceptar todo.
4. **Cerrar con la X** no guarda nada y el banner vuelve en la próxima visita. Definir si cerrar equivale a "solo necesarias".
5. **Las preferencias no se leen en ningún lado:** hacer un helper (por ejemplo `features/global/utils/cookie-consent.ts`) que el resto del código consulte antes de cargar cualquier script de analítica o marketing en el futuro.
6. **Reabrir el banner** desde un enlace "Preferencias de cookies".
7. **Tienda pública:** hoy el banner aparece en `features/layout/components/public-shell.tsx` y `app/[locale]/u/layout.tsx`, no en las tiendas. Decidir con la abogada si se agrega en `features/storefront/components/storefront-layout.tsx`.
8. La leyenda de la AAIP (documento 02, cláusula 8.5) en el formulario de registro y en el checkout, si la abogada lo indica.

## 7. Reaceptación de términos al publicar una nueva versión

Lo que existe:

- `features/legal/services/publish-legal-content.service.ts` sube la versión en cada publicación.
- `features/layout/components/private-shell.tsx` (línea 87) y `app/[locale]/(public)/invite/[token]/page.tsx` (línea 110) mandan a `/accept-terms` si `termsAcceptedVersion` es menor que la versión publicada de `TERMS`.
- `app/auth/callback/route.ts` exige aceptar en el primer ingreso.
- El editor está en `app/[locale]/(private)/legal/page.tsx` (solo para el equipo de Lanzate).

Cambios propuestos:

1. **Elegir si la nueva versión exige reaceptación.** Hoy cualquier corrección menor de Términos obliga a todos a reaceptar. Sumar una opción "Cambio menor (no requiere reaceptación)" en `features/legal/components/legal-edit-form.tsx` y un campo en `LegalContent` (por ejemplo `requiresReacceptance` o una versión mínima aceptable).
2. **Fecha de vigencia futura:** para cumplir el preaviso de cambios (documento 01, cláusula 7.2), poder publicar con `effectiveAt` futura: la versión nueva se muestra como "próxima versión" y la reaceptación se exige desde esa fecha.
3. **Aviso por mail** a todos los titulares al publicar cambios de Términos o Privacidad (plantilla nueva en `features/global/components/email-templates/`).
4. **Historial:** hoy `legal_contents` guarda solo la última versión (único por `docType`). Guardar cada versión publicada (tabla `legal_content_versions`) para poder probar qué texto aceptó cada usuario y cuándo. Lo mismo para `store_legal_contents`: el comprador acepta las condiciones de la tienda en el checkout, pero el pedido no guarda qué versión aceptó. Sumar la versión aceptada al pedido (por ejemplo en `Order.metadata` o un campo propio).
5. **Fecha de aceptación:** `User` guarda `termsAcceptedVersion` pero no la fecha. Sumar `termsAcceptedAt`.
6. **Privacidad y Cookies:** hoy publicar una versión nueva no avisa a nadie. Con el punto 3 alcanzaría.
7. Nuevo `LegalDocType` `RETURNS` para la Parte A del documento 04, con su página pública en `app/[locale]/(public)/`.

## 8. Datos que faltan para cumplir los documentos

1. **Identificación de la tienda:** el modelo `Store` no tiene razón social, CUIT ni domicilio legal. Si la abogada lo confirma, sumarlos a la configuración de la tienda y mostrarlos en el pie y en el checkout.
2. **Retención de pedidos:** definir anonimización de nombre, email y teléfono del comprador en pedidos viejos (hoy nunca se borran). Encaja con la rama pendiente `feature/gdpr-anonymization` de `agent-os/branch-plan.md`.
3. **IP en claro:** `User.signupIpAddress`, `User.deletionIpAddress`, `ActivityLog.ipAddress` y `UserDeletionLog.ipAddress` guardan la IP completa. Evaluar guardarla como hash, como ya hace `Order.clientIpHash`, o fijar un plazo de borrado.
4. **Conversaciones de Navi y WhatsApp:** fijar plazo de borrado (`AiConversation`, `WhatsappSession`) y un aviso de privacidad en el primer mensaje del bot de WhatsApp.
5. **Facturación de Lanzate:** los comprobantes `INV-` (`features/billing/constants/invoice.constants.ts`) no tienen CAE. Definir con el contador.

## 9. Orden sugerido

1. Banner de cookies (texto y "Aceptar todo"), porque hoy promete algo que no pasa.
2. Cargar los textos aprobados de Términos, Privacidad y Cookies con el editor existente.
3. Baja de suscripción (si aplica).
4. Tipo de documento de devoluciones por tienda con plantilla.
5. Botón y página de arrepentimiento.
6. Historial de versiones, vigencia futura y aviso por mail.

## 10. Condiciones de las tiendas: mínimos, denuncia y registro (cláusula 20 de los Términos)

1. **Mínimos no editables:** el arrepentimiento y el marco de devoluciones se muestran en la tienda pública y en el checkout desde componentes propios de la Plataforma, fuera del documento `SALES_TERMS` de la tienda. Ningún ajuste de la tienda puede ocultarlos.
2. **Botón "Denunciar":** en el pie de la tienda pública (`features/storefront/components/storefront-footer.tsx`). Formulario simple (motivo, descripción, email opcional) que guarda la denuncia y avisa al equipo; definir quién la recibe y el plazo de respuesta.
3. **Aviso y baja de contenido:** acción interna para deshabilitar el `StoreLegalContent` de una tienda y reemplazarlo por el texto base, con aviso por email al dueño.
4. **Registro de aceptación:** guardar en el pedido la versión de las condiciones de la tienda aceptada (ver punto 4 de la sección 7) y versionar `store_legal_contents` para que una versión aceptada no cambie.
5. **Plantilla base revisada:** ofrecer al crear la tienda el texto base de condiciones de venta y devoluciones, ya revisado por la abogada, para evitar que cada tienda escriba desde cero.

## 11. Página pública de planes (hallazgo del 23/11/2026)

Los Términos remiten a "la página de planes" para precios y comisión, pero **no existe una página pública de planes**: los planes y la comisión solo se ven logueado, en `/profile/billing/my-plan`, y la landing no tiene sección de precios (verificado: `app/[locale]/(public)` no tiene ruta de planes y `features/landing` no menciona precios).

Qué hacer antes del lanzamiento oficial:
1. Una ruta pública (por ejemplo `/plans`) o una sección en la landing con los planes, sus límites y la comisión del plan gratuito, leyendo de las mismas constantes que usa la app (`MARKETPLACE_COMMISSION_BY_PLAN` en `features/marketplace/constants/commission.constants.ts`) para que un cambio de comisión se refleje solo.
2. Enlazarla desde el pie de página y desde los Términos (cláusulas 4.1 y 5.2), y volver a publicar los Términos con la URL.
3. Mientras no exista, los Términos provisorios remiten a la sección "Mi plan" dentro de la Plataforma.

## 12. Hallazgos de cobertura y edad mínima (23/11/2026)

Revisión de qué cubren los textos frente a lo que hace la app. Se cubrió con líneas nuevas (cláusulas 3.1 bis, 11.3 y 11.4 de los Términos) y con preguntas 6 a 10 del documento 00. Faltan por revisar, porque no se contrastaron con el código:
1. Registros de errores y de rendimiento del alojamiento (qué datos personales podrían contener).
2. Descargas de productos digitales: dónde se guardan los archivos y por cuánto tiempo.
3. Proveedores y pedidos a proveedores: datos de contactos de terceros que carga el titular.
4. Cualquier servicio externo agregado después de este relevamiento (revisar `package.json` y variables de entorno antes de publicar).

**Edad mínima (mayores de 18):**
- Hoy los Términos (3.1) y la Privacidad (11) lo dicen, pero **el registro no lo pregunta ni deja constancia**: no hay casilla ni dato de edad.
- **Decisión del titular (23/11/2026): se pide la fecha de nacimiento**, la app calcula la edad y bloquea a menores sin guardar nada; además una casilla obligatoria ("Soy mayor de 18 años y acepto los Términos y la Política de Privacidad"). Se guarda la fecha de nacimiento y la fecha y versión de aceptación. Implementado en `feature/terms-acceptance-age-check` (`/accept-terms`). La Privacidad declara la fecha y su finalidad (3.1). La anonimización de `birth_date` al dar de baja la cuenta se hace en la función de base de datos `anonymize_pending_deletions` (`supabase/migrations/add_deletion_cron.sql`), rama `fix/anonymize-birth-date`; hay que reemplazar la función en la base (SQL Editor) después de mergear.
- Tener la regla en los Términos no reemplaza la casilla: la casilla es la prueba de que la persona lo declaró. Se hace en la misma rama que el registro de aceptación.
- Para compradores sin cuenta en la tienda pública no se pregunta: la relación es con la tienda y no se piden datos de edad.

## 13. Arrepentimiento: lo implementado y los avisos al comprador (25/11/2026)

Especificación y tareas en `agent-os/specs/withdrawal-button.md` y `withdrawal-button-tasks.md`.

**Etapa 1 (rama `feature/withdrawal-request-form`):** tabla `withdrawal_requests`, página pública `/s/{tienda}/withdrawal` sin cuenta, código `ARR-XXXXXXXX` en pantalla y por mail, límites contra abuso, búsqueda del pedido por email (solo pedidos online de los últimos 30 días, se vincula si hay uno solo), enlace en el pie de la tienda (con una franja mínima cuando el pie está apagado, para que el enlace no desaparezca).

**Decisiones:**
1. El enlace queda solo en el pie (decisión del titular del 25/11/2026: en el encabezado molestaba y no todos necesitan devolver siempre), no en "Mis pedidos", que exige cuenta. **Riesgo a validar con la abogada (pregunta 5):** la Disposición 954/2025 lo pide visible y destacado desde el primer ingreso; un enlace en el pie podría no alcanzar. El nombre del enlace se mantiene como "Botón de arrepentimiento", que es la denominación de la norma. "Mis pedidos" suma un botón por tarjeta (etapa 3), solo si la compra puede devolverse, y muestra el estado y el código si ya se pidió.
2. La solicitud se acepta siempre. Las que tienen compra encontrada avisan a la tienda; las demás van a "Sin pedido asociado", sin aviso. El comprador ve el mismo mensaje en ambos casos para no revelar quién compró.
3. Si la persona está logueada y el pedido es suyo, la solicitud queda verificada aunque el email sea distinto.
4. Los gastos de devolución son de la tienda (art. 34, Ley 24.240); cada tienda debe poder cargar sus instrucciones de devolución (pendiente, es el documento de devoluciones por tienda del punto 1 de este documento).

**Aviso "quién responde" (ya en la página de arrepentimiento):** la venta es entre el comprador y la tienda; Lanzate provee la herramienta y no vende, no entrega ni reintegra; si la tienda no responde, escribir a soporte, y se mencionan los organismos de defensa del consumidor. No promete que Lanzate quede afuera de toda responsabilidad (una cláusula así puede ser abusiva con consumidores); el alcance real es la pregunta 4 del documento 00. **Falta** el mismo aviso en el checkout y en el pie de la tienda (con los enlaces legales de la sección 3).

**Pendiente de decisión:** si el comprador sin cuenta debe aceptar los Términos y la Política de Privacidad de Lanzate en el checkout (casilla con registro de versión y fecha en el pedido). Los compradores con cuenta ya los aceptan al registrarse (cláusula 3.1 bis); el invitado hoy solo ve las condiciones de la tienda. Recomendación: sí, con una casilla única, y validar la redacción con la abogada antes.

**Etapas siguientes:** 2) avisos a la tienda, pestaña "Arrepentimientos", responder por mail con registro, estados y mail al comprador; 3) botón por tarjeta en "Mis pedidos", enlace desde el seguimiento y datos precargados con sesión. No publicar la etapa 1 sola en producción: la tienda no se enteraría de las solicitudes.


## 14. Cambios de autenticación y sesión que los textos aún no recogen (02/12/2026)

Surgen de las ramas mergeadas en `dev` entre el 25/11 y el 29/11/2026 (traspaso de sesión a las tiendas, pantalla «Continuar como», marca de cierre de sesión, cierre de otras sesiones al cambiar la contraseña, mail de confirmación de pedido). Detalle técnico en `agent-os/specs/2026-11-26-store-session-handoff/` y `agent-os/specs/2026-11-28-password-change-sessions/`. **Los documentos 01 a 05 no se tocan hasta que conteste la abogada** (ya tiene los PDF): estos puntos van en la lista de diferencias que se le pasa de una vez.

**1. Cookies (documento 03, sección 2.1, punto 1 «Sesión e inicio de sesión»).** Hoy dice solo que son cookies de Supabase que mantienen la sesión. Ahora:
- Cada tienda, en su propio subdominio, tiene **su propia sesión** (cookies que valen solo para ese subdominio; antes eran una sola sesión compartida por todos los subdominios). Entrar a una tienda se hace pasando por la raíz y volviendo con un código sellado (cifrado AES-256-GCM) que vence a los 60 segundos y viaja en la dirección de redireccionamiento.
- Dos cookies técnicas nuevas, propias y necesarias, sin datos personales: un estado temporal del inicio de sesión en la tienda (vence a los 30 minutos) y una **marca de cierre de sesión en la tienda** (`lz-store-logout`, vence a los 7 días) que sirve para preguntar con qué cuenta se quiere volver a entrar en vez de entrar solo. Propuesta de texto: sumarlas a la lista de necesarias, con su duración.
- Pregunta para la abogada: confirmar que son «necesarias» y no requieren consentimiento previo.
- Esto refuerza el punto 4 de «Puntos a validar» del documento 03: el aviso de cookies no se muestra en las tiendas públicas y ahí viven la sesión de la tienda, la marca de cierre y el carrito.

**2. Pantalla «Continuar como» (Política de Privacidad).** Al volver a una tienda tras cerrar sesión en ella, la raíz muestra a la propia persona su usuario, correo y avatar para que elija la cuenta. No se comparten datos con la tienda más allá de lo que ya ocurre al comprar. Sin cambio de texto necesario; informarlo a la abogada.

**3. Seguridad de la cuenta (Privacidad, sección de seguridad, y Términos).** Cambiar la contraseña o recuperarla con «olvidé mi contraseña» **cierra todas las otras sesiones de la cuenta**, también las de las tiendas, y el aviso lo dice. Propuesta: una frase en la sección de medidas de seguridad de la Política de Privacidad («al cambiar la contraseña cerramos las demás sesiones abiertas de su cuenta») y, si la abogada lo cree útil, mencionar en los Términos el deber de proteger la contraseña y cambiarla ante sospecha de acceso ajeno.

**4. Mail de confirmación de pedido (Privacidad).** Desde el 26/11 se envía un mail al comprador, también invitado, con número de pedido, productos, total, forma de pago, retiro o entrega, contacto de la sucursal y enlace al botón de arrepentimiento (`agent-os/specs/order-confirmation-email.md`). Resend ya figura como proveedor. Revisar que la sección de finalidades de la Política mencione los mails transaccionales del pedido (confirmación, descarga digital y reserva vencida) y que la base legal sea la ejecución de la compra.

**5. Arrepentimiento (documentos 05 y 06 sección 13).** Se mergearon el formulario y el panel de solicitudes (#568 y #570); verificar qué etapas quedaron funcionando. Revisar que el documento 05 y la sección 13 reflejen lo que quedó funcionando; las preguntas 4 y 5 para la abogada siguen abiertas.

**6. Inicio de sesión con Facebook.** Está deshabilitado hasta que se verifique la empresa en Meta. Los textos lo nombran (Privacidad: datos que entrega Facebook y proveedor Meta; Cookies, sección 3). Decidir si se mantienen hasta habilitarlo o se ajustan, y qué decir en los textos provisorios de la beta (`agent-os/legal/provisional/`).

**7. Publicación.** Los textos publicados en `/es/legal` se cargan a mano y cada publicación obliga a reaceptar los Términos; juntar estos cambios en una sola versión.

## 15. Datos guardados en el aparato para trabajar sin conexión (08/12/2026)

Surge de la rama `feature/offline-compliance` (spec `agent-os/specs/2026-12-05-offline-pwa-compliance/spec.md`, etapas 1 a 5). Estado: **anotado**. Los documentos 01 a 05 no se tocan; se le pasa a la abogada junto con la sección 14.

**Qué se guarda en el navegador de la persona** (solo en el área privada, nada en la tienda pública): (1) una copia de las páginas del panel y del punto de venta (caché del service worker `lanzate-docs-v1`); (2) una base IndexedDB `lanzate_offline` con las tiendas a las que tiene acceso, medios de pago, productos y precios del catálogo y sus propias claves del punto de venta; (3) la cola de ventas y operaciones de caja sin subir (`lanzate_pos`), con datos del pedido y, si los hay, del cliente; (4) claves `pos:*` en `localStorage` (última tienda, sucursal y turno).

**Cuándo se borra:** al cerrar sesión se borra todo menos la cola de ventas sin subir (esas ventas se conservan y se suben cuando la misma cuenta vuelve a entrar; otra cuenta no las ve, solo el número). Sin ventas pendientes se borra todo. Al eliminar la cuenta se borra todo, incluida la cola, y se vacían `localStorage` y `sessionStorage`. Si una persona pierde acceso a una tienda, se borran los datos de esa tienda al volver la red (hoy falta borrar su página guardada; pendiente de la etapa 5). Si el cierre de sesión se hace sin conexión (o sin respuesta del servidor a los 5 s), se cierra solo en el aparato: la sesión del servidor sigue vigente hasta que venza.

**Propuesta de texto:** en Privacidad, sección de medidas de seguridad y almacenamiento: «Para que puedas vender sin conexión, la aplicación guarda en tu dispositivo una copia de las páginas, de los datos de tus tiendas y de las ventas que todavía no se subieron. Al cerrar sesión se borra lo guardado, salvo las ventas pendientes, que se conservan para subirlas cuando vuelvas a entrar con la misma cuenta.» En Cookies/almacenamiento (documento 03): sumar el almacenamiento local (IndexedDB, caché del service worker, `localStorage`) como necesario, sin datos de seguimiento y sin vencimiento propio (se borra al cerrar sesión). Pregunta para la abogada: confirmar que conservar la cola con datos del cliente tras cerrar sesión se justifica por ser necesario para cumplir el pedido ya tomado, y qué plazo máximo aceptar (hoy no vence).

## 16. Cambios recomendados por la auditoría 2026-12

Auditoría legal del 12/12/2026 sobre v0.116.0 y v0.117.0 (`agent-os/audits/legal-2026-12/00-consolidado.md`). Esta sección es una **lista de recomendaciones**, no historial: **ninguna de estas filas está hecha**. Cuando una rama se implemente, se agrega una fila al Registro (arriba) con su fecha y versión, y la fila de acá pasa a «hecho en <rama>». Una fila por brecha del consolidado cuyo tipo incluye código; las que son solo de texto, proceso o decisión están en `agent-os/audits/legal-2026-12/99-plan-de-ramas.md` sección 4. Los nombres de rama son tentativos (ver el plan, que fija el orden y las dependencias).

| Brecha | Qué se recomienda cambiar en la app | Texto legal que toca | Severidad | Rama propuesta | Estado |
|---|---|---|---|---|---|
| L-01-01 | `user_deletion_logs` conserva IP completa, navegador y motivo tras anonimizar (el SQL solo inserta) | Privacidad (02) | bloquea lanzar | `fix/account-deletion-anonymization` | recomendado |
| L-01-02 | `signup_ip_address` y `signup_user_agent` no se limpian al anonimizar; IP capturada antes de aceptar | Privacidad (02) | bloquea lanzar | `fix/account-deletion-anonymization` | recomendado |
| L-01-04 (+ L-01-05) | Página de empleados manda al navegador la fila completa de `User` (birthDate, IP de alta) | Privacidad (02) | bloquea lanzar | `fix/employee-permissions-and-user-data-exposure` | recomendado |
| L-01-06 (+ L-06-04) | Perfil público nace público (actividad, ubicación, compras completadas); ningún texto lo dice | Privacidad (02) | bloquea lanzar | `fix/public-profile-defaults-and-privacy` | recomendado |
| L-01-09 (+ L-04-02) | Aceptación guarda solo la última versión, sin historial ni IP; Privacidad no se muestra ni versiona; no obliga a reaceptar | Privacidad (02) | bloquea lanzar | `feature/legal-acceptance-history` | recomendado |
| L-01-10 | Checkout de comprador sin aviso de privacidad ni enlace ni versión aceptada | Privacidad (02) | bloquea lanzar | `feature/legal-acceptance-history` | recomendado |
| L-01-22 | `anonymize_pending_deletions()` es un SQL manual; producción comentada, prueba activa; no verificable; 4 tareas de 03:30 dependen de él | Privacidad (02) | bloquea lanzar | `fix/account-deletion-anonymization` | recomendado |
| L-01-25 | Derechos: sin exportación; comprador invitado sin camino; «derivará el pedido» sin mecanismo; fecha de nacimiento no corregible | Privacidad (02) | bloquea lanzar | `feature/data-rights-and-support-channel` | recomendado |
| L-01-26 (+ L-02-06) | Email completo como semilla de DiceBear guardado en `avatarUrl` público, publicado en HTML de `/u` y `og:image` (extiende L-02-06) | Privacidad (02) | bloquea lanzar | `fix/dicebear-avatar-without-email` | recomendado |
| L-02-01 | Tienda pública sin banner ni enlace de preferencias, pese a guardar carrito, sesión por tienda, marca de cierre y BotID | Cookies (03) | bloquea lanzar | `fix/cookie-consent-and-device-storage` | recomendado |
| L-02-02 | Casilla «Funcionales» no controla nada (`isCookieCategoryAllowed` sin llamadores, `cookie-consent.ts:85`) | Cookies (03) | bloquea lanzar | `fix/cookie-consent-and-device-storage` | recomendado |
| L-03-01 | Checkout no guarda versión ni fecha de las condiciones aceptadas (`checkout-form.tsx:415-420`, `:228-243`); las condiciones de la tienda se pisan sin historial | Devoluciones y arrepentimiento (04 y 05) y condiciones de la tienda | bloquea lanzar | `feature/legal-acceptance-history` | recomendado |
| L-03-02 | Si la tienda no cargó condiciones, se «acepta» un texto genérico | Devoluciones y arrepentimiento (04 y 05) y condiciones de la tienda | bloquea lanzar | `feature/storefront-purchase-disclosures` | recomendado |
| L-03-03 | El comprador no ve razón social, CUIT ni domicilio de la tienda; `Store` no tiene esos campos | Devoluciones y arrepentimiento (04 y 05) y condiciones de la tienda | bloquea lanzar | `feature/storefront-purchase-disclosures` | recomendado |
| L-03-04 | Sin política de devoluciones por tienda (solo `SALES_TERMS`) ni marco general (cl. 20.4), sin enlace en pie ni checkout | Devoluciones y arrepentimiento (04 y 05) y condiciones de la tienda | bloquea lanzar | `feature/storefront-purchase-disclosures` | recomendado |
| L-03-05 | Arrepentimiento solo en el pie o una franja; sin enlace desde seguimiento ni «Mis pedidos» | Devoluciones y arrepentimiento (04 y 05) y condiciones de la tienda | bloquea lanzar | `feature/withdrawal-resolution-flow` | recomendado |
| L-03-06 | La tienda no puede responder ni cambiar el estado de un arrepentimiento (etapa 2b sin hacer); sin pedido verificado no avisa a la tienda; el comprador no recibe aviso de… | Devoluciones y arrepentimiento (04 y 05) y condiciones de la tienda | bloquea lanzar | `feature/withdrawal-resolution-flow` | recomendado |
| L-04-08 | El titular de Lanzate no figura en pie, landing ni mails | Términos (01) | bloquea lanzar | `fix/lanzate-publisher-identity-in-footer` | recomendado |
| L-06-01 (+ L-04-10, L-06-02) | Sin canal de denuncia; el contacto de los textos es una casilla personal con plazo «razonable» (01 cl. 20.6 promete botón) | Términos (01) y Privacidad (02), contenido de usuarios | bloquea lanzar | `feature/report-and-content-removal` | recomendado |
| L-06-06 | La edad de 18 solo se comprueba al aceptar términos; me gusta, seguir y reseñar solo piden sesión y `/u` no la exige | Términos (01) y Privacidad (02), contenido de usuarios | bloquea lanzar | `fix/public-profile-defaults-and-privacy` | recomendado |
| L-07-01 | Cuatro acciones de Navi sin sesión (`list-conversations`, `load-conversation-history`, `get-navi-store-list`, `get-quota-status`); lectura cruzada entre tiendas; `storeI… | Privacidad (02), seguridad | bloquea lanzar | `fix/restrict-unauthenticated-actions` | hecho en `fix/restrict-unauthenticated-actions` (v0.119.4) |
| L-07-02 | `sendSupportReplyAction` sin sesión: mail con marca de Lanzate a cualquier destinatario | Privacidad (02), seguridad | bloquea lanzar | `fix/restrict-unauthenticated-actions` | hecho en `fix/restrict-unauthenticated-actions` (v0.119.4) |
| L-07-03 (+ L-01-15) | Lecturas de pedidos e impresión sin permiso fino: empleado sin permisos ve nombre, mail y teléfono del comprador (une con L-01-15) | Privacidad (02), seguridad | bloquea lanzar | `fix/employee-permissions-and-user-data-exposure` | recomendado |
| L-08-01 | Sin aviso de IA ni de errores en Navi; el prompt prohíbe decir «IA»; Navi edita precio y stock sin confirmar | Privacidad (02) y Términos (01), IA y WhatsApp | bloquea lanzar | `fix/ai-quota-and-disclosures` | recomendado |
| L-08-02 | Bot de WhatsApp sin aviso de privacidad, IA ni terceros en el primer mensaje; sin consentimiento | Privacidad (02) y Términos (01), IA y WhatsApp | bloquea lanzar | `fix/whatsapp-bot-privacy-and-retention` | recomendado |
| L-08-03 | Número y mensajes de WhatsApp sin plazo ni STOP ni canal de derechos (`whatsapp.constants.ts:7-12`) | Privacidad (02) y Términos (01), IA y WhatsApp | bloquea lanzar | `fix/whatsapp-bot-privacy-and-retention` | recomendado |
| L-04-01 | Cl. 7.2 promete aviso por mail y en la app con 30 días; no existe aviso masivo ni fecha de vigencia | Términos (01) | bloquea cobrar | `feature/terms-change-notice` | recomendado |
| L-04-03 | `/accept-terms` no ofrece salida ni baja, aunque 7.3 lo promete | Términos (01) | bloquea cobrar | `feature/legal-acceptance-history` | recomendado |
| L-04-13 | Cerrar una tienda no toca la suscripción; el cierre forzado no avisa a compradores con pedidos abiertos | Términos (01) | bloquea cobrar | `fix/subscription-lifecycle` | recomendado |
| L-05-01 | No hay botón de baja de suscripción; el mail de activación promete «gestionar desde el panel» | Términos (01), planes y comisión | bloquea cobrar | `fix/subscription-lifecycle` | recomendado |
| L-05-02 | Texto de baja dice «al final del período»; el código baja a FREE al recibir `cancelled` (`handle-subscription-preapproval-updated.service.ts:138-144`) | Términos (01), planes y comisión | bloquea cobrar | `fix/subscription-lifecycle` | recomendado |
| L-05-03 | Upgrade PRO→ENTERPRISE crea otro preapproval y pisa el id sin cancelar el viejo (`create-subscription-checkout.service.ts:80-91`); riesgo de doble cobro (lectura, no pro… | Términos (01), planes y comisión | bloquea cobrar | `fix/subscription-lifecycle` | recomendado |
| L-05-04 | `createInvoiceData` sin llamador en producción: «Descargar factura» da 404 | Términos (01), planes y comisión | bloquea cobrar | `feature/billing-documents-and-fee-records` | recomendado |
| L-05-05 | PDF dice «FACTURA» con CUIT/domicilio de relleno, IVA 21% fijo y leyenda no fiscal en 8 pt | Términos (01), planes y comisión | bloquea cobrar | `feature/billing-documents-and-fee-records` | recomendado |
| L-05-07 | El débito sigue durante los 30 días de gracia de la baja de cuenta | Términos (01), planes y comisión | bloquea cobrar | `fix/subscription-lifecycle` | recomendado |
| L-05-08 (+ L-04-04) | Textos remiten a «Mi plan» para la comisión y ahí no figura; no hay página pública de planes | Términos (01), planes y comisión | bloquea cobrar | `feature/public-plans-page-and-commission-display` | recomendado |
| L-05-12 | El monto de `marketplace_fee` no se persiste: no se concilia ni se factura la comisión | Términos (01), planes y comisión | bloquea cobrar | `feature/billing-documents-and-fee-records` | recomendado |
| L-05-16 | «Mi plan» no dice si el precio incluye IVA, la renovación automática ni la baja | Términos (01), planes y comisión | bloquea cobrar | `feature/public-plans-page-and-commission-display` | recomendado |
| L-07-05 | IDOR del comprobante de suscripción (`/api/billing/invoice/[paymentId]`) (une con H-05-a) | Privacidad (02), seguridad | bloquea cobrar | `fix/restrict-unauthenticated-actions` | hecho en `fix/restrict-unauthenticated-actions` (v0.119.4) |
| L-08-08 (+ L-04-05) | Dos tablas de límites sobre el mismo contador (tarjeta 10/200/2000 vs Navi 20/100/1000); cualquiera agota la cuota del dueño por el bot | Privacidad (02) y Términos (01), IA y WhatsApp | bloquea cobrar | `fix/ai-quota-and-disclosures` | recomendado |
| L-01-07 | Perfil privado igual muestra avatar, banner, nombre, ubicación; bio y avatar en metadatos; indexable | Privacidad (02) | corregir pronto | `fix/public-profile-defaults-and-privacy` | recomendado |
| L-01-08 | Compras del POS atribuidas al perfil por email sin verificar | Privacidad (02) | corregir pronto | `fix/public-profile-defaults-and-privacy` | recomendado |
| L-01-18 | IP de baja guarda toda la cabecera `x-forwarded-for` y valores de relleno | Privacidad (02) | corregir pronto | `fix/account-deletion-anonymization` | recomendado |
| L-01-23 | Pedidos, entregas, arrepentimientos y registro de actividad con nombre, email, teléfono y dirección sin plazo ni anonimización | Privacidad (02) | corregir pronto | `fix/account-deletion-anonymization` | recomendado |
| L-01-24 (+ L-08-04) | WhatsApp sin purga; `/api/ai/evict` no está en `vercel.json` (Navi 7/30/90 días solo en código) | Privacidad (02) | corregir pronto | `fix/whatsapp-bot-privacy-and-retention` | recomendado |
| L-01-28 | Canal de derechos es casilla personal; «Soporte» es «próximamente», sin formulario | Privacidad (02) | corregir pronto | `feature/data-rights-and-support-channel` | recomendado |
| L-01-34 | Email de cuentas nuevas en logs de Vercel (`app/auth/callback/route.ts:188`) y email como `external_reference` en Mercado Pago | Privacidad (02) | corregir pronto | `fix/log-and-minor-data-hygiene` | recomendado |
| L-02-07 | BotID corre en todo el cliente, no solo checkout y pedido | Cookies (03) | corregir pronto | `fix/cookie-consent-and-device-storage` | recomendado |
| L-02-08 | Retirar el consentimiento no borra lo guardado; la elección no tiene fecha ni versión | Cookies (03) | corregir pronto | `fix/cookie-consent-and-device-storage` | recomendado |
| L-02-09 | Cerrar sesión no limpia IndexedDB ni `localStorage` del POS (clientes y turnos en el dispositivo) | Cookies (03) | corregir pronto | `fix/cookie-consent-and-device-storage` | recomendado |
| L-03-07 | Seguimiento público con solo el `orderId` expone montos, ítems y datos de cobro (alias, CBU, titular), sin límite de consultas | Devoluciones y arrepentimiento (04 y 05) y condiciones de la tienda | corregir pronto | `feature/withdrawal-resolution-flow` | recomendado |
| L-03-09 | Sin consentimiento ni renuncia al arrepentimiento para contenido digital; enlace real externo y compartible | Devoluciones y arrepentimiento (04 y 05) y condiciones de la tienda | corregir pronto | `feature/storefront-purchase-disclosures` | recomendado |
| L-03-10 | «Quién responde», soporte de Lanzate, enlace a defensa del consumidor y privacidad solo en la página de arrepentimiento | Devoluciones y arrepentimiento (04 y 05) y condiciones de la tienda | corregir pronto | `feature/storefront-purchase-disclosures` | recomendado |
| L-03-11 | Ticket «Comprobante de Venta» sin leyenda de no fiscal ni datos de la tienda | Devoluciones y arrepentimiento (04 y 05) y condiciones de la tienda | corregir pronto | `feature/storefront-purchase-disclosures` | recomendado |
| L-03-12 | Sin mail al comprador al cancelar, reembolsar o resolver arrepentimiento | Devoluciones y arrepentimiento (04 y 05) y condiciones de la tienda | corregir pronto | `feature/withdrawal-resolution-flow` | recomendado |
| L-03-13 | Ficha muestra precio sin IVA («+ IVA»), recargo por medio de pago y vigencia de oferta recién en el checkout | Devoluciones y arrepentimiento (04 y 05) y condiciones de la tienda | corregir pronto | `feature/storefront-purchase-disclosures` | recomendado |
| L-03-14 | Sin plazos de entrega ni dónde cargarlos | Devoluciones y arrepentimiento (04 y 05) y condiciones de la tienda | corregir pronto | `feature/storefront-purchase-disclosures` | recomendado |
| L-03-16 | Plazo de arrepentimiento: la app y los textos dicen 10 días; la fuente abierta muestra el texto original de 1993 con 5 en el art. 34 (texto vigente no comprobado) | Devoluciones y arrepentimiento (04 y 05) y condiciones de la tienda | corregir pronto | `feature/withdrawal-resolution-flow` | recomendado |
| L-04-06 | «Mi plan» omite cajas por sucursal y atributos por producto; nombres de plan inconsistentes | Términos (01) | corregir pronto | `feature/public-plans-page-and-commission-display` | recomendado |
| L-04-11 | Subdominios `lanzate`, `mercadopago`, `google`, `facebook` no reservados | Términos (01) | corregir pronto | `feature/report-and-content-removal` | recomendado |
| L-04-16 | Un solo texto legal para todos los idiomas (falta columna `locale`, branch-plan:428) | Términos (01) | corregir pronto | `feature/legal-acceptance-history` | recomendado |
| L-05-06 | No se avisa un cobro rechazado; `PAUSED` mantiene el plan sin límite | Términos (01), planes y comisión | corregir pronto | `fix/subscription-lifecycle` | recomendado |
| L-05-13 | Con IVA, 1% nominal serían 1,21% y la pantalla muestra solo la nominal | Términos (01), planes y comisión | corregir pronto | `feature/public-plans-page-and-commission-display` | recomendado |
| L-05-15 | `Payment` e `Invoice` sin plazo de conservación; `Invoice` guarda nombre, mail y CUIT sin anonimizar | Términos (01), planes y comisión | corregir pronto | `feature/billing-documents-and-fee-records` | recomendado |
| L-06-03 | Reseñas a medias: sin UI para crearlas, nadie mueve `ReviewStatus`; `createReviewAction` compara `authUser.id` con `order.userId` (lectura, no probado) | Términos (01) y Privacidad (02), contenido de usuarios | corregir pronto | `feature/report-and-content-removal` | recomendado |
| L-06-05 | Seguimientos incompletos: campana de solicitudes oculta (`SHOW_FOLLOW_REQUESTS_BELL = false`), rechazar borra y permite reenviar sin límite, sin quitar seguidor ni bloqu… | Términos (01) y Privacidad (02), contenido de usuarios | corregir pronto | `fix/public-profile-defaults-and-privacy` | recomendado |
| L-06-07 | `LikeEvent` guarda quién dio me gusta a qué, sin plazo, lector ni purga, para una «reputación» que ningún texto declara | Términos (01) y Privacidad (02), contenido de usuarios | corregir pronto | `fix/public-profile-defaults-and-privacy` | recomendado |
| L-06-13 | Reseñas siguen públicas tras la baja; el perfil sigue público durante los 30 días de gracia | Términos (01) y Privacidad (02), contenido de usuarios | corregir pronto | `fix/account-deletion-anonymization` | recomendado |
| L-07-04 | Sin tope de delegación: `can_manage_employees` puede invitar un MANAGER con todos los permisos | Privacidad (02), seguridad | corregir pronto | `fix/employee-permissions-and-user-data-exposure` | recomendado |
| L-07-06 (+ L-01-27) | OTP con `Math.random`, sin tope de intentos, en claro y sin purga (`otp_codes`) | Privacidad (02), seguridad | corregir pronto | `fix/auth-hardening` | recomendado |
| L-07-07 | Mail de restablecimiento y formulario de contacto sin BotID ni límite propio | Privacidad (02), seguridad | corregir pronto | `fix/auth-hardening` | recomendado |
| L-07-08 | Facebook deshabilitado solo en el botón (ruta `app/api/auth/facebook` sigue) | Privacidad (02), seguridad | corregir pronto | `fix/auth-hardening` | recomendado |
| L-07-09 | Ruta del arrepentimiento llama a `checkBotId()` pero no está en `initBotId.protect` | Privacidad (02), seguridad | corregir pronto | `fix/auth-hardening` | recomendado |
| L-07-12 (+ L-01-13) | `receipts` y `payment-qr` con `getPublicUrl`, sin validación de tipo y tamaño a la vista (une con L-01-13) | Privacidad (02), seguridad | corregir pronto | `fix/public-buckets-and-uploads` | recomendado |
| L-07-13 (+ L-03-08) | Reclamo de pedidos por mail sin comprobar `email_confirmed_at` | Privacidad (02), seguridad | corregir pronto | `fix/order-claim-email-confirmation` | recomendado |
| L-08-05 | Baja de cuenta y cierre de tienda no tocan conversaciones de Navi ni de WhatsApp | Privacidad (02) y Términos (01), IA y WhatsApp | corregir pronto | `fix/whatsapp-bot-privacy-and-retention` | recomendado |
| L-08-07 | El bot atiende cualquier subdominio, incluso tiendas cerradas, sin ajuste por tienda | Privacidad (02) y Términos (01), IA y WhatsApp | corregir pronto | `fix/ai-quota-and-disclosures` | recomendado |
| L-01-12 | Edad: declaración sin verificación, reintentos libres, cálculo por hora local | Privacidad (02) | puede esperar | `fix/log-and-minor-data-hygiene` | recomendado |
| L-01-33 | Bienvenida y primer producto sin baja ni preferencia; hoy no hay mails comerciales ni waitlist; formulario de contacto sin aviso verificado | Privacidad (02) | puede esperar | `sin rama (ver 99, sección 4)` | recomendado |
| L-04-15 | No se pueden exportar productos, pedidos ni clientes | Términos (01) | puede esperar | `feature/data-rights-and-support-channel` | recomendado |
| L-05-10 (+ L-04-07) | El 2% escrito a mano en `commissionNote` (es:3597, en:3588, clave sin uso), comentarios, `.env.example:167-171`, docs | Términos (01), planes y comisión | puede esperar | `feature/commission-1-percent` | hecho en `feature/commission-1-percent` |
| L-05-19 | `order_payment_webhook_events` guarda el payload sin plazo de borrado | Términos (01), planes y comisión | puede esperar | `feature/billing-documents-and-fee-records` | recomendado |
| L-06-11 | La reseña viaja completa al navegador (`userId`, `orderId`); `limit` sin tope | Términos (01) y Privacidad (02), contenido de usuarios | puede esperar | `fix/public-profile-defaults-and-privacy` | recomendado |
| L-06-12 | Mail de soporte lleva nombre, email y mensaje del visitante en la URL; mensaje sin máximo de largo | Términos (01) y Privacidad (02), contenido de usuarios | puede esperar | `feature/data-rights-and-support-channel` | recomendado |
| L-07-16 | Sin CSP ni cabeceras propias | Privacidad (02), seguridad | puede esperar | `fix/log-and-minor-data-hygiene` | recomendado |
| L-07-17 | Sin mail de «tu contraseña cambió» | Privacidad (02), seguridad | puede esperar | `fix/auth-hardening` | recomendado |
| L-07-18 | `matcher` de `proxy.ts` con punto sin escapar y `/notifications` fuera de `PROTECTED_ROUTES` | Privacidad (02), seguridad | puede esperar | `fix/auth-hardening` | recomendado |
| L-07-19 | 14 archivos `'use server'`; 8 acciones sin sesión hoy sin importar desde el cliente | Privacidad (02), seguridad | puede esperar | `fix/restrict-unauthenticated-actions` | hecho en `fix/restrict-unauthenticated-actions` (v0.119.4) |
| L-07-20 | `oauth-photo` sin tope de tamaño; seguimiento de pedido sin límite | Privacidad (02), seguridad | puede esperar | `fix/restrict-unauthenticated-actions` | parcial: `oauth-photo` hecho en `fix/restrict-unauthenticated-actions` (v0.119.4); falta el límite del seguimiento de pedido |
| L-07-21 | Permisos de agente de soporte y de publicar legales atados a lista de mails en el código | Privacidad (02), seguridad | puede esperar | `fix/log-and-minor-data-hygiene` | recomendado |
| L-08-11 | Un número de WhatsApp queda atado a la primera tienda | Privacidad (02) y Términos (01), IA y WhatsApp | puede esperar | `fix/whatsapp-bot-privacy-and-retention` | recomendado |
| L-08-14 | Cuatro modelos de Gemini con valores fijos y una sola variable que cambia dos | Privacidad (02) y Términos (01), IA y WhatsApp | puede esperar | `fix/ai-quota-and-disclosures` | recomendado |
| L-09-01 | El service worker guarda el HTML de páginas del panel y lo sirve sin mirar la sesión si falla la red | Cookies (03) y Privacidad (02), datos en el aparato | corregir pronto | `fix/cookie-consent-and-device-storage` | recomendado |
| L-09-02 | «Cerrar sesión igual» conserva la cola de ventas con datos de compradores, sin vencimiento ni aviso | Privacidad (02) y Cookies (03) | corregir pronto | `fix/cookie-consent-and-device-storage` | recomendado |
| L-09-03 | El cierre de sesión local no revoca la sesión en el servidor | Privacidad (02), seguridad | corregir pronto | `fix/cookie-consent-and-device-storage` | recomendado |
| L-09-05 | La precarga offline corre sola y pide almacenamiento persistente sin elección de la persona | Cookies (03) | corregir pronto | `fix/cookie-consent-and-device-storage` | recomendado |
| L-09-06 | Al cerrar sesión quedan el chat de Navi, claves sin prefijo `pos:` y el caché de imágenes | Cookies (03) | corregir pronto | `fix/cookie-consent-and-device-storage` | recomendado |
| L-09-07 | Datos del aparato en claro y acceso sin red decidido por una cookie sin validar | Privacidad (02), seguridad | puede esperar | `fix/cookie-consent-and-device-storage` | recomendado |
