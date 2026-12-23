# Verificación V8: Área 08 Asistente de IA (Navi) y bot de WhatsApp

| Campo | Valor |
|---|---|
| Área | 08 Asistente de IA y WhatsApp |
| Informe verificado | `agent-os/audits/legal-2026-12/08-ia-y-whatsapp.md` |
| Versión auditada | v0.116.0 (dev c9ce2b8bf) |
| Fecha | 2026-12-12 |
| Verificador | V8 (etapa 11, ola B) |

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

Método: solo lectura de código (Read, Grep, Glob). Evidencia propia; las negativas se repitieron con otros patrones y carpetas. No se valoró severidad ni interpretación jurídica. No se leyeron otros informes de la carpeta ni `.env`. No se consultó la web (el informe no declara normas «comprobadas»).

## 1. Muestra al 100%: brechas «bloquea lanzar» y «bloquea cobrar»

La sección 3 tiene dos filas «bloquea lanzar» (L-08-02, L-08-09) y una «bloquea cobrar» (L-08-08). Las demás dicen «corregir pronto (duda con bloquea lanzar)»; no son bloqueantes formales y entran solo por la muestra del resto.

| Fila | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| L-08-02 (primer mensaje del bot sin aviso) | confirmada | Flujo completo de entrada leído en `app/api/whatsapp/webhook/route.ts:104-217`: si `resolveStoreService` no devuelve tienda se envía solo `ONBOARDING_MESSAGE` (`:132-139`); si devuelve tienda (por sesión previa o por subdominio en el texto) se salta a cuota, `upsert` de sesión, `generateText` y `sendWhatsappMessage` con la respuesta del modelo (`:141-215`). Los únicos otros textos fijos son `QUOTA_EXCEEDED_MESSAGE` (`:149`) y `STORE_NOT_FOUND_MESSAGE`, este último definido en `whatsapp.constants.ts:42` pero sin uso en el webhook. `ONBOARDING_MESSAGE` (`whatsapp.constants.ts:30-31`) dice «Soy Navi, el asistente de Lanzate» y pide el subdominio: sin privacidad, sin Google ni Meta, sin enlace, sin consentimiento. Grep de `legal\|privacidad\|términos\|terms\|http` en `features/whatsapp-bot` y `app/api/whatsapp`: solo `WHATSAPP_DEEP_LINK_BASE` (`wa.me`, no es aviso). El prompt prohíbe «IA» (`build-whatsapp-system-prompt.service.ts:30`). | Ninguna de fondo. Opcional: aclarar que `STORE_NOT_FOUND_MESSAGE` existe pero no se envía en ningún camino. |
| L-08-09 (qué va a Gemini; plan y entrenamiento sin verificar) | confirmada | Seguí la construcción de cada llamada. Navi: `app/api/ai/chat/route.ts:183-189` (historial de 15 de `AiMessage`, solo roles USER y ASSISTANT, `:70-79`), prompt con nombre e ID de la tienda y bloque de permisos (`build-system-prompt.service.ts:24-48`, `:63`), herramientas `list_products`, `list_branches`, `get_stats` y las dos de escritura (`ai-tools.service.ts:53-171`, `:196-369`). Salidas de herramientas: productos (`name`, `brand`, precio mínimo, stock total, `id`: `list-products-for-ai.data.ts:23-63`), sucursales (`id`, `name`, `address`, `isMain`: `list-branches-for-ai.data.ts:18-23`), estadísticas (`order.total`, `productId`, `productNameSnapshot`, `quantity`: `get-stats-for-ai.data.ts:49-59`, `:114-119`). Las consultas no seleccionan comprador, mail, teléfono ni dirección: confirmado que no va ningún dato de compradores. Las herramientas de escritura devuelven el producto (`AiProductData`, mismo alcance). Bot: `webhook/route.ts:170-189` manda al modelo solo `content` de mensajes y el prompt con `storeName`; `buildWhatsappSystemPromptService` (`:24-26`) no usa `storeId` en el texto. Escaneo: `scan-product.data.ts:28-48` (imagen y consigna). «Crear con IA»: `ai-create-product.service.ts:25-41`. Sin advertencia en pantalla: Grep `gemini\|google\|inteligencia artificial\|\bIA\b` en `features/products/components` solo da un comentario («Crear con IA») en `create-product-method-selection-content.tsx:124`. El plan de Google no está en el repo (`.env.example` solo trae nombres). | Ninguna. La fila «Grep no ejecutado» del informe queda resuelta: ejecutado, sin advertencia en esos componentes (ver sección 3). |
| L-08-08 (dos tablas de límites sobre el mismo contador) | confirmada | Contador único: tabla `AiUsage` (`schema.prisma:499-509`, `callsUsed`, `tokensUsed`). Navi y bot: `checkQuotaService` lee `getAiUsageData` de `features/ai-assistant` (`prisma.aiUsage.upsert`, clave `userId_periodStart`) y compara con `QUOTA_LIMITS` 20/100/1000 (`ai-assistant.constants.ts:16-20`; `check-quota.service.ts:27-33`); el incremento es `incrementCallsUsedData` (`increment-calls-used.data.ts:21-28`). Escaneo y «crear con IA»: `assertAiQuotaOrThrow` (`check-ai-quota.service.ts:16-33`) lee `ai_usage` por SQL crudo (`subscriptions/data/get-ai-usage.data.ts:24-33`) y compara con `ACCOUNT_LIMITS` 10/200/2000 (`accountLimits.constants.ts:36,47,58`); `chargeAiUsage` suma 1 a `calls_used`. Ambos períodos coinciden (primer día del mes UTC: `period-start.ts` y `ai-period.utils.ts`). Tarjeta: `plan-card.tsx:42-44,91-92` usa `ACCOUNT_LIMITS` (10/200/2000). Bot descuenta del dueño: `webhook/route.ts:143-146,201-204`; sin límite por número: Grep `rate.?limit\|throttle\|waitUntil\|after(` en `app/api/whatsapp` y `features/whatsapp-bot`: sin resultados. | Agregar a A-08-20: la misma tarjeta muestra también «Tokens IA por mes» (50.000, 1.000.000, 10.000.000), y ese tope solo lo aplican escaneo y «crear con IA» (`check-ai-quota.service.ts:30-32`); Navi y el bot solo lo cuentan sin límite (`track-token-usage.service.ts:5-7`). Es otro desajuste de la misma familia. |

