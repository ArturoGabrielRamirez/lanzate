# Nice-to-haves (producto, no bugs)

> Parte de la documentación de ciclo de vida de Cuenta/Tienda/Sucursal. Ver el [índice](./account-store-branch-lifecycle.md) para el resumen general y el mapa de qué hallazgo vive en qué archivo.

- **Chequeo de disponibilidad de subdominio en vivo** mientras se escribe en el wizard — ya existe para `username` (`checkUsernameAvailabilityAction`), no para `subdomain`. Hoy el error llega recién al final del wizard. Ver [store-create.md](./store-create.md).
- **"Reabrir tienda"** es terminal por diseño hoy — vale la pena una decisión de producto explícita sobre si eso es realmente lo deseado a largo plazo (negocios de temporada, cierres por error) o si en algún momento conviene permitir reabrir. Ver [store-delete.md](./store-delete.md).
- `RESERVED_SUBDOMAINS` y `MARKETPLACE_COMMISSION_BY_PLAN` son listas/constantes hardcodeadas en código — si estos valores van a cambiar con frecuencia, una tabla en DB + UI de admin evitaría un deploy por cada ajuste.
- **Gatear por `can_update_products`** la página de detalle de producto y sus botones de editar/borrar/duplicar, igual que ya hace la página de lista con `can_create_products` (ver [access-control-audit.md](./access-control-audit.md), hallazgo A).
- **`StoreEmployee` no tiene ninguna asociación a una sucursal específica** — los 10 permisos `can_*` son por tienda completa, no por sucursal (ver [branch-create.md](./branch-create.md), hallazgos #61-67). Para un comercio con varias sedes esto impide restringir a un empleado a "sólo puede operar en la sucursal X" (ej. un cajero fijo de un local no debería poder tocar el stock de otro). No es un bug del flujo de crear sucursal — es alcance no implementado.
- **Aislar el historial de reportes/analytics por sucursal archivada** — ver [branch-delete.md](./branch-delete.md), Observaciones.
- **Declarar una decisión de retención para `BranchPaymentMethod` de sucursales archivadas** — ver [branch-delete.md](./branch-delete.md), Observaciones.
