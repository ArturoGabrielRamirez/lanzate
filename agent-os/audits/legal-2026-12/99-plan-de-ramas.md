# Plan de ramas de la auditoría legal 2026-12 (etapa 17)

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

- **Fecha:** 2026-12-12. Parte de `00-consolidado.md` (131 brechas unidas) y del informe `09` (7 brechas del PR #595).
- **Qué es:** una propuesta de orden para corregir lo que la auditoría encontró. **Nada de esto está aprobado ni implementado.** Cada rama la abre Arturo, una por vez, con el flujo de siempre (plan, revisión, ok, implementar, PR contra `dev`, merge a mano).
- **Revisa Horacio** toda rama que toque auth, permisos de empleados, `proxy.ts` o tienda pública (marcadas «Horacio» abajo).
- **Nombres:** tentativos, en inglés y descriptivos, sin `tanda-N`.
- **Tamaños:** S (horas), M (un par de días), L (varios días o más de un PR). Son sumas de los esfuerzos de cada brecha, no una estimación firme.

## 1. Cómo se ordena

1. **Primero lo que bloquea lanzar y es chico o es un hueco de acceso confirmado** (ola 1).
2. **Después lo que bloquea lanzar y es grande o necesita decisión** (ola 2).
3. **Después lo que bloquea cobrar** (ola 3), con la baja y el posible doble cobro primero.
4. **Al final lo que se puede corregir pronto o puede esperar** (ola 4).
5. **En paralelo, sin rama:** consolas, decisiones y abogada (sección 4), porque destraban casi todo.

Fecha objetivo: el lanzamiento público está previsto para el 14 al 18 de diciembre. Con lo que dice el consolidado **no alcanza para cerrar los 33 «bloquea lanzar»** en esa fecha. Lo mínimo razonable que propongo para esa ventana es la ola 1 completa, las decisiones de la sección 4 y la publicación de textos corregidos; el resto lo decide Arturo con Horacio, sabiendo que cada «bloquea lanzar» abierto es un riesgo asumido.

## 2. Ramas, por ola

### Ola 1: huecos de acceso y arreglos chicos (bloquean lanzar)

| N.º | Rama | Brechas | Tam. | Zona que toca | Decide |
|---|---|---|---|---|---|
| 1 | `fix/restrict-unauthenticated-actions` | L-07-01, L-07-02, L-07-05, L-07-19, L-07-20, H-C-04, H-C-05 | M | Auth y permisos; acciones de Navi y de facturación. **Horacio** | Horacio |
| 2 | `fix/employee-permissions-and-user-data-exposure` | L-07-03 (+ L-01-15), L-01-04 (+ L-01-05), L-07-04, L-01-14, H-C-03, H-C-10 | M | Permisos de empleados; páginas de empleados e invitaciones. **Horacio** | Horacio; Arturo (sueldo y delegación) |
| 3 | `fix/dicebear-avatar-without-email` | L-01-26 (+ L-02-06) | S | Cambia la semilla y migra `avatarUrl` guardadas (base única compartida) | Arturo |
| 4 | `fix/lanzate-publisher-identity-in-footer` | L-04-08 | S | Pie, landing y mails | Arturo y abogada |
| 5 | `fix/account-deletion-anonymization` | L-01-01, L-01-02, L-01-18, L-01-20, L-01-21, L-01-22, L-01-23, L-06-13 | L | SQL y `pg_cron` en Supabase (base única compartida); textos de baja | Arturo (plazos y qué se conserva); abogada |

Notas:
- La 1 y la 2 son los cuatro huecos que una lectura independiente confirmó. Empezar por ahí.
- La 5 depende de ver `cron.job` en Supabase (sección 4). Sin eso no se sabe si hoy anonimiza.
- Correcciones de texto de L-04-09 (marcador visible en `provisional/01:88`) se hacen publicando `propuesta-2026-12/01`, no con una rama.

### Ola 2: bloquean lanzar, más grandes o con decisión

| N.º | Rama | Brechas | Tam. | Zona que toca | Decide |
|---|---|---|---|---|---|
| 6 | `feature/legal-acceptance-history` | L-01-09 (+ L-04-02), L-01-10, L-01-11, L-03-01, L-04-03, L-04-16 | L | Migración (tabla de aceptaciones y versiones); checkout de la tienda pública; `/accept-terms`. **Horacio** | Horacio; abogada |
| 7 | `feature/storefront-purchase-disclosures` | L-03-02, L-03-03, L-03-04, L-03-09, L-03-10, L-03-11, L-03-13, L-03-14, L-03-15 | L | Tienda pública; posible migración (campos de la tienda y plazos). **Horacio** | Horacio, Arturo y abogada |
| 8 | `feature/withdrawal-resolution-flow` | L-03-05, L-03-06, L-03-07, L-03-12, L-03-16 | L | Tienda pública y panel; mails al comprador; etapa 2b del arrepentimiento. **Horacio** | Horacio y abogada |
| 9 | `fix/cookie-consent-and-device-storage` | L-02-01, L-02-02, L-02-07, L-02-08, L-02-09, L-09-01, L-09-02, L-09-03, L-09-05, L-09-06, L-09-07 | L | Tienda pública, banner, `proxy.ts`; cierre de sesión y POS offline. **Horacio** | Horacio; abogada |
| 10 | `fix/public-profile-defaults-and-privacy` | L-01-06 (+ L-06-04), L-01-07, L-01-08, L-06-05, L-06-06, L-06-07, L-06-08, L-06-10, L-06-11 | L | Capa social y `/u`; posible migración de valores por defecto. **Horacio** | Arturo y Horacio |
| 11 | `feature/report-and-content-removal` | L-06-01 (+ L-04-10, L-06-02), L-06-03, L-04-11 | M | Migración (denuncias y estados); tienda pública y panel; herramienta de agente. **Horacio** | Arturo, Horacio y abogada |
| 12 | `fix/whatsapp-bot-privacy-and-retention` | L-08-02, L-08-03, L-08-05, L-08-11, L-01-24 (+ L-08-04), H-C-14 | M | Bot de WhatsApp; `vercel.json` (tarea de purga) | Arturo (plazo; bot abierto o por tienda) |
| 13 | `fix/ai-quota-and-disclosures` | L-08-01, L-08-07, L-08-08 (+ L-04-05), L-08-12, L-08-14, L-08-06 (textos de la landing) | M | Asistente IA, límites de plan, textos de Navi y de la landing | Arturo (qué tabla de topes rige) |
| 14 | `feature/data-rights-and-support-channel` | L-01-25, L-01-28, L-04-15, L-06-12 | M | Canal de derechos, exportación y soporte (hoy «próximamente») | Arturo y abogada |

### Ola 3: bloquean cobrar

| N.º | Rama | Brechas | Tam. | Zona que toca | Decide |
|---|---|---|---|---|---|
| 15 | `fix/subscription-lifecycle` | L-05-03, L-05-02, L-05-01, L-05-07, L-05-06, L-04-13 (+ H-C-16) | L | Billing y Mercado Pago (probar en sandbox) | Arturo (baja inmediata o al fin del período) |
| 16 | `feature/commission-1-percent` | L-05-10 (+ L-04-07) | S | Constante `FREE`, `messages/*.json`, `.env.example`, docs. **Ya decidida** (2% a 1%); independiente de la auditoría | Arturo (desde cuándo rige para links ya creados) |
| 17 | `feature/public-plans-page-and-commission-display` | L-05-08 (+ L-04-04), L-05-09, L-05-13, L-05-16, L-04-06, L-04-14 | M | Landing y «Mi plan»; mensajes `es` y `en` | Arturo |
| 18 | `feature/billing-documents-and-fee-records` | L-05-12, L-05-04, L-05-05, L-05-15, L-05-19 | L | Migración (monto de comisión); PDF; plazos de conservación | Arturo, contador y abogada |
| 19 | `feature/terms-change-notice` | L-04-01 (+ H-C-20) | M | Migración (aviso de plataforma); mail masivo | Arturo |

### Ola 4: corregir pronto y puede esperar

| N.º | Rama | Brechas | Tam. | Zona que toca | Decide |
|---|---|---|---|---|---|
| 20 | `fix/auth-hardening` | L-07-06 (+ L-01-27), L-07-07, L-07-08, L-07-09, L-07-17, L-07-18, H-C-09 | M | Auth, `proxy.ts`, BotID. **Horacio** | Horacio |
| 21 | `fix/order-claim-email-confirmation` | L-07-13 (+ L-03-08) | S | Reclamo de pedidos; ajuste de Supabase. **Horacio** | Horacio |
| 22 | `fix/public-buckets-and-uploads` | L-07-12 (+ L-01-13) | S | Consola de Supabase y subida de comprobantes y QR | Arturo |
| 23 | `fix/log-and-minor-data-hygiene` | L-01-12, L-01-17, L-01-34, L-07-16, L-07-21, L-09-04 (código de la parte que toque), H-C-11, H-C-12, H-C-13 | M | Logs, límites y retención menores | Arturo |

## 3. Dependencias entre ramas

| Rama | Depende de | Por qué |
|---|---|---|
| 5 `account-deletion-anonymization` | consola de Supabase (`cron.job`) | no se sabe si hoy anonimiza |
| 15 `subscription-lifecycle` | 5 | el cron que corta la suscripción actúa después de anonimizar (L-05-07) |
| 12 `whatsapp-bot-privacy-and-retention` | 5 | la baja de cuenta debe alcanzar a las conversaciones (L-08-05) |
| 7 `storefront-purchase-disclosures` | 6 | comparten la aceptación y el historial de versiones (L-03-01 con L-01-09) |
| 19 `terms-change-notice` | 6 | el aviso masivo necesita el historial de versiones aceptadas |
| 8 `withdrawal-resolution-flow` | respuesta de la abogada sobre el punto de partida del plazo (L-03-16) y la Disp. 954/2025 | cambia dónde se cuenta el plazo |
| 9 `cookie-consent-and-device-storage` | respuesta de la abogada (07 #54 y #56) y el despliegue del PR #595 | define si hay banner con consentimiento previo |
| 17 `public-plans-page...` | 16 | los dos tocan los mismos mensajes de comisión |
| 18 `billing-documents...` | 15 y decisión de comprobante | evita crear comprobantes mientras el ciclo de la suscripción cambia |
| 13 `ai-quota-and-disclosures` | decisión de qué tabla de topes rige | sin eso hay que elegir un número |
| 10 `public-profile-defaults...` | decisión de Arturo y Horacio sobre valores por defecto | cambia el modelo y el texto |
| 11 `report-and-content-removal` | 14 de la lista de decisiones de comentarios (`propuesta-2026-12/06`) | el diseño de denuncias y el de comentarios son uno solo |

## 4. Sin rama de código: consolas, decisiones, abogada y textos

### 4.1 Consolas y verificaciones (minutos cada una; destraban ramas)

- `cron.job` de `anonymize_pending_deletions()` en Supabase (rama 5).
- Buckets `receipts` y `payment-qr`: ¿públicos? (rama 22).
- Proveedor de mail y plantillas de Supabase Auth.
- Copias y recuperación a un punto en el tiempo, plan Pro (L-07-11, R-02).
- Variables en Vercel: `AUTH_HANDOFF_SECRET` (32 caracteres o más), `CRON_SECRET`, `MP_RECONCILE_SECRET`, `ORDER_IP_HASH_SECRET`, y que `MP_PAYER_EMAIL_OVERRIDE` **no** esté definida (L-07-14, L-07-15, H-C-07).
- Plan de Gemini (gratuito o pago), uso para entrenar y modelo en producción (L-08-09).
- Reseñas o perfiles reales ya cargados en producción.
- Prueba en sandbox de Mercado Pago: upgrade con doble preapproval (L-05-03), reembolso parcial y contracargo con comisión (L-05-11).

### 4.2 Decisiones de Arturo y Horacio (consolidado sección 12)

Valores por defecto del perfil; edad en la capa social; reputación y `LikeEvent`; ocultar «Comentarios»; baja de suscripción inmediata o al fin del período; comprobante (factura de ARCA o recibo); qué tabla de topes de IA rige; canal de «soporte prioritario»; página pública de planes; desde cuándo rige el 1%; plantilla de condiciones y devoluciones por tienda; bot de WhatsApp abierto o por tienda; tono «usted» o «vos» en `propuesta-2026-12/07`.

### 4.3 Abogada

Las preguntas están en `agent-os/legal/07` (58 existentes y las nuevas desde la 59) y en la sección 7 de cada informe. Lo que más destraba: plazo de arrepentimiento y su punto de partida, base y alcance de la anonimización, inscripción de bases (AAIP), transferencias internacionales, información al contratar el plan y qué exige alojar contenido de compradores.

### 4.4 Textos que se resuelven publicando (`propuesta-2026-12/`)

Una vez revisados por la abogada y cargados a mano en `/es/legal` (cada publicación de Términos obliga a reaceptar):

- En `01`, `02`, `03`: L-01-03, L-01-16, L-01-19, L-01-31, L-01-32, L-01-33, L-02-03, L-02-04, L-02-05, L-02-10, L-02-11, L-04-09, L-04-12, L-04-17, L-05-17, L-05-18, L-06-09, L-06-14, L-08-13, L-09-04.
- Trámites o pruebas, no texto: L-01-29 (transferencias), L-01-30 (AAIP), L-05-11 (sandbox), L-05-14 (contador y régimen), L-07-10 (procedimiento de incidentes), L-07-11 (copias), L-07-14, L-07-15, L-08-09.

## 5. Antes del merge `dev` a `main`

Ya registrado en el checklist del proyecto: `AUTH_HANDOFF_SECRET` en Vercel, límites de Supabase, revisión de seguridad de Horacio, `CRON_SECRET`, `MP_RECONCILE_SECRET`, `ORDER_IP_HASH_SECRET`, R-02 y el valor A1. La auditoría suma: que las ramas 1 y 2 estén mergeadas, que la 5 tenga su verificación de consola y que los textos de `propuesta-2026-12/` que ya correspondan estén publicados.

## 6. Qué no entra en este plan

- Cambios de `01` a `05` o de `provisional/` (los hace la abogada o una rama aparte, con publicación manual).
- Problemas no legales anotados: matcher del `proxy.ts` más allá del punto sin escapar (L-07-18), `redirect` con prefijo de idioma duplicado, `NextResponse.redirect` sin cookies refrescadas, el QR del bot que toma «quisiera» como subdominio (H-C-25).
- La actualización de Prisma (congelada en 7.2.0).
