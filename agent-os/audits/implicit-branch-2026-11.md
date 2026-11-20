# Dónde la sucursal es implícita (R-66)

Auditoría del 2026-11-09 sobre `dev` v0.105.91. Pregunta: ¿en qué lugares de la app una sucursal se elige "sola" (la principal, la primera, la más vieja) sin que la persona la elija ni la vea?

**Cómo se hizo:** búsqueda de todo lo que filtra por `isMain`, toma `branches[0]` o `branch.findFirst`, y de todos los escritores de `variantInventory` (`create`, `upsert`, `update`, `createMany`). Se leyó el código de cada uno; el POS, la tienda pública y el bot de WhatsApp (de Horacio) se revisaron solo por búsqueda y lectura de sus puntos de entrada.

**Actualizado el 2026-11-11** (`dev` v0.106.2): D y E resueltos, los tests que esperaban una base de pruebas escritos y corridos, y la decisión de la carga masiva (hallazgo N).

**Decisiones previas que valen para todo esto**
- El empleado **no** pertenece a una sucursal: trabaja en toda la tienda y puede rotar (R-13, opción b, v0.105.91).
- El precio es de la variante y vale para **toda la tienda**: no se hace precio por sucursal (decidido el 2026-11-09).
- El stock de un alta va a **una** sucursal elegida y se suma en las otras después (D12, 2026-11-09). Vale también para la carga masiva (N, 2026-11-11).

## Hallazgos

| # | Dónde | Qué pasa | Estado |
|---|---|---|---|
| A | **Alta de producto**, stock inicial | Iba siempre a la principal sin decirlo | **Resuelto** en R-65 (v0.105.86): selector "Sucursal del stock inicial", solo si hay más de una sucursal activa. La escritura real en la base quedó sin probar hasta tener base de pruebas: **probada el 2026-11-11** con `create-product-initial-stock-branch.dbtest.ts` (va a la elegida y solo ahí, a la principal si no se elige, rechaza una cerrada o de otra tienda sin crear nada) |
| B | **Alta de producto**, filas de stock explícitas (`input.inventory`) | Se escribían en cualquier `branchId` que llegara, aunque fuera de otra tienda o cerrada. Hoy ningún llamador las manda (el formulario no) | **Resuelto** en v0.105.92: `assertBranchesOpen` las exige abiertas y de la tienda, bajo el mismo candado que los lotes. Sus 4 tests eran con mocks; **probado contra la base el 2026-11-11** (mismo `dbtest`) |
| C | **Alta, edición y Navi**, sin sucursal principal abierta | El stock se descarta sin avisar y el producto se crea igual (Navi dice "N unidades"). Es **a propósito**: Horacio lo dejó probado (`initial-stock-branch-locks.test.ts`) para que una sucursal que se cierra en medio de la creación no deje stock en una sucursal cerrada | **Decisión D11** (abajo). No se tocó. El comportamiento de hoy (el producto se crea sin stock) queda fijado por un caso del mismo `dbtest`: si D11 pasa a "fallar con mensaje", ese caso cambia |
| D | **Edición**, primera carga de stock (variante sin filas todavía) | Va a la principal (`create-initial` en `update-full-product.data.ts`), y el formulario de edición no muestra el selector | **Resuelto** en v0.105.95: el formulario de edición muestra el selector cuando hay una primera carga |
| E | **Navi**, `create_product` | Pone el stock en la principal (o la más vieja abierta) sin preguntar ni nombrarla, aunque haya varias sucursales | **Resuelto** en v0.105.96: Navi pregunta en cuál si hay más de una y el resumen nombra la sucursal (falta verificar en vivo) |
| F | **Navi**, `edit_product` con stock | Rechaza el cambio si la variante tiene filas en más de una sucursal (seguro); con una sola fila la pisa | Sin cambios |
| G | **Duplicar producto** | Copia las filas en 0 solo en las sucursales donde el original tenía | Sin cambios (regla explícita) |
| H | **Ajustar stock, transferir, lotes** | La sucursal es explícita. "Ajustar stock" arranca con la principal elegida pero visible | Sin cambios |
| I | **Reposición de una venta anulada** | A la sucursal de la orden | Sin cambios (Horacio) |
| J | **POS** | Selector de sucursal con la principal preseleccionada y visible (R-12) | Sin cambios (Horacio). **2026-11-12:** la etapa 9 de cajas (`../specs/2026-11-10-cajas/spec.md` §6.1, sin mergear) preselecciona la última sucursal que eligió esa persona en esa tienda, si sigue activa; si no, la principal. Con un turno de caja abierto, la sucursal del turno queda fija |
| K | **Tienda pública** | El medio de pago de la tienda usa la principal si la sucursal elegida no lo resuelve (`resolve-storefront-payment-branch`); el pie muestra la principal (o la primera) | Solo aviso: es de Horacio y no se toca desde acá |
| L | **Listas, inventario y resúmenes** | Suman todas las sucursales | Por diseño, no es implícito |
| M | **Repartir stock entre sucursales al crear** | No existe, y **se decidió que no hace falta** (D12, 2026-11-09): el comerciante carga lo que llegó en una sucursal y, si falta en la otra, lo suma después. Para que eso no confunda, el detalle de la variante lista **todas** las sucursales (las que no tienen stock dicen "Sin stock cargado", con el lápiz que abre "Ajustar stock" ya en esa sucursal), el resumen dice "1 de 2" sucursales con stock y el aviso al crear nombra la sucursal | **Resuelto** en v0.105.93 |
| N | **Carga masiva desde archivo (R-17)** | Todavía no existe. Decidido el 2026-11-11: **un solo selector** de sucursal para todo el archivo (el de R-65), sin columna "Sucursal"; la columna "Stock" va a esa sucursal; vacía vale 0. No hay sucursal implícita: la pantalla pide la sucursal y el servidor la valida abierta y de la tienda, como el alta. Lo importado queda en borrador | **Decidido**. Se implementa en las ramas `feature/product-import-*` |