## 2. Muestra del resto de las filas de las secciones 2 y 3

Universo fuera del 100%: unas 54 filas (A-08-01 a 24, 19 filas de 2.x, L-08-01, 03 a 07 y 10 a 14). Se eligieron 28: una de cada cuatro desde la primera (A-08-01, 05, 09, 13, 17, 21; L-08-01, 05, 13; 2.x filas 1, 5, 9, 13, 17), más las afirmaciones negativas y las filas de apoyo de los tres bloqueantes. Mínimo de 12 y 25% superados.

### 2.a Afirmaciones positivas

| Fila | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| A-08-01 proveedor y dependencias | confirmada | `package.json:17` (`@ai-sdk/google ^3.0.34`) y `:50` (`ai ^6.0.105`); `.env.example` trae el nombre de la clave. Plan contratado: no está en el repo. | Ninguna. |
| A-08-02 modelos por flujo | confirmada | `chat/route.ts:221-222` (`gemini-3.8-flash`), `webhook/route.ts:184` (`gemini-2.0-flash`), `.env.example:42` (`gemini-flash-latest`), `scan-product.data.ts` (`gemini-3.6-flash`). | Ninguna. |
| A-08-03 qué recibe Gemini en Navi | confirmada | Ver L-08-09. `CONTEXT_WINDOW_SIZE = 15` (`ai-assistant.constants.ts:27`); límite de 4000 caracteres (`ai-chat-request.schema.ts:20-24`); `isOwner`/permisos en el prompt. | Ninguna. |
| A-08-04 Navi no recibe fotos | confirmada | `chat/route.ts:176-180,245-249` guarda solo `content`; `append-message.data.ts:22` asigna `imageUrls = []` por defecto; Grep `imageUrls` en `app` y `features`: solo `append-message.data.ts` y el tipo (`ai-assistant.types.ts:329`). | Ninguna. |
| A-08-05 escaneo en memoria | confirmada | `scan-product.service.ts:17-18,37-44` (mime, 10 MB, `arrayBuffer`, `chargeAiUsage`); no hay llamada a Storage ni a Prisma que guarde la foto o el resultado en el servicio. | Ninguna. |
| A-08-07 resumen nunca se ejecuta | confirmada | Grep `summarizeConversation\|updateConversationSummary\|contextSummary` en `app`, `features`, `lib` (sin tests): solo definiciones, índices, tipos y comentarios (`ai-assistant.constants.ts:260-261` describe un uso que `route.ts` no hace). Ninguna ruta lo llama. | Ninguna. |
| A-08-08 qué se guarda en Navi | confirmada | `schema.prisma:2171-2172` (Cascade a `User` y `Store`), `:2195` (Cascade a la conversación), `:509` (Cascade a `User` de `AiUsage`); el mensaje del usuario se guarda antes del modelo (`chat/route.ts:176-180`) y la respuesta en `onFinish` (`:238-249`). | Ninguna. |
| A-08-09 retención y purga | confirmada | `RETENTION_DAYS` 7/30/90 (`ai-assistant.constants.ts:40-44`); `evict-conversations.service.ts:27-38` recorre los tres planes y `list-evictable-conversations.data.ts:24-30` filtra solo por `closedAt not null` y `updatedAt`, sin plan del dueño: corte efectivo 7 días. `closeConversationData` solo lo llama `reset-conversation.action.ts:29`. `evict/route.ts:6` dice «Not scheduled in vercel.json yet»; `vercel.json` lista siete crons y ninguno es `/api/ai/evict`. Grep global de `ai/evict`, `AI_EVICTION_SECRET`, `evictConversations` fuera de `node_modules` y `agent-os`: solo la ruta, el servicio, `.env.example`, tests y `docs/webhooks-and-crons.md:40,47` («no programado»). Nada en `.github/` ni `supabase/`. | Ninguna. |
| A-08-12 el prompt prohíbe decir «IA» | confirmada | `build-system-prompt.service.ts:67`, `build-whatsapp-system-prompt.service.ts:30`; `whatsapp.constants.ts:30-31`. | Ninguna. |
| A-08-13 acciones de Navi | confirmada | Cinco herramientas (`ai-tools.service.ts:53,114,141,196,279`); permisos `:146,201,284,292`; sin confirmación: `:89` y `build-system-prompt.service.ts:99,107`; `fireLog` con `source: 'navi'` (`ai-tools.service.ts:238-246,315-339`). Sin herramientas de pedidos ni reembolsos. | Ninguna. |
| A-08-14 webhook | confirmada (parte leída) | `route.ts:52-59` (verify token), `:73-76` (firma), `:88-93` (200 y segundo plano), `:118` (solo texto), `:125-129` (duplicados), `:159` (10 mensajes), `:183-189` (Gemini sin número). `whatsapp-api.service.ts:35` usa `graph.facebook.com/v17.0`. HMAC en tiempo constante y rechazo sin secreto: `verify-whatsapp-signature.service.ts` no se reabrió. | Ninguna. |
| A-08-15 qué se guarda de WhatsApp y que nadie lo lee | imprecisa (alcance del Grep) | `schema.prisma:2208-2223` y `:2232-2246` confirman número, texto, Cascade solo hacia `Store` y hacia la sesión, sin vínculo con `User`; `whatsapp.constants.ts:7-12` dice «never deleted». Búsqueda propia de `whatsappSession\|whatsappMessage` en `app`, `features`, `lib`, `supabase`: ninguna pantalla ni acción las lee; las únicas lecturas son del webhook, incluida una directa `prisma.whatsappMessage.findUnique` en `webhook/route.ts:125` (deduplicación) que el Grep citado por el informe (`getWhatsappMessagesData\|getWhatsappSessionData`) no cubre. | Citar también `route.ts:125` y ampliar el Grep a `prisma.whatsapp*`. La conclusión («nadie lo lee salvo el bot») se mantiene. |
| A-08-16 resolución de tienda | confirmada | `resolve-store.service.ts:27-36` reutiliza la sesión; `:40-46` toma el primer token que cumple `SUBDOMAIN_REGEX`; `get-whatsapp-session.data.ts:19-23` (`findFirst` por número, `lastMessageAt desc`); `find-store-by-subdomain.data.ts:19-26` sin `deletedAt` ni `storefrontEnabled` (`schema.prisma:530` existe); Grep `SESSION_EXPIRY_MS`: solo definición (`whatsapp.constants.ts:12`). | Ninguna. |
| A-08-17 primer mensaje | confirmada | Ver L-08-02. | Ninguna. |
| A-08-19 el bot es de solo lectura | imprecisa | Dos herramientas (`whatsapp-tools.service.ts:28,64`), sin IDs y sin estadísticas: correcto. Pero la lista de productos que ve el comprador también incluye la marca entre corchetes (`:49-50`, `list-products-for-ai.data.ts:62`), que el informe no menciona. | Agregar «marca» a lo que se muestra al comprador. |
| A-08-20 cuota y dos tablas | confirmada | Ver L-08-08. | Ver corrección de L-08-08 (tokens). |
| A-08-21 idioma y país | confirmada | `build-system-prompt.service.ts:55-59`, `build-whatsapp-system-prompt.service.ts:45,53`; `webhook/route.ts:116-122` solo usa `from` para guardar y responder. | Ninguna. |
| A-08-24 corte y reintento | confirmada | `chat/route.ts:228-229`; `ai-assistant.constants.ts:69-76` (90 s, reintento 1, 45 s). | Ninguna. |
| L-08-01 sin aviso en panel y escribe sin confirmación | confirmada | `navi-chat-card.tsx:225` solo `aria-label` «asistente IA»; Grep `equivoc\|inteligencia artificial\|gemini\|privacidad\|términos` en `features/ai-assistant/components`: sin resultados; `es.json:8963` «El servicio de IA no está disponible». Escritura sin confirmación: ver A-08-13. | Ninguna. |
| L-08-06 la landing promete lo que el bot no hace | confirmada | `es.json:7394` (horarios), `:7400-7406` (demo de horario y envío a Córdoba), `:7376` («alertas de stock bajo»). El bot solo tiene `list_products` y `list_branches` (`whatsapp-tools.service.ts:28,64`); Grep `horario\|opening\|envío\|shipping` en `features/whatsapp-bot`: sin resultados; Grep `low.?stock\|stock.?bajo` en `features/ai-assistant`: solo un umbral por defecto al crear producto (`create-product-from-ai.data.ts:24,87`), ninguna alerta. `get_stats` es de 30 días (`ai-tools.service.ts:141-170`). | Ninguna. |
| L-08-13 «resúmenes de la conversación» no se generan | confirmada | Ver A-08-07. | Ninguna. |
| L-08-14 modelos distintos por flujo | confirmada | Ver A-08-02. Que los nombres existan: no verificable desde el repo. | Ninguna. |
| 2.x `feature/whatsapp-qr-prefill` | confirmada | `build-deep-link.utils.ts:12` precarga «Hola! Quisiera hacer una consulta sobre {subdominio}»; `SUBDOMAIN_REGEX` (`whatsapp.constants.ts:49`) calza con «quisiera» (8 letras) antes que con el subdominio y `resolve-store.service.ts:41` toma el primero; «hola!» no calza por el signo. Por lectura el primer mensaje no resuelve la tienda (salvo que exista una tienda llamada «quisiera»). Sin prueba en vivo. | Ninguna. |
| 2.x calibrar cuotas | confirmada | `ai-assistant.constants.ts:16-20` sigue en 20/100/1000. | Ninguna. |
| 2.x separar la cuota del bot | confirmada | `webhook/route.ts:143-146,202-204` descuentan del dueño. | Ninguna. |
| 2.x handoff a una persona | confirmada | El bot tiene solo dos herramientas de lectura. | Ninguna. |

