# Revisión del plan, vuelta 2

Resultado: **CON OBSERVACIONES** (sin bloqueantes; 1 importante nuevo y 3 menores. Los 10 hallazgos de la vuelta 1 quedaron resueltos de verdad).

Se releyó el código de hoy para cada cambio nuevo del plan (hook, padres, tipos, tests, `data` de suscripciones, `logPlanChangeAction`, `oauth-photo`).

## 1. Hallazgos de la vuelta 1: ¿resueltos?

| # | Hallazgo | Estado | Dónde se verificó |
|---|---|---|---|
| 1 | 3 `data` de suscripciones con `"use server"` | Resuelto. Spec 4.11, decisión 10.11, etapa 2, test `data-no-use-server.test.ts`. Los importadores del spec coinciden con el Grep de hoy (14 archivos, ninguno `"use client"`). | Ver también el hallazgo 3 de abajo (cadena transitiva) |
| 2 | Filtros sin test real | Resuelto. Spec 9 y tasks etapas 1 y 4 piden tests obligatorios con `prisma` mockeado que miran el `where` (`findMany`, `findFirst`, `payment.findFirst`). | spec 9, tasks 1 y 4 |
| 3 | Etapa 1 demasiado grande | Resuelto en lo sustancial: partida en 7 etapas, cada una con tests y prueba manual. Ver menor 2 (la etapa 2 quedó pesada). | tasks.md |
| 4 | `planType`, `planTypeRef`, `userIdRef`, barrel | Resuelto. Confirmado en el código: `userIdRef` solo se lee en `use-navi-chat.ts:113` y `planTypeRef` en `:114`, ambos dentro de la llamada que se elimina. `userId` se sigue leyendo en `:131-134`. Los pasan `private-shell.tsx:188` y `stores-grid.tsx:107`; `accountType` sigue usándose en ambos (`private-shell.tsx:124,131`, `stores-grid.tsx:87,117`), así que no queda variable sin usar. Los únicos usos en tests son `navi-offline-rejections.test.tsx:54,129` y `panel.test.tsx:144`, todos listados. `private-shell.test.tsx` no mira `planType`. El `planType: string` de `ai-assistant.types.ts:302` es `CheckQuotaParams` (servicio) y no se toca. | Grep de `planType` |
| 5 | Texto de tienda cerrada | Resuelto. Coincide con `require-store-access.service.ts:94-145` (`assertActionAccess` y `assertNotClosed`). | |
| 6 | `landing.errors.notAgent` | Resuelto. `auth.errors.unauthorized` existe en `messages/es.json:571` y `en.json:199`; `AUTH_ERROR_MESSAGES.UNAUTHORIZED` en `auth/constants/messages.ts:43`. | |
| 7 | `logPlanChangeAction` | Resuelto. Grep: solo el archivo, `actions/index.ts:6` y `billing.schema.ts:112,119,149`. Sin tests ni otros usos de `planChangeInputSchema` ni `PlanChangeInput`. Borrarla es seguro. | |
| 8 | `oauth-photo` | Resuelto en el plan, pero la solución elegida introduce un riesgo nuevo (importante 1). | |
| 9 | Zonas ajenas | Resuelto (spec 11). | |
| 10 | Cierre separado y tests de vistas | Resuelto (etapa 7; spec 6 y 9). | |

## 2. Hallazgos nuevos

1. **importante.** `spec.md` 4.10 y `tasks.md` etapa 6 (`app/api/oauth-photo/route.ts:30`): `fetch(src, { redirect: 'manual' })` con "3xx → 502" puede romper las fotos de Meta. La lista permitida incluye `graph.facebook.com` (`oauth-photo.constants.ts`), y las URLs de foto de Graph suelen responder con una redirección 302 al CDN de Facebook (`*.fbcdn.net`), host que no está en la lista. `platform-lookaside.fbsbx.com` también puede redirigir. Hoy `fetch` las sigue y andan. La prueba manual de la etapa 6 solo usa Google ("si no se ve... avisar"), y el criterio de terminado dice "una imagen normal se ve igual". Con Google no hay redirección, pero eso no prueba nada sobre Meta, y el spec 4.10 afirma sin evidencia que "las fotos de Google y Facebook no redirigen". Qué propone: (a) agregar a la prueba manual de la etapa 6 un caso con una cuenta con Facebook conectado (ConnectedAccounts) y abrir el selector de avatar; (b) si esa foto redirige, en vez de `manual` plano, seguir las redirecciones a mano hasta 3 saltos y validar el host de cada `Location` contra la lista (sumando el sufijo `fbcdn.net` solo si hace falta), o dejar `redirect: 'follow'` y anotar la redirección como pendiente en `legal/06`. Que el implementador no elija solo: decirlo en la decisión 10.12.

