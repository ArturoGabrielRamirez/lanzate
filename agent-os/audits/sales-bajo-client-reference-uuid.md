# Bajo (Órdenes y stock): por HTTP, el `clientReferenceId` falla en el POS y en la tienda

**Estado: implementado (2026-11-05), con la opción A.** Se siguió el plan, salvo lo anotado al final ("Lo que cambió al implementar").

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Órdenes y stock". La línea dice: *"`clientReferenceId` de respaldo no es UUID: si el POS se abre por HTTP en la red local, todas las ventas fallan."* Tiene además un hallazgo del 2026-10-31: el checkout de la tienda llama a `crypto.randomUUID()` sin respaldo.

No hay otro doc dedicado a este bajo. El `clientReferenceId` es la pieza de idempotencia de `sales-m6-m8-offline-sales.md` y de M30 (repetición marcada).

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos de "Cambio". Otra sesión puede haberlos cambiado desde el 2026-11-05.

---

## El problema, en simple

Cada venta lleva un identificador que arma el navegador (`clientReferenceId`). Sirve para que un doble clic, un reintento o una venta offline reenviada no se carguen dos veces. El servidor exige que sea un UUID.

El navegador lo arma con `crypto.randomUUID()`. Esa función **solo existe en páginas seguras** (HTTPS o `localhost`). Si el POS se abre por HTTP desde otra máquina de la red local (por ejemplo `http://192.168.0.10:3000`), no está:

- **POS:** cae en un respaldo que arma `1730812345678-a3f9...`. No es un UUID, así que el servidor rechaza **todas** las ventas con `errors.order.clientReferenceIdInvalid`. Esa clave tampoco tiene traducción, así que el cajero ve un texto técnico.
  - Si la venta no llegó y quedó en la cola offline, al subirla el servidor la vuelve a rechazar. `classifySyncError` la manda a "Requiere revisión" (`errors.order.*`), y como el identificador nunca cambia, no hay reintento que la salve. La venta ya está cobrada en el mostrador y no sube nunca.
- **Tienda:** `checkout-form.tsx:121` llama a `crypto.randomUUID()` sin respaldo. Por HTTP tira un error al dibujar el checkout y **la página no abre**.

Por HTTPS (producción) no pasa nada de esto. Afecta a quien usa el POS en la red local por HTTP y al desarrollo desde otra máquina.

## Auditoría contra el código

| Lo que dice la auditoría | Lo que hay hoy | ¿Sigue? |
|---|---|---|
| `pos-checkout-form-content.tsx:88` arma `Date.now()-random` | Igual, en `:85-89` | Sí |
| El esquema exige `.uuid()` | `order-creation.schema.ts:77-80` (POS). En la tienda, `checkout-guest-order.schema.ts:73` y `create-storefront-order.schema.ts:37` | Sí |
| `checkout-form.tsx:121` sin respaldo | Igual | Sí |
| — | **Además:** el mismo respaldo se repite en `pos-checkout-form-content.tsx:283-285` para `posDeviceId`. Ese campo no se valida como UUID (`yup.string()`), así que no rompe, pero es el mismo código | Sí, sin efecto |
| — | **Además:** `errors.order.clientReferenceIdInvalid` no está en `messages/es.json` ni en `en.json` | Sí |

### Todos los caminos revisados