### 2.b Afirmaciones negativas (búsqueda repetida con otros patrones y carpetas)

| Afirmación | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| «No existe baja, STOP ni opt-out» (A-08-18) | confirmada | Grep `\b(stop\|baja\|unsubscribe\|opt.?out\|cancelar\|parar\|salir\|borrar)\b` (insensible a mayúsculas) en `features/whatsapp-bot` y `app/api/whatsapp`: sin resultados. `sendWhatsappMessage(` fuera de tests: solo `webhook/route.ts:135,149,215` y su definición; no hay envíos no pedidos. | Ninguna. |
| «Ninguna pantalla lee WhatsappMessage» (A-08-15) | confirmada con matiz | Ver A-08-15: ni `app`, ni `features` fuera del bot, ni `lib`, ni `supabase` leen las tablas; sí el webhook. | Ver A-08-15. |
| «`/api/ai/evict` no está en vercel.json» (A-08-09) | confirmada | `vercel.json:2-10` lista siete rutas, ninguna de IA; otras fuentes sin referencia (ver A-08-09). | Ninguna. |
| «La baja de cuenta y el cierre de tienda no tocan estas tablas» (A-08-10) | confirmada | Grep `aiConversation\|aiMessage\|aiUsage\|whatsappSession\|whatsapp_\|ai_conversations` en `features/profile`, `features/stores` y `supabase/`: sin resultados; en `prisma/migrations` solo aparecen las migraciones de creación de tablas. Borrado físico: sin verificar (queda como el informe lo marca). | Ninguna. |
| «Sin leyenda de IA ni enlaces legales en Navi» (A-08-11) | confirmada | Ver L-08-01; además Grep `legal\|privacidad` en `features/ai-assistant`: sin resultados relevantes. | Ninguna. |
| «Sin control de edad ni país» (A-08-22) | confirmada | Grep `edad\|menor\|\bage\b\|birth\|cumple` en `features/whatsapp-bot` y `app/api/whatsapp`: sin resultados; `webhook/route.ts:116-122` no filtra por `from`. | Ninguna. |
| «No hay ajuste de habilitación por tienda» (L-08-07) | confirmada | Grep `whatsapp` en `schema.prisma`: solo `:561` y `:2203-2246`; `find-store-by-subdomain.data.ts:19-26` no filtra `deletedAt` ni `storefrontEnabled`. | Ninguna. |
| «Ninguna herramienta de Navi toca pedidos, cobros ni reembolsos» (A-08-13) | confirmada | Solo cinco herramientas en `ai-tools.service.ts`; Grep `order\|refund` en ese archivo: ninguna herramienta; `get_stats` solo lee. | Ninguna. |
| «Sin Zustand en `features/ai-assistant`» (2.x) | confirmada | Grep `zustand` en `features/ai-assistant`: sin resultados. | Ninguna. |

