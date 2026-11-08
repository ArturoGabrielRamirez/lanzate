# Bajo (Tienda): si la sesión se cierra en el checkout, la compra falla en vez de seguir

**Estado: implementado (2026-11-08).** El usuario aprobó el plan el 2026-11-08 con las opciones recomendadas: D1(b) aviso con dos botones, D2(a) sin guardar los datos (el aviso dice que hay que volver a escribirlos), D3 con la línea del email, y D4(a) arreglar el caso al revés. Lo que sigue es el plan (revisado contra el código en `6c5c27bf0`); al final, "Lo que cambió al implementar".

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Tienda". La línea dice: *"Una sesión vencida en el checkout no pasa al modo invitado. Verificado 2026-10-31: `checkout-form.tsx:74` elige la acción según si había sesión al cargar la página, y no reintenta como invitado."* Tiene una nota del 2026-11-08: con la compra sin cuenta apagada, no pasar a invitado sino pedir que vuelva a iniciar sesión. También aparece como "⏳ Bajo" en `flujo-de-compra.html` (nodo `s_session`, ~línea 547).

Relacionados (no se cambian sus decisiones):
- [`sales-bajo-signed-in-checkout-schema.md`](sales-bajo-signed-in-checkout-schema.md) (✅): las dos acciones validan con **el mismo esquema** (`checkoutGuestOrderSchema` es `createStorefrontOrderSchema`). Un reintento como invitado con los mismos datos no puede fallar por el esquema. Su sección "Cruce con el bajo siguiente" habla de este bajo.
- [`sales-bajo-checkout-unused-settings.md`](sales-bajo-checkout-unused-settings.md) (✅): `allowGuestCheckout`, el rechazo `GUEST_CHECKOUT_DISABLED` en `createStorefrontOrderService`, la tarjeta `CheckoutAccountRequired` y el link `StorefrontAuthLink` (login de `lanzate.app` que vuelve al checkout). Este plan los reusa. Sus líneas 11, 138, 356 y 367 hablan de este bajo.
- `sales-a6-buyer-data-exposure.md` y el flujo de vincular pedidos (`claim-anonymous-orders.action.ts`): es lo que permite que un pedido hecho como invitado pase después a la cuenta.
- M30 (`withOrderReplayGuard`, `clientReferenceId`): lo que impide pedidos dobles en un reintento.

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos de "Cambio". Otra sesión puede haberlos cambiado. Al revisar este plan (HEAD `6c5c27bf0`) no había cambios sin commitear en ninguno de ellos.

---

## El problema, en simple

La página del checkout se fija **una sola vez, al abrirse**, si el comprador tiene la sesión iniciada (`checkout/page.tsx:55-63`). Con eso decide para siempre qué botón de "comprar" usa:
- con sesión, la compra "con cuenta" (`createStorefrontOrderAction`);
- sin sesión, la compra "como invitado" (`createGuestStorefrontOrderAction`).

Si la sesión se cierra mientras el comprador completa los datos (cerró sesión en otra pestaña, o en `lanzate.app`, que comparte la sesión con la tienda; o la sesión venció), al confirmar la compra "con cuenta" falla y aparece un error genérico ("Debés iniciar sesión para continuar" u "Ocurrió un error"). No hay ningún botón para seguir: el comprador tiene que adivinar que debe recargar la página o iniciar sesión de nuevo.

---

## Decisiones

### D1. ¿Qué ve el comprador cuando la sesión se cerró al confirmar?

- **(a) Seguir solo, como invitado, sin avisar.** El pedido se crea igual, sin cuenta. Es lo que sugiere la línea de la auditoría. Problema: el comprador cree que compró con su cuenta y el pedido no aparece en "Mis pedidos" hasta que lo vincule (ver D3).
- **(b) Avisar y dejar elegir. ← Recomendado.** En lugar del error, un aviso dentro del checkout: **"Tu sesión se cerró"**, con dos botones:
  - **"Seguir como invitado"**: manda el mismo pedido, sin volver a abrir los términos (ya los aceptó), como invitado;
  - **"Iniciar sesión de nuevo"**: el login de `lanzate.app` que vuelve al checkout (`StorefrontAuthLink`, ya existe).
  Un clic más, pero nadie compra sin cuenta sin saberlo.
