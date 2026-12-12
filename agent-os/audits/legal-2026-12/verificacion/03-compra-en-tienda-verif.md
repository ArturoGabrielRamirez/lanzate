# Verificación V3: Área 03 Compra en tienda, consumidor

| Campo | Valor |
|---|---|
| Área | 03 Compra en tienda, consumidor |
| Informe verificado | `agent-os/audits/legal-2026-12/03-compra-en-tienda.md` |
| Versión auditada | v0.116.0 (dev c9ce2b8bf) |
| Fecha | 2026-12-12 |
| Verificador | V3 (etapa 11, ola B) |

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

Método: solo lectura (Read, Grep, Glob) y una consulta web a la fuente de la ley. Evidencia propia; las negativas se repitieron con otros patrones y carpetas. No se valoró severidad ni interpretación jurídica. Se verificó solo el informe terminado y el código.

## 1. Muestra al 100%: brechas «bloquea lanzar» / «bloquea cobrar»

La sección 3 tiene siete filas con «bloquea lanzar» (L-03-01, 02, 03, 04, 05, 06 y 16) y ninguna «bloquea cobrar». Coincide con la sección 0.

| Fila | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| L-03-01 (no se guarda versión ni fecha de lo aceptado) | confirmada | Flujo completo seguido. `checkout-form.tsx:350-356` (`onSubmit` solo abre el diálogo), `:415-420` (`handleConfirmAccept` llama `executeOrderCreation`), `:228-243` (`buildOrderInput`: storeId, branchId, items, fulfillment, customer*, clientReferenceId, expectedTotal, expectedSurchargeTotal, paymentMethodId; nada de condiciones). `create-guest-storefront-order.action.ts:74-86` pasa exactamente esos campos (y `checkoutGuestOrderSchema` con `stripUnknown`). `create-storefront-order.service.ts:76-92` solo suma `clientIpHash`. `mapStorefrontOrderInput` (`:41-43`) no trae terms ni metadata. `prisma/schema.prisma:1244-1329`: `Order` no tiene campo de versión de condiciones; `metadata Json?` (`:1300`) no se llena desde la tienda (solo `create-order-transaction.service.ts:713` en el evento `CREATED`: channel, itemCount, total, branchId). Grep global de `acceptedAt\|termsVersion\|legalVersion\|acceptedTerms\|storeLegalVersion\|termsAccepted\|salesTermsVersion` en `*.ts,tsx,prisma`: los archivos con `StoreLegalContent` son solo de lectura/edición de condiciones y del checkout (que las muestra); ninguno las guarda en el pedido. `upsert-store-legal-content.data.ts:20-39` pisa contenido y versión (una fila por tienda, `schema.prisma:422`). | Ninguna de fondo. |
| L-03-02 (texto genérico si no hay condiciones) | confirmada | `checkout-form.tsx:630-638`: sin `storeLegalContent` muestra `confirmationDialog.fallbackContent`; `messages/es.json:7713` dice «Al confirmar tu compra aceptás las condiciones de venta de {storeName}...». `getStoreLegalContentData` (`get-store-legal-content.data.ts:21-27`) devuelve null sin `publishedAt`. | Ninguna. |
| L-03-03 (Store sin razón social, CUIT ni domicilio) | confirmada (con matiz) | `schema.prisma:517-576` (`Store`): name, description, subdomain, imágenes, taxRate, flags, sin razón social, CUIT ni domicilio. Grep `cuit\|cuil\|razon\|razón\|legalName\|taxId\|fiscal\|businessName\|vatNumber` en el schema: solo `:640` (`BranchPaymentMethod.cuit`), `:1180` (`Payment.cuit`) y `:1206` (`Invoice.customerCuit`), ninguno de `Store`. Grep `cuit\|razón social\|legalName\|taxId` en `features/storefront`: sin coincidencias. `Branch` tiene `phone`, `email`, `address` (`:581-583`) y el pie los muestra (`storefront-footer.tsx:58-82`). | Matiz para la sección 2.0: `BranchPaymentMethod` (`:626-640`) sí guarda un `cuit` (datos de cobro por medio de pago, no del vendedor); conviene aclararlo para que nadie lo tome como la identificación fiscal de la tienda. |
| L-03-04 (sin política de devoluciones ni marco general) | confirmada | `schema.prisma:195-199`: el enum `StoreLegalDocType` solo tiene `SALES_TERMS`. Grep `RETURNS_POLICY\|returnsPolicy\|politica de devol\|política de devol` en `*.ts,tsx,prisma,json`: sin coincidencias. Pie (`storefront-footer.tsx:123-130`): solo arrepentimiento y términos de venta. | Ninguna. |
| L-03-05 (enlace de arrepentimiento solo en pie o franja) | confirmada | Grep `withdrawal\|arrepent` (insensible) en `features/storefront` sin tests: `withdrawal-request-ui.types.ts`, `withdrawal-request-confirmation.tsx`, `withdrawal-request-form.tsx`, `storefront-withdrawal-strip.tsx`, `storefront-footer.tsx`, `build-order-confirmation-email-props.ts`, `order-confirmation-email.types.ts`, `send-order-confirmation-email.service.ts`, `routes.constants.ts`; en `app/[locale]/s`: solo `layout.tsx` y `withdrawal/page.tsx`. Ni header, ni seguimiento, ni «Mis pedidos». `layout.tsx:90`: `theme.showFooter ? <StorefrontFooter/> : <StorefrontWithdrawalStrip/>`; `schema.prisma:674` `showFooter` default true. | Ninguna (la lista de archivos del informe omite los dos `types`, irrelevante). |
| L-03-06 (el panel no puede cambiar el estado; solicitudes sin pedido no avisan) | confirmada | Grep de `withdrawalRequest\.\w+` (cualquier prefijo, incluye `tx.`) en todo el repo `*.ts,tsx`: solo `count`, `create`, `findFirst`, `findMany` (`count-open-…`, `count-recent-…`, `create-withdrawal-request.data.ts:10`, `find-open-withdrawal-for-order.data.ts:5`, `get-withdrawal-request-detail.data.ts:46`, `list-withdrawal-requests.data.ts:24,41`). Ningún `update`, `upsert`, `delete`. Grep `WithdrawalRequest` (insensible) en `*.sql,js,mjs,json,yml`: solo la migración de creación (sin triggers ni updates). `respondedAt`/`rejectionReason`/`IN_PROGRESS` aparecen solo en lecturas y tipos. `actions/` tiene un solo archivo. `notify-store-of-withdrawal.service.ts:18`: `if (!request.verified \|\| request.replayed) return` (aviso solo verificadas); mail solo al dueño (`:33-47`). | Ninguna. |
| L-03-16 (plazo de 10 días vs 5 del art. 34) | **errónea** | La brecha se apoya en que la fuente abierta dice 5 días. Abrí el texto actualizado de InfoLEG (ver sección 4): el art. 34 vigente dice **diez (10) días corridos**, sustituido por el art. 14 de la Ley 26.361 (B.O. 7/4/2008). El «5 días» del informe es el texto original de 1993 (ya derogado en ese artículo). El código sí usa 10: `withdrawal-request.constants.ts:6` (`WITHDRAWAL_WINDOW_DAYS = 10`), `OrderConfirmationEmail.tsx:119`. Nota de código no vista por el autor: la constante cuenta el plazo «desde el pedido» (comentario `:5`), no desde la entrega. | Reescribir: la app y los textos (10 días) coinciden con la norma vigente consultada; la contradicción no existe. Quitar la premisa de «5 días» de las secciones 0, 3, 5, 6 y 7 (pregunta 1) y, si se mantiene la brecha, redefinirla sobre el punto de partida del plazo (el código cuenta desde el pedido, la norma desde la entrega o la celebración del contrato, lo último que ocurra). |

