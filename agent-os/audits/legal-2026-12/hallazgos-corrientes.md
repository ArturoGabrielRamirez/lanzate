# Hallazgos corrientes de la auditoría legal 2026-12

Archivo global, vivo, del coordinador. Acá se junta **todo lo que vamos encontrando o decidiendo mientras se audita** (brechas, arreglos rápidos, cambios que se anotan, cruces con `agent-os/branch-plan.md` y `agent-os/refactor-log.md`), para que no se escape nada. Cada informe de área alimenta este archivo; el consolidado (etapa 12) sale de acá y de los informes.

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

Reglas de uso:
- Un renglón por hallazgo. Estado: `nuevo` | `en rama <nombre>` | `anotado en 06` | `descartado (motivo)` | `ya estaba en branch-plan (sección)` | `ya estaba en refactor-log`.
- Antes de proponer una rama, se busca si `branch-plan.md` o `refactor-log.md` ya la tienen (para no duplicar ni pisar el trabajo de Horacio).
- Los arreglos de código **no se hacen en esta rama**; van a ramas aparte (etapa 17).

## Cruce con branch-plan y refactor-log (se completa por ola)

| Fuente | Línea o sección | Tema legal | Área | Estado |
|---|---|---|---|---|
| branch-plan / refactor-log (detalle en `02-cookies-y-almacenamiento.md` §2.5) | P-06 | banner en la tienda | 2 | falta |
| idem | P-09 | Facebook en la Política | 2 | falta decidir |
| idem | P-10 | preferencias funcionales | 2 | falta decidir |
| `refactor-log.md:356` | P-11 | cookie de zona horaria | 2 | no implementada |
| `branch-plan.md:204` | P-16 | `matcher` mal escapado (`proxy.ts:213`) | 2 | sigue sin arreglar |
| idem | P-04, P-05 | traspaso de sesión y avisos | 2 | a medias |
| (áreas 1, 5 y 7 pendientes) | | | | |

## Hallazgos