- **(c) Solo pedir que vuelva a iniciar sesión.** Nunca pasa a invitado. Lo más simple, pero obliga a volver a escribir los datos aunque la tienda acepte invitados.

### D2. ¿Y si la tienda pide cuenta para comprar ("Compra sin cuenta" apagada)?

No hay elección: no puede seguir como invitado (el servidor lo rechaza igual). El aviso dice **"Tu sesión se cerró. Esta tienda pide una cuenta para comprar: iniciá sesión de nuevo."** y muestra solo "Iniciar sesión de nuevo".

Lo mismo si el dueño apagó la opción **mientras** el comprador estaba en el checkout: el reintento como invitado vuelve con `GUEST_CHECKOUT_DISABLED` y el aviso pasa a la versión "pide una cuenta". De paso, un invitado (que abrió la página sin sesión) que recibe ese mismo rechazo ve el mismo aviso con el botón de login, en vez del texto suelto de hoy.

Sub-pregunta: **¿guardamos lo que escribió para cuando vuelva del login?**
- **(a) No. ← Recomendado.** El carrito sí sigue (vive en el navegador). Nombre, email, dirección, sucursal y medio de pago hay que volver a cargarlos; hoy el checkout tampoco los completa solos con sesión. El aviso lo dice ("tu carrito te espera, vas a tener que completar tus datos otra vez").
- **(b) Sí.** Guardarlos en el navegador (`sessionStorage`) antes de ir al login y volver a ponerlos al regresar. Más código y más casos (otra pestaña, otro carrito, datos viejos), para algo raro.

### D3. Si sigue como invitado, ¿qué pasa con su cuenta?

El pedido queda **sin cuenta**, con el email que escribió en el checkout. Eso ya tiene salida hoy:
- la página del pedido muestra el aviso "creá una cuenta / vinculá tu pedido" a los pedidos de invitado (`PostCheckoutBanner`, `order-tracking-client.tsx:175`);
- al iniciar sesión, los pedidos sin cuenta **con el mismo email que la cuenta** se ofrecen para vincular (`claimAnonymousOrdersByEmailData`).

Si escribió en el checkout un email distinto al de su cuenta, no se vincula solo. **Recomendado:** decirlo en el aviso, en una línea ("Si seguís como invitado, vas a poder pasarlo a tu cuenta la próxima vez que entres, si usaste el mismo email."), y no tocar el flujo de vincular.

También cambia el tope de pedidos sin pagar: como invitado cuenta por email y por IP (`checkStorefrontOrderLimitsService`), no por cuenta. Si choca con el tope, el comprador ve el mensaje de siempre ("tenés demasiados pedidos sin pagar"). No hace falta decidir nada; queda anotado.

### D4. El caso al revés: abrió la página como invitado y después inició sesión en otra pestaña

Es la misma causa ("la página decide al abrirse"). Hoy el pedido se crea **como invitado** aunque ya tenga la sesión, y queda fuera de "Mis pedidos" hasta que lo vincule.
- **(a) Arreglarlo de paso. ← Recomendado.** La acción de invitado mira si ahora hay sesión; si la hay, crea el pedido a nombre de esa cuenta (lo mismo que haría la compra con cuenta). Son unas pocas líneas en el mismo archivo, sin pantalla nueva. El control de bots sigue igual.
- **(b) Dejarlo afuera.** Queda anotado como hallazgo.

### Pedidos dobles (no hay que decidir, pero conviene saberlo)

No se puede duplicar el pedido:
- la compra con cuenta, sin sesión, se frena **antes** de validar o de tocar la base: no crea nada;
- el reintento como invitado usa el **mismo** número de checkout (`clientReferenceId`), así que si por algún motivo ya existiera el pedido, el servidor devuelve ese en lugar de crear otro (`createStorefrontOrderService`, `withOrderReplayGuard`);
- el botón queda deshabilitado mientras se envía (`isPending`);
- al volver del login la página se abre de nuevo, con un número de checkout nuevo, pero no había pedido creado.

---

## Auditoría contra el código