## 2. Muestra del resto de las filas de las secciones 2 y 3

Universo fuera del 100%: unas 73 filas (2.0: 9, 2.1: 31, 2.x: 24, sección 3: L-03-07 a 15). Elegidas 23 (31%): una de cada cuatro desde la primera, más las negativas (cupones, política de devoluciones, plazo de entrega, nota fiscal, consentimiento digital, país, unclaim, mails al comprador) y las `no verificado` que se pudieron resolver.

| Fila | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| A-03-01 (datos del checkout, sin país) | confirmada | `checkout-ui.schema.ts:3-38`: nombre y email `required`, teléfono `optional`, dirección `required` solo con `DELIVERY`; sin campo país. Grep `country\|pais\|país\|countryCode` en `features/storefront` sin tests: sin coincidencias. | Ninguna (las líneas citadas `:4-9`, `:11-35` son aproximadas pero correctas). |
| A-03-03 (precio sin impuesto con «+ IVA») | confirmada | `product-add-to-cart-section.tsx:45` (`useStorefrontTaxRate`), `:136-138` (`plusTax` si `taxRate > 0`). | Ninguna. |
| A-03-06 (cupones: no existen) | confirmada | Grep `coupon\|cupon\|cupón\|promoCode\|voucher\|giftCard` (insensible) en `*.ts,tsx,prisma`: solo `features/marketplace/constants/mp-payment-link.constants.ts:1` y `create-mp-payment-link.service.ts:24` (comentarios de «cash vouchers» de pago en efectivo de MP, no cupones de descuento) y un test. | Ninguna. |
| A-03-08 (no se guarda lo aceptado) | confirmada | Ver L-03-01. | Ninguna. |
| A-03-09 (condiciones: suma 1 y pisa, solo `SALES_TERMS`, solo dueño) | confirmada | `update-store-legal-content.action.ts:50-61` (`getOwnedStoreByIdData`, `nextVersion = existing.version + 1`), `:63-69`; `upsert-store-legal-content.data.ts:20-39`; `get-store-legal-content.data.ts:21-27`; `schema.prisma:195-199`, `:414`, `:422`. Negativa `RETURNS_POLICY`: ver L-03-04. | Línea del action: el cuerpo está en `:41-77`, no `:48-72`; menor. |
| A-03-11 (pie sin razón social, CUIT ni domicilio fiscal) | confirmada | `storefront-footer.tsx:32-45` (contacto de la sucursal principal), `:58-82`, `:123-130` (arrepentimiento y términos); sin otros enlaces. Grep `cuit\|razón social\|legalName\|taxId` en `features/storefront`: sin coincidencias. | Ninguna. |
| A-03-12 (pie apagado: franja solo con arrepentimiento) | confirmada | `app/[locale]/s/[subdomain]/layout.tsx:90`; `schema.prisma:674`. | Ninguna. |
| A-03-13 (enlace solo en pie o franja, negativa) | confirmada | Ver L-03-05 (patrones y carpetas distintos de los del autor). | Ninguna. |
| A-03-15 (alta de solicitud: límites, plazo 10 días, código ARR-) | confirmada | `withdrawal-request.constants.ts:6` (10), `:14-15` (`ARR-`, 8), `:22-23` (5 por hora por IP, 3 por día por email), `:12` (búsqueda 30 días). | Ninguna. |
| A-03-17 (aviso solo si «verificada» y primera vez) | confirmada | `notify-store-of-withdrawal.service.ts:12-18` (docstring y `if (!request.verified \|\| request.replayed) return`), `:20-30` notificación `WITHDRAWAL_REQUESTED` con permiso `can_update_orders`, `:33-47` mail al dueño. | Ninguna. |
| A-03-18 (panel solo lectura, negativa) | confirmada | Ver L-03-06 (patrón por cliente Prisma, SQL y carpetas distintas). | Ninguna. |
| A-03-21 (otros mails al comprador; «no verificado» `route.ts:146`) | imprecisa | Resuelto el «no verificado»: `app/api/mercadopago/route.ts:142-155` es el caso `chargeback` de **facturación de Lanzate**; el `sendEmail` va a `process.env.LANZATE_ALERT_EMAIL` con `BillingChargebackAlertEmail`, no al comprador. Grep `sendEmail(` en `*.ts,tsx`: en `features/sales` solo `expire-reservations.service.ts:99`, `notify-order-chargeback.service.ts:21`, `send-digital-download-email.service.ts:85` (coincide con el autor). Pero hay un segundo mail de reclamo que el informe no nombra: `features/auth/actions/claim-selected-orders.action.ts:45` (el autor cita solo `claim-anonymous-orders.action.ts:38`). Además `cancel-order.action.ts` y `create-order-refund.service.ts` no tienen `sendEmail` ni «email» (confirma la negativa del autor). | Pasar el `no verificado` de `route.ts:146` a «verificado: avisa solo a `LANZATE_ALERT_EMAIL` (facturación de Lanzate), no al comprador», y agregar `claim-selected-orders.action.ts:45` a la lista de mails de reclamo. |
| A-03-22 (seguimiento por enlace sin email ni userId) | confirmada | `get-storefront-order-tracking.data.ts:37-38` selecciona `userId` y `customerEmail` solo internamente; solo se devuelve `canClaimAccount` (`:146`, booleano); datos de cobro `alias`, `cbu`, `accountHolder` en `:100-105`. | Aclarar que se devuelve el booleano `canClaimAccount` (se sabe si el pedido es de invitado con email). |
| A-03-25 (descarga digital sin consentimiento, negativa) | confirmada | Grep `consent\|waive\|renuncia\|renunci\|desistimiento` (insensible) en `features/storefront`, `features/sales` y `app/[locale]/s`: sin coincidencias. | Ninguna. |
| A-03-26 (sin plazos de entrega, negativa) | confirmada | Grep `estimad\|plazo de entrega\|deliveryTime\|días hábiles\|leadTime\|deliveryDays\|handlingTime\|prepTime\|shippingDays` en `features/storefront`, `features/stores`, `app/**/s/**`, `prisma/schema.prisma` y `messages/es.json`: solo textos ajenos (`es.json:3329, 4060, 4555, 4596, 5629, 6571`, precios o pérdidas estimados y plazo de evidencia en MP). `Branch` (`schema.prisma:578-590`) tiene solo tarifa y envío gratis. | Ninguna. |
| A-03-28 (ticket sin CUIT, domicilio ni leyenda no fiscal) | confirmada | `order-receipt.tsx:75` («Comprobante de Venta») y `:272` («¡Gracias por tu compra!»). Grep `no fiscal\|no es una factura\|factura\|cuit` en `features/sales/components/print`: sin coincidencias. | Ninguna. |
| A-03-29 (moneda fija ARS) | confirmada | `features/sales/data/create-order.data.ts:56` (`currency: 'ARS'`); `schema.prisma:1273` default. | Ninguna. |
| A-03-30 (BotID sin `/withdrawal`) | confirmada | `instrumentation-client.ts:15-23`: `protect` solo con `/checkout` y `/orders/*` (POST) y sus variantes con `/s/` y locale; sin `/withdrawal`. | Ninguna. |
| 2.0 `Order` | imprecisa | Línea de `user` con `onDelete: SetNull`: está en `schema.prisma:1303`, no `:1312` (`:1312` es `reviews`). Datos de personas: `customerName` `:1262`, `customerEmail` `:1263`, `clientIpHash` `:1265`, `customerPhone` `:1266`; el informe cita `:1264-1269` (`:1267-1269` ya son estados). | Corregir a `:1262-1266` y `:1303`. |
| 2.0 `WithdrawalRequest` | confirmada | `schema.prisma:2700-2725`: campos, sin relación a `User`, `store` Cascade (`:2718`), `order` SetNull (`:2719`). | Ninguna. |
| 2.0 `StoreLegalContent` | confirmada | `schema.prisma:409-424`: `version Int`, `@@unique([storeId, docType])`, `store` Cascade. | Ninguna. |
| 2.x `feature/orders-unclaim` («falta»; «`Grep unclaim` en `features`: sin coincidencias») | **errónea** | Existe: `features/sales/actions/unclaim-order.action.ts:26-39` (`unclaimOrderAction`, deja `userId = null`, exige acceso a la tienda) y `features/sales/data/unclaim-order.data.ts`; exportada en `features/sales/actions/index.ts`; tests `features/auth/__tests__/unclaim-order.test.ts`. No hay llamada desde `features/storefront` (Grep `unclaim`: sin archivos), o sea es una acción de la tienda (admin), no del comprador. | Cambiar el estado a «cumple en el admin (acción de la tienda sobre un pedido reclamado); falta el camino del comprador» y corregir la negativa. Revisar el resto de las filas 2.x que se apoyan en «sin coincidencias» sin otros patrones. |
| L-03-11 (ticket sin leyenda no fiscal) | confirmada | Ver A-03-28. | Ninguna. |
| L-03-12 (sin mail al cancelar o reembolsar) | confirmada | Ver A-03-21 (`cancel-order.action.ts`, `create-order-refund.service.ts` sin mail). | Ninguna. |

