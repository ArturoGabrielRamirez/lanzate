# Bajo (Medios de pago): el monto máximo y la compra de invitado están en la configuración pero no hacen nada

**Estado: implementado (2026-11-08).** El usuario aprobó el plan el 2026-11-08: las partes A, B y C como están, M6 con "mayor" estricto, los opcionales O1, O2 y O3, y el login reutilizando las páginas `/login` y `/signup` existentes (sin páginas nuevas). Lo que pide un navegador o el subdominio real queda en la sección MX de `pos-manual-test-plan.md`. Diferencias con el plan: "Lo que cambió al implementar", al final.

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Medios de pago". La línea dice: *"`maximumOrderAmount` y `allowGuestCheckout` existen en la configuración pero no hacen nada."* Verificado el 2026-10-31; sigue ⏳ al 2026-11-07. También aparece como "⏳ Bajo" en `flujo-de-compra.html` (nodos `s_session` y `s_summary`, y la fila "Sin efecto hoy" de la tabla de ajustes).

Relacionados (no se cambian sus decisiones):
- `sales-bajo-order-limits.md` (✅, commits `996a4f67f`, `caf09d1df`, `1ed75cc5f`): agregó el tope técnico del total `ORDER_MAX_TOTAL` (99.999.999,99, `features/sales/constants/pos-order.ts:29`) y `TOTAL_TOO_LARGE`. El máximo de la tienda se valida contra ese tope.
- `sales-block3-reservations-and-abuse.md:106` (C4): decía que `allowGuestCheckout` "permite que el dueño apague la compra de invitado". Hoy es falso; con este plan pasa a ser cierto.
- `sales-c4-ip-order-limit.md`, `sales-a6-buyer-data-exposure.md` (pedidos de invitado y reclamo por email), `sales-block2-storefront-mp-redirect.md` (link de pago público).
- Bajo pendiente "Una sesión vencida en el checkout no pasa al modo invitado" (misma sección, "Tienda"). No se resuelve acá, pero se cruza con la opción apagada (ver "Todos los caminos").

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos de "Cambio". Otra sesión puede haberlos cambiado desde el 2026-11-07. Al revisar este plan (HEAD `a7879345a`) no había cambios sin commitear en ninguno de ellos.

---

## El problema, en simple

En la base de datos, la configuración de cobro de cada tienda tiene dos opciones que nadie usa:

- **Monto máximo de pedido** (`maximumOrderAmount`): no hay pantalla para cargarlo y ninguna venta lo mira.
- **Permitir comprar sin cuenta** (`allowGuestCheckout`, prendido por defecto): tampoco hay pantalla, y la compra sin cuenta funciona siempre.

Para que "comprar solo con cuenta" sirva, el comprador tiene que poder iniciar sesión desde la tienda. Hoy no puede: en el subdominio de la tienda (`mitienda.lanzate.app`), el botón "Iniciar sesión" lleva a `/login`, el `proxy.ts` lo reescribe a `/{locale}/s/{subdominio}/login` y esa página no existe. **El usuario lo confirmó en producción.** Entonces se creyó que la sesión se compartía entre `lanzate.app` y los subdominios (cookies `sb-…-auth-token.N` con `Domain lanzate.app`, y salir en `lanzate.app` sacaba la sesión de la tienda). **Corrección (2026-11-27, `agent-os/specs/2026-11-26-store-session-handoff`):** la sesión **no** se comparte entre `lanzate.app` y las tiendas por subdominio: las cookies de Supabase se crean sin `Domain` y cada host tiene las suyas. Lo que se ve hoy es un **traspaso**: al tocar "Iniciar sesión" en la tienda, `start` → `issue` → `complete` le da a esa tienda su propia sesión. En vistas previas de Vercel y otros hosts sin forma de tienda sigue el enlace de antes (el comprador vuelve como invitado).

Por eso este bajo tiene tres partes:
- **A. Monto máximo**, solo en la tienda.
- **B. Login de la tienda**: los links van al login del dominio principal y vuelven a la página de la tienda.
- **C. Compra sin cuenta**: interruptor, pantalla de "necesitás una cuenta" y rechazo en el servidor.

## Decisiones

### A. Monto máximo

- **M1. Conectarlo.** ✅ Decidido (2026-11-07).
- **M2. Solo en la tienda online, no en el POS.** ✅ Decidido. En la caja, el cajero tiene al cliente adelante: si una venta grande se bloqueara, la partiría en dos. El máximo es una protección para pedidos que la tienda no ve venir.
- **M3. Bloquear o avisar en el POS.** No aplica (M2).
- **M4. Qué se compara: lo mismo que el mínimo.** ✅ Decidido. Es lo que cuestan los productos, con descuentos, sin impuesto, envío ni recargo (`netSubtotal`, `compute-order-totals.ts:67`). El aviso aparece apenas se arma el pedido y no cambia según el envío o el medio que se elija después.
- **M5. Sin conexión.** No aplica: la tienda online siempre pasa por el servidor al confirmar.
- **M6. Validar al guardar.** ✅ Decidido. Reglas propuestas:
  - el máximo tiene que ser mayor que 0;
  - no puede pasar el tope técnico `ORDER_MAX_TOTAL` (99.999.999,99), que es también lo máximo que entra en la columna;
  - ✅ **Confirmado (2026-11-08):** "mayor que el mínimo" en sentido estricto. La alternativa "mayor o igual" deja comprar un solo monto exacto: no hace daño, pero no tiene uso;
  - la regla se mira en los dos sentidos: no se puede guardar un máximo que no supere al mínimo vigente, ni un mínimo que iguale o pase al máximo vigente;
  - de paso, el mínimo también queda entre 0 y `ORDER_MAX_TOTAL` (hoy no se valida nada, ver hallazgo O1).

  Mensaje: "El monto máximo tiene que ser mayor que el mínimo."

### B. Login de la tienda

- **L1. A dónde lleva "Iniciar sesión" (y "Crear cuenta") desde la tienda.** Propuesta: **al login (o registro) del dominio principal, con la dirección completa de la página de la tienda donde estaba el comprador como vuelta.** Por ejemplo: `https://lanzate.app/es/login?redirect=https%3A%2F%2Fmitienda.lanzate.app%2Fes%2Fproducts%2Fremera`. Así vuelve a la misma página, no siempre a "Mis pedidos" como hoy.
  - *Alternativa:* crear páginas de login propias de la tienda (`/s/{subdominio}/login`), con el estilo de la tienda. Es mucho más trabajo (formularios, Google, Facebook, recuperar contraseña, confirmación) y duplica el login. Queda para más adelante si se quiere una marca propia.