| Lo que dice la auditoría | Hoy en el código (HEAD `6c5c27bf0`) | ¿Sigue? |
|---|---|---|
| El checkout elige la acción según si había sesión al cargar | `checkout/page.tsx:55-63` lee `getUser()` una vez y pasa `isAuthenticated`. `checkout-form.tsx:76-80` (`submitOrder`) elige la acción con ese valor; lo usan `executeOrderCreation` (`:308`) y `handleMpSubmit` (`:333`) | ⏳ Sí (la cita `:74` corrió a `:76`) |
| No reintenta como invitado | `handleOrderError` (`:194-201`) solo muestra el mensaje y refresca precios o medios de pago. Ninguna rama mira la sesión | ⏳ Sí |
| (Nuevo) qué error ve el comprador | `create-storefront-order.action.ts:21` usa `requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)`. Sin cookie de sesión: `errors.order.notAuthenticated` ("Debés iniciar sesión para continuar"). Con una sesión que Supabase rechaza (`getUser` con error): `auth.errors.genericError` ("Ocurrió un error") desde `require-auth.ts:46-48`. Ninguno de los dos se puede distinguir bien de otros errores en la pantalla | ⏳ Sí; por eso el plan agrega un error propio |
| (Nota 2026-11-08) respetar `allowGuestCheckout` | El servidor ya rechaza al invitado (`create-storefront-order.service.ts`, después de `STOREFRONT_CLOSED`, `GUEST_CHECKOUT_DISABLED`). La pantalla tiene `allowGuestCheckout` como prop (`checkout-form.tsx:90`) y la tarjeta `CheckoutAccountRequired` | ✅ Lo necesario existe; falta usarlo en este caso |
| (Nuevo, D4) invitado que inicia sesión en otra pestaña | `create-guest-storefront-order.action.ts:59` llama al servicio con `userId = null` siempre, sin mirar la sesión | ⏳ Sí |

### Todos los caminos revisados

- **Quién crea pedidos de la tienda:** solo `checkout-form.tsx`, por `submitOrder`, desde dos lugares: pago sin Mercado Pago (`executeOrderCreation`) y con Mercado Pago (`handleMpSubmit`, que después pide el link). Los dos pasan por el mismo arreglo. No hay otro llamador de las dos acciones (`grep createStorefrontOrderAction|createGuestStorefrontOrderAction` en `features/`: la pantalla, sus definiciones, los barrels `orders/index.ts` y `orders/actions/index.ts`, y el test `features/storefront/__tests__/server-actions.test.ts`).
- **El servidor de las dos acciones:** las dos llaman a `createStorefrontOrderService(userId | null, …)`. El servicio ya resuelve todo lo que depende de ser invitado: el rechazo con la compra sin cuenta apagada, los topes por email/IP, la repetición por `clientReferenceId`. Este plan no toca el servicio.
- **Esquemas:** iguales desde el bajo anterior (`storefront-checkout-schema-parity.test.ts` lo fija). El mismo objeto armado por la pantalla pasa por cualquiera de las dos.
- **Control de bots:** la acción de invitado llama a `checkBotId()`; la pantalla ya está protegida (`instrumentation-client.ts`, rutas `/…/checkout` POST), así que un reintento como invitado desde la misma página pasa el control como cualquier compra de invitado.
- **Avisos a la tienda:** cada acción avisa una vez (`fireNotification`, canal `STOREFRONT` o `GUEST`), y no avisa si fue repetición (`replayed`, M30). La compra con cuenta frenada por la sesión no avisa (no llega al servicio). Con D4(a), la acción de invitado con sesión avisa con canal `STOREFRONT` y `excludeUserId`, igual que la de cuenta.
- **Stock y reservas:** la compra frenada no reserva nada. El reintento reserva como cualquier pedido nuevo. Si entre medio se acabó el stock o cambió un precio, el reintento recibe el error de siempre y la pantalla actúa igual que hoy (`resolvePosOrderErrorAction`).
- **Mercado Pago:** el link de pago funciona igual para pedidos de invitado (es el flujo normal de invitado). `getStorefrontMpPaymentLinkAction` no pide sesión.
- **Página del pedido:** un pedido de invitado se ve por su link y muestra `PostCheckoutBanner` (vincular a una cuenta). Un pedido con cuenta, igual que hoy.
- **El encabezado de la tienda** sigue mostrando al comprador como conectado hasta que navegue (se armó con la sesión vieja). No se toca: el aviso del checkout ya explica lo que pasó, y al ir al login o recargar se actualiza.
- **Caso raro que queda:** si la sesión se cerró "desde otro dispositivo" (cerrar sesión en todos lados) y la cookie local todavía parece válida, el `proxy.ts` puede creer que sigue conectado y mandar `/login` al panel en vez de mostrar el login. Dura como mucho lo que le queda al token (una hora). El comprador igual puede "Seguir como invitado". No se arregla acá (es del login general, no del checkout).
- **Error de red con Supabase Auth:** si `getUser()` falla por red, la acción no puede saber si hay sesión. Con este plan se trata como "la sesión se cerró" y se ofrece seguir como invitado o volver a entrar. Hoy da "Ocurrió un error"; lo nuevo es igual de seguro y deja seguir.
- **Usuario de la base que no existe** (cuenta borrada): `getUserBySupabaseId` sigue tirando `USER_NOT_FOUND`, como hoy; no es este caso.