## 3. Filas «no verificado» intentadas

| Fila | Resultado | Evidencia propia |
|---|---|---|
| A-03-21: `app/api/mercadopago/route.ts:146` | resuelto | Va a `LANZATE_ALERT_EMAIL` (alerta interna de contracargo de facturación de Lanzate), no al comprador (`route.ts:142-155`). |
| A-03-30: comportamiento de `checkBotId` en rutas no listadas | sigue `no verificado` | Depende del runtime de Vercel; no se lee desde el repo. |
| A-03-31 y las demás de la sección 6 (Supabase, Resend, render de mails, `with-email-locale`) | sin intentar | Necesitan consola, variables o ejecución; fuera de lo permitido. |

## 4. Normas «comprobadas»

El informe no marca ninguna norma como comprobada (todas `a confirmar`), pero la fila del art. 34 afirma que contradice la app, así que se reabrió la fuente.

| Norma | Resultado | Evidencia propia |
|---|---|---|
| Ley 24.240 art. 34 (5 vs 10 días) | **errónea** (como contradicción con la app) | WebFetch a `https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/638/texact.htm` el 2026-12-12. Resultado (a través de un resumidor automático): art. 34 «Revocación de aceptación», plazo de **10 días corridos** contados desde la fecha en que se entregue el bien o se celebre el contrato, lo último que ocurra; aplica a los casos de los arts. 32 y 33; artículo «sustituido por art. 14 de la Ley N° 26.361 B.O. 7/4/2008»; sin reforma posterior en la nota. El texto de `argentina.gob.ar` que vio el autor es el original de 1993 (5 días). Queda `a confirmar` por la abogada (la lectura es de un resumidor, no del texto crudo), pero el dato de «5 días» como norma vigente es incorrecto. |
| Disposición 954/2025, art. 1116 CCyC, normas de precio final, Ley 25.326, RGPD y otras | no tocadas | Están `a confirmar`; no se abrieron. |