## Verificaciones que siguen pendientes (necesitan el navegador o el modelo)

- **E**: Navi preguntando la sucursal, en vivo. El modelo de Google no respondía el 2026-11-10; costaría cuota. Hacerlo con un producto de prueba y borrarlo después.
- **Aviso al crear**: "Producto creado. Stock cargado en {sucursal}" se probó solo con tests; falta verlo en pantalla.
- **D** (editar): la escritura de `create-initial` en `update-full-product.data.ts` no tiene `dbtest`. Hoy hay 3 tests de tienda viejos que fallan desde antes de la etapa 1 de cajas (`fix/stale-db-tests-stores`), así que conviene agregarlo cuando se limpien.

## Decisiones abiertas que salen de la auditoría

- **D11 · Sin sucursal principal abierta, ¿el alta falla o crea el producto sin stock?** Hoy crea el producto sin stock y no avisa (C). Mi recomendación: fallar con un mensaje claro ("La tienda no tiene una sucursal principal abierta donde cargar el stock"), porque hoy la persona cree que cargó stock que no existe. Lo probado por Horacio lo cubre igual (no queda stock en sucursales cerradas): lo único que cambia es avisar. Responden Arturo y Horacio.
- **D12 · Repartir stock entre sucursales al crear:** resuelta el 2026-11-09. Alcanza con elegir una sucursal al crear y sumar en la otra después, siempre que se vea dónde falta: ver hallazgo M.

## Qué sigue

1. ~~**D** · selector de sucursal al editar (primera carga de stock)~~ hecho (v0.105.95).
2. ~~**E** · Navi pregunta en qué sucursal si hay más de una~~ hecho (v0.105.96), falta verlo en vivo.
3. ~~Tests del alta contra la base real (A y B)~~ hecho el 2026-11-11.
4. **N** · la carga masiva respeta la regla de una sucursal elegida (en `feature/product-import-server`).
5. Según D11.