---

## Cambio (con las opciones recomendadas: D1(b), D2(a), D3 con la línea del email, D4(a))

1. **`features/storefront/orders/constants/guest-order.messages.ts`:** nueva clave `SESSION_EXPIRED: 'errors.guestOrder.sessionExpired'`, al lado de `GUEST_CHECKOUT_DISABLED`.

2. **`features/storefront/orders/actions/create-storefront-order.action.ts`:** en lugar de `requireAuth(…)`, que tira dos errores distintos según cómo se cerró la sesión:
   - `const authUser = await getAuthUser()` (`@/features/auth/utils`, devuelve `null` sin tirar);
   - si es `null`: `return formatError(GUEST_ORDER_ERROR_MESSAGES.SESSION_EXPIRED)`, **antes** de validar o llamar al servicio;
   - si no: `const dbUser = await getUserBySupabaseId(authUser.id)` (`@/features/auth/data`), lo mismo que hace `requireAuth` en su paso 3 (`require-auth.ts:55`).
   - El resto igual.

3. **`features/storefront/orders/actions/create-guest-storefront-order.action.ts`** (D4(a)):
   - después de `checkBotId()` y del esquema: `const authUser = await getAuthUser()`; si hay, `userId = (await getUserBySupabaseId(authUser.id)).id`, si no `null`;
   - la lectura de la sesión va en un `try/catch` que, si falla, sigue como invitado (mismo criterio "nunca romper el checkout público" que `checkout/page.tsx:55-63`). Así una falla de Supabase Auth no frena una compra de invitado que hoy funciona, y `features/storefront/__tests__/server-actions.test.ts` (llama a la acción sin pedido HTTP ni mock de la sesión) sigue pasando;
   - el servicio recibe ese `userId`;
   - el aviso a la tienda: con `userId`, canal `STOREFRONT` y `excludeUserId: userId` (como la acción de cuenta); sin, `GUEST` como hoy;
   - la respuesta sigue siendo `{ orderId }`;
   - actualizar el comentario de arriba del archivo.
   - Si se elige D4(b), este archivo no cambia.

4. **Nuevo `features/storefront/utils/checkout-session-outcome.ts`** (puro, para poder probarlo sin pantalla):
   - `resolveCheckoutSessionOutcome(message, { allowGuestCheckout })` → `'sessionExpiredGuest'` | `'sessionExpiredAccountRequired'` | `'accountRequired'` | `null`:
     - `SESSION_EXPIRED` con la compra sin cuenta prendida → `'sessionExpiredGuest'`;
     - `SESSION_EXPIRED` con la compra sin cuenta apagada → `'sessionExpiredAccountRequired'`;
     - `GUEST_CHECKOUT_DISABLED` → `'accountRequired'` (el dueño la apagó mientras tanto, o un invitado que la encontró apagada);
     - cualquier otro → `null` (error de siempre).
   - Mismo estilo que `resolve-checkout-branch-selection.ts`.

5. **`features/storefront/components/checkout-form.tsx`:**
   - estado `sessionNotice: 'sessionExpiredGuest' | 'sessionExpiredAccountRequired' | 'accountRequired' | null` y `signedInSubmit` (arranca en `isAuthenticated`);
   - `submitOrder(signedIn, input)` recibe `signedInSubmit` en lugar de `isAuthenticated` (las dos llamadas, `:308` y `:333`);
   - el armado del pedido, repetido hoy en las dos llamadas, pasa a una función `buildOrderInput(values, method)` dentro del componente, para que el reintento mande exactamente lo mismo;
   - en `handleOrderError`: si `resolveCheckoutSessionOutcome` devuelve algo, guardar `sessionNotice`, poner `signedInSubmit = false` y no mostrar el error suelto; si no, como hoy;
   - "Seguir como invitado": cierra el aviso y vuelve a llamar `executeOrderCreation(pendingValuesRef.current)` (ya con `signedInSubmit = false`, mismo `clientReferenceId`, sin abrir los términos de nuevo);
   - el aviso va donde hoy aparece `submitError` (`:504-508`), dentro del formulario; el formulario y el resumen siguen a la vista;
   - con un aviso a la vista, el botón de confirmar queda oculto (para que no reintente con la acción equivocada sin elegir).
   - `setState` dentro de una función que corre en el `startTransition` ya existente; no hay efectos nuevos.