- **Por qué vale `crypto.getRandomValues`:** a diferencia de `randomUUID` y `crypto.subtle`, `getRandomValues` existe también en páginas no seguras, en todos los navegadores. Con 16 bytes al azar y los bits de versión 4 y de variante, sale un UUID v4 normal, que pasa el `.uuid()` de yup.
- **La columna:** `Order.clientReferenceId` es `String?` (no `@db.Uuid`), con `@@unique([storeId, channel, clientReferenceId])`. La base acepta cualquier texto; solo el esquema pide UUID.
- **La cola offline:** usa el `clientReferenceId` como `id` del registro en IndexedDB (`enqueuePendingOrder({ id: clientReferenceId })`) y lo reenvía igual. Un UUID nuevo no cambia nada ahí.
- **Las ventas que ya están en la cola con el identificador viejo:** solo existen si alguien vendió por HTTP y la venta no llegó. Hoy esas ventas quedan trabadas en "Requiere revisión". Ver la decisión abajo.
- **El esquema de "descartar venta offline"** (`discard-offline-sale.action.ts`): usa el `clientReferenceId` como `entityId` del registro de actividad, sin validar formato. No cambia.
- **Otros `crypto.randomUUID()` del lado del navegador:** `create-product-form-dialog.tsx:100-103`, `store-media-step.tsx:29` y `branch-payment-methods.utils.ts:48`. Rompen igual por HTTP, pero no son ventas. Ver "Fuera de alcance".
- **Lado del servidor:** los `randomUUID` de `node:crypto` (`create-pending-mp-api-refund.data.ts`, `upsert-ai-usage.data.ts`, la ruta de Facebook) corren en Node, donde siempre existen. No se tocan.

## Decisión a confirmar

**¿Aceptar en el POS el formato viejo `Date.now()-hex` para las ventas que ya están trabadas en la cola?**

- **A (recomendada):** el esquema del POS acepta un UUID **o** el formato viejo exacto (`/^\d{13}-[0-9a-f]+$/`). Las ventas trabadas suben con "Reintentar ahora" y la idempotencia sigue andando, porque el identificador no cambia. Las ventas nuevas siempre salen con UUID. El costo es una regla más en el esquema, que se puede sacar más adelante.
- **B:** solo UUID. Las ventas trabadas, si existen, se descartan a mano desde la cola. Quedan cobradas en el mostrador y sin registrar en el sistema.

La tienda no necesita esto: nunca tuvo respaldo (la página no abría), así que no hay pedidos viejos con otro formato.

## Cambio

1. **Nuevo `features/global/utils/random-uuid.ts`:** `randomUuid()` usa `crypto.randomUUID()` si existe, y si no, arma un UUID v4 con `crypto.getRandomValues` (16 bytes, byte 6 `& 0x0f | 0x40`, byte 8 `& 0x3f | 0x80`, formato `8-4-4-4-12`). Se suma al `index.ts` de utils si los demás están ahí.
2. **`features/sales/components/checkout-form/pos-checkout-form-content.tsx`:** los dos respaldos (`clientReferenceId` en `:85-89` y `posDeviceId` en `:283-285`) pasan a `randomUuid()`.
3. **`features/storefront/components/checkout-form.tsx:121`:** `useRef<string>(randomUuid())`. Mejor `useState(() => randomUuid())`, para no generar uno nuevo y descartarlo en cada render. El uso (`clientReferenceId.current`) se ajusta.
4. **Si se elige A, `features/sales/schemas/order-creation.schema.ts`:** `clientReferenceId` acepta UUID o el formato viejo, con un comentario que diga por qué y desde cuándo.
5. **`messages/es.json` y `messages/en.json`:** agregar `errors.order.clientReferenceIdInvalid` ("No se pudo identificar la venta. Cerrá el cobro y volvé a abrirlo." / "The sale could not be identified. Close the checkout and open it again.").

No hay migración.

### Tests

- **Nuevo `__tests__/features/global/random-uuid.test.ts`:**
  - Sale con formato UUID v4 (versión 4, variante `8-b`) y pasa `yup.string().uuid()`.
  - Con `crypto.randomUUID` quitado (simulando HTTP) también sale un v4 válido, y 1000 seguidos son distintos.
  - Con `randomUUID` presente, se usa ese.
- **`__tests__/features/sales/pos-order-schema.test.ts`:** un UUID pasa; un texto cualquiera no. Si se elige A, el formato viejo `1730812345678-a3f9c2` pasa y algo parecido pero distinto (`123-abc`) no.