| ID | Área | Qué | Severidad propuesta | Estado | Origen |
|---|---|---|---|---|---|
| L-02-01 | 2 | Tienda pública sin banner ni enlace de preferencias, pese a guardar carrito, sesión por tienda, marca de cierre y BotID | bloquea lanzar (condicionada a la abogada, 07 #56) | nuevo (ya en 06 §6.7) | 02 informe |
| L-02-02 | 2 | Casilla «Funcionales» no controla nada (`isCookieCategoryAllowed` sin llamadores, `cookie-consent.ts:85`) | bloquea lanzar (condicionada a 07 #54) | nuevo | 02 informe |
| L-02-03 | 2 | Política de cookies no lista `lz-auth-redirect-hop`, `deletion_pending`, `store_sidebar_collapsed` | corregir pronto | nuevo (traspaso ya en 06 §14.1) | 02 informe |
| L-02-04 | 2 | Política no lista varias claves de almacenamiento (atajos, Navi, borradores, POS, deviceId) | corregir pronto | nuevo | 02 informe |
| L-02-05 | 2 | Política nombra a Facebook, deshabilitado | corregir pronto | nuevo (ya en 06 §14.6) | 02 informe |
| L-02-06 | 2→1 | Email del usuario viaja a DiceBear en la URL del avatar y queda en `User.avatarUrl` (`dicebear.ts:2-4`) | bloquea lanzar | nuevo; pasa al área 1 | 02 informe |
| L-02-07 | 2 | BotID corre en todo el cliente, no solo checkout y pedido | corregir pronto | nuevo | 02 informe |
| L-02-08 | 2 | Retirar el consentimiento no borra lo guardado; la elección no tiene fecha ni versión | corregir pronto | nuevo | 02 informe |
| L-02-09 | 2→7 | Cerrar sesión no limpia IndexedDB ni `localStorage` del POS (clientes y turnos en el dispositivo) | corregir pronto | nuevo; cruzar con área 7 | 02 informe |
| L-02-10 | 2 | `legal/03` dice que el enlace de preferencias es «hoy inexistente» y ya existe | puede esperar | nuevo | 02 informe |
| L-02-11 | 2 | `00` §6 desfasado respecto del banner de hoy | puede esperar | nuevo | 02 informe |
| L-01-01 | 1 | `user_deletion_logs` conserva IP completa, navegador y motivo tras anonimizar (el SQL solo inserta) | bloquea lanzar (duda, condicionada) | nuevo | 01 informe (1a) |
| L-01-02 | 1 | `signup_ip_address` y `signup_user_agent` no se limpian al anonimizar; IP capturada antes de aceptar | corregir pronto | nuevo | 01 |
| L-01-03 | 1 | `02 §3.1` y `07` #42 dicen que ActivityLog guarda IP y navegador; el código nunca los escribe | corregir pronto (texto) | nuevo | 01 |
| L-01-04 | 1 | Página de empleados manda al navegador la fila completa de `User` (birthDate, IP de alta) | bloquea lanzar (duda) | nuevo | 01 |
| L-01-05 | 1 | Página de aceptar invitación manda la fila completa de `User` de quien invita | bloquea lanzar (duda) | nuevo | 01 |
| L-01-06 | 1 | Perfil público nace público (actividad, ubicación, compras completadas); ningún texto lo dice | bloquea lanzar (duda, condicionada) | nuevo | 01 |
| L-01-07 | 1 | Perfil privado igual muestra avatar, banner, nombre, ubicación; bio y avatar en metadatos; indexable | corregir pronto | nuevo | 01 |
| L-01-08 | 1 | Compras del POS atribuidas al perfil por email sin verificar | corregir pronto | ya en refactor-log:516 | 01 |
| L-01-09 | 1 | Aceptación guarda solo la última versión, sin historial ni IP; Privacidad no se muestra ni versiona; no obliga a reaceptar | corregir pronto (duda con bloquea lanzar) | nuevo | 01 |
| L-01-10 | 1 | Checkout de comprador sin aviso de privacidad ni enlace ni versión aceptada | bloquea lanzar (condicionada a art. 6 Ley 25.326) | nuevo | 01 |
| L-01-11 | 1 | Cuenta e IP se crean antes de la pantalla de aceptación; registro sin casilla de consentimiento | corregir pronto | nuevo | 01 |
| L-01-12 | 1 | Edad: declaración sin verificación, reintentos libres, cálculo por hora local | puede esperar | nuevo | 01 |
| L-01-13 | 1 | Comprobantes de gastos y QR por URL pública y sin purga al cerrar tienda (bucket público no verificado) | corregir pronto | nuevo | 01 |
| L-01-14 | 1 | `02` promete «notas» de empleados sin pantalla; sueldo queda tras la baja | corregir pronto | nuevo | 01 |
| L-01-15 | 1→7 | Cualquier miembro de tienda lista pedidos con datos del comprador sin permiso `can_*` (`get-store-orders.action.ts:13`) | corregir pronto | nuevo; pasa al área 7 | 01 |
| L-01-16 | 1 | `02` no distingue los mails de Supabase Auth ni su proveedor | puede esperar | nuevo | 01 |
| L-01-17 | 1 | `clientIpHash` en Order y WithdrawalRequest sin plazo ni purga | puede esperar | nuevo | 01 |
| L-01-18 | 1 | IP de baja guarda toda la cabecera `x-forwarded-for` y valores de relleno | corregir pronto | nuevo | 01 |
| L-01-19 | 1 | Mails cargan logo desde `lanzate.app`; pie sin titular ni enlace a la política | puede esperar | nuevo | 01 |
| L-01-20 | 1 | Pantallas y mail de baja dicen «eliminados permanentemente» / «anonimizada» pero se conserva mucho (pedidos, UserDeletionLog con IP y motivo, email en `otp_codes` y `email_change_requests`, `signup_*`) | bloquea lanzar (duda, condicionada) | nuevo (1b) | 01 |
| L-01-21 | 1 | Bloqueo de 7 años es solo una fecha que nada aplica; se atribuye al RGPD en código, mail y log sin base verificada | corregir pronto (condicionada) | nuevo | 01 |
| L-01-22 | 1 | `anonymize_pending_deletions()` es un SQL manual; producción comentada, prueba activa; no verificable; 4 tareas de 03:30 dependen de él | bloquea lanzar (duda, condicionada a `cron.job`) | nuevo | 01 |
| L-01-23 | 1 | Pedidos, entregas, arrepentimientos y registro de actividad con nombre, email, teléfono y dirección sin plazo ni anonimización | corregir pronto (condicionada) | nuevo | 01 |
| L-01-24 | 1→8 | WhatsApp sin purga; `/api/ai/evict` no está en `vercel.json` (Navi 7/30/90 días solo en código) | corregir pronto | nuevo | 01 |
| L-01-25 | 1 | Derechos: sin exportación; comprador invitado sin camino; «derivará el pedido» sin mecanismo; fecha de nacimiento no corregible | corregir pronto (duda con bloquea lanzar, condicionada a arts. 14 y 16) | nuevo | 01 |
| L-01-26 | 1 | Email completo como semilla de DiceBear guardado en `avatarUrl` público, publicado en HTML de `/u` y `og:image` (extiende L-02-06) | bloquea lanzar | nuevo | 01 |
| L-01-27 | 1→7 | Email real en claro en `otp_codes` (sin borrado) y en `email_change_requests` tras anonimizar | corregir pronto | nuevo | 01 |
| L-01-28 | 1 | Canal de derechos es casilla personal; «Soporte» es «próximamente», sin formulario | corregir pronto | nuevo | 01 |
| L-01-29 | 1 | Transferencias internacionales afirmadas «mediante contratos» sin región, cláusulas ni consentimiento en el repo | bloquea lanzar (duda, condicionada a art. 12) | nuevo | 01 |
| L-01-30 | 1 | Sin constancia ni decisión de inscripción de bases ante la AAIP | bloquea lanzar (duda, condicionada a art. 21) | nuevo | 01 |
| L-01-31 | 1→2 | `02 §5` omite DiceBear, Unsplash, Google Maps, staticimgly.com, mails de Supabase Auth y casilla de soporte; no dice qué dato va a cada uno | corregir pronto | nuevo | 01 |
| L-01-32 | 1→8 | Texto dice «mensajes y fotos» a Navi; el código manda solo texto (la foto va en el escaneo de producto); entrenamiento de Gemini no verificado | puede esperar | nuevo | 01 |
| L-01-33 | 1 | Bienvenida y primer producto sin baja ni preferencia; hoy no hay mails comerciales ni waitlist; formulario de contacto sin aviso verificado | puede esperar (condicionada) | nuevo | 01 |
| L-01-34 | 1→7 | Email de cuentas nuevas en logs de Vercel (`app/auth/callback/route.ts:188`) y email como `external_reference` en Mercado Pago | corregir pronto | nuevo | 01 |
| L-05-01 | 5 | No hay botón de baja de suscripción; el mail de activación promete «gestionar desde el panel» | bloquea cobrar (condicionada a Disp. 954/2025, a confirmar) | ya en 06 §4 y 07 #26 | 05 informe |
| L-05-02 | 5 | Texto de baja dice «al final del período»; el código baja a FREE al recibir `cancelled` (`handle-subscription-preapproval-updated.service.ts:138-144`) | bloquea cobrar | nuevo | 05 |
| L-05-03 | 5 | Upgrade PRO→ENTERPRISE crea otro preapproval y pisa el id sin cancelar el viejo (`create-subscription-checkout.service.ts:80-91`); riesgo de doble cobro (lectura, no probado) | bloquea cobrar | nuevo | 05 |
| L-05-04 | 5 | `createInvoiceData` sin llamador en producción: «Descargar factura» da 404 | bloquea cobrar | parcial en 06 §8.5 | 05 |
| L-05-05 | 5 | PDF dice «FACTURA» con CUIT/domicilio de relleno, IVA 21% fijo y leyenda no fiscal en 8 pt | bloquea cobrar (condicionada) | parcial en 06 §8.5 | 05 |
| L-05-06 | 5 | No se avisa un cobro rechazado; `PAUSED` mantiene el plan sin límite | corregir pronto | nuevo | 05 |
| L-05-07 | 5 | El débito sigue durante los 30 días de gracia de la baja de cuenta | corregir pronto | nuevo | 05 |
| L-05-08 | 5 | Textos remiten a «Mi plan» para la comisión y ahí no figura; no hay página pública de planes | bloquea cobrar | ya en 06 §11 y 07 #9 | 05 |
| L-05-09 | 5 | Tooltip dice comisión «solo QR en caja»; el código también la aplica a la tienda online | bloquea cobrar | nuevo | 05 |
| L-05-10 | 5 | El 2% escrito a mano en `commissionNote` (es:3597, en:3588, clave sin uso), comentarios, `.env.example:167-171`, docs | puede esperar | nuevo (rama 1%) | 05 |
| L-05-11 | 5 | Cl. 6.4 promete devolver la comisión proporcional; el código no la gestiona (lo resuelve MP); falta prueba en sandbox | bloquea cobrar (condicionada a MP) | ya en 04 A.4 y 07 #12 | 05 |
| L-05-12 | 5 | El monto de `marketplace_fee` no se persiste: no se concilia ni se factura la comisión | bloquea cobrar | nuevo (migración, zona compartida) | 05 |
| L-05-13 | 5 | Con IVA, 1% nominal serían 1,21% y la pantalla muestra solo la nominal | corregir pronto | nuevo | 05 |
| L-05-14 | 5 | Régimen y comprobante «se informarán antes de cobrar»: nada informado; factura electrónica sin tramitar | bloquea cobrar | ya en 06 §8.5, 07 #3 y #4 | 05 |
| L-05-15 | 5 | `Payment` e `Invoice` sin plazo de conservación; `Invoice` guarda nombre, mail y CUIT sin anonimizar | corregir pronto | parcial en 07 #40-41; cruza con área 1 | 05 |
| L-05-16 | 5 | «Mi plan» no dice si el precio incluye IVA, la renovación automática ni la baja | bloquea cobrar (condicionada) | parcial en 06 §4 | 05 |
| L-05-17 | 5 | Mail de contracargo afirma cómo actúa MP; el contracargo se registra como reembolso total sin devolver stock | puede esperar | nuevo | 05 |
| L-05-18 | 5 | Desconectar MP no revoca la autorización ni avisa al titular | puede esperar | nuevo | 05 |
| L-05-19 | 5 | `order_payment_webhook_events` guarda el payload sin plazo de borrado | puede esperar | nuevo | 05 |
| H-05-a | 5→7 | Descarga de comprobantes no comprueba que el pago sea del usuario y la acción no pide sesión (`app/api/billing/invoice/[paymentId]/route.ts:33-46`, `download-invoice.action.ts:39-58`) | corregir pronto (sube a bloquea lanzar si se crean comprobantes) | pasa al área 7 | 05 |
| H-05-b | 5→1,7 | Verificar que `MP_PAYER_EMAIL_OVERRIDE` no esté definida en producción (`create-subscription-checkout.service.ts:66`) | corregir pronto | nuevo | 05 |
| H-05-c | 5→8 | Navi y el bot de WhatsApp no tienen fuente sobre planes ni comisión | puede esperar | nuevo | 05 |
| L-07-01 | 7→8 | Cuatro acciones de Navi sin sesión (`list-conversations`, `load-conversation-history`, `get-navi-store-list`, `get-quota-status`); lectura cruzada entre tiendas; `storeId` viaja al navegador en el checkout público (no probado) | bloquea lanzar | nuevo | 07 informe |
| L-07-02 | 7 | `sendSupportReplyAction` sin sesión: mail con marca de Lanzate a cualquier destinatario | bloquea lanzar (duda con corregir pronto) | nuevo | 07 |
| L-07-03 | 7 | Lecturas de pedidos e impresión sin permiso fino: empleado sin permisos ve nombre, mail y teléfono del comprador (une con L-01-15) | bloquea lanzar (duda con corregir pronto) | nuevo | 07 |
| L-07-04 | 7 | Sin tope de delegación: `can_manage_employees` puede invitar un MANAGER con todos los permisos | corregir pronto | nuevo | 07 |
| L-07-05 | 7 | IDOR del comprobante de suscripción (`/api/billing/invoice/[paymentId]`) (une con H-05-a) | bloquea cobrar | nuevo | 07 |
| L-07-06 | 7→1 | OTP con `Math.random`, sin tope de intentos, en claro y sin purga (`otp_codes`) | corregir pronto | nuevo | 07 |
| L-07-07 | 7 | Mail de restablecimiento y formulario de contacto sin BotID ni límite propio | corregir pronto | nuevo | 07 |
| L-07-08 | 7 | Facebook deshabilitado solo en el botón (ruta `app/api/auth/facebook` sigue) | corregir pronto (condicionada al estado en Supabase) | nuevo | 07 |
| L-07-09 | 7 | Ruta del arrepentimiento llama a `checkBotId()` pero no está en `initBotId.protect` | corregir pronto (condicionada) | nuevo | 07 |
| L-07-10 | 7 | Sin plan de incidentes, `security.txt` ni contacto de seguridad; Privacidad §9 promete avisar | corregir pronto (condicionada a confirmar norma) | nuevo | 07 |
| L-07-11 | 7 | Sin evidencia de copias ni recuperación a un punto en el tiempo (R-02, Supabase Pro) | bloquea lanzar (duda con corregir pronto) | ya en roadmap R-02 | 07 |
| L-07-12 | 7 | `receipts` y `payment-qr` con `getPublicUrl`, sin validación de tipo y tamaño a la vista (une con L-01-13) | corregir pronto (condicionada) | nuevo | 07 |
| L-07-13 | 7→3 | Reclamo de pedidos por mail sin comprobar `email_confirmed_at` | corregir pronto (condicionada) | nuevo | 07 |
| L-07-14 | 7 | A1 de Supabase y `AUTH_HANDOFF_SECRET` pendientes antes de dev→main | corregir pronto | ya en checklist de merge | 07 |
| L-07-15 | 7 | Sin `ORDER_IP_HASH_SECRET` se saltean en silencio los límites por IP | corregir pronto (condicionada a R-01) | nuevo | 07 |
| L-07-16 | 7 | Sin CSP ni cabeceras propias | puede esperar | nuevo | 07 |
| L-07-17 | 7 | Sin mail de «tu contraseña cambió» | puede esperar | nuevo | 07 |
| L-07-18 | 7 | `matcher` de `proxy.ts` con punto sin escapar y `/notifications` fuera de `PROTECTED_ROUTES` | puede esperar | ya en branch-plan:204 | 07 |
| L-07-19 | 7 | 14 archivos `'use server'`; 8 acciones sin sesión hoy sin importar desde el cliente | puede esperar | nuevo | 07 |
| L-07-20 | 7 | `oauth-photo` sin tope de tamaño; seguimiento de pedido sin límite | puede esperar | nuevo | 07 |
| L-07-21 | 7 | Permisos de agente de soporte y de publicar legales atados a lista de mails en el código | puede esperar | nuevo | 07 |
| H-07-a | 7→1 | `app/auth/callback/route.ts:188` loguea el mail del usuario | corregir pronto | pasa al área 1 | 07 |
| H-07-b | 7→3 | Enlace de descarga digital externo y compartible | por evaluar | pasa al área 3 | 07 |

Zonas de Horacio o compartidas tocadas por el área 7: permisos de empleados, `proxy.ts`, BotID de la tienda pública, CSP. Preguntas abiertas de 7 (consolas Vercel/Supabase): buckets públicos o privados, copias y recuperación a un punto en el tiempo, secretos cargados, valor A1, proveedor de Facebook activo, confirmación de correo obligatoria, duración del token de acceso tras cerrar otras sesiones. Sin leer completos: `employee-management.service.ts` y las 11 acciones de ajustes solo para dueño (`refactor-log.md:487`). Ninguna norma se consultó: todas «a confirmar».

Comisión (detalle en 05): cálculo en `resolve-seller-checkout-credentials.service.ts:42-53`; con 1% e IVA en 0, ARS 10.000 → ARS 100; con `LANZATE_FEE_VAT_RATE=0.21`, 1,21%. Dependen de la constante: tarjeta MP (`mercadopago-connect-card.tsx:156-157`), POS (`get-user-pos-stores.service.ts:43`) y el cálculo. Preguntas abiertas de 5: ¿desde cuándo rige el 1% para links de pago ya creados (`get-storefront-mp-payment-link.service.ts:125`)? ¿La baja efectiva es al instante o al fin del período (decisión del titular)? ¿Factura de ARCA o recibo no fiscal? ¿`LANZATE_FEE_VAT_RATE` en 0, evento de contracargos habilitado, `pg_cron` de conciliación activo? (consola, no verificable). Normas argentinas del área 5: todas «a confirmar» (argentina.gob.ar no respondió).

Pendientes del área 1 contra branch-plan/refactor-log (01 §2.1bis): P-02 `cleanup_*` falta; P-04 `legal-i18n` falta columna `locale`; P-07 B16 (sesión no invalidada al quitar empleado) falta; P-08 reseñas sin UI; P-10 recorte de `User` a medias; P-11 reputación falta; P-13 POS por email falta. Desactualizados en los planes: P-06 (M3 ya corregido), P-14 (seguidores ya se deciden en servidor, `refactor-log.md:517`).

Preguntas para Arturo del área 1: ¿el cron `anonymize-deletions` está activo en producción y sigue el de prueba? ¿`receipts` y `payment-qr` son buckets públicos? ¿Qué proveedor de correo usa Supabase Auth y qué plantillas hay pegadas en el panel? ¿Se cambian los valores por defecto del perfil público (hoy todos `true`)?

Arreglos chicos propuestos por el área 2 (no implementados): `secure` en `deletion_pending`; `publicPath` en `removeBackground` (modelos desde el propio dominio); escapar el punto del `matcher` en `proxy.ts:213` (zona de auth, hablar con Horacio); guardar fecha y versión de la elección del banner; cambiar la semilla de DiceBear (migra datos, zona compartida).

Correcciones al README: Google Maps es un `<iframe>` (`branch-hero-card.tsx:21`); `@imgly/background-removal` baja modelos de `staticimgly.com`; `lib/supabase/client.ts:6-7` tiene un comentario engañoso ("local storage" pero usa cookies).

## Decisiones tomadas durante la auditoría

| Fecha | Decisión | Quién |
|---|---|---|
| 2026-12-08 | La comisión del plan FREE baja de 2% a 1%; se implementa en rama aparte | Arturo |
| 2026-12-08 | Este archivo global se usa durante toda la auditoría y se consulta contra `branch-plan.md` y `refactor-log.md` | Arturo |

## Correcciones de la verificación cruzada de la ola A (2026-12-12)

Las cuatro áreas quedaron «aprobada con correcciones» (0% erróneas; 4,1% a 9,8% entre erróneas e imprecisas; umbral 15%/30%). Detalle en `verificacion/`. Cambios que afectan esta tabla (sin cambiar severidades):
- L-07-03: el alcance queda en lista, detalle e impresión de pedidos (mail y teléfono del comprador); «últimos pedidos» solo devuelve el nombre (cambio opcional aparte).
- L-07-11: se apoya en `launch-roadmap-2026-11.md:33, :81, :149, :180` (R-02 pendiente), no en código.
- L-07-19: una acción exportada es alcanzable por POST aunque nadie la importe (doc de Next del repo); riesgo no probado.
- L-01-31 / L-02-06: Google Maps solo corre en el panel interno de sucursales; los terceros que ven datos de visitantes son DiceBear, Unsplash y staticimgly.com. El enlace «Preferencias de cookies» está en un solo pie en uso.
- L-05-03: confirmado por lectura; caso extra: checkout abandonado deja el id pisado. El único freno posible es que MP cancele el preapproval viejo (no comprobado).
- Siguen «no verificado» (consolas): `cron.job` de anonimización, panel de Supabase Auth, cookies de BotID, buckets públicos, copias.

## Ola B: área 8, IA y WhatsApp (informe `08-ia-y-whatsapp.md`, borrador)

Qué va a Gemini: texto de Navi (hasta 4000 caracteres, últimos 15 mensajes), nombre e ID de tienda, permisos y resultados de herramientas (productos, sucursales, ventas e ingresos de 30 días, top 5). Sin datos de compradores. Foto solo en el escaneo de producto, en memoria. WhatsApp: texto del comprador, nunca el número; bot solo de lectura. Plan de Google y uso para entrenar: no verificado.

| ID | Qué | Severidad propuesta | Estado |
|---|---|---|---|
| L-08-01 | Sin aviso de IA ni de errores en Navi; el prompt prohíbe decir «IA»; Navi edita precio y stock sin confirmar | corregir pronto (duda con bloquea lanzar) | nuevo |
| L-08-02 | Bot de WhatsApp sin aviso de privacidad, IA ni terceros en el primer mensaje; sin consentimiento | bloquea lanzar (duda, condicionada; 07 #50) | nuevo |
| L-08-03 | Número y mensajes de WhatsApp sin plazo ni STOP ni canal de derechos (`whatsapp.constants.ts:7-12`) | corregir pronto (duda con bloquea lanzar) | nuevo |
| L-08-04 | «Cierre por inactividad y resumen» no existe; `/api/ai/evict` sin programar, 7 días para todos | corregir pronto | nuevo |
| L-08-05 | Baja de cuenta y cierre de tienda no tocan conversaciones de Navi ni de WhatsApp | corregir pronto | nuevo |
| L-08-06 | La landing promete horarios, envíos, alertas de stock y ventas «de la semana» que no existen | corregir pronto (duda con bloquea lanzar) | nuevo |
| L-08-07 | El bot atiende cualquier subdominio, incluso tiendas cerradas, sin ajuste por tienda | corregir pronto | nuevo |
| L-08-08 | Dos tablas de límites sobre el mismo contador (tarjeta 10/200/2000 vs Navi 20/100/1000); cualquiera agota la cuota del dueño por el bot | bloquea cobrar (duda) | nuevo |
| L-08-09 | Plan de Google y uso para entrenar sin verificar; sin aviso en escaneo ni «crear con IA» (07 #51) | bloquea lanzar (duda, condicionada) | nuevo |
| L-08-10 | Transferencia a Google y Meta sin mecanismo visible (extiende L-01-29) | corregir pronto (duda, condicionada) | nuevo |
| L-08-11 | Un número de WhatsApp queda atado a la primera tienda | puede esperar | nuevo |
| L-08-12 | Escaneo y «crear con IA» no figuran en las finalidades de Privacidad | corregir pronto | nuevo |
| L-08-13 | El texto promete resúmenes de conversación que no se generan | puede esperar | nuevo |
| L-08-14 | Cuatro modelos de Gemini con valores fijos y una sola variable que cambia dos | puede esperar | nuevo |
| H-08-a | Webhook de WhatsApp sin límite por número y procesa en segundo plano sin `waitUntil` (lectura, no probado) | pasa al área 7 | nuevo |
| H-08-b | El QR del bot precarga «Hola! Quisiera hacer una consulta sobre {subdominio}» y el resolvedor toma «quisiera» como subdominio (no es legal; no probado) | no legal, anotar | nuevo |

Preguntas para Arturo: ¿la clave de Gemini es de plan gratuito o pago y qué modelo corre en producción? ¿cuánto conservar conversaciones? ¿ajuste por tienda para habilitar el bot o abierto a todas?

## Ola B: área 4, Términos del titular (informe `04-terminos-titular-de-tienda.md`, borrador)

Cotejadas las 20 cláusulas de `provisional/01` contra el código (sección 3.1). Referencia sin repetir: L-01-09, L-01-28, L-05-01, L-05-02, L-05-08, L-05-10, L-05-16, L-07-08, L-07-11.

| ID | Qué | Severidad propuesta | Estado |
|---|---|---|---|
| L-04-08 | El titular de Lanzate no figura en pie, landing ni mails | bloquea lanzar (condicionada a la norma de identificación del proveedor) | nuevo |
| L-04-09 | `provisional/01:88` conserva el marcador `[ver punto a validar]` aunque el README dice que no quedan | bloquea lanzar | nuevo |
| L-04-01 | Cl. 7.2 promete aviso por mail y en la app con 30 días; no existe aviso masivo ni fecha de vigencia | bloquea cobrar | nuevo |
| L-04-03 | `/accept-terms` no ofrece salida ni baja, aunque 7.3 lo promete | bloquea cobrar | nuevo |
| L-04-04 | El porcentaje de comisión no se ve antes de operar; no hay página pública de planes (6.2 remite a ella) | bloquea cobrar | nuevo (une con L-05-08) |
| L-04-05 | Dos tablas de tope de IA sobre el mismo contador (20/100/1000 vs 10/200/2000) | bloquea cobrar | une con L-08-08 |
| L-04-13 | Cerrar una tienda no toca la suscripción; el cierre forzado no avisa a compradores con pedidos abiertos | bloquea cobrar | nuevo |
| L-04-14 | Se vende «soporte prioritario» sin canal ni plazo | bloquea cobrar | nuevo |
| L-04-02 | Sin historial del texto aceptado (`LegalContent` se pisa; `User` guarda solo el último) | corregir pronto | une con L-01-09 |
| L-04-06 | «Mi plan» omite cajas por sucursal y atributos por producto; nombres de plan inconsistentes | corregir pronto | nuevo |
| L-04-10 | Sin botón de denuncia, suspensión ni herramienta de agente | corregir pronto | nuevo |
| L-04-11 | Subdominios `lanzate`, `mercadopago`, `google`, `facebook` no reservados | corregir pronto | nuevo |
| L-04-16 | Un solo texto legal para todos los idiomas (falta columna `locale`, branch-plan:428) | corregir pronto | nuevo |
| L-04-07 | Baja de comisión a 1% | puede esperar | decidido, rama aparte |
| L-04-12 | Logos de terceros en la landing, incluido Facebook (login deshabilitado) | puede esperar | nuevo |
| L-04-15 | No se pueden exportar productos, pedidos ni clientes | puede esperar | nuevo |
| L-04-17 | El código no distingue país ni moneda | puede esperar | nuevo |

Comisión 2%→1%: ningún texto legal de `agent-os/legal/` escribe el porcentaje (Términos sin cambio). A tocar en la app: constante `FREE` (`commission.constants.ts:14-18`), `commissionNote` (`es.json:3597`, `en.json:3588`), comentarios, `.env.example:167-171` y `commissionNoFee` (dice «plan PRO»). Cl. 7.4 permite aplicar de inmediato lo que solo beneficia al titular. Decidir desde cuándo rige para links de pago ya creados.

Pendientes de branch-plan: legales sin historial (:427, a medias); comisión visible solo con MP conectado (:297); moderación de reseñas (:735-748, `createReviewAction` sin llamador); faltan columna `locale` (:428), limpieza de datos personales (:429), lista de espera con mail masivo (:435, :655), exportación CSV de pedidos (:391), base de pruebas para los 49 tests de integración (:666). Desactualizado: `branch-plan.md:301` marca notifications-ui pendiente y ya existe (`:60`). Sin rama en ningún archivo: cierre de tienda, aviso masivo, denuncias, marcas, página pública de planes, suspensión.

Preguntas para Arturo: ¿qué texto y versión hay publicados hoy en `LegalContent` y en qué versión está cada titular (consola)? ¿qué tope de IA rige? ¿se promete «soporte prioritario» y con qué canal? ¿página pública de planes con comisión visible antes de registrarse?

## Ola B: área 3, compra en tienda (informe `03-compra-en-tienda.md`, borrador)

Zona de Horacio (tienda pública): todo cambio que la toque va marcado en la sección 8 del informe.

| ID | Qué | Severidad propuesta | Estado |
|---|---|---|---|
| L-03-01 | Checkout no guarda versión ni fecha de las condiciones aceptadas (`checkout-form.tsx:415-420`, `:228-243`); las condiciones de la tienda se pisan sin historial | bloquea lanzar (duda, condicionada) | nuevo |
| L-03-02 | Si la tienda no cargó condiciones, se «acepta» un texto genérico | bloquea lanzar (duda) | nuevo |
| L-03-03 | El comprador no ve razón social, CUIT ni domicilio de la tienda; `Store` no tiene esos campos | bloquea lanzar (condicionada) | nuevo |
| L-03-04 | Sin política de devoluciones por tienda (solo `SALES_TERMS`) ni marco general (cl. 20.4), sin enlace en pie ni checkout | bloquea lanzar (duda) | nuevo |
| L-03-05 | Arrepentimiento solo en el pie o una franja; sin enlace desde seguimiento ni «Mis pedidos» | bloquea lanzar (condicionada a Disp. 954/2025) | nuevo |
| L-03-06 | La tienda no puede responder ni cambiar el estado de un arrepentimiento (etapa 2b sin hacer); sin pedido verificado no avisa a la tienda; el comprador no recibe aviso de resolución | bloquea lanzar (duda) | nuevo |
| L-03-16 | Plazo de arrepentimiento: la app y los textos dicen 10 días; la fuente abierta muestra el texto original de 1993 con 5 en el art. 34 (texto vigente no comprobado) | bloquea lanzar (condicionada a confirmar la norma) | nuevo |
| L-03-07 | Seguimiento público con solo el `orderId` expone montos, ítems y datos de cobro (alias, CBU, titular), sin límite de consultas | corregir pronto | nuevo |
| L-03-08 | Reclamo de pedidos por mail sin comprobar correo confirmado (igual a L-07-13) | corregir pronto (condicionada) | une con L-07-13 |
| L-03-09 | Sin consentimiento ni renuncia al arrepentimiento para contenido digital; enlace real externo y compartible | corregir pronto (condicionada) | nuevo |
| L-03-10 | «Quién responde», soporte de Lanzate, enlace a defensa del consumidor y privacidad solo en la página de arrepentimiento | corregir pronto | nuevo |
| L-03-11 | Ticket «Comprobante de Venta» sin leyenda de no fiscal ni datos de la tienda | corregir pronto | nuevo |
| L-03-12 | Sin mail al comprador al cancelar, reembolsar o resolver arrepentimiento | corregir pronto | nuevo |
| L-03-13 | Ficha muestra precio sin IVA («+ IVA»), recargo por medio de pago y vigencia de oferta recién en el checkout | corregir pronto (condicionada) | nuevo |
| L-03-14 | Sin plazos de entrega ni dónde cargarlos | corregir pronto (condicionada) | nuevo |
| L-03-15 | Moneda fija en ARS y sin país en la dirección | puede esperar | nuevo |

Cruces: `/withdrawal` sigue fuera de la lista `protect` de BotID (L-07-09); el mail de arrepentimiento a la tienda sale solo al dueño; no hay formulario de reseñas ni botón «Denunciar» (área 6). Desactualizados en planes: el reembolso parcial por ítem ya está hecho; `branch-plan.md` no menciona el arrepentimiento. No verificado: `sendEmail` en `app/api/mercadopago/route.ts:146`.

Preguntas para Arturo: ¿se aprueba cargar una plantilla de condiciones y devoluciones por defecto en la app? (pisa zona de Horacio, requiere migración). Para la abogada: plazo vigente de arrepentimiento (5 o 10 días), si alcanza un enlace en el pie, email obligatorio en el formulario, consentimiento para contenido digital, datos de identificación del vendedor y plazo de entrega obligatorios.

## Ola B: área 6, contenido de usuarios y capa social (informe `06-contenido-de-usuarios-y-capa-social.md`, borrador)

Zona de Horacio (capa social, `/u`, tienda pública). El informe incluye 2.x (PS-01 a PS-19) y 9.2 «Decisiones de diseño previas a los comentarios» (D-C1 a D-C17). Sin acceso a la web: todas las normas «a confirmar».

| ID | Qué | Severidad propuesta | Estado |
|---|---|---|---|
| L-06-01 | Sin canal de denuncia; el contacto de los textos es una casilla personal con plazo «razonable» (01 cl. 20.6 promete botón) | bloquea lanzar (duda, condicionada) | nuevo |
| L-06-02 | Lanzate no tiene herramienta ni registro para retirar o suspender contenido; solo editando la base a mano | corregir pronto (duda con bloquea lanzar) | nuevo |
| L-06-03 | Reseñas a medias: sin UI para crearlas, nadie mueve `ReviewStatus`; `createReviewAction` compara `authUser.id` con `order.userId` (lectura, no probado) | corregir pronto | nuevo |
| L-06-04 | Interruptores no dicen que se publican compras y seguimientos; el contador de me gusta se ve aunque el interruptor esté apagado (suma a L-01-06 y L-01-07) | bloquea lanzar (duda, condicionada) | nuevo |
| L-06-05 | Seguimientos incompletos: campana de solicitudes oculta (`SHOW_FOLLOW_REQUESTS_BELL = false`), rechazar borra y permite reenviar sin límite, sin quitar seguidor ni bloquear | corregir pronto | nuevo |
| L-06-06 | La edad de 18 solo se comprueba al aceptar términos; me gusta, seguir y reseñar solo piden sesión y `/u` no la exige | bloquea lanzar (duda, condicionada) | nuevo |
| L-06-07 | `LikeEvent` guarda quién dio me gusta a qué, sin plazo, lector ni purga, para una «reputación» que ningún texto declara | corregir pronto | nuevo (hablar con Horacio) |
| L-06-08 | Reputación de compradores para dueños y empleados anunciada, no existe en el código | puede esperar | decidir antes de construirla |
| L-06-09 | Ningún texto cubre el contenido de compradores ni la capa social (licencia, responsabilidad, feed, `LikeEvent`) | corregir pronto | nuevo |
| L-06-10 | Interruptor y pestaña «Comentarios» prometen una función inexistente; `showComments` nace en `true` | corregir pronto | nuevo |
| L-06-11 | La reseña viaja completa al navegador (`userId`, `orderId`); `limit` sin tope | puede esperar | nuevo |
| L-06-12 | Mail de soporte lleva nombre, email y mensaje del visitante en la URL; mensaje sin máximo de largo | puede esperar | nuevo |
| L-06-13 | Reseñas siguen públicas tras la baja; el perfil sigue público durante los 30 días de gracia | corregir pronto (condicionada) | nuevo |
| L-06-14 | Flyer sin brecha firme; nota sobre el material descargado | puede esperar | nuevo |

Notas: `branch-plan.md` no tiene entradas desde v0.105.38 ni nada de la capa social; no hay spec de Horacio para el PR #594; `launch-roadmap-2026-11.md:116` (R-37) dice «ya hay tablas de comentarios» y es falso (Grep de `Comment|Report|Block|Flag` en el modelo: 0); `legal/06` no tiene filas de la capa social. Lanzamiento público previsto para el 14 al 18 de diciembre.

Decisiones para Arturo y Horacio: ¿perfil privado por defecto? ¿edad exigida en toda la capa social? ¿se oculta la pestaña e interruptor de «Comentarios» hasta que existan? ¿finalidad y plazo de `LikeEvent`? ¿qué se hace con la reputación anunciada? ¿hay reseñas o perfiles reales en producción?

## Correcciones de la verificación cruzada de la ola B (2026-12-12)

Las cuatro áreas quedaron «aprobada con correcciones» (0% a 9,7% erróneas; 6,5% a 17,6% entre erróneas e imprecisas; umbral 15%/30%). Detalle en `verificacion/`. Cambios que afectan las tablas de arriba:
- **L-03-16 baja de «bloquea lanzar» a «corregir pronto (condicionada)».** El texto vigente del art. 34 de la Ley 24.240 dice 10 días corridos (sustituido por la Ley 26.361, B.O. 7/4/2008; leído en InfoLEG el 2026-12-12 vía resumidor, a reconfirmar). Ya no hay contradicción con la app; queda la brecha del punto de partida del plazo (el código cuenta desde el pedido, `withdrawal-request.constants.ts:5-6`, `is-withdrawal-late.ts:4-6`; la fuente, desde la entrega o la celebración del contrato). Área 3 queda con 6 «bloquea lanzar» (L-03-01 a L-03-06).
- L-03-06 / `orders-unclaim`: existe `unclaim-order.action.ts` (sin botón en componentes); falta el camino del comprador.
- L-04-13: el mail de cierre sí dice que es permanente; la brecha es que la suscripción sigue cobrándose y el cierre forzado no avisa a compradores. Sigue «bloquea cobrar».
- L-04-04: el porcentaje de comisión se ve en la tarjeta de MP y en la pestaña QR del POS, ambos solo con MP conectado.
- H-04: marcador pendiente en `provisional/03-politica-de-cookies.md:37` (pasa al área 2).
- L-06-06: la edad se exige al dar sesión en el dominio de una tienda (`issue-store-session.service.ts:116-126`); la brecha se acota a `/u` y a las acciones con sesión del dominio raíz. Se mantiene «bloquea lanzar» para esos casos (decisión del coordinador).
- L-06-03: el error de id de reseñas queda probado por el schema (`User.id` cuid vs `supabaseId`); falta solo prueba de ejecución.
- L-08-08: «Mi plan» muestra «Tokens IA por mes» que solo el escaneo y «crear con IA» hacen cumplir; Navi y el bot solo cuentan. Refuerza «bloquea cobrar».

## Consolidado y PR #595 (2026-12-12)

- `00-consolidado.md` escrito: 131 brechas consolidadas de 146 (14 uniones), 33 «bloquea lanzar», 18 «bloquea cobrar». Subió el coordinador: L-01-02, L-01-09, L-01-25, L-05-07, L-08-01, L-08-03, L-08-06 (verificadas).
- `dev` avanzó a v0.117.0 (PR #595, offline y PWA). Informe `09-cambios-posteriores-pr595-offline.md`: L-09-01 a L-09-07 (6 corregir pronto, 1 puede esperar); L-02-09 pasa a parcial; L-02-04 se agranda.
- Decisión de Arturo (2026-12-12): las ramas de código se planean al final, con toda la auditoría hecha; el consolidado sección 13 las recuerda.