2. **menor.** `tasks.md` etapa 2: mezcla tres cosas sin relación (dos acciones de Navi, quitar `planType` de 8 archivos de interfaz y 2 tests, y quitar `"use server"` de 3 `data` que usan dashboard, empleados, productos y marketplace). La parte de `"use server"` no es de Navi y toca módulos que usan muchas pantallas; si algo falla en una pantalla de productos, queda enredado con el cambio de Navi. Qué propone: sacar las tareas de `"use server"` a una etapa propia (chica, con su test y la prueba manual del paso 4), o moverla junto a la etapa 3, que es de seguridad y no depende de Navi. Además, las etapas 1 y 2 editan el mismo `ai-assistant.types.ts` y `ai-assistant/data/index.ts`: decir en `tasks.md` que se mergean en orden (1 y luego 2) para evitar el conflicto, ya que dice "se puede hacer en paralelo".

3. **menor.** `spec.md` 4.11 y `tasks.md` etapa 2: el chequeo de que ningún componente de cliente las importe es solo sobre importadores directos. Se verificó también la cadena transitiva y hoy está limpia: ningún archivo con `"use client"` importa el barrel `features/products/services` ni `features/marketplace/services` ni los servicios que usan estas `data`; `private-shell` (único importador con aspecto de interfaz) lo importa solo `app/[locale]/(private)/layout.tsx`. Hay que escribirlo así en la tarea, porque quitar la directiva convierte un build que hoy funciona en uno que falla si alguien las alcanza desde un cliente a través de un barrel. Qué propone: agregar a la tarea de la etapa 2 el Grep transitivo (qué archivos `"use client"` importan los 9 módulos de servidor y los barrels `features/products/services/index.ts` y `features/marketplace/services/index.ts`) y que `bun run build` o `bunx tsc --noEmit` más una carga de `/products` lo confirme, no solo `tsc`, porque este error aparece en el empaquetado, no en el chequeo de tipos.

4. **menor.** `spec.md` 2 (fila de `oauth-photo`), 4.10 y decisión 10.9: dicen que "un visitante sin sesión" carga las fotos en el perfil público. En el código, `/api/oauth-photo` solo se llama desde `profile-header-visual.tsx:79` y `user-profile-header.tsx:86`, dentro del selector de avatar, después de `getCurrentUserAction()` y de leer las identidades (`identities` de la sesión): lo usa la persona logueada que cambia su avatar, no un visitante. Pedir sesión no rompería el perfil público. No hace falta cambiar el alcance (el requisito solo pide el tope), pero la razón escrita es falsa y la decisión 10.9 la usa para descartar una protección más barata que el tope. Qué propone: corregir la frase y dejar la decisión 10.9 como pregunta a Arturo (pedir sesión a `oauth-photo`: sí o no), sin implementarla por su cuenta.

5. **menor.** Cifras desparejas: `spec.md` 11 dice "2,75 a 3,25 días" y `tasks.md` dice "2,6 a 3,1". Alinear.

## 3. Lo que se verificó y está bien

- Todos los llamadores de lo que cambia están en el plan: `getQuotaStatusAction` (solo `use-navi-chat.ts`), `getNaviStoreListAction` (`use-navi-stores.ts`, `navi-chat-card.tsx`), `getPaymentWithInvoiceData` (ruta y acción).
- `useNaviChat`, `AiAssistantPanel` y `NaviChatCard` solo se instancian en los dos padres del plan y en `panel.test.tsx` y `navi-offline-rejections.test.tsx` (también aparece `private-shell.test.tsx`, que mockea el panel y no pasa `planType`).
- `userId` en el efecto de `navi-chat-card.tsx:95` sigue en las dependencias y no genera aviso de lint.
- Seguridad: las 8 acciones de L-07-19 coinciden con el Grep de la vuelta 1; el 404 idéntico para "no existe" y "no es tuyo" se mantiene (una sola consulta con `subscription: { userId }`); `getConversationMessagesData` queda intacta para el chat.
- Cobertura de requisitos: sin cambios respecto de la vuelta 1; todo ✅ sigue cubierto (2.1 a 2.8, condiciones 4, fuera de alcance 3). Ninguna decisión del usuario fue reinterpretada.

## Conclusión

CON OBSERVACIONES. Falta resolver el importante 1 (probar y decidir qué pasa con las redirecciones de Meta antes de implementar la etapa 6; tocar solo spec y tasks). Los menores 2 a 5 son ajustes de texto y de partición. Sin bloqueantes: se puede empezar por las etapas 1, 3 y 4 mientras se decide la 6.

## Archivos tocados

- `agent-os/specs/2026-12-12-restrict-unauthenticated-actions/reviews/plan-review-2.md` (nuevo). No se tocó código ni el plan.
