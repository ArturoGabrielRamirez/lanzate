# Auditoría legal completa de Lanzate (diciembre 2026)

> Versión provisoria, sin revisión profesional. **No es asesoramiento legal.** Es una auditoría técnica y documental del proyecto: compara lo que dicen los textos con lo que hace la app y lista las brechas. La severidad es una valoración de riesgo del proyecto, no un dictamen jurídico. Plan: `agent-os/specs/2026-12-08-legal-compliance-audit/` (`spec.md` y `tasks.md`).

## Línea base (no cambia durante la auditoría)
| Dato | Valor |
|---|---|
| Versión auditada | **v0.116.0** (`package.json` de `dev`) |
| Commit de partida (`dev`) | `c9ce2b8bf` (bump a v0.116.0, tras el merge del PR #594) |
| Rama de trabajo | `docs/legal-compliance-audit` |
| Fecha de partida | 2026-12-08 |
| Esquema | 74 modelos y 50 enumeraciones en `prisma/schema.prisma` |
| Mercado de partida | Argentina; puede haber usuarios de otros países (cada informe tiene su sección «Otros países») |

## Acceso a la web (verificado el 2026-12-08)
**Sí hay acceso a la web, a través del agente `web-fetch`** (la herramienta directa no está en todos los contextos). Se probó con `https://www.argentina.gob.ar/normativa/nacional/ley-25326-64790`: cargó (HTTP 200) y devuelve el **resumen** de la norma; el texto de los artículos está en el enlace «Ver norma original» (`.../ley-25326-64790/texto`), que cada agente debe abrir antes de citar un artículo. Regla de la auditoría: una norma o artículo se escribe como comprobado solo si se abrió la fuente y se anotó dirección y fecha; si no, queda `a confirmar` (spec, regla 5). Esto no cambia: los agentes que no puedan abrir la fuente la marcan `a confirmar`.

## Anonimización: no verificable desde el repo
`anonymize_pending_deletions()` es un job de `pg_cron` que se corre **a mano** desde el SQL Editor de Supabase (`supabase/migrations/add_deletion_cron.sql:88`): fija `account_locked_until = now() + 7 años` (`:147`) y escribe en `user_deletion_logs` (`:151`). La programación de producción está **comentada** (`:168-176`) y solo la de prueba está activa (`:181-191`, «DISABLE IN PRODUCTION»). **Si corre en producción no se puede comprobar desde el repo**: hace falta mirar la consola de Supabase (`cron.job`). Las funciones `cleanup_user_references` y `cleanup_expired_retention` solo existen como plan pendiente (`agent-os/branch-plan.md:429`). Los crons de Vercel sí están en `vercel.json` (ver el mapa).

## Contexto de negocio que las áreas 4 y 5 toman como dato vigente
La comisión del plan FREE es hoy **2%** (`features/marketplace/constants/commission.constants.ts`) y **está decidido bajarla a 1%** (decisión del 2026-12-08, sin implementar). Detalle y lista de lugares en `spec.md`, al final.

## Informes (índice)
| Área | Archivo | Ola | Estado | Verificador |
|---|---|---|---|---|
| 1 Datos personales y privacidad (1a inventario, 1b baja y terceros) | `01-datos-personales.md` | A | cerrado, aprobada con correcciones (2026-12-12) | `verificacion/01-datos-personales-verif.md` |
| 2 Cookies y almacenamiento | `02-cookies-y-almacenamiento.md` | A | cerrado, aprobada con correcciones (2026-12-12) | `verificacion/02-cookies-y-almacenamiento-verif.md` |
| 3 Compra en tienda | `03-compra-en-tienda.md` | B | cerrado, aprobada con correcciones (2026-12-12) | `verificacion/03-compra-en-tienda-verif.md` |
| 4 Titular de tienda frente a Lanzate | `04-terminos-titular-de-tienda.md` | B | cerrado, aprobada con correcciones (2026-12-12) | `verificacion/04-terminos-titular-de-tienda-verif.md` |
| 5 Pagos y facturación | `05-pagos-y-facturacion.md` | A | cerrado, aprobada con correcciones (2026-12-12) | `verificacion/05-pagos-y-facturacion-verif.md` |
| 6 Contenido de usuarios y capa social | `06-contenido-de-usuarios-y-capa-social.md` | B | cerrado, aprobada con correcciones (2026-12-12) | `verificacion/06-contenido-de-usuarios-y-capa-social-verif.md` |
| 7 Seguridad, sesiones y cuentas | `07-seguridad-sesiones-y-cuentas.md` | A | cerrado, aprobada con correcciones (2026-12-12) | `verificacion/07-seguridad-sesiones-y-cuentas-verif.md` |
| 8 Asistente de IA y WhatsApp | `08-ia-y-whatsapp.md` | B | cerrado, aprobada con correcciones (2026-12-12) | `verificacion/08-ia-y-whatsapp-verif.md` |

## Entregables de la auditoría (estado al 2026-12-12)
| Archivo | Qué es | Estado |
|---|---|---|
| `00-consolidado.md` | Matriz única de brechas, conteos, qué se puede abrir y cobrar, otros países, coherencia, cambios posteriores | hecho; falta segunda lectura de L-09-01 a L-09-07 |
| `09-cambios-posteriores-pr595-offline.md` | Pasada sobre el PR #595 (v0.117.0, offline y PWA): 7 hallazgos nuevos | hecho; sin verificación cruzada |
| `99-plan-de-ramas.md` | Orden propuesto de ramas, dependencias y lo que se resuelve sin código | propuesta, nada aprobado |
| `hallazgos-corrientes.md` | Archivo global vivo con cruces contra `branch-plan.md` y `refactor-log.md` | al día |
| `agent-os/legal/propuesta-2026-12/` | Textos provisorios mejorados (01 a 05, 07), requisitos para comentarios (06) y README | hecho; no publicado |
| `agent-os/legal/06` | Registro con 7 filas nuevas y sección 16 de recomendaciones (la 15 es la de datos offline que entró con el PR #595) | hecho |
| `agent-os/legal/00` y `07` | Actualizados en su lugar con caja «Actualizado el 2026-12-12»; preguntas nuevas desde la 59 | ver `tasks.md`, etapa 16 |

La plantilla es `_plantilla-area.md` (formato de `spec.md` sección 5). No se usa tal cual `agent-os/audit-template.md` porque está pensada para funciones de código (permisos, POS, multi-sucursal) y no para cotejar textos legales con el sistema (decisión D-2 del plan).

## Lista de textos a cotejar
| Texto | Qué es | Áreas que lo cubren |
|---|---|---|
| `agent-os/legal/00-insumos-para-la-abogada.md` | Inventario de datos, roles y flujos de dinero (relevado sobre v0.108.1) | 1, 5, 4 (se actualiza en la etapa 16) |
| `agent-os/legal/01-terminos-y-condiciones.md` | Términos (borrador para la abogada) | 4, 5, 6, 7 |
| `agent-os/legal/02-politica-de-privacidad.md` | Privacidad (borrador) | 1, 6, 7, 8 |
| `agent-os/legal/03-politica-de-cookies.md` | Cookies (borrador) | 2 |
| `agent-os/legal/04-devoluciones-y-cambios.md` | Devoluciones y cambios por tienda (borrador) | 3 |
| `agent-os/legal/05-arrepentimiento.md` | Botón y trámite de arrepentimiento (borrador) | 3 |
| `agent-os/legal/06-propuesta-de-cambios-en-la-app.md` | Cambios propuestos y Registro | todas (se actualiza en la etapa 15) |
| `agent-os/legal/07-preguntas-para-la-abogada.md` | 58 preguntas, secciones A a H | todas (se actualiza en la etapa 16) |
| `agent-os/legal/provisional/01` a `03` y `README.md` | Textos provisorios de la beta (Términos, Privacidad, Cookies) | 4, 1, 2 |
| `messages/es.json` y `messages/en.json`: `storefront.checkout.*`, cookies, registro, perfil público, Navi, WhatsApp, planes y comisión | Lo que la app muestra | 3, 2, 1, 6, 8, 5 |

## Mapa de tablas (74 de 74)
Marca: datos de personas, dinero, contenido, contenido legal, social u otro. «Áreas» = quién la audita (la primera es la dueña; las otras la cruzan). Tablas «otro» con «-» no guardan datos de personas ni dinero y no necesitan un informe propio; la dueña de cada informe confirma esa marca al leerlas.

| Tabla | Línea del esquema | Marca | Áreas |
|---|---|---|---|
| User | `prisma/schema.prisma:295` | datos de personas | 1, 7 |
| UserDeletionLog | `prisma/schema.prisma:377` | datos de personas | 1, 7 |
| LegalContent | `prisma/schema.prisma:396` | contenido legal | 4, 1 |
| StoreLegalContent | `prisma/schema.prisma:409` | contenido legal de tienda | 3, 4 |
| ActivityLog | `prisma/schema.prisma:427` | datos de personas (IP, navegador) | 1, 7 |
| EmailChangeRequest | `prisma/schema.prisma:451` | datos de personas | 1, 7 |
| Subscription | `prisma/schema.prisma:474` | dinero | 5, 4 |
| AiUsage | `prisma/schema.prisma:499` | datos de personas | 8 |
| Store | `prisma/schema.prisma:517` | datos de personas de contacto de la tienda | 1, 3 |
| Branch | `prisma/schema.prisma:578` | datos de personas de contacto (dirección, teléfono, horarios) | 1, 3 |
| BranchPaymentMethod | `prisma/schema.prisma:626` | dinero (datos bancarios de la tienda) | 5, 3 |
| StoreTheme | `prisma/schema.prisma:662` | otro | 3 |
| StoreCheckoutSettings | `prisma/schema.prisma:686` | otro (condiciones de compra) | 3 |
| StoreMercadoPagoConnection | `prisma/schema.prisma:717` | dinero (credenciales cifradas) | 5, 7 |
| StorePosSettings | `prisma/schema.prisma:743` | otro | 3 |
| StoreAlertSettings | `prisma/schema.prisma:780` | otro | n/a |
| Product | `prisma/schema.prisma:825` | contenido | 3 |
| ProductAttribute | `prisma/schema.prisma:884` | otro | n/a |
| StoreAttributeDefinition | `prisma/schema.prisma:914` | otro | n/a |
| ProductAttributeValue | `prisma/schema.prisma:937` | otro | n/a |
| ProductVariant | `prisma/schema.prisma:954` | otro (precio) | 3 |
| VariantInventory | `prisma/schema.prisma:1021` | otro | n/a |
| VariantAttributeValue | `prisma/schema.prisma:1042` | otro | n/a |
| ProductImage | `prisma/schema.prisma:1056` | contenido (archivos subidos) | 1 |
| DigitalProduct | `prisma/schema.prisma:1082` | contenido (archivo descargable) | 3 |
| PhysicalProduct | `prisma/schema.prisma:1104` | otro | n/a |
| ProductBundle | `prisma/schema.prisma:1127` | otro | n/a |
| BundleItem | `prisma/schema.prisma:1148` | otro | n/a |
| Payment | `prisma/schema.prisma:1170` | dinero | 5 |
| Invoice | `prisma/schema.prisma:1197` | dinero y datos de personas (nombre, email, CUIT) | 5, 1 |
| PlanChangeLog | `prisma/schema.prisma:1224` | dinero | 5 |
| Order | `prisma/schema.prisma:1244` | datos de personas del comprador y dinero (incluye hash de IP) | 3, 1 |
| OrderItem | `prisma/schema.prisma:1331` | dinero | 3 |
| ProductReview | `prisma/schema.prisma:1400` | contenido de usuarios | 6, 1 |
| OrderFulfillment | `prisma/schema.prisma:1431` | datos de personas (dirección de entrega) | 3, 1 |
| DigitalDownloadGrant | `prisma/schema.prisma:1485` | datos de personas (acceso por enlace) | 3, 7 |
| OrderPayment | `prisma/schema.prisma:1505` | dinero | 5 |
| OrderRefund | `prisma/schema.prisma:1557` | dinero | 5, 3 |
| OrderRefundItem | `prisma/schema.prisma:1603` | dinero | 5 |
| OrderPaymentWebhookEvent | `prisma/schema.prisma:1624` | dinero | 5 |
| OrderCancellation | `prisma/schema.prisma:1647` | otro (derechos del consumidor) | 3 |
| OrderEvent | `prisma/schema.prisma:1663` | otro (registro del pedido) | 3, 1 |
| InventoryMovement | `prisma/schema.prisma:1683` | otro | n/a |
| InventoryReservation | `prisma/schema.prisma:1712` | otro | 3 |
| UserFollow | `prisma/schema.prisma:1748` | social | 6, 1 |
| ProductLike | `prisma/schema.prisma:1774` | social | 6, 1 |
| StoreLike | `prisma/schema.prisma:1794` | social | 6, 1 |
| LikeEvent | `prisma/schema.prisma:1816` | social (historial sin clave foránea) | 6, 1 |
| StoreEmployee | `prisma/schema.prisma:1833` | datos de personas (salario, puesto) | 1, 7 |
| StoreInvitation | `prisma/schema.prisma:1880` | datos de personas (email) | 1, 7 |
| SaleEvent | `prisma/schema.prisma:1951` | otro | 3 |
| SaleEventProduct | `prisma/schema.prisma:1982` | otro | n/a |
| SaleEventVariant | `prisma/schema.prisma:2003` | otro | n/a |
| ProductBatch | `prisma/schema.prisma:2029` | otro | n/a |
| BatchAdjustment | `prisma/schema.prisma:2078` | otro | n/a |
| BatchConsumption | `prisma/schema.prisma:2126` | otro | n/a |
| AiConversation | `prisma/schema.prisma:2161` | datos de personas (conversaciones y fotos) | 8, 1 |
| AiMessage | `prisma/schema.prisma:2186` | datos de personas | 8, 1 |
| WhatsappSession | `prisma/schema.prisma:2208` | datos de personas (teléfono) | 8, 1 |
| WhatsappMessage | `prisma/schema.prisma:2232` | datos de personas (teléfono y texto) | 8, 1 |
| Notification | `prisma/schema.prisma:2257` | datos de personas | 1 |
| StoreAlertDismissal | `prisma/schema.prisma:2285` | otro | n/a |
| BarcodeCache | `prisma/schema.prisma:2301` | otro (terceros de códigos de barras) | 1 |
| PublicRateLimit | `prisma/schema.prisma:2321` | otro (posible IP) | 7, 1 |
| StoreCashSettings | `prisma/schema.prisma:2405` | otro | n/a |
| CashRegister | `prisma/schema.prisma:2425` | otro | n/a |
| CashShift | `prisma/schema.prisma:2457` | datos de personas (quién abrió y cerró) | 1 |
| CashShiftMethodTotal | `prisma/schema.prisma:2520` | dinero | n/a |
| CashShiftAdjustment | `prisma/schema.prisma:2547` | dinero | 1 |
| CashShiftCountCorrection | `prisma/schema.prisma:2578` | dinero | 1 |
| CashMovement | `prisma/schema.prisma:2595` | dinero | 1 |
| CashSupplierPayment | `prisma/schema.prisma:2636` | dinero y datos de personas (proveedor) | 1 |
| StoreExpense | `prisma/schema.prisma:2664` | dinero (comprobante adjunto) | 1 |
| WithdrawalRequest | `prisma/schema.prisma:2700` | datos de personas (solicitud de arrepentimiento, hash de IP) | 3, 1 |

## Mapa de integraciones, crons y rutas
| Proveedor o ruta | Dónde se usa (evidencia) | Qué sale o entra | Área |
|---|---|---|---|
| **Supabase** (base, Auth, Storage) | `lib/supabase/`, `lib/prisma.ts`, `features/auth/` | cuentas, sesiones, base de datos y archivos subidos | 1, 7 |
| **Supabase Auth: mails** (confirmar correo, magic link, invitación, restablecer, cambiar correo, reautenticación) | `supabase/email-templates/` (6 plantillas y README) | correos de autenticación (distintos de Resend) | 1, 7 |
| **Vercel** (alojamiento, funciones, crons) | `vercel.json` | registros del servidor, IP | 1, 2, 7 |
| **Vercel BotID** | `botid` en `package.json`; `create-guest-storefront-order.action.ts`, `guard-storefront-mp-action.service.ts`, `create-withdrawal-request.action.ts`, `next.config.ts` | señales del navegador para detectar bots en pedidos de invitado y arrepentimiento | 1, 2, 3 |
| **Resend** (correos transaccionales) | `features/global/services/email.service.ts` | email y contenido de pedidos, invitaciones y avisos | 1, 3 |
| **Mercado Pago** (cobros, suscripciones, OAuth de tiendas, webhook) | `features/marketplace/`, `features/billing/`, `app/api/mercadopago`, `app/api/marketplace/mercadopago/*` | datos de pago, identificadores, montos, tokens de las tiendas (cifrados) | 5, 7 |
| **Google Gemini** (`@ai-sdk/google`) | `app/api/ai/chat/route.ts`, `features/ai-assistant/services/summarize-conversation.service.ts`, `features/products/data/ai-create-product.data.ts`, `scan-product.data.ts` | mensajes y fotos de usuarios (Navi, escaneo de productos); uso para entrenamiento: no verificado | 8, 1 |
| **Google** (inicio de sesión) | `features/auth/actions/handle-google-login.action.ts` | identidad y foto de perfil | 1, 7 |
| **Meta** (WhatsApp Cloud API, Facebook) | `features/whatsapp-bot/services/whatsapp-api.service.ts` (`graph.facebook.com`), `features/auth/actions/handle-facebook-login.action.ts`, `features/profile/constants/oauth-photo.constants.ts` | teléfono y texto de WhatsApp; Facebook deshabilitado hasta verificar la empresa | 8, 7, 1 |
| **Barcode: Open Food Facts, UPCitemdb, ez-catalog** | `features/products/services/lookup-barcode.service.ts`, `next.config.ts` | códigos de barras (sin datos de personas, a confirmar) | 1 |
| **DiceBear** (avatares generados) | `features/global/utils/dicebear.ts`, `components/avatar/avatar.tsx` | semilla del avatar hacia un tercero (puede ser el nombre de usuario) | 1, 2 |
| **Unsplash** (banners predefinidos) | `features/profile/constants/banner-presets.constants.ts`, `next.config.ts` | pedido de imágenes a un tercero desde el navegador (IP) | 2, 1 |
| **Google Maps** (enlace a mapa) | `features/stores/components/branch-hero-card.tsx` | enlace, sin carga de scripts (a confirmar) | 2 |
| **@imgly/background-removal** (en el navegador) | `features/global/hooks/media/use-background-remover.ts`, `workers/background-removal.worker.ts` | procesamiento local de imágenes (a confirmar si descarga modelos de un CDN) | 1, 2 |
| `vercel.json`: `/api/stores/close-abandoned` (03:30) | `app/api/stores/close-abandoned` | cierra tiendas abandonadas | 1 |
| `vercel.json`: `/api/billing/cancel-anonymized-subscriptions` (03:30) | `app/api/billing/cancel-anonymized-subscriptions` | cancela suscripciones de cuentas anonimizadas | 1, 5 |
| `vercel.json`: `/api/profile/purge-anonymized-media` (03:30) | `app/api/profile/purge-anonymized-media` | borra archivos de cuentas anonimizadas | 1 |
| `vercel.json`: `/api/profile/purge-anonymized-auth-users` (03:30) | `app/api/profile/purge-anonymized-auth-users` | borra usuarios de Auth de cuentas anonimizadas | 1, 7 |
| `vercel.json`: `/api/marketplace/mercadopago/refresh-tokens` (04:00) | `app/api/marketplace/mercadopago/refresh-tokens` | renueva tokens de tiendas | 5, 7 |
| `vercel.json`: `/api/sales/reconcile-mp-payments` (05:00) | `app/api/sales/reconcile-mp-payments` | concilia pagos con Mercado Pago | 5 |
| `vercel.json`: `/api/sales/expire-reservations` (05:30) | `app/api/sales/expire-reservations` | libera reservas de stock | 3 |
| `app/api/ai/chat`, `app/api/ai/evict` | idem | chat de Navi y limpieza | 8 |
| `app/api/whatsapp/webhook` | idem | webhook de WhatsApp | 8, 7 |
| `app/api/auth/facebook/data-deletion` | idem | pedido de borrado de datos de Facebook | 1, 7 |
| `app/api/email-change-confirm` | idem | confirmación de cambio de correo | 7 |
| `app/api/mercadopago` | idem | webhook de pagos | 5, 7 |
| `app/api/marketplace/mercadopago/callback` | idem | vuelta del OAuth de Mercado Pago al conectar una tienda | 5, 7 |
| `app/api/billing/invoice/[paymentId]` | idem | comprobante de suscripción | 5 |
| `app/api/events/[id]/flyer` | idem | imagen de evento de ventas | 6 |
| `app/api/oauth-photo` | idem | foto de perfil del proveedor de inicio de sesión | 1, 7 |
| `app/api/storefront/downloads/[token]` | idem | descarga de productos digitales por enlace | 3, 7 |
| `app/api/storefront/revalidate-campaigns` | idem | revalidación de campañas | n/a |
| `app/api/test-only/set-session` | idem | solo pruebas; responde 403 en producción (`route.ts:9-10`) | 7 |

Cuenta de verificación: 20 rutas `route.ts` en `app/api` y 7 crons en `vercel.json`; las 20 rutas figuran arriba (7 de ellas son los crons).
