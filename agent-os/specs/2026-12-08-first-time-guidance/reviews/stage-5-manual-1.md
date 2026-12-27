# Etapa 5 (y ajustes de 3b y 4): prueba manual, vuelta 1

Fecha: 2026-12-13. Lo cuenta el usuario tras hacer la parte 1 del recorrido completo con una cuenta nueva. Todo se ve bien salvo estos cinco puntos.

1. **Form de crear tienda, paso 1 (diálogo «?» de tienda → sucursal → caja).** Gustaba más cuando el contenido extra era algo adicional (popover o diálogo). Mostrarlo en línea justo debajo del mensaje azul confunde: parece que se habilitó más contenido para rellenar. Pedido: abrir el contenido extra en un diálogo sobre el diálogo del formulario (diálogo sobre diálogo). Además, no sumar un mensaje de alerta/info extra: fusionar la idea del mensaje azul con el mensaje amarillo que ya existe en ese paso.
2. **Form de crear tienda, paso 4.** Los mensajes de warning e info deben ir uno debajo del otro. Se ve repetido «Podés configurar la dirección y los horarios de tu sucursal principal más tarde desde el panel de tu tienda.», que ya dice la alerta azul.
3. **Tarjeta «Cargá tu primer producto» en `/stores/<subdominio>/operations`.** El botón «Crear producto» tiene la altura chica. Revisar que no lleve CSS a mano y que use solo el `Button` global con sus props.
4. **Operaciones.** Mover el warning de medios de pago no configurados debajo de la tarjeta «Cargá tu primer producto» (la de la etapa 5).
5. **Toast de producto creado con botón «Ver producto».** El botón debe ir a la derecha, con espacio entre el botón y el texto.
