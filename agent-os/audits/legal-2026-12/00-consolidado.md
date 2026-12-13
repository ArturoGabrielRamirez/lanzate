# Consolidado de la auditoría legal 2026-12 (etapa 12)

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

- **Fecha:** 2026-12-12.
- **Base auditada:** `dev` v0.116.0 (commit `c9ce2b8bff`). Después entró el PR #595 (v0.117.0, offline y PWA); ver sección 10 y el informe `09-cambios-posteriores-pr595-offline.md` (7 hallazgos nuevos que no están en las tablas de las secciones 1 y 3).
- **Estado:** borrador del coordinador, con las 8 áreas ya verificadas por pares ("aprobada con correcciones").
- **Rotulado:** las severidades son **valoración de riesgo del proyecto, no dictamen jurídico**. «Condicionada» significa que depende de una norma que sigue «a confirmar» (ninguna se confirmó con fuente completa salvo las de la sección 5 de cada informe).
- **Quién arma esto:** el coordinador, leyendo los 8 informes, sus 8 verificaciones y `hallazgos-corrientes.md`. No se cambió código.

## 0. Resumen ejecutivo

1. Las 8 áreas dieron **146 brechas propuestas**; al unir solapes quedan **131 brechas consolidadas**: **33 «bloquea lanzar»**, **18 «bloquea cobrar»**, 51 «corregir pronto» y 29 «puede esperar».
2. Lo más grave y **confirmado por lectura independiente** son los huecos de acceso: cuatro acciones de Navi sin sesión (L-07-01), `sendSupportReplyAction` sin sesión (L-07-02), lecturas de pedidos que devuelven mail y teléfono del comprador sin permiso fino (L-07-03) y el comprobante de suscripción sin chequeo de dueño (L-07-05, hoy inerte porque no se crean comprobantes).
3. El patrón más repetido es **texto que promete lo que la app no hace**: baja «permanente» con datos que se conservan (L-01-20), anonimización que depende de un SQL manual (L-01-22), baja de suscripción «al fin del período» que el código baja al instante (L-05-02), «Descargar factura» que da 404 (L-05-04), aviso de cambios con 30 días sin mecanismo (L-04-01) y el botón de denuncia que no existe (L-06-01).
4. Para **cobrar** faltan, además, la baja de suscripción dentro de la app, el riesgo de doble cobro en el upgrade PRO a ENTERPRISE (L-05-03), la comisión visible antes de operar (L-05-08) y el comprobante o factura (L-05-04, L-05-05, L-05-14).
5. Casi todo lo condicionado espera a **la abogada o a consolas** (cron de anonimización, buckets, copias, Gemini, secretos de Vercel): ninguna norma citada quedó confirmada más allá de fragmentos de la Ley 25.326 y del art. 34 de la Ley 24.240 (10 días corridos, vía resumidor). El resto está «a confirmar».

## 1. Conteos

Cuentan las **131 brechas consolidadas** (las unidas figuran en la sección 4 y no se cuentan dos veces).

| Severidad | Cantidad | Sin marca (firmes) | Con marca (condicionada, con duda o subida) |
|---|---|---|---|
| bloquea lanzar | 33 | 3 | 30 |
| bloquea cobrar | 18 | 7 | 11 |
| corregir pronto | 51 | 37 | 14 |
| puede esperar | 29 | 26 | 3 |
| **Total** | **131** | 73 | 58 |

Por área (el área es la del ID principal; las uniones se cuentan en el área del principal):

| Área | bloquea lanzar | bloquea cobrar | corregir pronto | puede esperar | Total |
|---|---|---|---|---|---|
| 1 Datos personales | 12 | 0 | 12 | 6 | 30 |
| 2 Cookies y almacenamiento | 2 | 0 | 6 | 2 | 10 |
| 3 Compra en tienda | 6 | 0 | 8 | 1 | 15 |
| 4 Términos del titular | 2 | 4 | 3 | 3 | 12 |
| 5 Pagos y facturación | 0 | 12 | 3 | 4 | 19 |
| 6 Contenido y capa social | 2 | 0 | 6 | 4 | 12 |
| 7 Seguridad, sesiones y cuentas | 4 | 1 | 10 | 6 | 21 |
| 8 IA y WhatsApp | 5 | 1 | 3 | 3 | 12 |

**Severidades que subió el coordinador** (regla del spec 5.1: ante la duda, la más grave): L-01-02, L-01-09, L-01-25, L-05-07, L-08-01, L-08-03, L-08-06. Cada una se verificó antes de cerrar (sección 9).

## 2. Cómo leer la tabla

- **Brecha:** una línea; el detalle, la evidencia `archivo:línea` y la comparación completa «texto dice / app hace» están en la sección 3 de cada informe de área.
- **Texto / app:** referencias `T-xx-xx` (frase de un texto legal) y `A-xx-xx` (conducta de la app) del informe del área. Ahí está la cita corta y el `archivo:línea`.
- **Firmeza:** `firme` (sin marca), `condicionada` (depende de una norma a confirmar), `con duda` (el autor la dejó con duda hacia la severidad indicada o hacia una menor), `subida por duda` / `subida por unión` (la subió el coordinador).
- **Esfuerzo:** S (horas), M (un par de días), L (más de una rama). **Tipo:** código, texto, proceso, decisión del titular, abogada.
- **Rama tentativa:** nombre de trabajo para agrupar; el plan de ramas definitivo (orden, dependencias, zonas de Horacio) se arma en la etapa 17, después de terminar toda la auditoría.

## 3. Tabla global de brechas

### 3.1 bloquea lanzar (33)