## 3. Filas «no verificado» del informe (sección 6)

| Punto | Resultado | Evidencia |
|---|---|---|
| Avisos de IA en escaneo y «crear con IA» (`features/products/components`) | resuelto | Grep `gemini\|google\|inteligencia artificial\|\bIA\b` en `features/products/components`: solo el comentario `create-product-method-selection-content.tsx:124`. Sin aviso en esos componentes. |
| Tarjeta de plan visible a personas y desde dónde | resuelto | `PlanCard` se renderiza en `PlanComparisonGrid` (`plan-comparison-grid.tsx:29`), usado en `app/[locale]/(private)/profile/billing/my-plan/page.tsx:38`: pantalla «Mi plan», con sesión. Muestra las tres columnas (10/200/2000) con la etiqueta «Consultas IA por mes» (`es.json:5058-5065`). |
| `/api/ai/evict` desde otro programador | sigue no verificado | Solo se confirma que no está programada en el repo (`vercel.json`, `.github/`, `docs/webhooks-and-crons.md:40,47`). Si un programador externo la llama, no se ve desde el código. |
| Plan de Google, región, variables de entorno, nombres de modelo, categoría de Meta | sigue no verificado | No están en el repo. |

## 4. Normas «comprobadas»

El informe no declara ninguna: la sección 5 marca las nueve referencias como `a confirmar (sin consulta)` y el encabezado dice que no se consultó la web. Confirmado: ninguna lleva fuente y fecha. Nada que reabrir.

