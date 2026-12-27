# Etapa 0, vuelta de tests 1

Resultado: LISTO. Estado de la etapa en `tasks.md`: lista para QA manual.

## Tests escritos

`__tests__/features/products/product-expiry-toggle.test.tsx` (5 casos, con `render-with-intl`; solo se simulan `updateProductAction` y `sonner`):

`ProductExpiryToggle`
- Si la acción falla con `errors.productExpiry.productHasUntrackedStock`, el toast muestra el texto traducido (no `loadError`) y el switch vuelve a apagado. Se verifica además la llamada `updateProductAction('p1', { basicInfo: { tracksExpiry: true } })`.
- Con mensaje vacío, el toast cae en `loadError` y el switch vuelve a apagado.
- Si el servidor acepta, el switch queda encendido y no hay toast de error.

`BatchTabEnableState` (no está exportado; se renderiza por `ProductAdminDetailTabs` con `?tab=batches` y `tracksExpiry = false`, sin tocar código de la app)
- Rechazo con la clave: el toast muestra el texto traducido.
- Rechazo con mensaje vacío: el toast muestra `loadError`.

Nota: el archivo define `requestAnimationFrame` y `cancelAnimationFrame` si faltan (Radix Tabs los pide y happy-dom no los trae), igual que otros tests del repo.

## Corridas
- Filtro `product-expiry-toggle`: agarra un solo archivo, sin `.integration.`.
- `bun run test product-expiry-toggle`: 5 pasan, 0 fallan.
- `bun run test edit-product-form-controlled` (existente): 6 pasan.
- `bunx eslint` sobre el test: limpio.
- `bunx tsc --noEmit`: sin errores en el archivo nuevo.
- dbtests: ninguno en esta etapa.

## Hallazgos
Ninguno.

## Prueba manual (Horacio)
Ojo: la base de desarrollo es la de producción. La prueba es SOLO intentar activar; el servidor rechaza y no cambia nada.

1. Entrar como dueño de `lo-de-mauri` y abrir el detalle del producto «Remera» (Productos, clic en la Remera).
2. En la tarjeta de detalles, encender el switch «Controlar vencimiento». Debe aparecer un aviso rojo que explica por qué se rechaza (el stock de la sucursal no coincide con los lotes, ajustá el stock antes de activar) y NO «No se pudieron cargar los lotes». El switch tiene que volver a quedar apagado.
3. Ir a la pestaña «Lotes y Vencimientos» y tocar «Habilitar seguimiento». Mismo aviso con el motivo, y el producto sigue sin controlar vencimientos.
4. Recargar la página: el switch sigue apagado y no se creó ningún lote.

Qué NO tocar: no confirmes nada más si el switch llegara a quedar encendido (no debería); no uses «Ajustar stock», «Cargar como lote» ni «Agregar lote»; no edites el stock ni las variantes. Si en algún caso se activa en vez de rechazar, avisame sin tocar nada más.

No hay nada visual, de impresión, mail ni sin conexión en esta etapa.