6. **Nuevo `features/storefront/components/checkout-session-notice.tsx`** (cliente):
   - props `{ kind, subdomain, onContinueAsGuest, disabled }`, en `features/storefront/types/checkout.types.ts` al lado de `CheckoutAccountRequiredProps`;
   - un recuadro con los mismos estilos `var(--sf-…)` que `CheckoutAccountRequired`, título y texto según `kind`;
   - "Iniciar sesión de nuevo" con `StorefrontAuthLink page="login" returnPath={`/s/${subdomain}/checkout`}`, igual que `checkout-account-required.tsx`;
   - "Seguir como invitado" (`Button`) solo con `kind === 'sessionExpiredGuest'`;
   - sin cambios de estilo en el resto de la tienda.

7. **Textos** (`messages/es.json` y `messages/en.json`):
   - `errors.guestOrder.sessionExpired`, al lado de `guestCheckoutDisabled`:
     - es: "Tu sesión se cerró. Volvé a iniciar sesión o seguí como invitado."
     - en: "Your session ended. Sign in again or continue as a guest."
     (Solo se ve si algo muestra el mensaje crudo; la pantalla muestra el aviso.)
   - `storefront.checkout.sessionNotice` (al lado de `accountRequired`):
     - `expiredTitle`: "Tu sesión se cerró" / "Your session ended"
     - `expiredGuestDescription`: "Podés seguir como invitado o volver a iniciar sesión para que el pedido quede en tu cuenta. Si seguís como invitado, vas a poder pasarlo a tu cuenta la próxima vez que entres, si usaste el mismo email." / "You can continue as a guest, or sign in again so the order goes to your account. If you continue as a guest, you can move it to your account next time you sign in, if you used the same email."
     - `expiredAccountRequiredDescription`: "Esta tienda pide una cuenta para comprar. Iniciá sesión de nuevo: tu carrito te espera, pero vas a tener que completar tus datos otra vez." / "This store asks for an account to buy. Sign in again: your cart is waiting, but you'll need to fill in your details again."
     - `accountRequiredTitle`: "Esta tienda pide una cuenta para comprar" / "This store asks for an account to buy"
     - `accountRequiredDescription`: "Iniciá sesión o creá una cuenta y volvés acá con tu carrito." (mismo texto que `accountRequired.description`; se puede reusar esa clave en vez de duplicarla)
     - `continueAsGuest`: "Seguir como invitado" / "Continue as a guest"
     - `login`: "Iniciar sesión de nuevo" / "Sign in again"

Sin migración, sin cambios en el servicio, el esquema ni la transacción.

### Tests

- **Nuevo `__tests__/features/storefront/checkout-session-outcome.test.ts`** (unitario, sin base): los cuatro casos de `resolveCheckoutSessionOutcome` (sesión cerrada con invitado prendido y apagado, `GUEST_CHECKOUT_DISABLED`, otro error → `null`).
- **Nuevo `__tests__/features/storefront/storefront-order-action-session.test.ts`** (unitario, mismo estilo que `buyer-orders-action-session.test.ts`: `mock.module` de `@/features/auth/utils`, `@/features/auth/data`, del servicio, de `botid/server`, de `client-ip-hash` y de `fire-notification`; corre con `bun run test`, un proceso por archivo):
  1. compra con cuenta sin sesión → `hasError`, mensaje `errors.guestOrder.sessionExpired`, el servicio **no** se llama;
  2. compra con cuenta con sesión → el servicio recibe el id del usuario de la base;
  3. (D4) compra de invitado sin sesión → el servicio recibe `null` y el aviso va con canal `GUEST`;
  4. (D4) compra de invitado con sesión → el servicio recibe el id del usuario y el aviso va con canal `STOREFRONT` y `excludeUserId`;
  5. compra de invitado que el servicio rechaza con `GUEST_CHECKOUT_DISABLED` → devuelve ese mensaje (lo usa el aviso).