| ID | Área | Brecha | Texto / app (refs) | Severidad | Firmeza | Esf. | Tipo | Rama tentativa |
|---|---|---|---|---|---|---|---|---|
| L-01-01 | 1 | `user_deletion_logs` conserva IP completa, navegador y motivo tras anonimizar (el SQL solo inserta) | T-01-07 / A-01-32 | bloquea lanzar | condicionada, con duda | S | código + texto + abogada | `fix/account-deletion-anonymization` |
| L-01-02 | 1 | `signup_ip_address` y `signup_user_agent` no se limpian al anonimizar; IP capturada antes de aceptar | T-01-07, T-01-04 / A-01-30 | bloquea lanzar | subida por duda | S | código + texto + decisión | `fix/account-deletion-anonymization` |
| L-01-04 (+ L-01-05) | 1 | Página de empleados manda al navegador la fila completa de `User` (birthDate, IP de alta) | T-01-03 / A-01-60 | bloquea lanzar | con duda | S | código (select explícito; zona: permisos de empleados) | `fix/employee-permissions-and-user-data-exposure` |
| L-01-06 (+ L-06-04) | 1 | Perfil público nace público (actividad, ubicación, compras completadas); ningún texto lo dice | T-01-02 / A-01-81, A-01-82, A-01-86 | bloquea lanzar | condicionada, con duda | M | texto + decisión + código | `fix/public-profile-defaults-and-privacy` |
| L-01-09 (+ L-04-02) | 1 | Aceptación guarda solo la última versión, sin historial ni IP; Privacidad no se muestra ni versiona; no obliga a reaceptar | T-01-04, T-01-11 / A-01-52, A-01-53, A-01-51 | bloquea lanzar | subida por duda | M | código + texto + abogada | `feature/legal-acceptance-history` |
| L-01-10 | 1 | Checkout de comprador sin aviso de privacidad ni enlace ni versión aceptada | T-01-14 / A-01-57, A-01-58 | bloquea lanzar | condicionada | M | código + texto (zona de Horacio, tienda pública) | `feature/legal-acceptance-history` |
| L-01-20 | 1 | Pantallas y mail de baja dicen «eliminados permanentemente» / «anonimizada» pero se conserva mucho (pedidos, UserDeletionLog con IP y motivo, email en `otp_codes` y `ema… | T-01-18, T-01-17 / A-01-95, A-01-96 | bloquea lanzar | condicionada, con duda | S | texto (claves profile.dangerZone.* y profile.deletionStatus… | `fix/account-deletion-anonymization` |
| L-01-22 | 1 | `anonymize_pending_deletions()` es un SQL manual; producción comentada, prueba activa; no verificable; 4 tareas de 03:30 dependen de él | T-01-16, T-01-27 / A-01-91 | bloquea lanzar | condicionada, con duda | S | proceso + código | `fix/account-deletion-anonymization` |
| L-01-25 | 1 | Derechos: sin exportación; comprador invitado sin camino; «derivará el pedido» sin mecanismo; fecha de nacimiento no corregible | T-01-19, T-01-20 / A-01-99, A-01-10 | bloquea lanzar | subida por duda, condicionada | M | proceso + código + texto | `feature/data-rights-and-support-channel` |
| L-01-26 (+ L-02-06) | 1 | Email completo como semilla de DiceBear guardado en `avatarUrl` público, publicado en HTML de `/u` y `og:image` (extiende L-02-06) | 02 §3.1 (foto de perfil; dato… / A-01-12 | bloquea lanzar | firme | S | código + proceso + texto | `fix/dicebear-avatar-without-email` |
| L-01-29 (+ L-08-10) | 1 | Transferencias internacionales afirmadas «mediante contratos» sin región, cláusulas ni consentimiento en el repo | T-01-21 / A-01-12 | bloquea lanzar | condicionada, con duda | M | proceso + texto + abogada (07 pregunta 39) | `solo documentos o proceso (sin rama de código)` |
| L-01-30 | 1 | Sin constancia ni decisión de inscripción de bases ante la AAIP | T-01-22 / A-01-12 | bloquea lanzar | condicionada, con duda | S | proceso + abogada (07 pregunta 46) | `solo documentos o proceso (sin rama de código)` |
| L-02-01 | 2 | Tienda pública sin banner ni enlace de preferencias, pese a guardar carrito, sesión por tienda, marca de cierre y BotID | T-02-01, T-02-02 / A-02-27, A-02-04, A-02-05, A-02-30 | bloquea lanzar | condicionada, con duda | M | código + decisión + abogada | `fix/cookie-consent-and-device-storage` |
| L-02-02 | 2 | Casilla «Funcionales» no controla nada (`isCookieCategoryAllowed` sin llamadores, `cookie-consent.ts:85`) | T-02-01, T-02-08 / A-02-44 | bloquea lanzar | condicionada, con duda | M | código (leer isCookieCategoryAllowed('functional') en cada… | `fix/cookie-consent-and-device-storage` |
| L-03-01 | 3 | Checkout no guarda versión ni fecha de las condiciones aceptadas (`checkout-form.tsx:415-420`, `:228-243`); las condiciones de la tienda se pisan sin historial | T-03-06 / A-03-07, A-03-08, A-03-09 | bloquea lanzar | condicionada, con duda | M | código | `feature/legal-acceptance-history` |
| L-03-02 | 3 | Si la tienda no cargó condiciones, se «acepta» un texto genérico | T-03-16, T-03-17 / A-03-07, A-03-09 | bloquea lanzar | con duda | S | código + decisión del titular | `feature/storefront-purchase-disclosures` |
| L-03-03 | 3 | El comprador no ve razón social, CUIT ni domicilio de la tienda; `Store` no tiene esos campos | T-03-02 / A-03-11 | bloquea lanzar | condicionada | M | código + decisión del titular | `feature/storefront-purchase-disclosures` |
| L-03-04 | 3 | Sin política de devoluciones por tienda (solo `SALES_TERMS`) ni marco general (cl. 20.4), sin enlace en pie ni checkout | T-03-05, T-03-01, T-03-13, T-03-14 / A-03-09, A-03-10, A-03-11 | bloquea lanzar | condicionada, con duda | M | código + texto + abogada | `feature/storefront-purchase-disclosures` |
| L-03-05 | 3 | Arrepentimiento solo en el pie o una franja; sin enlace desde seguimiento ni «Mis pedidos» | T-03-09, T-03-12 / A-03-12, A-03-13 | bloquea lanzar | condicionada | S a M | código + abogada | `feature/withdrawal-resolution-flow` |
| L-03-06 | 3 | La tienda no puede responder ni cambiar el estado de un arrepentimiento (etapa 2b sin hacer); sin pedido verificado no avisa a la tienda; el comprador no recibe aviso de… | T-03-10, T-03-11, T-03-09 / A-03-17, A-03-18, A-03-19 | bloquea lanzar | condicionada, con duda | L | código | `feature/withdrawal-resolution-flow` |
| L-04-08 | 4 | El titular de Lanzate no figura en pie, landing ni mails | T-04-01, T-04-34, T-04-22 / A-04-22 | bloquea lanzar | condicionada | S | código (pie) + proceso + decisión del titular | `fix/lanzate-publisher-identity-in-footer` |
| L-04-09 | 4 | `provisional/01:88` conserva el marcador `[ver punto a validar]` aunque el README dice que no quedan | T-04-22, T-04-37, T-04-40 / A-04-12 | bloquea lanzar | firme | S | texto | `solo documentos o proceso (sin rama de código)` |
| L-06-01 (+ L-04-10, L-06-02) | 6 | Sin canal de denuncia; el contacto de los textos es una casilla personal con plazo «razonable» (01 cl. 20.6 promete botón) | T-06-03, T-06-07, T-06-08, T-06-17 / A-06-14, A-06-15 | bloquea lanzar | condicionada, con duda | M | código + texto + proceso + abogada | `feature/report-and-content-removal` |
| L-06-06 | 6 | La edad de 18 solo se comprueba al aceptar términos; me gusta, seguir y reseñar solo piden sesión y `/u` no la exige | T-06-01, T-06-11 / A-06-17 | bloquea lanzar | condicionada, con duda | S a M | código + decisión | `fix/public-profile-defaults-and-privacy` |
| L-07-01 | 7 | Cuatro acciones de Navi sin sesión (`list-conversations`, `load-conversation-history`, `get-navi-store-list`, `get-quota-status`); lectura cruzada entre tiendas; `storeI… | T-07-13, T-07-02 / A-07-24 | bloquea lanzar | firme | S | código | `fix/restrict-unauthenticated-actions` |
| L-07-02 | 7 | `sendSupportReplyAction` sin sesión: mail con marca de Lanzate a cualquier destinatario | T-07-13, T-07-16 / A-07-25 | bloquea lanzar | con duda | S | código | `fix/restrict-unauthenticated-actions` |
| L-07-03 (+ L-01-15) | 7 | Lecturas de pedidos e impresión sin permiso fino: empleado sin permisos ve nombre, mail y teléfono del comprador (une con L-01-15) | T-07-13, T-07-03 / A-07-21 | bloquea lanzar | con duda | S a M | código (zona de permisos de empleados: avisar a Horacio) | `fix/employee-permissions-and-user-data-exposure` |
| L-07-11 | 7 | Sin evidencia de copias ni recuperación a un punto en el tiempo (R-02, Supabase Pro) | (ningún texto) / A-07-33 | bloquea lanzar | con duda | M | proceso + decisión del titular (Supabase Pro, D8) | `solo documentos o proceso (sin rama de código)` |
| L-08-01 | 8 | Sin aviso de IA ni de errores en Navi; el prompt prohíbe decir «IA»; Navi edita precio y stock sin confirmar | T-08-01, T-08-11, T-08-17 / A-08-11, A-08-12, A-08-13 | bloquea lanzar | subida por duda, condicionada | S | texto, código | `fix/ai-quota-and-disclosures` |
| L-08-02 | 8 | Bot de WhatsApp sin aviso de privacidad, IA ni terceros en el primer mensaje; sin consentimiento | T-08-18, T-08-19, T-08-06, T-08-08 / A-08-14, A-08-17 | bloquea lanzar | condicionada, con duda | S | código, texto, abogada | `fix/whatsapp-bot-privacy-and-retention` |
| L-08-03 | 8 | Número y mensajes de WhatsApp sin plazo ni STOP ni canal de derechos (`whatsapp.constants.ts:7-12`) | T-08-10 / A-08-15, A-08-18 | bloquea lanzar | subida por duda, condicionada | M | código, texto, decisión del titular | `fix/whatsapp-bot-privacy-and-retention` |
| L-08-06 | 8 | La landing promete horarios, envíos, alertas de stock y ventas «de la semana» que no existen | T-08-15, T-08-16 / A-08-19, A-08-13 | bloquea lanzar | subida por duda, condicionada | S | texto | `solo documentos o proceso (sin rama de código)` |
| L-08-09 | 8 | Plan de Google y uso para entrenar sin verificar; sin aviso en escaneo ni «crear con IA» (07 #51) | T-08-08, T-08-11 / A-08-01, A-08-03, A-08-05, A-08-06 | bloquea lanzar | condicionada, con duda | S | proceso, decisión del titular, texto, abogada | `solo documentos o proceso (sin rama de código)` |

### 3.2 bloquea cobrar (18)

| ID | Área | Brecha | Texto / app (refs) | Severidad | Firmeza | Esf. | Tipo | Rama tentativa |
|---|---|---|---|---|---|---|---|---|
| L-04-01 | 4 | Cl. 7.2 promete aviso por mail y en la app con 30 días; no existe aviso masivo ni fecha de vigencia | T-04-18, T-04-34, T-04-19 / A-04-10, A-04-13 | bloquea cobrar | condicionada, con duda | L | código + proceso + decisión del titular + abogada | `feature/terms-change-notice` |
| L-04-03 | 4 | `/accept-terms` no ofrece salida ni baja, aunque 7.3 lo promete | T-04-19, T-04-07 / A-04-11, A-04-12 | bloquea cobrar | con duda | S a M | código | `feature/legal-acceptance-history` |
| L-04-13 | 4 | Cerrar una tienda no toca la suscripción; el cierre forzado no avisa a compradores con pedidos abiertos | T-04-28, T-04-10 / A-04-14, A-04-16 | bloquea cobrar | firme | M | código + texto | `fix/subscription-lifecycle` |
| L-04-14 | 4 | Se vende «soporte prioritario» sin canal ni plazo | T-04-42, T-04-34 / A-04-23 | bloquea cobrar | condicionada | S a M | decisión del titular + texto | `feature/public-plans-page-and-commission-display` |
| L-05-01 | 5 | No hay botón de baja de suscripción; el mail de activación promete «gestionar desde el panel» | T-05-03, T-05-16, T-05-19 / A-05-03, A-05-23 | bloquea cobrar | condicionada | M | código + texto + abogada | `fix/subscription-lifecycle` |
| L-05-02 | 5 | Texto de baja dice «al final del período»; el código baja a FREE al recibir `cancelled` (`handle-subscription-preapproval-updated.service.ts:138-144`) | T-05-03 / A-05-04 | bloquea cobrar | firme | S (texto) o M (código) | texto o código + decisión del titular | `fix/subscription-lifecycle` |
| L-05-03 | 5 | Upgrade PRO→ENTERPRISE crea otro preapproval y pisa el id sin cancelar el viejo (`create-subscription-checkout.service.ts:80-91`); riesgo de doble cobro (lectura, no pro… | T-05-01 / A-05-07 | bloquea cobrar | firme | M | código | `fix/subscription-lifecycle` |
| L-05-04 | 5 | `createInvoiceData` sin llamador en producción: «Descargar factura» da 404 | T-05-02, T-05-13, T-05-15, T-05-22 / A-05-08, A-05-10 | bloquea cobrar | firme | M | código + decisión del titular | `feature/billing-documents-and-fee-records` |
| L-05-05 | 5 | PDF dice «FACTURA» con CUIT/domicilio de relleno, IVA 21% fijo y leyenda no fiscal en 8 pt | T-05-13 / A-05-09 | bloquea cobrar | condicionada | S-M | código + texto | `feature/billing-documents-and-fee-records` |
| L-05-07 | 5 | El débito sigue durante los 30 días de gracia de la baja de cuenta | T-05-14 / A-05-23 | bloquea cobrar | condicionada, subida por duda | S-M | código + texto | `fix/subscription-lifecycle` |
| L-05-08 (+ L-04-04) | 5 | Textos remiten a «Mi plan» para la comisión y ahí no figura; no hay página pública de planes | T-05-06 / A-05-02, A-05-12 | bloquea cobrar | condicionada | S-M | código + texto | `feature/public-plans-page-and-commission-display` |
| L-05-09 | 5 | Tooltip dice comisión «solo QR en caja»; el código también la aplica a la tienda online | T-05-05, T-05-20 / A-05-11, A-05-12 | bloquea cobrar | con duda | S | texto | `feature/public-plans-page-and-commission-display` |
| L-05-11 | 5 | Cl. 6.4 promete devolver la comisión proporcional; el código no la gestiona (lo resuelve MP); falta prueba en sandbox | T-05-08 / A-05-14, A-05-15, A-05-16 | bloquea cobrar | condicionada | S | proceso + texto + abogada | `solo documentos o proceso (sin rama de código)` |
| L-05-12 | 5 | El monto de `marketplace_fee` no se persiste: no se concilia ni se factura la comisión | T-05-05, T-05-07, T-05-09 / A-05-13 | bloquea cobrar | firme | M | código (migración) | `feature/billing-documents-and-fee-records` |
| L-05-14 | 5 | Régimen y comprobante «se informarán antes de cobrar»: nada informado; factura electrónica sin tramitar | T-05-02 / A-05-24, A-05-08 | bloquea cobrar | firme | M | proceso + decisión + abogada | `solo documentos o proceso (sin rama de código)` |
| L-05-16 | 5 | «Mi plan» no dice si el precio incluye IVA, la renovación automática ni la baja | T-05-02 / A-05-02 | bloquea cobrar | condicionada | S | texto + código | `feature/public-plans-page-and-commission-display` |
| L-07-05 | 7 | IDOR del comprobante de suscripción (`/api/billing/invoice/[paymentId]`) (une con H-05-a) | (no hay texto; es obligación… / A-07-26 | bloquea cobrar | firme | S | código | `fix/restrict-unauthenticated-actions` |
| L-08-08 (+ L-04-05) | 8 | Dos tablas de límites sobre el mismo contador (tarjeta 10/200/2000 vs Navi 20/100/1000); cualquiera agota la cuota del dueño por el bot | T-08-03, T-08-13 / A-08-20 | bloquea cobrar | condicionada, con duda | M | código, decisión del titular | `fix/ai-quota-and-disclosures` |

### 3.3 corregir pronto (51)

| ID | Área | Brecha | Texto / app (refs) | Severidad | Firmeza | Esf. | Tipo | Rama tentativa |
|---|---|---|---|---|---|---|---|---|
| L-01-03 | 1 | `02 §3.1` y `07` #42 dicen que ActivityLog guarda IP y navegador; el código nunca los escribe | T-01-04, T-01-10 / A-01-33 | corregir pronto | firme | S | texto | `solo documentos o proceso (sin rama de código)` |
| L-01-07 | 1 | Perfil privado igual muestra avatar, banner, nombre, ubicación; bio y avatar en metadatos; indexable | T-01-13 / A-01-83, A-01-84 | corregir pronto | firme | S | código (zona de Horacio: /u) | `fix/public-profile-defaults-and-privacy` |
| L-01-08 | 1 | Compras del POS atribuidas al perfil por email sin verificar | 02 §2.3 / A-01-85 | corregir pronto | firme | M | código + decisión (ya anotado: P-13) | `fix/public-profile-defaults-and-privacy` |
| L-01-11 | 1 | Cuenta e IP se crean antes de la pantalla de aceptación; registro sin casilla de consentimiento | T-01-11 / A-01-50 | corregir pronto | firme | S | decisión + texto | `feature/legal-acceptance-history` |
| L-01-14 | 1 | `02` promete «notas» de empleados sin pantalla; sueldo queda tras la baja | T-01-03 / A-01-17, A-01-62 | corregir pronto | firme | S | texto + decisión + abogada (ya 07 pregunta 48) | `fix/employee-permissions-and-user-data-exposure` |
| L-01-18 | 1 | IP de baja guarda toda la cabecera `x-forwarded-for` y valores de relleno | 02 §3.1 / A-01-31 | corregir pronto | firme | S | código | `fix/account-deletion-anonymization` |
| L-01-21 | 1 | Bloqueo de 7 años es solo una fecha que nada aplica; se atribuye al RGPD en código, mail y log sin base verificada | T-01-16, T-01-17 / A-01-93 | corregir pronto | condicionada | S | texto + decisión + abogada | `fix/account-deletion-anonymization` |
| L-01-23 | 1 | Pedidos, entregas, arrepentimientos y registro de actividad con nombre, email, teléfono y dirección sin plazo ni anonimización | T-01-08 / A-01-09, A-01-11, A-01-12, A-01-26, A-01-34 | corregir pronto | condicionada | M | decisión + código + abogada (ya 07 pregunta 40) | `fix/account-deletion-anonymization` |
| L-01-24 (+ L-08-04) | 1 | WhatsApp sin purga; `/api/ai/evict` no está en `vercel.json` (Navi 7/30/90 días solo en código) | T-01-24 / R-01-14, R-01-15 | corregir pronto | firme | S | código + decisión + texto | `fix/whatsapp-bot-privacy-and-retention` |
| L-01-28 | 1 | Canal de derechos es casilla personal; «Soporte» es «próximamente», sin formulario | T-01-19 / A-01-10 | corregir pronto | firme | S | proceso + código | `feature/data-rights-and-support-channel` |
| L-01-31 | 1 | `02 §5` omite DiceBear, Unsplash, Google Maps, staticimgly.com, mails de Supabase Auth y casilla de soporte; no dice qué dato va a cada uno | T-01-21 / A-01-11, A-01-12 | corregir pronto | firme | S | texto (y área 2 por cookies) | `solo documentos o proceso (sin rama de código)` |
| L-01-34 | 1 | Email de cuentas nuevas en logs de Vercel (`app/auth/callback/route.ts:188`) y email como `external_reference` en Mercado Pago | T-01-26 / A-01-11 | corregir pronto | firme | S | código | `fix/log-and-minor-data-hygiene` |
| L-02-03 | 2 | Política de cookies no lista `lz-auth-redirect-hop`, `deletion_pending`, `store_sidebar_collapsed` | T-02-02 / A-02-04, A-02-05, A-02-06, A-02-07, A-02-08 | corregir pronto | firme | S | texto (+ abogada) | `solo documentos o proceso (sin rama de código)` |
| L-02-04 | 2 | Política no lista varias claves de almacenamiento (atajos, Navi, borradores, POS, deviceId) | T-02-03 / A-02-13, A-02-17, A-02-21, A-02-26, A-02-28 | corregir pronto | firme | S | texto | `solo documentos o proceso (sin rama de código)` |
| L-02-05 | 2 | Política nombra a Facebook, deshabilitado | T-02-05 / A-02-38 | corregir pronto | firme | S | texto | `solo documentos o proceso (sin rama de código)` |
| L-02-07 | 2 | BotID corre en todo el cliente, no solo checkout y pedido | T-02-02 / A-02-30 | corregir pronto | firme | S | texto (o M código si se quiere acotar la carga) | `fix/cookie-consent-and-device-storage` |
| L-02-08 | 2 | Retirar el consentimiento no borra lo guardado; la elección no tiene fecha ni versión | T-02-06 / Desmarcar Funcionales no borr… | corregir pronto | firme | M | código | `fix/cookie-consent-and-device-storage` |
| L-02-09 | 2 | Cerrar sesión no limpia IndexedDB ni `localStorage` del POS (clientes y turnos en el dispositivo) | T-02-10, T-02-02 / A-02-29, A-02-25 | corregir pronto | firme | M | código + texto (borrar o advertir al cerrar sesión con pend… | `fix/cookie-consent-and-device-storage` |
| L-03-07 | 3 | Seguimiento público con solo el `orderId` expone montos, ítems y datos de cobro (alias, CBU, titular), sin límite de consultas | T-03-15 / A-03-22 | corregir pronto | firme | S a M | código | `feature/withdrawal-resolution-flow` |
| L-03-09 | 3 | Sin consentimiento ni renuncia al arrepentimiento para contenido digital; enlace real externo y compartible | T-03-18, T-03-20 / A-03-25 | corregir pronto | condicionada | M | código + texto + abogada | `feature/storefront-purchase-disclosures` |
| L-03-10 | 3 | «Quién responde», soporte de Lanzate, enlace a defensa del consumidor y privacidad solo en la página de arrepentimiento | T-03-08, T-03-15 / A-03-11, A-03-14, A-03-20 | corregir pronto | firme | S | código + texto | `feature/storefront-purchase-disclosures` |
| L-03-11 | 3 | Ticket «Comprobante de Venta» sin leyenda de no fiscal ni datos de la tienda | T-03-03 / A-03-28 | corregir pronto | firme | S | código | `feature/storefront-purchase-disclosures` |
| L-03-12 | 3 | Sin mail al comprador al cancelar, reembolsar o resolver arrepentimiento | T-03-10, T-03-13 / A-03-19, A-03-21 | corregir pronto | firme | M | código | `feature/withdrawal-resolution-flow` |
| L-03-13 | 3 | Ficha muestra precio sin IVA («+ IVA»), recargo por medio de pago y vigencia de oferta recién en el checkout | T-03-02, T-03-04 / A-03-03, A-03-04, A-03-05 | corregir pronto | condicionada | M | código + decisión | `feature/storefront-purchase-disclosures` |
| L-03-14 | 3 | Sin plazos de entrega ni dónde cargarlos | T-03-02 / A-03-26 | corregir pronto | condicionada | M | código | `feature/storefront-purchase-disclosures` |
| L-03-16 | 3 | Plazo de arrepentimiento: la app y los textos dicen 10 días; la fuente abierta muestra el texto original de 1993 con 5 en el art. 34 (texto vigente no comprobado) | T-03-09, T-03-18, T-03-19 / A-03-15 | corregir pronto | condicionada | S | código + abogada | `feature/withdrawal-resolution-flow` |
| L-04-06 | 4 | «Mi plan» omite cajas por sucursal y atributos por producto; nombres de plan inconsistentes | T-04-08, T-04-09 / A-04-04, A-04-05 | corregir pronto | firme | S | código + texto | `feature/public-plans-page-and-commission-display` |
| L-04-11 | 4 | Subdominios `lanzate`, `mercadopago`, `google`, `facebook` no reservados | T-04-33, T-04-24 / A-04-20 | corregir pronto | firme | S | código (lista) | `feature/report-and-content-removal` |
| L-04-16 | 4 | Un solo texto legal para todos los idiomas (falta columna `locale`, branch-plan:428) | T-04-41, T-04-07 / A-04-24 | corregir pronto | firme | M | código (migración, zona compartida) + texto | `feature/legal-acceptance-history` |
| L-05-06 | 5 | No se avisa un cobro rechazado; `PAUSED` mantiene el plan sin límite | T-05-04, T-05-23 / A-05-06, A-05-04 | corregir pronto | firme | M | código | `fix/subscription-lifecycle` |
| L-05-13 | 5 | Con IVA, 1% nominal serían 1,21% y la pantalla muestra solo la nominal | T-05-05 / A-05-11, A-05-12, A-05-24 | corregir pronto | firme | S | código + texto | `feature/public-plans-page-and-commission-display` |
| L-05-15 | 5 | `Payment` e `Invoice` sin plazo de conservación; `Invoice` guarda nombre, mail y CUIT sin anonimizar | T-05-14, T-05-15 / A-05-23, A-05-10 | corregir pronto | firme | M | decisión + código + abogada | `feature/billing-documents-and-fee-records` |
| L-06-03 | 6 | Reseñas a medias: sin UI para crearlas, nadie mueve `ReviewStatus`; `createReviewAction` compara `authUser.id` con `order.userId` (lectura, no probado) | T-06-09 / A-06-02, A-06-05 | corregir pronto | firme | M | código + texto + decisión + abogada | `feature/report-and-content-removal` |
| L-06-05 | 6 | Seguimientos incompletos: campana de solicitudes oculta (`SHOW_FOLLOW_REQUESTS_BELL = false`), rechazar borra y permite reenviar sin límite, sin quitar seguidor ni bloqu… | T-06-14 / A-06-06 | corregir pronto | firme | M | código (zona de Horacio: /u) | `fix/public-profile-defaults-and-privacy` |
| L-06-07 | 6 | `LikeEvent` guarda quién dio me gusta a qué, sin plazo, lector ni purga, para una «reputación» que ningún texto declara | T-06-09, T-06-10 / A-06-07, A-06-08 | corregir pronto | condicionada | S | decisión + código + texto | `fix/public-profile-defaults-and-privacy` |
| L-06-09 | 6 | Ningún texto cubre el contenido de compradores ni la capa social (licencia, responsabilidad, feed, `LikeEvent`) | T-06-03, T-06-05, T-06-10 / A-06-01, A-06-02, A-06-09, A-06-10 | corregir pronto | firme | M | texto + abogada | `solo documentos o proceso (sin rama de código)` |
| L-06-10 | 6 | Interruptor y pestaña «Comentarios» prometen una función inexistente; `showComments` nace en `true` | T-06-12, T-06-13, T-06-15 / A-06-13 | corregir pronto | firme | S | texto + decisión | `fix/public-profile-defaults-and-privacy` |
| L-06-13 | 6 | Reseñas siguen públicas tras la baja; el perfil sigue público durante los 30 días de gracia | T-06-11, T-06-09 / A-06-05, A-06-12 | corregir pronto | condicionada | S a M | código + texto + abogada | `fix/account-deletion-anonymization` |
| L-07-04 | 7 | Sin tope de delegación: `can_manage_employees` puede invitar un MANAGER con todos los permisos | T-07-03 / A-07-22 | corregir pronto | firme | M | código + decisión del titular (qué puede delegar un gerente… | `fix/employee-permissions-and-user-data-exposure` |
| L-07-06 (+ L-01-27) | 7 | OTP con `Math.random`, sin tope de intentos, en claro y sin purga (`otp_codes`) | T-07-16, T-07-10 / A-07-11 | corregir pronto | firme | S | código (crypto.randomInt, contador de intentos, vencimiento… | `fix/auth-hardening` |
| L-07-07 | 7 | Mail de restablecimiento y formulario de contacto sin BotID ni límite propio | T-07-16 / A-07-03 | corregir pronto | firme | S | código | `fix/auth-hardening` |
| L-07-08 | 7 | Facebook deshabilitado solo en el botón (ruta `app/api/auth/facebook` sigue) | T-07-01 / A-07-10 | corregir pronto | condicionada | S | código + texto (ya anotado en 06 §14.6) | `fix/auth-hardening` |
| L-07-09 | 7 | Ruta del arrepentimiento llama a `checkBotId()` pero no está en `initBotId.protect` | T-07-16, T-07-18 / A-07-15 | corregir pronto | condicionada | S | código (área 3 / zona de tienda pública) | `fix/auth-hardening` |
| L-07-10 | 7 | Sin plan de incidentes, `security.txt` ni contacto de seguridad; Privacidad §9 promete avisar | T-07-17 / A-07-32 | corregir pronto | condicionada | M | proceso + texto + abogada | `solo documentos o proceso (sin rama de código)` |
| L-07-12 (+ L-01-13) | 7 | `receipts` y `payment-qr` con `getPublicUrl`, sin validación de tipo y tamaño a la vista (une con L-01-13) | T-07-11, T-07-13 / A-07-27, A-07-28 | corregir pronto | condicionada | M | código + verificación en consola | `fix/public-buckets-and-uploads` |
| L-07-13 (+ L-03-08) | 7 | Reclamo de pedidos por mail sin comprobar `email_confirmed_at` | T-07-17 / A-07-35 | corregir pronto | condicionada | S | código + verificación en consola (área 3) | `fix/order-claim-email-confirmation` |
| L-07-14 | 7 | A1 de Supabase y `AUTH_HANDOFF_SECRET` pendientes antes de dev→main | (promesa del plan de merge, n… / 2.1 (A1, AUTH_HANDOFF_SECRET) | corregir pronto | firme | S | proceso | `solo documentos o proceso (sin rama de código)` |
| L-07-15 | 7 | Sin `ORDER_IP_HASH_SECRET` se saltean en silencio los límites por IP | T-07-15, T-07-16 / A-07-16 | corregir pronto | condicionada | S | proceso (+ aviso en el log) | `solo documentos o proceso (sin rama de código)` |
| L-08-05 | 8 | Baja de cuenta y cierre de tienda no tocan conversaciones de Navi ni de WhatsApp | T-08-05, T-08-09 / A-08-10 | corregir pronto | firme | M | código | `fix/whatsapp-bot-privacy-and-retention` |
| L-08-07 | 8 | El bot atiende cualquier subdominio, incluso tiendas cerradas, sin ajuste por tienda | T-08-02 / A-08-16 | corregir pronto | firme | S | código, texto | `fix/ai-quota-and-disclosures` |
| L-08-12 | 8 | Escaneo y «crear con IA» no figuran en las finalidades de Privacidad | T-08-07 / A-08-05, A-08-06 | corregir pronto | firme | S | texto | `fix/ai-quota-and-disclosures` |

### 3.4 puede esperar (29)

| ID | Área | Brecha | Texto / app (refs) | Severidad | Firmeza | Esf. | Tipo | Rama tentativa |
|---|---|---|---|---|---|---|---|---|
| L-01-12 | 1 | Edad: declaración sin verificación, reintentos libres, cálculo por hora local | T-01-12 / A-01-54, A-01-55 | puede esperar | firme | S | decisión + código | `fix/log-and-minor-data-hygiene` |
| L-01-16 | 1 | `02` no distingue los mails de Supabase Auth ni su proveedor | 02 §5 (lista Resend; Supabase… / A-01-70, A-01-74 | puede esperar | firme | S | texto + proceso | `solo documentos o proceso (sin rama de código)` |
| L-01-17 | 1 | `clientIpHash` en Order y WithdrawalRequest sin plazo ni purga | 02 §3.2 (hash de IP no permit… / A-01-34 | puede esperar | firme | S | texto + decisión | `fix/log-and-minor-data-hygiene` |
| L-01-19 | 1 | Mails cargan logo desde `lanzate.app`; pie sin titular ni enlace a la política | 02 §3.3 / A-01-74 | puede esperar | firme | S | texto | `solo documentos o proceso (sin rama de código)` |
| L-01-32 | 1 | Texto dice «mensajes y fotos» a Navi; el código manda solo texto (la foto va en el escaneo de producto); entrenamiento de Gemini no verificado | T-01-25 / A-01-11 | puede esperar | firme | S | texto + abogada | `solo documentos o proceso (sin rama de código)` |
| L-01-33 | 1 | Bienvenida y primer producto sin baja ni preferencia; hoy no hay mails comerciales ni waitlist; formulario de contacto sin aviso verificado | T-01-23 / A-01-12, A-01-13 | puede esperar | condicionada | S | texto + decisión + código | `solo documentos o proceso (sin rama de código)` |
| L-02-10 | 2 | `legal/03` dice que el enlace de preferencias es «hoy inexistente» y ya existe | T-02-06 / A-02-45 | puede esperar | firme | S | texto | `solo documentos o proceso (sin rama de código)` |
| L-02-11 | 2 | `00` §6 desfasado respecto del banner de hoy | T-02-11 / A-02-41, A-02-42 | puede esperar | firme | S | texto (la etapa 16 actualiza 00) | `solo documentos o proceso (sin rama de código)` |
| L-03-15 | 3 | Moneda fija en ARS y sin país en la dirección | Spec regla 7 (otros países) / A-03-01, A-03-29 | puede esperar | firme | S | decisión del titular | `feature/storefront-purchase-disclosures` |
| L-04-12 | 4 | Logos de terceros en la landing, incluido Facebook (login deshabilitado) | T-04-33, T-04-44 / A-04-21 | puede esperar | condicionada | S | texto + decisión del titular + proceso | `solo documentos o proceso (sin rama de código)` |
| L-04-15 | 4 | No se pueden exportar productos, pedidos ni clientes | T-04-30 / A-04-17 | puede esperar | firme | M | código | `feature/data-rights-and-support-channel` |
| L-04-17 | 4 | El código no distingue país ni moneda | T-04-35, T-04-05 / A-04-25 | puede esperar | firme | S | decisión del titular + texto | `solo documentos o proceso (sin rama de código)` |
| L-05-10 (+ L-04-07) | 5 | El 2% escrito a mano en `commissionNote` (es:3597, en:3588, clave sin uso), comentarios, `.env.example:167-171`, docs | T-05-21 / A-05-12 | puede esperar | condicionada | S | código + texto | `feature/commission-1-percent` |
| L-05-17 | 5 | Mail de contracargo afirma cómo actúa MP; el contracargo se registra como reembolso total sin devolver stock | T-05-24, T-05-10 / A-05-17 | puede esperar | firme | S | texto + proceso | `solo documentos o proceso (sin rama de código)` |
| L-05-18 | 5 | Desconectar MP no revoca la autorización ni avisa al titular | T-05-10 / A-05-18 | puede esperar | firme | S | texto | `solo documentos o proceso (sin rama de código)` |
| L-05-19 | 5 | `order_payment_webhook_events` guarda el payload sin plazo de borrado | (ningún texto) / A-05-19 | puede esperar | firme | S-M | decisión + código | `feature/billing-documents-and-fee-records` |
| L-06-08 | 6 | Reputación de compradores para dueños y empleados anunciada, no existe en el código | Ninguno; anuncio en refactor-… / A-06-19 | puede esperar | firme | S | decisión + abogada | `fix/public-profile-defaults-and-privacy` |
| L-06-11 | 6 | La reseña viaja completa al navegador (`userId`, `orderId`); `limit` sin tope | n/a / A-06-05 | puede esperar | firme | S | código (zona de Horacio: tienda pública) | `fix/public-profile-defaults-and-privacy` |
| L-06-12 | 6 | Mail de soporte lleva nombre, email y mensaje del visitante en la URL; mensaje sin máximo de largo | n/a (01 L-01-33 ya anota el f… / A-06-15 | puede esperar | firme | S a M | código | `feature/data-rights-and-support-channel` |
| L-06-14 | 6 | Flyer sin brecha firme; nota sobre el material descargado | T-06-03 / A-06-16 | puede esperar | firme | S | texto | `solo documentos o proceso (sin rama de código)` |
| L-07-16 | 7 | Sin CSP ni cabeceras propias | T-07-11 / A-07-37 | puede esperar | firme | S | código | `fix/log-and-minor-data-hygiene` |
| L-07-17 | 7 | Sin mail de «tu contraseña cambió» | T-07-19 / A-07-34 | puede esperar | firme | S a M | código | `fix/auth-hardening` |
| L-07-18 | 7 | `matcher` de `proxy.ts` con punto sin escapar y `/notifications` fuera de `PROTECTED_ROUTES` | (ninguno) / A-07-38 | puede esperar | firme | S | código (proxy.ts: zona de autenticación, avisar a Horacio) | `fix/auth-hardening` |
| L-07-19 | 7 | 14 archivos `'use server'`; 8 acciones sin sesión hoy sin importar desde el cliente | (ninguno) / A-07-39 | puede esperar | firme | S | código | `fix/restrict-unauthenticated-actions` |
| L-07-20 | 7 | `oauth-photo` sin tope de tamaño; seguimiento de pedido sin límite | (ninguno) / A-07-29, A-07-36 | puede esperar | firme | S | código | `fix/restrict-unauthenticated-actions` |
| L-07-21 | 7 | Permisos de agente de soporte y de publicar legales atados a lista de mails en el código | T-07-02 / A-07-40 | puede esperar | firme | S | código + decisión | `fix/log-and-minor-data-hygiene` |
| L-08-11 | 8 | Un número de WhatsApp queda atado a la primera tienda | T-08-04, T-08-02 / A-08-12, A-08-16 | puede esperar | firme | S | código | `fix/whatsapp-bot-privacy-and-retention` |
| L-08-13 | 8 | El texto promete resúmenes de conversación que no se generan | T-08-05, T-08-09 / A-08-07 | puede esperar | firme | S | texto | `solo documentos o proceso (sin rama de código)` |
| L-08-14 | 8 | Cuatro modelos de Gemini con valores fijos y una sola variable que cambia dos | (sin texto) / A-08-02, A-08-05 | puede esperar | firme | S | código | `fix/ai-quota-and-disclosures` |

## 4. Solapes unidos

Cada fila une brechas que se arreglan con el mismo cambio. El ID principal es el que figura en la tabla; los absorbidos siguen siendo citables en su informe.

| Principal | Absorbe | Motivo | Severidad resultante |
|---|---|---|---|
| L-07-03 | L-01-15 | misma lectura de pedidos sin permiso fino (mail y teléfono del comprador) | bloquea lanzar |
| L-01-26 | L-02-06 | el mismo email como semilla de DiceBear guardado en `avatarUrl` | bloquea lanzar |
| L-05-08 | L-04-04 | la comisión no se ve antes de operar ni hay página pública de planes | bloquea cobrar |
| L-05-10 | L-04-07 | bajar la comisión a 1% (rama decidida) | puede esperar |
| L-08-08 | L-04-05 | dos tablas de tope de IA sobre el mismo contador | bloquea cobrar |
| L-01-09 | L-04-02 | sin historial de la versión aceptada (Términos y Privacidad) | bloquea lanzar |
| L-07-13 | L-03-08 | reclamo de pedidos por mail sin comprobar correo confirmado | corregir pronto |
| L-07-12 | L-01-13 | buckets `receipts` y `payment-qr` públicos sin validación | corregir pronto |
| L-01-29 | L-08-10 | transferencia internacional (Google y Meta incluidos) | bloquea lanzar |
| L-01-06 | L-06-04 | perfil público que nace público y compras completadas en el feed | bloquea lanzar |
| L-01-24 | L-08-04 | retención de conversaciones y `/api/ai/evict` sin programar (confirmado: `vercel.json` no lo tiene) | corregir pronto |
| L-07-06 | L-01-27 | tabla `otp_codes` en claro y sin purga | corregir pronto |
| L-01-04 | L-01-05 | la fila completa de `User` viaja al navegador (empleados e invitaciones) | bloquea lanzar |
| L-06-01 | L-04-10, L-06-02 | canal de denuncia, suspensión y retiro de contenido | bloquea lanzar |

No se unen, pero se arreglan juntas (relacionadas): L-05-13 con L-05-10 (IVA sobre el 1%), L-03-07 con L-07-20 (seguimiento de pedido sin límite), L-01-10 con L-03-01 (aceptación en el checkout), L-05-04 con L-05-05 (comprobante).

## 5. Hallazgos para otra área, repartidos por el coordinador

Los ítems de la sección 9 («Hallazgos para otra área») de los 8 informes se repartieron así. Los que ya son una brecha con ID figuran como tal; los nuevos llevan `H-C-nn`. Ningún informe ajeno se editó: el destino es esta tabla.

| ID | Qué | Origen → destino | Dónde queda | Severidad |
|---|---|---|---|---|
| H-C-01 | Listado de pedidos sin permiso fino | 1 → 7 | L-07-03 (unida con L-01-15) | bloquea lanzar |
| H-C-02 | Fila completa de `User` al navegador (empleados, invitaciones) | 1 → 7 | L-01-04 (unida con L-01-05) | bloquea lanzar |
| H-C-03 | La sesión no se invalida al quitar a un empleado (`branch-plan.md:711`, P-07; `Grep signOut` en `features/employees`: 0) | 1 → 7 | rama de permisos de empleados | corregir pronto |
| H-C-04 | `listConversationsForStore` no filtra por usuario (`list-conversations-for-store.data.ts:26-30`): el arreglo de L-07-01 tiene que filtrar por usuario **y** por tienda | 8 → 7 | alcance de L-07-01 | bloquea lanzar |
| H-C-05 | `getQuotaStatusAction` y `getNaviStoreListAction` aceptan `userId` del cliente (`get-quota-status.action.ts:31-37`, `get-navi-store-list.action.ts:21-26`) | 8 → 7 | alcance de L-07-01 | bloquea lanzar |
| H-C-06 | Descarga de comprobantes sin comprobar dueño (H-05-a) | 5 → 7 | L-07-05 | bloquea cobrar |
| H-C-07 | `MP_PAYER_EMAIL_OVERRIDE` no debe estar definida en producción (`create-subscription-checkout.service.ts:66`): verificación de 5 minutos en Vercel | 5 → 1, 7 | proceso (sin rama) | corregir pronto |
| H-C-08 | El mail del usuario se escribe en el log de Vercel (`app/auth/callback/route.ts:188`) y es `external_reference` de la suscripción | 7, 5 → 1 | L-01-34 | corregir pronto |
| H-C-09 | Callback de borrado de Facebook guarda IP `0.0.0.0` y el id de Facebook en `additionalData` (`data-deletion/route.ts:87-96`) | 7 → 1 | junto a L-07-08 (Facebook deshabilitado) | puede esperar |
| H-C-10 | Sueldo de empleados visible para quien tiene `can_manage_employees` (`edit-employee-dialog.tsx:61`, `:145`) | 7 → 1 | L-01-14 y L-07-04 (decisión del titular) | corregir pronto |
| H-C-11 | Permisos de agente de soporte y de publicar legales atados a mails escritos en el código (`lanzate-agents.ts`, `publish-legal-content.action.ts:19`) | 4 → 1, 7 | L-07-21 | puede esperar |
| H-C-12 | `MP_TOKEN_ENCRYPTION_KEY` cifra tokens y firma el `state` del OAuth (`connect-state.ts:17`) | 7 → 5 | anotar; separar claves si se rota | puede esperar |
| H-C-13 | El flyer limita uso en memoria por instancia (`route.ts:34`); no cubre varias instancias | 6 → 7 | anotar | puede esperar |
| H-C-14 | El webhook de WhatsApp no limita por número y procesa después de responder 200 sin `waitUntil` (`webhook/route.ts:88-93`; lectura, no probado) | 8 → 7 | rama del bot de WhatsApp | corregir pronto |
| H-C-15 | La comisión se calcula sobre el saldo con recargo por medio de pago (`get-storefront-mp-payment-link.service.ts:93`) y el comprador no la ve | 5 → 3 | decidir junto con L-05-08 | puede esperar |
| H-C-16 | El cierre forzado de tienda no avisa a compradores con pedidos abiertos (`force-close-abandoned-stores.service.ts:119-130`) | 4 → 3 | L-04-13 | bloquea cobrar |
| H-C-17 | Mails al comprador fijos en español (`OrderConfirmationEmail.tsx:14-125`) | 3 → 4 | familia de L-04-16 | puede esperar |
| H-C-18 | Navi y el bot no tienen fuente sobre planes ni comisión (H-05-c) | 5 → 8 | anotar | puede esperar |
| H-C-19 | Enlace de descarga digital externo y compartible (H-07-b) | 7 → 3 | L-03-09 | corregir pronto |
| H-C-20 | Un `Notification` de plataforma (para el aviso masivo de L-04-01) sumaría una tabla con `onDelete: Cascade` hacia `User` (`schema:2257`): decidir antes de diseñarla | 4 → 1 | nota de diseño de L-04-01 | corregir pronto |
| H-C-21 | `lanzate-agents`, `LikeEvent` sin FK y `ProductReview` con `Cascade`: tres patrones distintos de borrado hacia `User` | 1, 6 | D-C1 a D-C3 del informe 06 (etapa 14) | decisión |
| H-C-22 | `provisional/README.md:21` dice que toda publicación obliga a reaceptar; solo vale para Términos (`private-shell.tsx:55`) | 4 → coordinador | corregir en el README de la propuesta (etapa 13) y en L-01-09 | texto |
| H-C-23 | `launch-roadmap-2026-11.md:116` (R-37) dice que hay tablas de comentarios y no es cierto; `branch-plan.md:301` (notifications-ui «pendiente») está desactualizado | 4, 6 → coordinador | avisar a Arturo y a Horacio; no se edita acá | docs ajenos |
| H-C-24 | Mapa de integraciones del README: Google Maps es un `<iframe>` (`branch-hero-card.tsx:21`) y `@imgly/background-removal` baja modelos de `staticimgly.com`; comentario engañoso en `lib/supabase/client.ts:6-7` | 2 → coordinador | corregir en la etapa de cierre (README de la auditoría) | texto |
| H-C-25 | El QR del bot precarga «Hola! Quisiera hacer una consulta sobre {subdominio}» y el resolvedor toma «quisiera» como subdominio (`resolve-store.service.ts:40-41`); no es legal | 8 → producto | probar a mano | no legal |

## 6. Qué se puede abrir o cobrar hoy

Se toma como «hoy» `dev` v0.116.0 más lo que cambie el informe 09 (PR #595). **Esto no es un permiso para lanzar**: es la lista de condiciones que salen de las severidades, para que Arturo y Horacio decidan.

### 6.1 Para abrir al público (33 «bloquea lanzar»)

Agrupadas por tema; los IDs entre paréntesis están en la tabla de la sección 3.

1. **Accesos que hoy no piden sesión o permiso** (arreglo de código, chico): L-07-01, L-07-02, L-07-03, L-01-04. Son los cuatro hallazgos que una lectura independiente confirmó en el código.
2. **Baja de cuenta y anonimización**: L-01-01, L-01-02, L-01-20, L-01-22. Condición mínima: que el texto diga lo que de verdad pasa, y que se sepa si el `cron.job` de `anonymize_pending_deletions()` corre en producción (consola de Supabase).
3. **Datos del comprador y privacidad en el checkout y el bot**: L-01-10, L-03-01, L-08-02, L-08-03, L-01-09, L-01-25, L-01-29, L-01-30. Dos de ellas, L-01-29 y L-01-30 (transferencias y AAIP), son de proceso y abogada, no de código.
4. **Perfil público y capa social**: L-01-06, L-06-06, L-06-01, L-01-26. Decisión de Arturo y Horacio sobre valores por defecto y edad; el avatar de DiceBear con el email es el único firme sin condición.
5. **Cookies y almacenamiento**: L-02-01, L-02-02 (condicionadas a la respuesta de la abogada, pregunta 54 y 56 de `07`).
6. **Compra en tienda**: L-03-02, L-03-03, L-03-04, L-03-05, L-03-06, L-04-08. El comprador debe saber a quién le compra, qué condiciones acepta y cómo se arrepiente; hoy la tienda no puede responder un arrepentimiento (L-03-06).
7. **IA y publicidad**: L-08-01, L-08-06, L-08-09. L-08-06 es de texto: la landing promete funciones que no existen.
8. **Texto con marcador visible**: L-04-09 (`provisional/01:88`, un cambio de texto de minutos).
9. **Copias y recuperación**: L-07-11 (R-02, Supabase Pro). No hay evidencia en el repo; es de consola y de presupuesto.

Además, antes del merge `dev` → `main`: `AUTH_HANDOFF_SECRET` (32 caracteres o más) en Vercel, límites de Supabase, revisión de seguridad de Horacio, `CRON_SECRET`, `MP_RECONCILE_SECRET`, `ORDER_IP_HASH_SECRET`, R-02 y el valor A1 (L-07-14, L-07-15).

### 6.2 Para cobrar (18 «bloquea cobrar»)

1. **Baja y ciclo de la suscripción**: L-05-01, L-05-02, L-05-03, L-05-07, L-04-13. L-05-03 (doble cobro posible en el upgrade) es el único que puede costar plata a un usuario hoy; hay que probarlo en sandbox de Mercado Pago antes de cobrar.
2. **Lo que el usuario ve antes de pagar**: L-05-08, L-05-09, L-05-16, L-04-14. Comisión, impuestos, renovación automática y qué incluye «soporte prioritario».
3. **Comprobantes y régimen**: L-05-04, L-05-05, L-05-14, L-05-12, L-07-05. Si no se decide el comprobante (factura de ARCA o recibo no fiscal) con el contador, no se activa «Descargar factura» y se quita la promesa del texto.
4. **Comisión del marketplace**: L-05-11 (devolución proporcional, a probar en sandbox) y L-05-12 (guardar el monto de `marketplace_fee`).
5. **Cambios de condiciones y salida**: L-04-01 (aviso con 30 días), L-04-03 (`/accept-terms` sin salida).
6. **Topes de IA**: L-08-08. Una sola tabla de límites; «Mi plan» debe mostrar lo que el chat entrega.

### 6.3 Lo que ya está bien (comprobado en los informes)

- El webhook de Mercado Pago rechaza sin firma en producción (`app/api/mercadopago/route.ts:79-81`).
- El webhook de WhatsApp verifica la firma de Meta y la ruta del chat verifica acceso (`app/api/ai/chat/route.ts:127-134`).
- La edad de 18 se exige al dar sesión en el dominio de cada tienda (`issue-store-session.service.ts:116-126`).
- Cerrar las otras sesiones al cambiar la contraseña ya está (`close-other-sessions.service.ts:10`).
- El plazo de arrepentimiento de la app (10 días) coincide con el art. 34 vigente de la Ley 24.240, leído en InfoLEG el 2026-12-12 (vía resumidor, a reconfirmar).

## 7. Otros países (matriz transversal)

Hallazgo que sostiene todo: **el código no distingue países** (`User` y `Store` sin campo de país, moneda `ARS` fija, `es` y `en` solo en la interfaz). Hoy no hay evidencia de usuarios de otros países, pero nada permite saber quién lo es. Todas las normas son «a confirmar».

| Tema | Qué cambia por país o región | Áreas | Brecha o hallazgo que lo sostiene | Norma |
|---|---|---|---|---|
| Sin dato de país | No se puede aplicar un régimen distinto ni responder a un incidente que toque varias jurisdicciones | 1, 3, 4, 5, 6, 7, 8 | L-03-15, L-04-17, A-05-22, A-07-32 | n/a |
| Protección de datos (UE, Brasil, EE. UU. y otros) | Base legal, información y derechos propios; representante local si se ofrece el servicio en la UE | 1, 4 | L-01-25, L-01-29, L-01-30; el código de baja cita el RGPD (`deletion.constants.ts:55`) sin base verificada (L-01-21) | RGPD y LGPD: a confirmar |
| Transferencias fuera de Argentina | Supabase, Vercel, Resend, Google, Meta, DiceBear, Unsplash, `staticimgly.com` | 1, 2, 8 | L-01-29 (+ L-08-10), L-01-31 | art. 12 Ley 25.326 (regla general leída en fragmento); excepciones: a confirmar |
| Cookies y consentimiento | En la UE, consentimiento previo para lo no esencial; hoy lo «funcional» no depende de la casilla | 2 | L-02-01, L-02-02 | Directiva 2002/58/CE y RGPD: a confirmar |
| Consumidor extranjero | Derechos de desistimiento e información propios; el texto de arrepentimiento solo cita el plazo argentino | 3, 4 | L-03-04, L-03-05, L-04-17 | Directiva 2011/83/UE, CDC de Brasil: a confirmar |
| Ley aplicable y foro | La cl. 18 remite a tribunales argentinos; puede no ser oponible a un consumidor de otro país | 4, 5 | L-04-17 | a confirmar |
| Moneda, impuestos y facturación | Solo ARS y Mercado Pago Argentina; IVA 21% fijo; sin identificador fiscal extranjero | 3, 5 | L-05-05, L-05-13, L-03-15 | a confirmar |
| Contenido de usuarios | Mecanismos de aviso y retiro, supresión, perfiles de menores, reputación | 6 | L-06-01, L-06-06, L-06-07, L-06-13 | DSA, Marco Civil, COPPA: a confirmar |
| Menores | Edad de consentimiento digital propia de cada país | 1, 6, 8 | L-01-12, L-06-06 | RGPD art. 8, COPPA, LGPD: a confirmar |
| IA y mensajería | Aviso de que se habla con una IA; condiciones de Meta y de Google | 8 | L-08-01, L-08-02, L-08-09 | Reglamento (UE) 2024/1689 art. 50: a confirmar |
| Aviso de incidentes | Plazos y destinatarios por jurisdicción | 7 | L-07-10 | a confirmar |
| Idioma | Interfaz `es` y `en`; texto legal único en español; mails al comprador solo en español | 3, 4 | L-04-16, H-C-17 | a confirmar |

## 8. Coherencia entre informes

- **Método:** lectura de las secciones 9 de los 8 informes, de las 8 verificaciones y de `hallazgos-corrientes.md`, más `Grep` puntual sobre lo que más se cruza.
- **Contradicciones ya resueltas por las verificaciones:** Google Maps (iframe solo en el panel interno de sucursales, no un enlace); plazo de arrepentimiento (L-03-16, 10 días); alcance de L-07-03 (lista, detalle e impresión); `orders-unclaim` existe; el mail de cierre de tienda sí dice que es permanente; la compuerta de edad existe en la sesión de tienda.
- **Comprobado por el coordinador:** `vercel.json` tiene 7 tareas programadas y ninguna es `/api/ai/evict` (L-01-24 y L-08-04, unidas); `QUOTA_LIMITS` está en `features/ai-assistant/constants/ai-assistant.constants.ts:16` y los topes de «Mi plan» salen de `accountLimits.constants.ts:37-59` (L-08-08).
- **Dos informes, una misma cosa:** 14 solapes unidos (sección 4). No apareció una contradicción nueva entre informes al leer las tablas.
- **Límite del control:** no se comparó línea por línea cada afirmación de los 8 informes contra las demás; eso lo cubren las verificaciones por área y el control de la etapa 16.

## 9. Verificación de las severidades que subió el coordinador

Regla del spec: toda severidad elevada que no pasó por una verificación se comprueba antes de cerrar.

| ID | Qué se subió | Cómo se verificó |
|---|---|---|
| L-01-02 | corregir pronto → bloquea lanzar (duda) | está en `verificacion/01-datos-personales-verif.md` |
| L-01-09 | corregir pronto → bloquea lanzar (duda), con L-04-02 | idem (01) y `04-…-verif.md` |
| L-01-25 | corregir pronto → bloquea lanzar (duda) | idem (01) |
| L-08-01 | corregir pronto → bloquea lanzar (duda) | `verificacion/08-ia-y-whatsapp-verif.md` |
| L-08-06 | corregir pronto → bloquea lanzar (duda) | idem (08) |
| L-08-03 | corregir pronto → bloquea lanzar (duda) | **este coordinador**: `whatsapp.constants.ts:7-12` dice que las sesiones «nunca se borran»; `Grep` de STOP, baja, `deleteMany` y similares en `features/whatsapp-bot`: 0 coincidencias |
| L-05-07 | corregir pronto → bloquea cobrar (duda, condicionada a Disp. 954/2025) | **este coordinador**: el SQL `add_deletion_cron.sql` no menciona suscripciones; el único camino que las corta es el cron `/api/billing/cancel-anonymized-subscriptions` (`vercel.json:4`), que actúa después de anonimizar y por lo tanto depende de L-01-22 |
| L-01-29 y L-06-01 | unidas con L-08-10, L-04-10 y L-06-02 | las tres ya estaban verificadas en su área (04, 06 y 08) |

Cada «bloquea lanzar» y «bloquea cobrar» ya pasó por la verificación de su área (100% de las brechas bloqueantes).

## 10. Cambios posteriores a la base auditada

La auditoría tomó `dev` v0.116.0 (`c9ce2b8bff`). Al 2026-12-12, `origin/dev` está en v0.117.0 (`1aaa7fc0e`) y entró un solo PR:

| Cambio | Qué toca | Brechas que puede afectar | Estado |
|---|---|---|---|
| PR #595, `feature/offline-compliance` (v0.117.0, 53 commits): service worker, catálogo del POS en el aparato, cola de ventas, cierre de sesión local, manifest PWA | datos en el aparato, almacenamiento, cierre de sesión | L-02-09 pasa a **parcial**; L-02-04 se agranda; L-07-18 sin cambio (el punto sin escapar sigue en `proxy.ts:214`) | analizado en `09-cambios-posteriores-pr595-offline.md` |

**Hallazgos nuevos del informe 09** (7, ninguno «bloquea lanzar» ni «bloquea cobrar»; lectura de un agente, **sin segunda lectura del coordinador todavía**):

| ID | Qué | Severidad |
|---|---|---|
| L-09-01 | El service worker guarda el HTML de `/dashboard`, `operations`, `/stores/<sub>` y `/new-sale` y lo sirve sin mirar la sesión si falla la red; solo se borra al cerrar sesión desde el botón | corregir pronto |
| L-09-02 | «Cerrar sesión igual» con pendientes conserva la cola `lanzate_pos` (nombre, email, teléfono, dirección y notas del comprador) sin vencimiento ni aviso | corregir pronto (condicionada) |
| L-09-03 | El cierre local (sin red) no revoca la sesión en el servidor | corregir pronto |
| L-09-04 | `provisional/03` §1.1 y §2.1 punto 6 y `provisional/02` §7.6 no nombran service worker, caché de páginas, catálogo ni email guardado | corregir pronto (texto) |
| L-09-05 | La precarga corre sola en todo aparato del panel y pide almacenamiento persistente; no hay elección | corregir pronto (condicionada) |
| L-09-06 | Al cerrar sesión quedan el chat de Navi en `sessionStorage`, claves de `localStorage` sin prefijo `pos:` y el caché de imágenes | corregir pronto |
| L-09-07 | Datos en claro y acceso sin red decidido por una cookie leída sin validar; comentario «Nothing here is a secret» impreciso | puede esperar |

Con ellos el total pasa a 138 brechas consolidadas (33 lanzar, 18 cobrar, 57 corregir pronto, 30 puede esperar). Rama tentativa: `fix/cookie-consent-and-device-storage` (junto con L-02-09). Además, `agent-os/legal/06` §15 tiene un dato desactualizado: `DELETE_DOCS` ya existe (commit `c130e38bb`). El informe 09 trae 5 preguntas para la abogada.

## 11. Lo que no se verificó (consolas, decisiones y normas)

- **Consolas:** `cron.job` de anonimización en Supabase; buckets `receipts` y `payment-qr` (¿públicos?); proveedor de mail y plantillas de Supabase Auth; copias y recuperación a un punto en el tiempo, plan Pro; secretos en Vercel (`ORDER_IP_HASH_SECRET`, `CRON_SECRET`, `AUTH_HANDOFF_SECRET`, `MP_PAYER_EMAIL_OVERRIDE`); `LANZATE_FEE_VAT_RATE` y evento de contracargos en MP; `pg_cron` de conciliación; plan de Gemini (gratuito o pago), uso para entrenar y modelo que corre; cookies de BotID; quién llama a `/api/ai/evict`; confirmación de correo obligatoria y proveedor de Facebook activo; texto y versión publicados en `LegalContent`; reseñas o perfiles reales en producción.
- **Pruebas de ejecución:** doble cobro del upgrade (L-05-03), reembolso parcial y contracargo con comisión (L-05-11), el id de reseñas (L-06-03), el QR del bot (H-C-25), el webhook de WhatsApp sin `waitUntil` (H-C-14).
- **Normas:** todo lo no leído de la Ley 25.326, RGPD, LGPD, DSA, Ley de IA, ePrivacy, Directiva 2011/83/UE, Disposición 954/2025, art. 1116 del CCyC y la regla de identificación del proveedor. Se leyeron como fragmento los arts. 2, 4, 5, 6, 9, 12, 14, 16 y 21 de la Ley 25.326 (2026-12-08) y el art. 34 de la Ley 24.240 (2026-12-12, vía resumidor).

## 12. Decisiones y preguntas abiertas

**Para Arturo y Horacio** (cambian lo que se construye):

1. Valores por defecto del perfil público (hoy todos `true`) y si el perfil nace privado.
2. Edad mínima en toda la capa social (me gusta, seguir, reseñar, `/u`), no solo al dar sesión en una tienda.
3. Qué hacer con la «reputación» anunciada y con `LikeEvent` (finalidad, plazo, FK).
4. Ocultar la pestaña y el interruptor «Comentarios» hasta que existan.
5. Baja de la suscripción: efecto inmediato o al fin del período pagado.
6. Comprobante: factura de ARCA o recibo no fiscal (con el contador).
7. Qué tabla de topes de IA rige (20/100/1000 o 10/200/2000) y si Navi y el bot deben hacerla cumplir.
8. Canal y plazo de «soporte prioritario»; si se retira la promesa hasta tenerlo.
9. Página pública de planes con la comisión visible antes de registrarse.
10. Desde cuándo rige el 1% para links de pago ya creados.
11. Cargar una plantilla de condiciones y devoluciones por defecto en cada tienda (toca la zona de Horacio y necesita migración).
12. Si el bot de WhatsApp atiende a todas las tiendas o hay un ajuste por tienda; cuánto se conservan las conversaciones.

**Para la abogada:** las preguntas están en la sección 7 de cada informe y en `agent-os/legal/07`; las nuevas se numeran desde la 59 en la etapa 16. Entre las que más pesan: plazo de arrepentimiento y su punto de partida, base y alcance de la anonimización a 7 años, inscripción de bases (AAIP), transferencias internacionales, aviso de incidentes, información al contratar el plan, y qué exige un servicio que aloja contenido de compradores.

## 13. Ramas que hay que recordar para el plan (etapa 17)

Se arman al final, con toda la auditoría hecha. Esta lista es la memoria de trabajo: grupos de brechas que se resuelven juntas. Nombres tentativos; tamaños, orden y dependencias se fijan en el plan.

| Rama tentativa | Brechas (principales) | Mayor severidad | Tamaño aprox. | Zona que toca | Decide |
|---|---|---|---|---|---|
| `feature/data-rights-and-support-channel` | L-01-25, L-01-28, L-04-15, L-06-12 | bloquea lanzar | M | Canal de derechos, exportación, soporte (hoy «próximamente») | Arturo y abogada |
| `feature/legal-acceptance-history` | L-01-09, L-01-10, L-01-11, L-03-01, L-04-03, L-04-16 (+ L-04-02) | bloquea lanzar | L | Migración (tabla de aceptaciones); checkout de la tienda pública (Horacio); `/accept-terms` | Horacio; abogada |
| `feature/report-and-content-removal` | L-04-11, L-06-01, L-06-03 (+ L-04-10, L-06-02) | bloquea lanzar | M | Migración (denuncias, estados); tienda pública y panel; herramienta de agente | Arturo, Horacio y abogada |
| `feature/storefront-purchase-disclosures` | L-03-02, L-03-03, L-03-04, L-03-09, L-03-10, L-03-11, L-03-13, L-03-14, L-03-15 | bloquea lanzar | L | Tienda pública (Horacio); posible migración (campos de la tienda, plazos) | Horacio, Arturo y abogada |
| `feature/withdrawal-resolution-flow` | L-03-05, L-03-06, L-03-07, L-03-12, L-03-16 | bloquea lanzar | L | Tienda pública y panel; mails al comprador; etapa 2b del arrepentimiento | Horacio y abogada |
| `fix/account-deletion-anonymization` | L-01-01, L-01-02, L-01-18, L-01-20, L-01-21, L-01-22, L-01-23, L-06-13 | bloquea lanzar | L | SQL y `pg_cron` en Supabase (base única compartida); textos de baja | Arturo (plazos, qué se conserva); abogada |
| `fix/ai-quota-and-disclosures` | L-08-01, L-08-07, L-08-08, L-08-12, L-08-14 (+ L-04-05) | bloquea lanzar | M | Asistente IA y límites de plan; textos de Navi | Arturo (qué tabla de topes rige) |
| `fix/cookie-consent-and-device-storage` | L-02-01, L-02-02, L-02-07, L-02-08, L-02-09 | bloquea lanzar | L | Tienda pública (Horacio), banner, `proxy.ts`; cierre de sesión y POS (ver informe 09) | Horacio; abogada |
| `fix/dicebear-avatar-without-email` | L-01-26 (+ L-02-06) | bloquea lanzar | S | Migra datos guardados en `avatarUrl` (base única compartida) | Arturo |
| `fix/employee-permissions-and-user-data-exposure` | L-01-04, L-01-14, L-07-03, L-07-04 (+ L-01-05, L-01-15) | bloquea lanzar | M | Permisos de empleados (zona de Horacio); páginas de empleados e invitaciones | Horacio; Arturo (sueldo, delegación) |
| `fix/lanzate-publisher-identity-in-footer` | L-04-08 | bloquea lanzar | S | Pie, landing y mails; titular de Lanzate | Arturo y abogada |
| `fix/public-profile-defaults-and-privacy` | L-01-06, L-01-07, L-01-08, L-06-05, L-06-06, L-06-07, L-06-08, L-06-10, L-06-11 (+ L-06-04) | bloquea lanzar | L | Capa social y `/u` (Horacio); posible migración de valores por defecto | Arturo y Horacio |
| `fix/restrict-unauthenticated-actions` | L-07-01, L-07-02, L-07-05, L-07-19, L-07-20 | bloquea lanzar | M | Auth y permisos (revisa Horacio); acciones de Navi y facturación | Horacio |
| `fix/whatsapp-bot-privacy-and-retention` | L-01-24, L-08-02, L-08-03, L-08-05, L-08-11 (+ L-08-04) | bloquea lanzar | M | Bot de WhatsApp y `vercel.json` (tarea de purga) | Arturo (plazo, bot abierto o por tienda) |
| `feature/billing-documents-and-fee-records` | L-05-04, L-05-05, L-05-12, L-05-15, L-05-19 | bloquea cobrar | L | Migración (monto de comisión); PDF; plazos de conservación | Arturo, contador y abogada |
| `feature/public-plans-page-and-commission-display` | L-04-06, L-04-14, L-05-08, L-05-09, L-05-13, L-05-16 (+ L-04-04) | bloquea cobrar | M | Landing y «Mi plan»; mensajes `es` y `en` | Arturo |
| `feature/terms-change-notice` | L-04-01 | bloquea cobrar | M | Migración (aviso de plataforma); mail masivo | Arturo |
| `fix/subscription-lifecycle` | L-04-13, L-05-01, L-05-02, L-05-03, L-05-06, L-05-07 | bloquea cobrar | L | Billing y Mercado Pago (probar en sandbox) | Arturo (baja inmediata o al fin del período) |
| `fix/auth-hardening` | L-07-06, L-07-07, L-07-08, L-07-09, L-07-17, L-07-18 (+ L-01-27) | corregir pronto | M | Auth, `proxy.ts`, BotID (zona de Horacio) | Horacio |
| `fix/log-and-minor-data-hygiene` | L-01-12, L-01-17, L-01-34, L-07-16, L-07-21 | corregir pronto | M | Logs, IP de baja, límites y retención menores | Arturo |
| `fix/order-claim-email-confirmation` | L-07-13 (+ L-03-08) | corregir pronto | S | Auth y reclamo de pedidos; ajuste de Supabase | Horacio |
| `fix/public-buckets-and-uploads` | L-07-12 (+ L-01-13) | corregir pronto | S | Consola de Supabase y subida de comprobantes y QR | Arturo |
| `feature/commission-1-percent` | L-05-10 (+ L-04-07) | puede esperar | S | Constante, `messages/*.json`, `.env.example`, docs; ya decidida | Arturo (desde cuándo rige para links ya creados) |

**Solo documentos o proceso (29 brechas, sin rama de código):** textos que se corrigen en la propuesta de la etapa 13, preguntas para la abogada y trámites o verificaciones en consolas.

L-01-03, L-01-16, L-01-19, L-01-29, L-01-30, L-01-31, L-01-32, L-01-33, L-02-03, L-02-04, L-02-05, L-02-10, L-02-11, L-04-09, L-04-12, L-04-17, L-05-11, L-05-14, L-05-17, L-05-18, L-06-09, L-06-14, L-07-10, L-07-11, L-07-14, L-07-15, L-08-06, L-08-09, L-08-13.

Las hojas de ruta que no cambian: las ramas se piden a Arturo una por vez, se abren contra `dev`, y las que tocan auth, permisos, `proxy.ts` o tienda pública las revisa Horacio. La rama `feature/commission-1-percent` ya está decidida (2% a 1% en el plan FREE) y no depende de esta auditoría. El tamaño aproximado es una suma de esfuerzos S, M y L de las brechas y no reemplaza la estimación del plan de la etapa 17.
