# Derecho de arrepentimiento

> **BORRADOR sin revisión legal; no publicar hasta que lo revise un profesional matriculado.**

Normas consultadas el 21/11/2026:

- Ley 24.240 de Defensa del Consumidor, artículo 34 (revocación de la aceptación en ventas fuera del establecimiento y a distancia: 10 días corridos desde la entrega del bien o la celebración del contrato, lo último que ocurra; el bien se pone a disposición del vendedor y los gastos de devolución son a cargo de este).
- Código Civil y Comercial de la Nación, artículos 1110 y siguientes (derecho irrenunciable a revocar la aceptación en contratos a distancia o fuera del establecimiento).
- **Disposición 954/2025** de la Subsecretaría de Defensa del Consumidor y Lealtad Comercial (Boletín Oficial del 4/9/2025), que **derogó y reemplazó** a la Resolución 424/2020 (botón de arrepentimiento) y a la Resolución 316/2018 (botón de baja). Según lo consultado: el enlace "Botón de arrepentimiento" debe estar visible y destacado desde el primer acceso al sitio, no puede exigirse registración previa ni otro trámite, y el proveedor debe informar un código de identificación de la solicitud dentro de las 24 horas. Excluye productos perecederos o ya usados o consumidos y mantiene las excepciones del art. 1116 del Código Civil y Comercial.

Este documento tiene tres partes: (A) la página pública de arrepentimiento que cada tienda mostrará, (B) el papel de Lanzate y (C) una propuesta funcional para el desarrollo.

---

# Parte A. Página pública "Arrepentimiento de compra" (por tienda)

## 1. Su derecho

Si compró en [NOMBRE DE LA TIENDA] a distancia (por nuestra tienda online, por teléfono o por mensajería), tiene derecho a arrepentirse de la compra **dentro de los 10 días corridos** contados desde que recibió el producto o desde que contrató el servicio, lo que ocurra último. No necesita dar explicaciones y no tiene ningún costo para usted. Este derecho no puede ser dejado sin efecto por ninguna cláusula.

## 2. Cómo ejercerlo

1. Complete el formulario de esta página. **No necesita tener cuenta ni iniciar sesión.**
2. Indique su nombre, el email o teléfono con el que compró y el número de pedido (si lo tiene).
3. Al enviar, verá en pantalla y recibirá por email un **código de solicitud**. Guárdelo.
4. Dentro de las 24 horas le confirmaremos la recepción por el mismo medio y le indicaremos cómo devolver el producto.

## 3. Devolución del producto

1. Debe poner el producto a nuestra disposición en el estado en que lo recibió. [COMPLETAR por la tienda: retiro en domicilio / entrega en local / envío con etiqueta que le enviamos].
2. Los gastos de devolución están a cargo de la tienda.

## 4. Reintegro

Le reintegraremos el total pagado, incluido el envío original, por el mismo medio de pago que usó. Si pagó con Mercado Pago, el reintegro lo acredita Mercado Pago en sus plazos.

## 5. Casos en que no aplica

1. Productos perecederos o que ya fueron usados o consumidos.
2. [COMPLETAR por la tienda según las excepciones legales que correspondan a sus productos, por ejemplo: productos hechos a medida o personalizados, contenido digital ya descargado.]
3. Compras realizadas en forma presencial en nuestros locales, salvo que la tienda decida ofrecerlo igualmente.

## 6. Contacto

[NOMBRE DE LA TIENDA] · [RAZÓN SOCIAL] · [CUIT] · [EMAIL] · [TELÉFONO].

---

# Parte B. Quién responde

1. **La tienda** es la proveedora frente al consumidor: recibe la solicitud, acepta la devolución y reintegra el dinero. Es quien debe cumplir con el derecho de arrepentimiento.
2. **Lanzate** provee la herramienta: la página, el botón, el registro de la solicitud, el código y los avisos por email a la tienda y al comprador. Lanzate no decide sobre la solicitud ni reintegra dinero.
3. Si la tienda no responde, el comprador puede escribir a Lanzate a [COMPLETAR: email], que intentará contactarla, y puede recurrir a los organismos de defensa del consumidor.
4. Para las suscripciones pagas que Lanzate vende a los titulares de tienda, si corresponde, Lanzate debería ofrecer su propio botón de arrepentimiento y de baja (ver documento 01, punto a validar 2).