- **Sin test de base nuevo:** el rechazo con la compra sin cuenta apagada y la repetición por `clientReferenceId` ya los cubren `storefront-order-pricing.dbtest.ts` y los tests de M30. No se corre ningún `*.dbtest.ts` (la base de desarrollo es compartida).
- **Tests existentes que tienen que seguir pasando:**
  - `__tests__/features/storefront/storefront-checkout-schema-parity.test.ts`
  - `__tests__/features/storefront/storefront-order-schema.test.ts`
  - `__tests__/features/storefront/storefront-order-limits.test.ts`
  - `__tests__/features/storefront/buyer-orders-action-session.test.ts`
  - `__tests__/features/storefront/storefront-auth-url.test.ts`
  - `__tests__/features/storefront/resolve-checkout-branch-selection.test.ts`
  - `features/storefront/__tests__/server-actions.test.ts` (llama a `createGuestStorefrontOrderAction` y espera `userId = null`: con D4(a) tiene que seguir dando `null` sin sesión; revisar antes si ya pasa hoy)
  - `features/storefront/__tests__/checkout-dialog-flow.test.ts`
  - `features/storefront/__tests__/checkout-order-summary.test.ts`
  - `bunx tsc --noEmit` sin errores nuevos (los dbtests que usan las acciones o el servicio tienen que compilar).

## Pruebas manuales (sección nueva `SV` de `pos-manual-test-plan.md`)

Prefijo `SV` (sin uso en el archivo al 2026-11-08; revisar de nuevo antes de escribir). Va después de "Bajo esquema con sesión más flojo" y antes de "Cruce POS ↔ tienda online".

1. **SV.1** Con sesión, abrir el checkout y completar los datos. En otra pestaña, cerrar sesión (en la tienda o en `lanzate.app`). Volver, confirmar y aceptar los términos → aparece "Tu sesión se cerró" con "Seguir como invitado" e "Iniciar sesión de nuevo". No hay pedido nuevo en el panel.
2. **SV.2** Desde SV.1, "Seguir como invitado" → se crea **un** pedido, sin cuenta, con los datos escritos; la página del pedido muestra el aviso de vincular a una cuenta. En el panel, un solo pedido y un solo aviso de "pedido recibido".
3. **SV.3** Desde SV.1, "Iniciar sesión de nuevo" → login de `lanzate.app`; al entrar vuelve al checkout con el carrito lleno y los datos vacíos. Comprar → el pedido aparece en "Mis pedidos".
4. **SV.4** Repetir SV.1 con Mercado Pago como medio → "Seguir como invitado" crea el pedido y lleva al pago de Mercado Pago.
5. **SV.5** Con "Compra sin cuenta" apagada (Ajustes → Pagos), repetir SV.1 → el aviso dice que la tienda pide una cuenta y muestra solo "Iniciar sesión de nuevo".
6. **SV.6** Con "Compra sin cuenta" prendida, hacer SV.1; antes de tocar "Seguir como invitado", apagarla desde el panel en otra pestaña. Tocar "Seguir como invitado" → el aviso pasa a "Esta tienda pide una cuenta para comprar" con el botón de login; no se crea pedido.
7. **SV.7** Hacer SV.2 con el mismo email de la cuenta; después iniciar sesión → se ofrece vincular ese pedido.
8. **SV.8** (D4) Abrir el checkout sin sesión; en otra pestaña iniciar sesión; volver y comprar → el pedido aparece en "Mis pedidos" sin tener que vincularlo.
9. **SV.9** Compra con sesión normal, sin cerrar nada → sin cambios. Compra como invitado normal → sin cambios.

## Documentación (al terminar)

- **Este doc:** `Estado` → `implementado (fecha)`, más "Lo que cambió al implementar".
- **`sales-full-audit-2026-10-28.md`:**
  - la línea del bajo (sección "Tienda", ~1078) pasa a `✅ **Hecho (fecha):**` con un resumen y el link a este doc; su nota ℹ️ del 2026-11-08 queda resuelta (se resume dentro del ✅);
  - la fila "Bajos" de "Qué queda: código" (~102) resta uno a los pendientes; la fila del resumen (~92) también;
  - el punto 8 de "Orden sugerido" (~1207 en adelante) suma este bajo a "Ya hechos";
  - si se elige D4(b), agregar un `⏳ **Hallazgo (fecha):**` con el caso al revés.
