# Cerrar acciones sin sesión o sin dueño (ola 1 de la auditoría legal): requisitos

Estado: **requisitos cerrados** (2026-12-12). Falta el diseño técnico (`spec.md`) y el plan por etapas (`tasks.md`). Responsable: Arturo. **Toca auth y permisos: revisa Horacio antes de mergear.** Origen: auditoría legal 2026-12, `agent-os/audits/legal-2026-12/07-seguridad-sesiones-y-cuentas.md` (L-07-01, L-07-02, L-07-05, L-07-19, L-07-20) y `00-consolidado.md`; plan en `99-plan-de-ramas.md`, rama 1.

Convención:
- ✅ **Decidido**: lo pidió Arturo o es parte del plan aprobado.
- 💡 **Propuesta**: sugerencia de Claude, a confirmar en la revisión del plan.

## 1. El problema

Varias server actions y una ruta de la API **se pueden llamar sin sesión o sin ser dueño del dato**. Una server action `'use server'` exportada es alcanzable por POST aunque ningún componente la importe, y `proxy.ts` solo filtra páginas, no acciones (documentación de Next del repo, `data-security.md:281-291`). La ruta del chat de Navi sí verifica sesión y acceso a la tienda (`app/api/ai/chat/route.ts:85-127`); estas no.

| ID | Qué | Evidencia (base v0.116.0, releer antes de tocar) |
|---|---|---|
| L-07-01 | Cuatro acciones de Navi sin sesión: `listConversationsAction({storeId})`, `loadConversationHistoryAction({conversationId})`, `getNaviStoreListAction(userId)` y `getQuotaStatusAction({userId, planType})`. Con solo conocer un id se leen conversaciones de una tienda, mensajes de una conversación, las tiendas de un usuario y su cuota. El `storeId` viaja al navegador en el checkout público | `features/ai-assistant/actions/list-conversations.action.ts:31-40`, `load-conversation-history.action.ts:29-40`, `get-navi-store-list.action.ts:21-33`, `get-quota-status.action.ts:31-41`; datos `list-conversations-for-store.data.ts:26-30`, `get-conversation-messages.data.ts:24-31` |
| H-C-04 | `listConversationsForStore` no filtra por usuario: aunque se cierre la brecha entre tiendas, un empleado y el dueño verían las conversaciones de los demás miembros de su misma tienda | `list-conversations-for-store.data.ts:26-30` |
| H-C-05 | `getQuotaStatusAction` y `getNaviStoreListAction` toman el `userId` que manda el cliente | `get-quota-status.action.ts:31-37`, `get-navi-store-list.action.ts:21-26` |
| L-07-02 | `sendSupportReplyAction` manda un mail con el diseño de Lanzate a cualquier destinatario y texto sin pedir sesión; solo la página `/reply` está limitada a `LANZATE_AGENTS` | `features/landing/actions/send-support-reply.action.ts:11-37`; `app/[locale]/(private)/reply/page.tsx:26-27`; contraste: `features/legal/actions/publish-legal-content.action.ts:18-21` valida la lista en la acción |
| L-07-05 y H-05-a | El comprobante de suscripción pide sesión pero no comprueba que el pago sea de quien lo pide; `downloadInvoiceAction` no pide ni sesión. Hoy es inerte porque no hay filas `Invoice`, pero se activa solo cuando se creen | `app/api/billing/invoice/[paymentId]/route.ts:7,33-67`; `features/billing/data/getPaymentWithInvoice.data.ts:19-27`; `features/billing/actions/download-invoice.action.ts:39-58` |
| L-07-19 | 8 acciones de analítica y facturación sin sesión que hoy nadie importa desde el cliente (alcanzables por POST, no probado) | informe 07, A-07-39 (listar con Grep al planificar) |
| L-07-20 (parte) | `app/api/oauth-photo` sin tope de tamaño del archivo que proxea | `app/api/oauth-photo/route.ts:13-45` |

## 2. Qué se quiere

1. ✅ Cada acción de la lista exige **sesión** y comprueba **pertenencia o dueño** antes de leer o escribir.
2. ✅ El `userId` sale de la **sesión** (como en `requireAuth`), nunca del parámetro del cliente. Si el parámetro sigue existiendo por compatibilidad, se ignora o se compara con la sesión.
3. 💡 Navi: listar conversaciones y cargar una conversación se limitan a **la tienda a la que la persona tiene acceso** (mismo criterio que `getNaviStoreAccessData` del chat: dueño o empleado activo, tienda no borrada) **y a las conversaciones de esa persona** (H-C-04). Si hoy la vista del dueño necesita ver las de sus empleados, se decide en el plan (por defecto: cada persona ve solo las suyas).
4. 💡 `getQuotaStatusAction` y `getNaviStoreListAction` devuelven datos **solo de la persona logueada**.
5. 💡 `sendSupportReplyAction` exige sesión **y** que el mail de la sesión esté en `LANZATE_AGENTS`, dentro de la acción (no solo en la página).
6. 💡 Comprobante: la ruta y `downloadInvoiceAction` comprueban que el pago pertenece a la suscripción del usuario de la sesión; si no, responden como si no existiera (404), sin distinguir «no es tuyo» de «no existe».
7. 💡 Las 8 acciones de analítica y facturación de L-07-19 piden sesión y el permiso que ya usa su pantalla; se listan en el plan antes de tocarlas.
8. 💡 `oauth-photo` corta la descarga a un tope de tamaño razonable (decidir el valor en el plan) y responde error si lo supera.

## 3. Fuera de alcance

- ✅ El seguimiento público de pedidos con límite de consultas y la confirmación de correo del reclamo de pedidos (van en otras ramas del plan).
- ✅ Permisos de empleados sobre lecturas de pedidos y la fila completa de `User` hacia el navegador (rama 2 del plan).
- ✅ BotID, CSP y cabeceras, `proxy.ts` (incluido el `matcher`), Supabase, migraciones o cambios de `schema.prisma`. **No hay cambios de base de datos.**
- ✅ Prisma queda en 7.2.0.
- ✅ No se cambian textos legales (`01` a `05`, `provisional/`, `propuesta-2026-12/`).

## 4. Condiciones

- ✅ Cada acción devuelve el mismo error que ya usan las demás acciones del proyecto cuando no hay sesión o no hay permiso (`actionWrapper`, mensajes existentes); sin mensajes nuevos que filtren si el dato existe.
- ✅ Tests de unidad por acción: sin sesión → error; con sesión de otra tienda u otro usuario → error; con sesión y acceso → datos. Nunca `*.integration.test.ts` ni la suite completa; `bun run test <filtro>`.
- ✅ Registro de `agent-os/legal/06`: una fila al mergear (seguridad y acceso a datos) y marcar L-07-01, L-07-02, L-07-05, L-07-19 y L-07-20 (parte) como hechas en la sección 16.
- ✅ Prueba manual de Arturo en Chrome en local (Navi con dueño y con empleado; mail de soporte con agente y con no agente), sin tocar producción.
- ✅ Antes de mergear: revisión de Horacio.

## 5. Preguntas abiertas

Ninguna. Lo marcado 💡 se confirma en el punto de control del plan.
