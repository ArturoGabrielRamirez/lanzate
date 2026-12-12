# Etapa 4: correcciones de UI tras la prueba manual (vuelta 1)

Pedido de Horacio tras probar el diálogo de cobro del POS a mano.

1. **Aviso de Mercado Pago sin conexión.** La franja azul larga bajo "Pago" desbordaba el ancho. Se quitó. Ahora el ítem "Pago" del resumen pasa a `variant="info"` (azul) con `role="status"` y agrega "Sin conexión" (`offline.pos.mpOfflineShort`) a su descripción. Condición: la de siempre (datos guardados en el aparato y una fila de Mercado Pago).
2. **Cliente obligatorio.** El ítem "Cliente" pasa a `variant="destructive"` cuando la tienda lo exige (`customerRequirement === 'REQUIRED'`) y no hay nombre, teléfono ni email. El botón "Confirmar venta" deshabilitado muestra un tooltip (prop `tooltip` del `Button`/`ActionButton` global) con una razón por vez, claves `store.sales.pos.checkout.blocked.*`: cliente, esperando QR, email digital, dirección de entrega, importe cobrado insuficiente.
3. **Panel del QR dinámico.** En el estado de error, si hay datos guardados (sin conexión), muestra el aviso completo `offline.pos.mpNeedsConnection` con tono informativo en lugar de "No se pudo generar el QR"; el botón "Actualizar QR" queda. Con conexión no cambia nada.
4. **Scroll horizontal.** Lo causaba la franja larga (la etiqueta del `Item` no parte línea); al quitarla desaparece.
