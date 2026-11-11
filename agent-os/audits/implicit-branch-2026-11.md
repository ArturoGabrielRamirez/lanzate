# Dónde la sucursal es implícita (R-66)

Auditoría del 2026-11-09 sobre `dev` v0.105.91. Pregunta: ¿en qué lugares de la app una sucursal se elige "sola" (la principal, la primera, la más vieja) sin que la persona la elija ni la vea?

**Cómo se hizo:** búsqueda de todo lo que filtra por `isMain`, toma `branches[0]` o `branch.findFirst`, y de todos los escritores de `variantInventory` (`create`, `upsert`, `update`, `createMany`). Se leyó el código de cada uno; el POS, la tienda pública y el bot de WhatsApp (de Horacio) se revisaron solo por búsqueda y lectura de sus puntos de entrada.

**Decisiones previas que valen para todo esto**
- El empleado **no** pertenece a una sucursal: trabaja en toda la tienda y puede rotar (R-13, opción b, v0.105.91).
- El precio es de la variante y vale para **toda la tienda**: no se hace precio por sucursal (decidido el 2026-11-09).

## Hallazgos

| # | Dónde | Qué pasa | Estado |
|---|---|---|---|
| A | **Alta de producto**, stock inicial | Iba siempre a la principal sin decirlo | **Resuelto** en R-65 (v0.105.86): selector "Sucursal del stock inicial", solo si hay más de una sucursal activa |
| B | **Alta de producto**, filas de stock explícitas (`input.inventory`) | Se escribían en cualquier `branchId` que llegara, aunque fuera de otra tienda o cerrada. Hoy ningún llamador las manda (el formulario no) | **Resuelto** en esta rama: `assertBranchesOpen` las exige abiertas y de la tienda, bajo el mismo candado que los lotes |
| C | **Alta, edición y Navi**, sin sucursal principal abierta | El stock se descarta sin avisar y el producto se crea igual (Navi dice "N unidades"). Es **a propósito**: Horacio lo dejó probado (`initial-stock-branch-locks.test.ts`) para que una sucursal que se cierra en medio de la creación no deje stock en una sucursal cerrada | **Decisión D11** (abajo). No se tocó |
| D | **Edición**, primera carga de stock (variante sin filas todavía) | Va a la principal (`create-initial` en `update-full-product.data.ts`), y el formulario de edición no muestra el selector | **Resuelto** en v0.105.95: el formulario de edición muestra el selector cuando hay una primera carga |
| E | **Navi**, `create_product` | Pone el stock en la principal (o la más vieja abierta) sin preguntar ni nombrarla, aunque haya varias sucursales | **Resuelto** en v0.105.96: Navi pregunta en cuál si hay más de una y el resumen nombra la sucursal (falta verificar en vivo) |
| F | **Navi**, `edit_product` con stock | Rechaza el cambio si la variante tiene filas en más de una sucursal (seguro); con una sola fila la pisa | Sin cambios |
| G | **Duplicar producto** | Copia las filas en 0 solo en las sucursales donde el original tenía | Sin cambios (regla explícita) |
| H | **Ajustar stock, transferir, lotes** | La sucursal es explícita. "Ajustar stock" arranca con la principal elegida pero visible | Sin cambios |
| I | **Reposición de una venta anulada** | A la sucursal de la orden | Sin cambios (Horacio) |
| J | **POS** | Selector de sucursal con la principal preseleccionada y visible (R-12) | Sin cambios (Horacio) |
| K | **Tienda pública** | El medio de pago de la tienda usa la principal si la sucursal elegida no lo resuelve (`resolve-storefront-payment-branch`); el pie muestra la principal (o la primera) | Solo aviso: es de Horacio y no se toca desde acá |
| L | **Listas, inventario y resúmenes** | Suman todas las sucursales | Por diseño, no es implícito |
| M | **Repartir stock entre sucursales al crear** | No existe, y **se decidió que no hace falta** (D12, 2026-11-09): el comerciante carga lo que llegó en una sucursal y, si falta en la otra, lo suma después. Para que eso no confunda, el detalle de la variante lista **todas** las sucursales (las que no tienen stock dicen "Sin stock cargado", con el lápiz que abre "Ajustar stock" ya en esa sucursal), el resumen dice "1 de 2" sucursales con stock y el aviso al crear nombra la sucursal | **Resuelto** en v0.105.93 |

## Decisiones abiertas que salen de la auditoría

- **D11 · Sin sucursal principal abierta, ¿el alta falla o crea el producto sin stock?** Hoy crea el producto sin stock y no avisa (C). Mi recomendación: fallar con un mensaje claro ("La tienda no tiene una sucursal principal abierta donde cargar el stock"), porque hoy la persona cree que cargó stock que no existe. Lo probado por Horacio lo cubre igual (no queda stock en sucursales cerradas): lo único que cambia es avisar. Responden Arturo y Horacio.
- **D12 · Repartir stock entre sucursales al crear:** resuelta el 2026-11-09. Alcanza con elegir una sucursal al crear y sumar en la otra después, siempre que se vea dónde falta: ver hallazgo M.

## Qué sigue

1. ~~**D** · selector de sucursal al editar (primera carga de stock)~~ hecho.
2. ~~**E** · Navi pregunta en qué sucursal si hay más de una~~ hecho.
3. Según D11.