## 5. Resumen

| Concepto | Valor |
|---|---|
| Brechas «bloquea lanzar» o «bloquea cobrar» verificadas (100%) | 3 de 3 (L-08-02, L-08-09 bloquea lanzar; L-08-08 bloquea cobrar) |
| Filas del resto verificadas | 28 (19 positivas y 9 negativas) |
| Total elegido | 31 |
| confirmadas | 29 |
| imprecisas | 2 (A-08-15 alcance del Grep; A-08-19 omite la marca) |
| erróneas | 0 |
| no verificado (se mantiene) | 2 puntos de la sección 6 (evict desde programador externo; plan, región y modelos) |
| % erróneas | 0 % |
| % erróneas + imprecisas | 6,5 % (2 de 31) |
| Umbral para repetir (más de 15 % erróneas o más de 30 % erróneas + imprecisas) | no se alcanza |
| **Decisión** | **aprobada con correcciones** |

Puntos que el verificador revisó con atención y no encontró errores: que a Gemini no va ningún dato de compradores (las herramientas y consultas no seleccionan esos campos); que el número de WhatsApp no va al modelo (`webhook/route.ts:170-189`, prompt sin `from`); que el primer mensaje del bot no tiene aviso en ningún camino; que las dos tablas de límites usan la misma tabla `ai_usage` y el mismo período mensual.