- **L2. Qué "vuelta" se acepta (seguridad).** Propuesta: una regla única que usan todos los pasos del login. Se acepta:
  - una ruta del mismo sitio que empiece con `/` (no `//` ni `/\`, que el navegador lee como otro sitio);
  - o una dirección completa `https://` cuyo host sea el dominio principal o un subdominio suyo. El dominio sale de `NEXT_PUBLIC_APP_URL`, la variable que ya usan las acciones de login, y también se acepta `ROOT_DOMAIN`.

  Cualquier otra cosa se ignora y se va a donde va hoy (`/dashboard`): otro sitio, `lanzate.app.otro.com`, `javascript:`, `http://` en producción.
- **L3. Cuándo el link es completo y cuándo relativo.** Propuesta: si la página de la tienda está en el **mismo host** que el login, el link queda relativo como hoy (`/login?redirect=/s/{subdominio}/...`). Pasa en desarrollo (`localhost:3000/es/s/{subdominio}/…`) y en `lanzate.app/s/{subdominio}`. Solo en un subdominio el link pasa a ser completo, al dominio principal.
  - **Desarrollo con `{subdominio}.localhost:3000`:** no se soportaba la vuelta con sesión: el navegador no comparte cookies entre `localhost` y `*.localhost`. **Corrección (2026-11-27):** con el traspaso de sesión de las tiendas ya se soporta y se prueba con `test.localhost:3000` (`agent-os/specs/2026-11-26-store-session-handoff`).
  - En desarrollo, la regla de L2 acepta `http://` solo si `NEXT_PUBLIC_APP_URL` es `http://localhost...`, y solo para `localhost` y `*.localhost`.
- **L4. Qué pasa en cada camino del login** (todos tienen que respetar la vuelta):
  - **Email y contraseña:** vuelve a la tienda con una navegación completa (`window.location.assign`), no con el `router.push` interno, que no sirve para otro host.
  - **Google y Facebook:** la vuelta viaja dentro del callback (`/auth/callback?redirect=...`). El callback, si es una dirección completa válida, redirige directo ahí (sin el prefijo de idioma que hoy le agrega a las rutas).
  - **Registro con email:** la vuelta viaja en el link del mail de confirmación (callback). Si el comprador es nuevo, el callback lo manda primero a aceptar los términos y después a la tienda (`accept-terms`).
  - **Reenviar mail de confirmación:** idem.
  - **Primer ingreso con pedidos de invitado para vincular:** hoy, login con contraseña manda a `/profile/my-orders/claim` y pierde la vuelta (`handle-login.action.ts:117`); el callback la conserva pero la página de vincular no la usa. Propuesta: conservarla y, en la página de vincular, un botón "Volver a la tienda". Es **opcional (O3)**: el comprador puede volver a la tienda a mano.
  - **OTP:** no aplica. El OTP de este proyecto es para confirmar el borrado de la cuenta (`send-otp.action.ts`, `verify-otp.action.ts`), no para iniciar sesión.
- **L5. Qué links de la tienda se arreglan.** Los que llevan a páginas del dominio principal:
  - `storefront-header.tsx:194` y `storefront-mobile-menu.tsx:122` ("Iniciar sesión"): hoy vuelven a "Mis pedidos"; con L1 vuelven a la página actual;
  - `post-checkout-banner.tsx:48` ("Crear cuenta", en el seguimiento de un pedido de invitado);
  - `app/[locale]/s/[subdomain]/my-orders/page.tsx:49,64` y `profile/page.tsx:55,70` (redirigen a `/login` si no hay sesión);
  - la tarjeta nueva del checkout (parte C);
  - `storefront-profile-actions.tsx:32` ("Configuración de la cuenta", `/profile/account`): en un subdominio se reescribe igual y da 404. Mismo arreglo, link completo al dominio principal (sin vuelta).
  - En la página de login, el link "Crear cuenta" (`login/page.tsx:73`) y en la de registro "Iniciar sesión" (`signup/page.tsx:96`) hoy pierden la vuelta. Propuesta: pasarla. Es chico y sin eso el comprador que elige "Crear cuenta" no vuelve a la tienda.

### C. Compra sin cuenta (invitado)

- **I1. Conectarla.** ✅ Decidido, junto con la parte B (el interruptor no sirve sin el login arreglado).
  - Va en Ajustes → Pagos (`payment-settings-card.tsx`), al lado de "Pagar después", con la advertencia **"Tus clientes van a tener que crear una cuenta para comprar."**
  - Prendido por defecto (como está la columna).
- **I2. Qué ve el comprador sin sesión, con la opción apagada:**
  - **Carrito:** igual que hoy. Lo puede llenar y tocar "Finalizar compra". El carrito vive en el navegador de la tienda, así que sigue ahí al volver del login.
  - **Checkout:** en lugar de los pasos del formulario, una tarjeta "Esta tienda pide una cuenta para comprar", con **Iniciar sesión** y **Crear cuenta** (los links de la parte B, con vuelta al checkout). El resumen del pedido sigue a la vista.
  - *Alternativa:* avisarlo ya en el carrito. Pide pasar la opción por el layout de la tienda y regenerarla al cambiar el ajuste (M28). Más archivos por poco beneficio.
- **I3. El servidor rechaza.** En `createStorefrontOrderService`, un solo lugar, al lado de "tienda cerrada": sin usuario y con la opción apagada, rechaza con "Esta tienda pide iniciar sesión para comprar." Va después del control de repetición (`clientReferenceId`). Así, un reintento de un pedido de invitado ya creado antes de apagarla sigue devolviendo ese pedido.
- **I4. No se tocan los otros caminos públicos.** Seguimiento, link de Mercado Pago, vuelta de Mercado Pago, reclamo de pedidos por email y el banner "creá una cuenta" del seguimiento sirven para pedidos que ya existen: un invitado de antes tiene que poder seguir su pedido y pagarlo.
- **I5. Caché (M28): no hace falta tocarlo.** La página del checkout lee la sesión (`createClient()` → cookies), así que se arma en cada visita con la configuración actual (`checkout/page.tsx:55-68`; no exporta `revalidate`). Solo haría falta `revalidateStorefront` con la alternativa de I2.

### Opcionales (hallazgos chicos para hacer de paso)

- **O1. Validar la acción del mínimo** (recomendado, casi gratis). Sale con M6: la acción de límites valida mínimo y máximo con un esquema.
- **O2. Borrar `minimum-order-card.tsx`.** Nadie lo importa. Se borra el archivo y su tipo `MinimumOrderCardProps` (`features/stores/types/components.ts:352`), si no lo usa nadie más (`MinimumsTaxesCardProps` lo referencia en `:390`: pasarlo a un tipo propio).
- **O3. "Volver a la tienda" en la página de vincular pedidos** (L4).

## Auditoría contra el código

Revisado contra HEAD `a7879345a`, sin cambios ajenos sin commitear en estos archivos.

| Lo que dice la auditoría / el pedido | Lo que hay hoy (2026-11-07) | ¿Sigue? |
|---|---|---|
| Solo están en el esquema | `prisma/schema.prisma:661-662` (modelo `StoreCheckoutSettings`, `:650-672`); la auditoría citaba `:658-659`. Ningún `.ts`/`.tsx` los nombra; solo la migración que los creó (`20260419201620_add_pos_alert_settings_extend_checkout`) | Sí |
| No hay pantalla | `minimums-taxes-card.tsx` (tarjeta "Límites y envíos": mínimo e impuesto) y `payment-settings-card.tsx` (interruptores de cobro) no los nombran | Sí |
| La configuración no los lee | `get-checkout-settings.data.ts:6-19`, `upsert-checkout-settings.data.ts:30-43`, `CheckoutSettingsRow` (`checkout-settings.types.ts:1-14`) | Sí |
| El mínimo es el molde completo | Ajuste: `minimums-taxes-card.tsx:31-62` → `update-store-minimum-order-checkout-settings.action.ts`. Cálculo: `compute-order-totals.ts:67`. Servidor: `create-order-transaction.service.ts:282-286`. Tienda: `checkout/page.tsx:82`, `checkout-form.tsx:164,515`, `checkout-order-summary.tsx:191-195`, `checkout-totals.ts` | Sí (el servidor se movió una línea con los límites de pedido) |
| La compra de invitado no mira la opción | `create-guest-storefront-order.action.ts` → `createStorefrontOrderService(null, ...)`; el servicio (`create-storefront-order.service.ts:50-60`) controla tienda cerrada y dueño borrándose | Sí |
| El checkout elige la acción según la sesión al cargar | `checkout-form.tsx:74-79`; `isAuthenticated` sale de `checkout/page.tsx:55-62` | Sí |
| La tienda no tiene login | `storefront-header.tsx:194`, `storefront-mobile-menu.tsx:122` → `/login`; `proxy.ts:45-53` reescribe toda ruta del subdominio (salvo `/api`, `/auth`, `/s/...`, archivos; `shouldExcludeFromSubdomainRouting.ts`) a `/{locale}/s/{subdominio}/...`; no existe `app/[locale]/s/[subdomain]/login`. Confirmado por el usuario en producción | Sí |
| La sesión no se comparte con el subdominio | Lo decía la versión anterior de este plan, por leer `lib/supabase/*.ts` (no ponen `cookieOptions.domain`). En ese momento se anotó que producción mostraba lo contrario (cookies con `Domain lanzate.app`). **Corrección (2026-11-27):** la sesión **no** se comparte; se traspasa con `start` → `issue` → `complete` (`agent-os/specs/2026-11-26-store-session-handoff`). La observación de producción queda sin explicar y se vuelve a mirar en la prueba en producción de ese trabajo. **Explicación (2026-11-27, revisión de código de la etapa 3, `agent-os/specs/2026-11-26-store-session-handoff/reviews/stage-3-code-review-1.md`):** entre el 12 y el 29 de diciembre de 2025 el middleware de entonces (`features/middleware/utils/supabase.ts`, commits `fc96de229` y `eb7985a0e`, borrado en `5779137cd`) escribía las cookies de Supabase con `domain: 'lanzate.app'` / `'.lanzate.app'`. Esas cookies duran 400 días y el código actual no las borra (escribe y borra sin `Domain`), así que un navegador que inició sesión en esas fechas todavía las tiene y las manda a los dos hosts. El código actual no pone `Domain` en ningún lado | **No** |
| Cómo se toma hoy la vuelta (`?redirect=`) | `login/page.tsx:26` → `LoginForm redirectTo={redirect}` **sin ningún control** → `Form` `router.push(successRedirect)` (`Form.tsx:147`). Google/Facebook: `handle-google-login.action.ts:54`, `handle-facebook-login.action.ts:61` (`startsWith('/')`). Registro: `signup/page.tsx:49`, `handle-signup.action.ts:64`. Callback: `app/auth/callback/route.ts` (`startsWith('/')`, después `/${locale}${destinationPath}`). Términos: `accept-terms/page.tsx:29` → `accept-terms-button.tsx:24` (`router.push`). Ninguno acepta una dirección completa. `startsWith('/')` también deja pasar `//otro.com` | Sí (ver hallazgos) |

### Todos los caminos revisados

**Monto máximo**
- **Quién calcula totales:** solo `computeOrderTotals`. Lo usan:
  - el servidor, en `pricePosCartService`, para las dos puertas de venta;
  - la vista previa del POS (`previewPosCartService`);
  - la estimación local del POS (`estimatePosCartTotals`);
  - el checkout (`buildStorefrontCheckoutTotals`).

  Con `aboveMaximum` ahí, todos lo tienen. Solo la tienda decide con él. El POS no pasa máximo, así que siempre le da `false`.
- **Quién crea ventas:** solo `createOrderTransaction`. El control va al lado del mínimo (`:282-286`), con `channel === 'STOREFRONT'`.
- **Tope técnico:** `create-order-transaction.service.ts:384` (`TOTAL_TOO_LARGE`) y `refresh-order-surcharge.data.ts:57`. Es otra regla, igual para todos y también sin conexión, y corre después. Un máximo guardado nunca puede pasarla (M6).
- **Después de creada la venta, nada recalcula límites.** Ni cambiar el envío, ni reabrir, ni extender una reserva, ni agregar pagos miran hoy el mínimo, y tampoco van a mirar el máximo. Cambiar el ajuste no toca pedidos existentes.
- **Las acciones de ajustes reescriben la fila entera:** `update-store-payment-checkout-settings.action.ts:37` y `update-store-shipping-checkout-settings.action.ts:37` vuelven a grabar el mínimo con lo que leyeron. Por eso el máximo no se suma a `UpdateCheckoutSettingsInput`: los límites tienen su propia función de datos, que escribe solo mínimo y máximo.
- **Mensajes:** las dos acciones de la tienda devuelven el `PosOrderError` con sus valores (`create-guest-storefront-order.action.ts:74`, `create-storefront-order.action.ts:34`), y `checkout-form.tsx` lo traduce (`handleOrderError`). No pide refrescar precios ni medios (`resolve-pos-order-error.ts` no cambia).

**Login**
- **Quién arma links al login desde la tienda:** los de L5. No hay más (búsqueda de `/login`, `/signup`, `/profile`, `/dashboard` en `features/storefront` y `app/[locale]/s`).
- **El layout de la tienda ya es dinámico:** `storefront-header.tsx:52-53` lee la sesión. Igual, el botón de login se arma en el navegador (un componente cliente que lee `window.location`), así toma la página exacta y no depende del caché.
- **Las páginas de "Mis pedidos" y "Perfil" de la tienda** redirigen en el servidor: arman la dirección con el host del pedido (`headers()`). Ya son dinámicas (leen la sesión).
- **Quién consume la vuelta:** los siete de la tabla. Todos pasan a la misma regla (L2). Para una ruta relativa siguen igual que hoy. Para una dirección completa: navegación completa en el navegador, `NextResponse.redirect(url)` en el callback.
- **Supabase:** el link que va a Supabase (`emailRedirectTo` y `redirectTo` del OAuth) sigue siendo `${NEXT_PUBLIC_APP_URL}/auth/callback?...`. Solo cambia lo que viaja en `redirect=`. La lista de direcciones permitidas de Supabase no cambia. **A verificar en producción:** que esa lista acepte el callback con un query más largo (hoy ya lleva `redirect=`).
- **Salir de la cuenta en la tienda** (`handleLogoutAction` en `storefront-account-menu.tsx` y `storefront-mobile-menu.tsx`): no cambia.
- **El proxy** sigue igual: `/auth/callback` ya está excluido de la reescritura.

**Compra de invitado**
- **Quién crea pedidos sin cuenta:** solo `createGuestStorefrontOrderAction` → `createStorefrontOrderService(null, ...)`. La acción con sesión pide `requireAuth`.
- **Sesión vencida en el checkout (bajo pendiente):** la acción con sesión falla con `NOT_AUTHENTICATED` y no reintenta como invitado. Con la opción apagada eso es lo correcto. Quien arregle ese bajo tiene que respetar la opción: si está apagada, pedir que vuelva a iniciar sesión (con el link de la parte B) en vez de pasar a invitado. Se anota en la línea de ese bajo. *Hecho el 2026-11-08, respetando la opción: [`sales-bajo-checkout-session-expired.md`](sales-bajo-checkout-session-expired.md).*
- **Caminos públicos de pedidos ya creados:** I4, no cambian.
- **Topes contra pedidos falsos y BotID:** siguen igual en la acción de invitado. Con la opción apagada, el rechazo de I3 llega después de BotID y de la validación, dentro del servicio.
- **Notificación `ORDER_RECEIVED` con canal `GUEST`:** con la opción apagada no se manda (no hay pedido).
- **Caché:** I5.

## Cambio

### Parte A — Monto máximo (solo tienda)

1. **Configuración** (`features/stores/`):
   - `data/get-checkout-settings.data.ts`: `maximumOrderAmount` en el `SELECT` y en `formatRow` (`toNumber()`, como el mínimo). Se suma `allowGuestCheckout` (parte C).
   - `data/upsert-checkout-settings.data.ts`: los dos en el `select` y el resultado, **no** en `create`/`update`, para que las otras acciones no los pisen.
   - Nuevo `data/update-order-limits-checkout-settings.data.ts`: `upsert` que escribe solo `minimumOrderAmount` y `maximumOrderAmount`.
   - `types/checkout-settings.types.ts`: los dos campos en `CheckoutSettingsRow`; `UpdateOrderLimitsCheckoutSettingsInput { storeId, minimumOrderAmount, maximumOrderAmount }`.
   - `schemas/checkout-settings.schema.ts`: nuevo `orderLimitsSchema`, con los dos montos `nullable`, `min(0)` el mínimo, `moreThan(0)` el máximo, `max(ORDER_MAX_TOTAL)` los dos, y el máximo mayor que el mínimo cuando hay ambos.
   - `actions/update-store-minimum-order-checkout-settings.action.ts` → **reemplazarla por** `actions/update-store-order-limits-checkout-settings.action.ts`, mismo molde (`requireAuth`, `getOwnedStoreByIdData`). Recibe el campo que cambia, completa el otro con el valor vigente, valida con el esquema (M6 + O1) y escribe con la función nueva. La tarjeta es la única que la llama (`minimums-taxes-card.tsx:49,58`; también `minimum-order-card.tsx`, que se borra con O2).
   - `constants/messages.ts`: `CHECKOUT_SETTINGS_ERROR_MESSAGES.MAXIMUM_NOT_ABOVE_MINIMUM` y `INVALID_AMOUNT`.
2. **Pantalla:** `components/settings/payments/minimums-taxes-card.tsx`. Una fila "Monto máximo de pedido online" entre el mínimo y el impuesto, copia de la del mínimo. Si el servidor rechaza, muestra el mensaje traducido (`translateMessageKey`) en vez del genérico `saveError`.
3. **Cálculo:** `features/sales/utils/compute-order-totals.ts` + `types/order-totals.types.ts`:
   - `maximumOrderAmount?: number | null` en la entrada;
   - `aboveMaximum: boolean` en `OrderTotals`: `netCents > toCents(max)`, y solo informa.
   - Fixtures que arman `OrderTotals` a mano: `pos-screen-pricing.test.ts:31` y `compute-order-totals.test.ts:49`.
4. **Servidor:**
   - `price-pos-cart.service.ts:81` pasa `context.settings.maximumOrderAmount`;
   - `create-order-transaction.service.ts`, después de `:282-286`: `if (channel === 'STOREFRONT' && totals.aboveMaximum && context.settings.maximumOrderAmount != null) throw new PosOrderError(ORDER_ERROR_MESSAGES.ABOVE_MAXIMUM, { maximum })`;
   - `features/sales/constants/messages.ts`: `ABOVE_MAXIMUM` al lado de `BELOW_MINIMUM` (`:51`).
   - El POS: `preview-pos-cart.service.ts` y la estimación local no pasan máximo, así que no cambian.
5. **Tienda:**
   - `checkout/page.tsx:82` pasa `maximumOrderAmount`;
   - `features/storefront/types/checkout.types.ts`: props del form, del resumen y de `BuildStorefrontCheckoutTotalsInput`;
   - `utils/checkout-totals.ts`;
   - `components/checkout-form.tsx:515`: el botón también se deshabilita con `aboveMaximum`;
   - `components/checkout-order-summary.tsx:191`: el aviso.
6. **Textos** (`messages/es.json` y `messages/en.json`, al lado de cada hermano):
   - `errors.order.aboveMaximum` (al lado de `belowMinimum`, `:873`):
     - es: "El pedido supera el monto máximo de compra online (${maximum}). Sacá algún producto o escribile a la tienda."
     - en: "The order is over the online purchase limit (${maximum}). Remove something or contact the store."
   - `storefront.checkout.orderSummary.maximumOrder` (al lado de `minimumOrder`):
     - es: "El monto máximo de compra online es {amount}."
     - en: "The maximum online order amount is {amount}."
   - `store.settings.payments.globalSettings.maximumOrder.label/description`:
     - es: "Monto máximo de pedido online" / "Los pedidos de la tienda online no pueden pasar este monto en productos. No aplica en la caja (vacío = sin límite)."
     - `orderLimits.description` suma "máximos".
   - `errors.checkoutSettings.maximumNotAboveMinimum`:
     - es: "El monto máximo tiene que ser mayor que el mínimo."
     - en: "The maximum must be greater than the minimum."
   - `errors.checkoutSettings.invalidAmount`:
     - es: "El monto no es válido: tiene que estar entre $0 y $99.999.999,99."

### Parte B — Login de la tienda

1. **Nuevo `features/auth/utils/resolve-auth-redirect.ts`** (puro, sin Next):
   - `resolveAuthRedirect(raw, { appUrl, rootDomain }) → { kind: 'path', value } | { kind: 'url', value } | null`.
   - Aplica la regla de L2 y acepta las dos formas.
   - Reemplaza los `startsWith('/')` sueltos.
2. **Nuevo `features/storefront/utils/storefront-auth-url.ts`** (puro):
   - `buildStorefrontAuthUrl({ page: 'login' | 'signup', locale, currentUrl, appUrl })`;
   - con el mismo host que `appUrl`, devuelve `/{page}?redirect=<ruta>`, relativo como hoy (L3);
   - con otro host, devuelve `${appUrl}/${locale}/${page}?redirect=<currentUrl completo>`;
   - mismo estilo que `buildStorefrontOrderUrl` (`storefront-order-url.ts`);
   - más `buildRootAppUrl(path)` para el link a la cuenta (`/profile/account`).
3. **Nuevo componente cliente `features/storefront/components/storefront-auth-link.tsx`:**
   - arma el href con `window.location.href` y `useLocale()`;
   - antes de montar usa la versión relativa, para que el primer render del servidor sea igual;
   - lo usan `storefront-header.tsx:194`, `storefront-mobile-menu.tsx:122`, `post-checkout-banner.tsx:48` y la tarjeta del checkout (parte C);
   - `storefront-profile-actions.tsx:32` usa `buildRootAppUrl`.
4. **Redirecciones del servidor de la tienda:**
   - `app/[locale]/s/[subdomain]/my-orders/page.tsx:49,64` y `profile/page.tsx:55,70`;
   - arman la vuelta con `headers()` (`host` y `x-forwarded-proto`) y `buildStorefrontAuthUrl`;
   - redirigen con `redirect()` a la dirección completa cuando el host es un subdominio.
5. **Lado del login** (todos con `resolveAuthRedirect`):
   - `app/[locale]/(public)/login/page.tsx`:
     - resolver `redirect` antes de pasarlo (hoy no se controla);
     - pasar la vuelta al link "Crear cuenta" (`:73`).
   - `features/auth/components/LoginForm.tsx`:
     - ruta → `successRedirect` como hoy;
     - dirección completa → `onSuccess` con `window.location.assign`, sin `successRedirect`.
   - `handle-login.action.ts:117`: el `claimRedirect` conserva `redirect` (O3).
   - `app/[locale]/(public)/signup/page.tsx:49` y su link "Iniciar sesión" (`:96`); `handle-signup.action.ts:64`; `handle-resend-signup-confirmation.action.ts`.
   - `handle-google-login.action.ts:54` y `handle-facebook-login.action.ts:61`.
   - `app/auth/callback/route.ts`:
     - `safeRedirect` pasa a `resolveAuthRedirect`;
     - con `kind: 'url'` y sin términos pendientes: `NextResponse.redirect(value)`;
     - con términos pendientes: la dirección viaja a `accept-terms` como hoy;
     - los vínculos de pedidos (`claimParams.set('redirect', …)`) la conservan.
   - `app/[locale]/(legal)/accept-terms/page.tsx:29` y `features/legal/components/accept-terms-button.tsx:24`: dirección completa → `window.location.assign`.
   - O3: `app/[locale]/(private)/profile/my-orders/claim/page.tsx` lee `redirect` y `claim-orders-panel.tsx` muestra "Volver a la tienda".
6. **Textos:** ninguno nuevo para el login en sí. O3: `auth.claim.backToStore`.

### Parte C — Compra sin cuenta

1. **Configuración:**
   - `allowGuestCheckout` en `CheckoutSettingsRow` (parte A, punto 1), `UpdatePaymentCheckoutSettingsInput`, `UpdateCheckoutSettingsInput` y `updateCheckoutSettingsSchema`;
   - `upsert-checkout-settings.data.ts` lo escribe;
   - las tres acciones que reescriben la fila lo pasan: `update-store-payment-checkout-settings.action.ts` el nuevo, `update-store-shipping-checkout-settings.action.ts` el vigente. La de límites usa su propia función y no lo toca.
2. **Pantalla:** `payment-settings-card.tsx`:
   - interruptor "Compra sin cuenta" al lado de "Pagar después", dentro del mismo "Guardar" de la tarjeta;
   - textos `globalSettings.guestCheckout.label` ("Compra sin cuenta") y `.description` ("Deja comprar en la tienda online sin crear una cuenta. Apagado, tus clientes van a tener que crear una cuenta para comprar.").
3. **Servidor:**
   - nuevo `features/stores/data/is-guest-checkout-allowed.data.ts`: `findUnique` sin crear la fila; sin fila devuelve `true`, mismo criterio que `update-order-fulfillment.service.ts:93-98`;
   - `create-storefront-order.service.ts`, después de `:50-52`: `if (userId === null && !(await isGuestCheckoutAllowedData(storeId))) throw new Error(GUEST_ORDER_ERROR_MESSAGES.GUEST_CHECKOUT_DISABLED)`, mismo patrón que `STOREFRONT_CLOSED`;
   - `guest-order.messages.ts`: la clave al lado de `STOREFRONT_CLOSED`.
4. **Tienda:**
   - `checkout/page.tsx` pasa `allowGuestCheckout`;
   - `checkout.types.ts`;
   - `checkout-form.tsx`: con `!isAuthenticated && !allowGuestCheckout`, en lugar de los pasos, el componente nuevo `checkout-account-required.tsx`, con dos `StorefrontAuthLink` (login y registro) que vuelven al checkout. El resumen sigue.
5. **Textos:**
   - `errors.guestOrder.guestCheckoutDisabled`:
     - es: "Esta tienda pide iniciar sesión para comprar."
     - en: "This store asks you to sign in to buy."
   - `storefront.checkout.accountRequired.title`: "Esta tienda pide una cuenta para comprar".
   - `.description`: "Iniciá sesión o creá una cuenta y volvés acá con tu carrito."
   - `.login`: "Iniciar sesión"; `.signup`: "Crear cuenta".

### Opcional O2

Borrar `features/stores/components/settings/payments/minimum-order-card.tsx`. `MinimumOrderCardProps` (`features/stores/types/components.ts:352`) se reemplaza por un tipo de props propio en `MinimumsTaxesCardProps` (`:388-390`).

Sin migración: las dos columnas ya existen. Si alguna sesión termina tocando el esquema, la regla del proyecto es frenar y preguntar si `prisma migrate dev` da error o muestra un desfase, porque la base de desarrollo es compartida.

**Orden de los commits sugerido:**
1. Parte B, porque C la necesita.
2. Parte A.
3. Parte C.
4. Tests.
5. Docs.

## Tests

**Nuevos, unitarios (se corren):**
- `__tests__/features/auth/resolve-auth-redirect.test.ts`:
  - aceptadas: `/dashboard`, `/s/tienda/checkout?x=1`, `https://lanzate.app/es/x`, `https://tienda.lanzate.app/es/products/a`;
  - rechazadas: `//otro.com`, `/\otro.com`, `https://otro.com`, `https://lanzate.app.otro.com`, `https://otro.com/?lanzate.app`, `http://tienda.lanzate.app` (con app https), `javascript:alert(1)`, vacío, `undefined`;
  - con `appUrl` `http://localhost:3000`: acepta `http://localhost:3000/x` y `http://tienda.localhost:3000/x`, rechaza `http://otro:3000`.
- `__tests__/features/storefront/storefront-auth-url.test.ts`:
  - mismo host → link relativo con la ruta;
  - subdominio → link completo al dominio principal con la vuelta codificada;
  - `signup` y `locale` `en`;
  - la vuelta conserva el query (`?mp=...`).
- `__tests__/features/sales/compute-order-totals.test.ts` (casos nuevos en el existente):
  - `aboveMaximum` justo en el máximo: `false`;
  - un centavo arriba: `true`;
  - con un descuento que lo deja abajo: `false`;
  - sin máximo: `false`;
  - envío e impuesto no cuentan.
- `__tests__/features/storefront/storefront-checkout-totals.test.ts`: lo mismo pasando por `buildStorefrontCheckoutTotals`.
- `__tests__/features/stores/order-limits-schema.test.ts`:
  - máximo menor que el mínimo, máximo igual al mínimo;
  - máximo 0, negativo y por encima de `ORDER_MAX_TOTAL`;
  - mínimo solo, máximo solo, los dos en `null`.

**Nuevos o ampliados, de base** (`*.dbtest.ts`). No se corren contra la base del `.env`; quedan para `bun run test:db` con `TEST_DATABASE_URL`:
- `__tests__/features/storefront/storefront-order-pricing.dbtest.ts`:
  - con máximo 5000, un pedido de 6000 en productos se rechaza con `ABOVE_MAXIMUM` y no crea pedido;
  - uno de 5000 con envío pasa.
- `__tests__/features/sales/pos-order-server-pricing.dbtest.ts`: una venta del POS de 6000 con máximo 5000 pasa (M2).
- Nuevo `__tests__/features/storefront/guest-checkout-disabled.dbtest.ts`. Con la opción apagada:
  - `createStorefrontOrderService(null, ...)` rechaza `GUEST_CHECKOUT_DISABLED` y no crea pedido;
  - un `clientReferenceId` ya usado devuelve el pedido existente;
  - con `userId` pasa.

  Con la opción prendida, o sin fila de configuración, el invitado pasa.

**Tests existentes que tienen que seguir pasando** (unitarios, por ruta exacta):
- `__tests__/features/sales/compute-order-totals.test.ts`;
- `__tests__/features/sales/pos-screen-pricing.test.ts`;
- `__tests__/features/sales/offline-queue-rules.test.ts`;
- `__tests__/features/storefront/storefront-checkout-totals.test.ts`;
- `__tests__/features/storefront/storefront-order-limits.test.ts`;
- `__tests__/features/sales/order-replay-side-effects.test.ts`;
- `__tests__/features/auth/components.test.tsx`;
- `__tests__/features/auth/login-flow.test.ts`;
- `__tests__/features/auth/pages.test.tsx`;
- `__tests__/features/auth/workflows/oauth-flow.integration.test.tsx`;
- `__tests__/proxy/subdomain-routing.test.ts`.

Ninguno de estos importa `prisma`. Antes de correrlos, confirmarlo de nuevo con `grep`, por el hallazgo de que `bun run test` también corre tests que escriben en la base.

No se corren, y por qué:
- De base: `storefront-order-pricing.dbtest.ts`, `pos-order-server-pricing.dbtest.ts`, `actions.dbtest.ts`, `workflows/*.dbtest.tsx`.
- Los de `features/storefront/__tests__/` y `features/auth/__tests__/`: son estilo vitest y ningún corredor los ejecuta.

## Pruebas manuales (sección MX de `pos-manual-test-plan.md`)

Prefijo **MX**, no usado. La sección va antes de "Cruce POS ↔ tienda online".

| # | Qué | Cómo | Qué tiene que pasar |
|---|---|---|---|
| MX.1 | Guardar el máximo | Ajustes → Pagos → "Límites y envíos": prendé "Monto máximo de pedido online", cargá 50.000 y guardá | Se guarda; al recargar sigue en $50.000 |
| MX.2 | Máximo menor que el mínimo | Con mínimo 10.000, probá máximo 8.000 y después 10.000 | Los dos dan "El monto máximo tiene que ser mayor que el mínimo." y no se guardan |
| MX.3 | Mínimo mayor que el máximo | Con máximo 50.000, probá mínimo 60.000 | Mismo mensaje, no se guarda |
| MX.4 | Tope técnico | Probá máximo 100.000.000 | Rechazado: monto no válido |
| MX.5 | Aviso en el checkout | Con máximo 50.000, armá un carrito de $60.000 en productos y andá al checkout | Aparece "El monto máximo de compra online es $50.000,00" y "Confirmar" queda deshabilitado |
| MX.6 | El envío no cuenta | Carrito de $49.000 en productos con envío de $3.000 | No aparece el aviso; se puede confirmar |
| MX.7 | El servidor rechaza | Con el checkout abierto en $45.000, bajá el máximo a 40.000 en otra pestaña y confirmá | "El pedido supera el monto máximo de compra online…"; no se crea pedido |
| MX.8 | El POS no se afecta | Con máximo 50.000, vendé $60.000 en la caja | La venta pasa, sin aviso |
| MX.9 | Login desde la tienda (producción) | En `mitienda.lanzate.app/es/products/algo`, sin sesión, tocá "Iniciar sesión" (escritorio y menú móvil) | Va a `lanzate.app/es/login?redirect=…`; al entrar con contraseña vuelve a esa misma página con la sesión iniciada |
| MX.10 | Login con Google (producción) | Igual que MX.9 con "Continuar con Google" | Vuelve a la página de la tienda con sesión |
| MX.11 | Registro nuevo (producción) | Desde la tienda: "Iniciar sesión" → "Crear cuenta", confirmá el mail | Tras confirmar y aceptar los términos, vuelve a la página de la tienda |
| MX.12 | "Mis pedidos" sin sesión (producción) | Abrí `mitienda.lanzate.app/es/my-orders` sin sesión | Va al login del dominio principal y vuelve a "Mis pedidos" |
| MX.13 | Redirección a otro sitio | Abrí `lanzate.app/es/login?redirect=https://google.com` y entrá; repetí con `redirect=//google.com` | Termina en el panel (`/dashboard`), nunca en google.com |
| MX.14 | Desarrollo | En `localhost:3000/es/s/{tienda}/products`, "Iniciar sesión" | Va a `localhost:3000/es/login?redirect=/s/{tienda}/...` y vuelve con sesión (como hoy) |
| MX.15 | Cuenta desde la tienda (producción) | Con sesión, menú de la cuenta en la tienda → "Configuración de la cuenta" | Abre la configuración en `lanzate.app`, no un 404 |
| MX.16 | Apagar la compra sin cuenta | Ajustes → Pagos: apagá "Compra sin cuenta" y guardá | Se ve la advertencia "Tus clientes van a tener que crear una cuenta para comprar"; queda apagado al recargar |
| MX.17 | Checkout sin sesión, opción apagada | Sin sesión, llená el carrito y andá al checkout | En vez del formulario: "Esta tienda pide una cuenta para comprar", con Iniciar sesión y Crear cuenta; el resumen sigue visible |
| MX.18 | Volver al checkout | Desde MX.17, iniciá sesión | Vuelve al checkout con el carrito intacto y el formulario normal; el pedido queda en "Mis pedidos" |
| MX.19 | Servidor con la opción apagada | Abrí el checkout sin sesión con la opción prendida, apagala en otra pestaña y confirmá | "Esta tienda pide iniciar sesión para comprar."; no se crea pedido |
| MX.20 | Pedidos de invitado viejos | Con la opción apagada, abrí el seguimiento de un pedido de invitado anterior y su link de Mercado Pago | Se ven y se pueden pagar como antes |
| MX.21 | Opción prendida | Volvé a prenderla y comprá sin sesión | Compra de invitado normal |

## Documentación (al terminar)

- **Este doc:** `Estado` → `implementado (fecha)`, más "Lo que cambió al implementar".
- **`sales-full-audit-2026-10-28.md`:**
  - la línea del bajo en "Medios de pago" pasa a ✅ **Hecho (fecha)**, con resumen de las tres partes y link a este doc;
  - "Tablero de estado", fila Bajos: un pendiente menos;
  - "Orden sugerido", punto 8: se suma a "Ya hechos";
  - la línea del bajo "Una sesión vencida en el checkout no pasa al modo invitado": nota "con la compra sin cuenta apagada, no pasar a invitado: pedir que vuelva a iniciar sesión (link de la tienda arreglado en este bajo)".
- **`sales-block3-reservations-and-abuse.md:106`:** link a este doc ("conectado el fecha").
- **`flujo-de-compra.html`:** sacar los "⏳ Bajo" de los nodos `s_session` y `s_summary` y la fila "Sin efecto hoy"; sumar al nodo `s_session` "con la compra sin cuenta apagada, pide iniciar sesión".
- **`pos-manual-test-plan.md`:** sección MX (arriba).
- **Memoria del proyecto** (`project_storefront_cross_domain_auth`): decía que la sesión no se comparte; se había anotado que producción mostraba que sí. **Corrección (2026-11-27):** la sesión no se comparte, se traspasa (ver el trabajo de traspaso de sesión de las tiendas). Corregirla cuando se cierre esto.

## Fuera de alcance

- Un login con el estilo de la tienda (páginas propias en `/s/{subdominio}/login`).
- La vuelta con sesión en desarrollo con `{subdominio}.localhost`.
- Recuperar contraseña con vuelta a la tienda (`/reset-password` no la conserva).
- El bajo "una sesión vencida en el checkout no pasa al modo invitado". *(Hecho el 2026-11-08: [`sales-bajo-checkout-session-expired.md`](sales-bajo-checkout-session-expired.md).)*
- El bajo "el esquema con sesión es más flojo que el de invitado".
- Volver a controlar mínimo o máximo al reabrir, cambiar envío o extender una reserva.
- Un máximo por sucursal o por medio de pago, o en el POS.
- Avisar la compra sin cuenta en el carrito o el header (alternativa de I2).
- Las acciones de ajustes que reescriben la fila sin candado (hallazgo abajo), salvo lo que pide el máximo.

## Hallazgos de esta revisión

- ✅ **Cerrado por la parte B — el login aceptaba cualquier vuelta (redirección abierta).** `login/page.tsx` pasa `?redirect=` a `LoginForm` sin ningún control, y `Form.tsx:147` hace `router.push` con eso. Además, los `startsWith('/')` del resto (registro, Google, Facebook, callback, términos) dejan pasar `//otro.com`. **A confirmar en el navegador** si `router.push` de next-intl llega a salir del sitio con esas entradas; igual, la parte B lo cierra con la regla única (MX.13).
- **"Configuración de la cuenta" desde la tienda da 404 en un subdominio** (`storefront-profile-actions.tsx:32`, `/profile/account`). Se arregla en la parte B.
- **Los links entre login y registro pierden la vuelta** (`login/page.tsx:73`, `signup/page.tsx:96`). Se arreglan en la parte B.
- **El primer ingreso con pedidos para vincular pierde la vuelta** (`handle-login.action.ts:117`; la página `profile/my-orders/claim` no lee `redirect`). Opcional O3.
- **La sesión compartida no sale del código:** los clientes de Supabase no ponen `cookieOptions.domain`, pero en producción se había visto la cookie con `Domain lanzate.app`. **Corrección (2026-11-27):** la sesión no se comparte entre hosts; se traspasa (`agent-os/specs/2026-11-26-store-session-handoff`). Si en producción aparece una cookie con `Domain`, hay que revisar de dónde sale (configuración del proyecto de Supabase o de la plataforma). **Explicado (2026-11-27, `agent-os/specs/2026-11-26-store-session-handoff/reviews/stage-3-code-review-1.md`):** son cookies viejas del middleware de diciembre de 2025, que ponía `domain: '.lanzate.app'` (commits `fc96de229` y `eb7985a0e`, borrado en `5779137cd`). Duran 400 días y nadie las borra; hay que borrarlas a mano antes de la prueba en producción del traspaso.
- **`minimum-order-card.tsx` es código muerto** (opcional O2).
- **La acción del mínimo no valida la entrada** (opcional O1, sale con M6).
- **Las tres acciones de ajustes de cobro reescriben la fila entera sin candado:** dos personas guardando tarjetas distintas a la vez pueden deshacerse el cambio. Es raro. El máximo y el mínimo pasan a su propia función de datos, así que no los afecta.
- **`NEXT_PUBLIC_ROOT_DOMAIN` no está en `.env.example`:** en desarrollo `ROOT_DOMAIN` vale `lanzate.app`. Por eso la regla de L2 toma el dominio de `NEXT_PUBLIC_APP_URL` (que sí está, `http://localhost:3000`).

## Lo que cambió al implementar

Commits: `352fc4466` (parte B), `ea804e793` (parte A), `87c9c5921` (parte C), `686743f68` (tests).

**Parte B — login de la tienda**
- **No se creó ninguna página ni ruta de login** (pedido del usuario: reutilizar `/login` y `/signup` de `lanzate.app`). Solo hay ayudantes:
  - `features/auth/utils/resolve-auth-redirect.ts`: `resolveAuthRedirect`, `safeAuthRedirectValue` y `withQueryParam`;
  - `features/storefront/utils/storefront-auth-url.ts`: `buildStorefrontAuthUrl` y `buildRootAppUrl`;
  - `features/storefront/utils/get-request-origin.ts`, para las páginas del servidor;
  - el componente `storefront-auth-link.tsx`.
- `StorefrontAuthLink` es un `<a>` común. Lee `window.location` con `useSyncExternalStore`: en el servidor y al hidratar arma el link relativo, después el bueno. `usePathname()` lo vuelve a armar al navegar dentro de la tienda. No usa `useSearchParams` porque pediría un `Suspense` en páginas cacheadas: la vuelta toma el query del momento del render.
- En el mismo host, el link relativo ya lleva el idioma (`/es/login?redirect=/s/…`). La vuelta va sin idioma, porque el login y el callback se lo agregan.
- **Además del plan:**
  - "Perfil público" (`/u/{usuario}`, en `storefront-profile-actions.tsx`) daba el mismo 404 que "Configuración de la cuenta" en un subdominio, y se arregló igual;
  - las tres acciones de vincular pedidos (`claim-anonymous-orders`, `claim-selected-orders`, `dismiss-claim-prompt`) tenían el mismo `startsWith('/')` que dejaba pasar `//otro.com`, y pasaron a `resolveAuthRedirect`.
- **O3 sin texto nuevo:** en vez de un botón "Volver a la tienda", la página de vincular pedidos (`profile/my-orders/claim`) lee `redirect`. Después de vincular, o de "No son mis pedidos", lleva ahí (con `?claimed=N` al vincular) en lugar del panel. El login con contraseña ya la pasa (`handleLoginAction(…, redirectTo)`) y el callback ya la pasaba.
- El callback redirige directo a una dirección completa válida. Si hay términos pendientes, la dirección viaja a `accept-terms`, que también navega con `window.location.assign`.

**Parte A — monto máximo**
- `updateStoreMinimumOrderCheckoutSettingsAction` se reemplazó por `updateStoreOrderLimitsCheckoutSettingsAction`, que recibe solo el campo que cambia.
- `updateOrderLimitsCheckoutSettingsData` toma `SELECT … FOR UPDATE` de la fila, completa el otro límite con lo guardado, valida el par con `orderLimitsSchema` y escribe.
- **Distinto del plan, más simple y más seguro:** `upsertCheckoutSettingsData` ya no escribe el mínimo; solo lo escribe la acción de límites, igual que el máximo. Las tarjetas de pagos y envío dejaron de reescribirlo con lo que habían leído, así que el hallazgo de "pisar la fila" ya no afecta a los límites. Sigue para los demás campos de esas dos tarjetas, raro y fuera de alcance.
- `get-checkout-settings.data.ts` exporta `CHECKOUT_SETTINGS_SELECT` y `formatCheckoutSettingsRow`, que también usan el upsert y la función de límites.
- `pricePosCartService` pasa el máximo en toda venta: el POS recibe `aboveMaximum` y no lo usa. Solo la tienda bloquea, en `createOrderTransaction` con `channel === 'STOREFRONT'`.
- `maximumOrderAmount` es opcional en `ComputeOrderTotalsInput` y en `BuildStorefrontCheckoutTotalsInput`.
- El grupo `errors.checkoutSettings` no existía en `messages/*.json`: `notFound` y `updateFailed` ya estaban sin traducir antes de este bajo. Se agregaron solo `invalidAmount` y `maximumNotAboveMinimum`.
- La tarjeta muestra el motivo del servidor (`translateMessageKey`) en vez del genérico "Error al guardar".
- O1 y O2 hechos: `minimum-order-card.tsx` borrado y `MinimumOrderCardProps` eliminado.

**Parte C — compra sin cuenta**
- `allowGuestCheckout` es opcional en `UpdateCheckoutSettingsInput` y se escribe solo si viene. La única que lo manda es la tarjeta de Pagos; la de envíos no lo toca.
- La advertencia aparece como descripción del interruptor cuando está apagado.
- `isGuestCheckoutAllowedData` lee sin crear la fila: sin fila, permitido.

**Tests**
- Los de base quedaron en los archivos existentes, no en un `guest-checkout-disabled.dbtest.ts` nuevo, para reusar la tienda de prueba:
  - `storefront-order-pricing.dbtest.ts`: máximo y compra sin cuenta, con un email distinto por pedido por el tope de 3 pedidos sin pagar;
  - `pos-order-server-pricing.dbtest.ts`: el POS no mira el máximo.
  - **No se corrieron** (base de dev compartida); quedan para `bun run test:db`.
- Corridos y en verde:
  - nuevos: `resolve-auth-redirect.test.ts` (14), `storefront-auth-url.test.ts` (7), `order-limits-schema.test.ts` (8);
  - existentes: `compute-order-totals` (26), `pos-screen-pricing` (14), `offline-queue-rules` (16), `storefront-checkout-totals` (8), `storefront-order-limits` (4), `order-replay-side-effects` (4), `auth/login-flow` (7), `auth/pages` (8), `auth/workflows/oauth-flow.integration` (5), `proxy/subdomain-routing` (6);
  - `auth/components.test.tsx` son todos `todo`.
- `bunx tsc --noEmit`: sin errores fuera de los de `.next/dev/types/validator.ts`, que ya estaban.
- ESLint sin errores nuevos. Ya estaban antes: `LucideIcon` importado y sin usar en `features/stores/types/components.ts:16`, y el aviso `incompatible-library` de `checkout-form.tsx`. No se tocaron.

**Queda para la prueba manual (sección MX)**
- Todo lo que pide el subdominio real: MX.9 a MX.12, MX.15 y MX.18.
- Si `router.push` de next-intl con `//otro.com` salía del sitio antes del arreglo. Ya no importa, porque la regla lo rechaza antes; MX.13 lo confirma.
- Que la lista de "Redirect URLs" de Supabase acepte el callback con la vuelta completa en `redirect=` (MX.10 y MX.11).
- De dónde sale el `Domain lanzate.app` de la cookie de sesión: no se encontró en el código y funciona; anotado en los hallazgos. **Explicado (2026-11-27):** cookies viejas del middleware de diciembre de 2025 (ver la fila "La sesión no se comparte con el subdominio" y `agent-os/specs/2026-11-26-store-session-handoff/reviews/stage-3-code-review-1.md`).