**Tests existentes que tienen que seguir pasando:** `pos-order-schema`, `offline-replay`, `order-replay-alias-snapshot` y los tests de la cola offline (`classify-sync-error` y otros que se encuentren al implementar).

## Documentación (al terminar)

- **Este doc:** `Estado` pasa a `implementado (fecha)`, más "Lo que cambió al implementar".
- **`sales-full-audit-2026-10-28.md`:** la línea del bajo pasa a ✅ **Hecho (fecha)** con link. El tablero de Bajos pasa de `9 | 1 | 17` a `10 | 1 | 16`, "Qué queda" baja a 16 y el punto 8 suma este bajo a "Ya hechos".
- **`pos-manual-test-plan.md`:** una sección corta. Abrir el POS por HTTP desde otra máquina de la red (`http://<ip>:3000`) y cobrar una venta; abrir el checkout de la tienda por HTTP y confirmar que la página carga y el pedido se crea. Si se elige A, no hay prueba manual práctica de una venta trabada con el formato viejo: la cubre el test del esquema.

## Fuera de alcance

- Los otros tres `crypto.randomUUID()` del navegador (crear producto, foto al crear tienda, medios de pago de la sucursal). Rompen igual por HTTP y el arreglo es una línea en cada uno con el mismo `randomUuid()`. Se pueden sumar si lo pedís.
- Servir el POS por HTTPS en la red local. Es la solución de fondo para otras APIs que también la exigen (cámara, `BarcodeDetector`), pero es configuración de despliegue, no código.

---

## Lo que cambió al implementar

- **Decisión:** opción A (confirmada el 2026-11-05). El esquema del POS acepta un UUID (las mismas versiones 1-5 y variante que `.uuid()` de yup) o el formato viejo exacto `^\d{13}-[0-9a-f]+$`. Las dos reglas viven en `order-creation.schema.ts` (`UUID_PATTERN`, `LEGACY_CLIENT_REFERENCE_PATTERN`), con un comentario del porqué.
- **Código:**
  - `randomUuid()` en `features/global/utils/random-uuid.ts`, exportado también desde `features/global/utils/index.ts`. Los componentes lo importan del archivo directo, no del índice, para no arrastrar `actionWrapper` al navegador.
  - POS: `clientReferenceId` y `posDeviceId` usan `randomUuid()`.
  - Tienda: `useState(randomUuid)` en vez de `useRef(crypto.randomUUID())`. Es un cambio funcional mínimo en `features/storefront` (la regla de no tocar la tienda pública es sobre el refactor visual).
  - Traducciones de `errors.order.clientReferenceIdInvalid` en `es.json` y `en.json`.
- **Tests nuevos:**
  - `__tests__/features/global/random-uuid.test.ts` (3 casos): usa `crypto.randomUUID` si está; sin él sale un v4 que yup acepta; 1000 seguidos son distintos y v4.
  - `pos-order-schema.test.ts`, describe "clientReferenceId" (3 casos): UUID pasa, el formato viejo pasa, y `123-abc`, `not-a-uuid`, `1730812345678-XYZ` y `1730812345678-` se rechazan con la clave traducida.
- **Tests corridos que pasan:** `random-uuid` (3), `pos-order-schema` (8), `offline-queue-rules` (16), `offline-replay` (12), `order-replay-alias-snapshot` (8), `storefront-mp-link` (19), `resolve-checkout-branch-selection` (6) y `storefront-checkout-totals` (5). No hay tests que dibujen los dos componentes de checkout.
- **Lint:** dos advertencias que ya estaban (`setIsMpQrPaid` en un `useCallback` del POS y `watch()` de React Hook Form en la tienda), ninguna en las líneas tocadas. Tsc limpio en los archivos tocados.
- **Prueba manual:** sección II de `pos-manual-test-plan.md`.