- **`flujo-de-compra.html`** (~547, nodo `s_session`): sacar "⏳ Bajo: una sesión vencida en el checkout no pasa a modo invitado", sumar el ✅ en `a`, y "🧪 Manual, sección SV" en `p`. Actualizar `s` con una frase sobre el aviso.
- **`sales-bajo-signed-in-checkout-schema.md`** (sección "Cruce con el bajo siguiente", ~69): una línea al final "Hecho el (fecha): [`sales-bajo-checkout-session-expired.md`](sales-bajo-checkout-session-expired.md)".
- **`sales-bajo-checkout-unused-settings.md`** (líneas 138 y 367): una nota corta "Hecho el (fecha), respetando la opción: ver `sales-bajo-checkout-session-expired.md`".
- **`sales-digital-delivery-design.md:52`**: no cambia (solo dice que es aparte).
- **`pos-manual-test-plan.md`:** la sección `SV` de arriba.

## Fuera de alcance

- Guardar los datos del formulario para la vuelta del login (D2(b)), salvo que se elija.
- Completar el checkout con los datos del perfil para compradores con sesión.
- Cambiar el flujo de vincular pedidos (por ejemplo, vincular por el email escrito en el checkout y no por el de la cuenta).
- El caso del `proxy.ts` que manda `/login` al panel con una cookie vieja que todavía parece válida (login general).
- Actualizar el encabezado de la tienda al instante cuando se cierra la sesión.
- El hallazgo de "Recuperar contraseña" que no vuelve a la tienda (bajo aparte, de `sales-bajo-checkout-unused-settings.md`).

---

## Lo que cambió al implementar

- **"Seguir como invitado" valida lo que hay ahora en el formulario** (`handleSubmit` de react-hook-form) y manda eso, en vez de reusar los datos guardados al abrir los términos. Si el comprador editó algo mientras veía el aviso, se manda lo nuevo. Los términos no se vuelven a mostrar.
- **Qué acción usa la pantalla va en un `useRef`, no en un estado** (`signedInSubmitRef`): el reintento lo lee en el mismo clic, sin esperar otro render. Solo lo leen los manejadores.
- **Textos:** no se duplicaron `accountRequiredTitle`/`accountRequiredDescription`; el aviso de "la tienda pide una cuenta" reusa `storefront.checkout.accountRequired.title`, `.description` y `.login`. Nuevos: `storefront.checkout.sessionNotice.{expiredTitle, expiredGuestDescription, expiredAccountRequiredDescription, continueAsGuest, login}` y `errors.guestOrder.sessionExpired`.
- **Imports directos** en las dos acciones (`@/features/auth/utils/getAuthUser` y `@/features/auth/data/getUserBySupabaseId.data`), no los barrels, para que el test los pueda reemplazar sin arrastrar el resto.
- **La acción de invitado lee la sesión después del esquema** y en `findSessionUserId()` (función del mismo archivo, con `try/catch` → `null`).
- **Tests:**
  - nuevos y en verde: `checkout-session-outcome.test.ts` (4) y `storefront-order-action-session.test.ts` (6; además del plan, "si la sesión no se puede leer, queda como invitado");
  - existentes en verde: `storefront-checkout-schema-parity`, `storefront-order-schema`, `storefront-order-limits`, `buyer-orders-action-session`, `storefront-auth-url`, `resolve-checkout-branch-selection`, `checkout-dialog-flow`, `checkout-order-summary`;
  - **`features/storefront/__tests__/server-actions.test.ts` ya fallaba antes de este cambio** (corrido sobre el código sin tocar): `vi.mock` no existe en `bun test` (`'vi.mock' is undefined`), así que el archivo no llega a correr. No se tocó.
- `bunx tsc --noEmit`: sin errores fuera de los de `.next/dev/types/validator.ts`, que ya estaban. ESLint: sin errores; queda el aviso `incompatible-library` de `checkout-form.tsx`, que ya estaba.
- Queda para la prueba manual: toda la sección SV (pide navegador y cerrar sesión en otra pestaña).