## 6. Lista de correcciones para el autor

1. A-08-20 y L-08-08: sumar el desajuste de tokens. La tarjeta «Mi plan» muestra «Tokens IA por mes» (50.000, 1.000.000, 10.000.000; `plan-card.tsx:95-96`), pero solo el escaneo y «crear con IA» lo hacen cumplir (`check-ai-quota.service.ts:30-32`); Navi y el bot solo lo cuentan (`track-token-usage.service.ts:5-7`).
2. A-08-15: citar `webhook/route.ts:125` (lectura directa de `whatsappMessage` para deduplicar) y ampliar el Grep de la negativa a `prisma.whatsapp*`; la conclusión no cambia.
3. A-08-19: agregar que el comprador también ve la marca del producto entre corchetes (`whatsapp-tools.service.ts:49-50`).
4. Sección 6 y L-08-09: actualizar los dos puntos resueltos (sin aviso de Gemini en `features/products/components`; la tarjeta de plan se ve en «Mi plan», `my-plan/page.tsx:38`) y quitar la frase «Grep no ejecutado» de L-08-09.
5. Opcional, L-08-02 y A-08-17: aclarar que `STORE_NOT_FOUND_MESSAGE` (`whatsapp.constants.ts:42`) está definido pero el webhook no lo envía; si el subdominio escrito no existe, la persona recibe otra vez el mensaje de bienvenida.
6. A-08-14: marcar como no reabiertas las afirmaciones sobre HMAC en tiempo constante (`verify-whatsapp-signature.service.ts`), que no se revisaron en esta verificación.