---

# Parte C. Propuesta funcional para el desarrollo (sin código)

## C.1. Dónde aparece

1. En **cada tienda pública**: un enlace "Botón de arrepentimiento" visible desde la primera pantalla (por ejemplo, fijo en el encabezado o en una franja superior, no solo en el pie), que lleva a `/s/{tienda}/arrepentimiento` (o la ruta equivalente en el dominio propio).
2. En el **mail de confirmación** del pedido y en la **página de seguimiento** del pedido: un enlace directo con el pedido ya identificado.
3. En el **sitio de Lanzate** (landing): un enlace para las suscripciones de Lanzate, si aplica.

## C.2. Formulario

1. Campos: nombre, email o teléfono, número de pedido (opcional), productos (opcional), comentario (opcional).
2. Sin inicio de sesión ni registro. Con protección anti-bots y límite de envíos por IP (como el checkout).
3. Si llega desde el enlace del mail o del seguimiento, el pedido viene precargado.

## C.3. Al enviar

1. Se guarda una **solicitud de arrepentimiento** vinculada a la tienda (y al pedido, si se identificó) con fecha y hora.
2. Se genera un **código único** que se muestra en pantalla y se envía por email al comprador en el momento.
3. Se avisa a la tienda por email y en sus notificaciones, con el pedido y los datos de contacto.
4. Si el pedido tiene más de 10 días desde la entrega o la compra, se registra igual y se avisa a la tienda que podría estar fuera de plazo; la decisión es de la tienda (no se rechaza automáticamente).

## C.4. Panel de la tienda

1. Una lista de solicitudes con estado (recibida, en curso, resuelta, rechazada con motivo).
2. Desde la solicitud, un acceso al pedido para **cancelar** o **reembolsar** con las funciones que ya existen (reembolso total o parcial, devolución al stock, reembolso por Mercado Pago).
3. Un aviso si la solicitud lleva 24 horas sin respuesta.

## C.5. Lo que no se hace en esta etapa

Logística de devolución, cálculo automático de plazos a partir de la fecha de entrega real (hoy la entrega no siempre se registra con fecha), reembolso automático sin intervención de la tienda.

---

## Puntos a validar por la abogada

1. **Norma vigente:** confirmar el texto oficial de la Disposición 954/2025 (sus requisitos de ubicación, el plazo de 24 horas para el código y las excepciones) y si fue modificada después de septiembre de 2025.
2. **Alcance:** ¿aplica a todas las tiendas o solo a ventas a distancia a consumidores? Muchas tiendas venden sobre todo en el local (POS) y usan la tienda online como catálogo. Validar si la tienda que vende solo en forma presencial necesita el botón, y qué pasa con pedidos hechos online y retirados en el local.
3. **Compradores no consumidores:** tiendas mayoristas o que venden a empresas. ¿Puede la tienda desactivar el botón?
4. **Quién está obligado:** ¿basta con que la tienda (proveedora) tenga el botón, o la Disposición alcanza también a Lanzate como plataforma? ¿Puede Lanzate exigir a las tiendas que lo mantengan activo?
5. **Ubicación:** ¿cumple un enlace en el encabezado de la tienda, o tiene que estar en la página de inicio con un tamaño determinado?
6. **Cómputo del plazo:** desde la entrega o desde la celebración del contrato, lo último. Validar cómo tratarlo cuando la Plataforma no tiene registrada la fecha de entrega.
7. **Productos digitales y servicios:** confirmar excepciones (art. 1116 del Código Civil y Comercial, a confirmar el texto) para contenido digital descargado.
8. **Suscripción de Lanzate:** si los titulares pueden ser consumidores, Lanzate necesita su propio botón de arrepentimiento y de baja para los planes pagos.