## 5. Resumen

- Elegidas: 31 (7 al 100% + 23 del resto + la norma del art. 34).
- Confirmadas: 26. Imprecisas: 2 (A-03-21, 2.0 `Order`). Erróneas: 3 (L-03-16, art. 34 como contradicción, 2.x `orders-unclaim`).
- Por 31 elegidas: erróneas 9,7%; erróneas más imprecisas 16,1%. Umbral (más de 15% erróneas o más de 30% erróneas más imprecisas): no se supera.
- Nota: las dos erróneas ligadas a la norma (L-03-16 y art. 34) son la misma causa; contadas como una sola, las erróneas son 2 de 30 (6,7%).
- **Decisión: aprobada con correcciones.** Aviso: L-03-16 figura como «bloquea lanzar» y su premisa es falsa según el texto vigente consultado; el coordinador debe revisar esa brecha antes del consolidado (no se valora la severidad acá).

## 6. Lista de correcciones para el autor

1. **L-03-16, sección 0, sección 5 (fila art. 34), sección 6 y pregunta 1 de la sección 7**: el art. 34 vigente de la Ley 24.240 dice 10 días corridos (sustituido por Ley 26.361); `argentina.gob.ar` mostraba el texto original. Quitar la contradicción «5 vs 10» y, si queda la brecha, dejarla sobre el punto de partida del plazo (el código cuenta desde el pedido, `withdrawal-request.constants.ts:5`; la norma, desde la entrega o la celebración del contrato). Fuente: infoleg, 2026-12-12.
2. **Sección 2.x, fila `feature/orders-unclaim`**: la negativa es errónea; existe `features/sales/actions/unclaim-order.action.ts` (acción de la tienda). Corregir estado y repetir esa búsqueda con otros patrones para las demás negativas de 2.x.
3. **A-03-21**: pasar `route.ts:146` de `no verificado` a «alerta de facturación de Lanzate, no al comprador» y sumar `claim-selected-orders.action.ts:45` a los mails de reclamo.
4. **Sección 2.0, `Order`**: líneas `:1262-1266` (datos de personas) y `:1303` (`onDelete: SetNull`); aclarar en `Store/Branch` que `BranchPaymentMethod.cuit` (`:640`) existe pero no es la identificación de la tienda.
5. **A-03-22 y A-03-09 (menores)**: mencionar el booleano `canClaimAccount` devuelto, y la línea real del cuerpo del action (`:41-77`).

Archivos tocados: solo este (`agent-os/audits/legal-2026-12/verificacion/03-compra-en-tienda-verif.md`).
