# Ciclo de vida: Cuenta, Tienda y Sucursal — índice

> Cómo funciona **hoy** el código al crear y borrar una cuenta, una tienda y una sucursal.
> Relevado sobre la rama `feature/restyle-storefront`. Cada sección cita los archivos donde vive la lógica.

**Este documento se dividió en archivos temáticos** (ver "Mapa de documentos" abajo). Este archivo quedó como índice — resumen rápido, el diagrama de cascadas que atraviesa las tres entidades, y el mapa de qué hallazgo numerado vive en cuál archivo. Si llegaste acá desde un comentario de código que dice `docs/account-store-branch-lifecycle.md §X` o `hallazgo #N`, usá el mapa de abajo para encontrar el archivo correcto — los números de hallazgo **no se renumeraron** al separar los archivos, siguen siendo los mismos de siempre.

## Mapa de documentos

| Archivo | Contenido |
|---|---|
| [account-create.md](./account-create.md) | Crear cuenta (1.1) + hallazgos #1-13, #21-28 |
| [account-delete.md](./account-delete.md) | Borrar cuenta (1.2), incluye el alcance del bloqueo por borrado pendiente que atraviesa Tienda/Sucursal + hallazgos #14, #29-45 |
| [store-create.md](./store-create.md) | Crear tienda (2.1) |
| [store-delete.md](./store-delete.md) | Borrar/cerrar tienda (2.2) + hallazgos #15-16, #46-51, #57-60 (incluye Marketplace/Billing relacionados a cierre de tienda) |
| [branch-create.md](./branch-create.md) | Crear sucursal (3.1) + hallazgos #61-67 |
| [branch-delete.md](./branch-delete.md) | Borrar/archivar sucursal (3.2) + hallazgos #68-94, #95-99 (estos últimos de integridad de stock general, no específicos de sucursal) |
| [marketplace.md](./marketplace.md) | Marketplace con split payments (4) — referencias cruzadas a #15, #43, #46-51 (detalle completo en store-delete.md) |
| [access-control-audit.md](./access-control-audit.md) | Auditoría de control de acceso en `employees/`/`products/` (5) |
| [nice-to-haves.md](./nice-to-haves.md) | Nice-to-haves de producto (6) |
| [infrastructure-db.md](./infrastructure-db.md) | Infraestructura DB/Schema, general — hallazgos #52-55 |
| [open-questions.md](./open-questions.md) | Preguntas abiertas — hallazgos #17-20 |

## Mapa de hallazgos (por número)

| Rango | Tema | Archivo |
|---|---|---|
| #1-13, #21-28 | Crear cuenta | [account-create.md](./account-create.md) |
| #14, #29-45 | Borrar cuenta (y su alcance sobre Tienda/Sucursal) | [account-delete.md](./account-delete.md) |
| #15-16, #46-51, #57-60 | Cerrar tienda / Marketplace-Billing | [store-delete.md](./store-delete.md) |
| #61-67 | Crear sucursal | [branch-create.md](./branch-create.md) |
| #68-94 | Borrar/archivar sucursal | [branch-delete.md](./branch-delete.md) |
| #95-99 | Integridad de stock `VariantInventory`↔`ProductBatch` (encontrado auditando #86, no específico de sucursal) | [branch-delete.md](./branch-delete.md) |
| #52-55 | Infraestructura DB/Schema | [infrastructure-db.md](./infrastructure-db.md) |
| #56 | Hallazgo no relacionado (ver abajo) | este archivo |
| #17-20 | Preguntas abiertas | [open-questions.md](./open-questions.md) |

**Severidad usada en todos los archivos**: 🔴 bug/contradicción confirmada en código, 🟡 gap real pero de menor impacto, ⚪ cosa a verificar o decisión de producto pendiente, ✅ ya resuelto.

---

## Resumen rápido

| Entidad | Crear | Borrar |
|---|---|---|
| **Cuenta** (`users`) | Fila en `users`, sin suscripción ni tienda | **Diferido**: pedido → 30 días de gracia → anonimización (cron en la DB). La fila nunca se borra |
| **Tienda** (`stores`) | Tienda + sucursal principal en una transacción | **Soft-close** (`deletedAt`). Bloqueado si hay pedidos `QUOTE`/`OPEN` |
| **Sucursal** (`branches`) | Fila en `branches`, respetando el límite del plan | **Soft-archive** (`deletedAt`). Bloqueado si es la última, si es la principal, o si hay pedidos `QUOTE`/`OPEN` |

Principio común: **nada se borra físicamente**. Pedidos, pagos, movimientos de inventario y facturación siguen apuntando a un `storeId`/`branchId` válido (por facturación, reportes y retención legal).

**Qué significa "pedido en curso"** (en todo el código, usado por [account-delete.md](./account-delete.md), [store-delete.md](./store-delete.md) y [branch-delete.md](./branch-delete.md)): `Order.lifecycleStatus IN ('QUOTE', 'OPEN')`.
Un pedido pasa a `COMPLETED` sólo cuando el pago está en estado terminal (`PAID`, `PARTIALLY_REFUNDED`, `REFUNDED`) **y** todos sus fulfillments están `COMPLETED` ([maybe-complete-order-lifecycle.data.ts](../features/sales/data/maybe-complete-order-lifecycle.data.ts)). Es decir: un pedido **pagado pero no entregado sigue siendo "en curso"** y bloquea el cierre. Un pedido `CANCELLED` o `COMPLETED` no bloquea nada.

---

## Cómo se relacionan (cascadas)

El diagrama de abajo muestra el efecto en cascada a nivel DB cuando una cuenta se abandona del todo. No muestra permisos ni puntos de entrada — eso está detallado en cada documento de arriba.

```
Cuenta (users) ── solicita borrado (bloqueado si hay pedidos QUOTE/OPEN) ──► [30 días] ──► anonimizada (cron SQL, 03:00 UTC)
   │                                          (pisa email/username/perfil público, borra invitaciones pendientes)         │
   │ apaga storefrontEnabled al solicitar                                                                                 ├──► cron 03:30: cierra tiendas huérfanas (SIN chequear pedidos abiertos)
   │                                                                                                                      ├──► cron 03:30: cancela suscripción MercadoPago
   │                                                                                                                      ├──► cron 03:30: purga avatar/banner de Storage
   ▼                                                                                                                      └──► cron 03:30: purga usuario de Supabase Auth
Tienda (stores) ── cierre manual (dueño) o forzado (cuenta abandonada) ──► soft-close, archiva sus sucursales, desconecta MercadoPago
   │
   ▼
Sucursal (branches) ── archivado ──► soft-archive; bloqueado por última/principal/QUOTE/OPEN (salvo cierre forzado de tienda)
```

Nota sobre FKs: en el schema, `Store → User`, `Branch → Store` y `Order → Store/Branch` tienen `onDelete: Cascade`. Como **nunca se hace `DELETE` físico** en estos flujos, esas cascadas hoy no se ejecutan; son una red de seguridad (un `DELETE` directo en la DB sí arrastraría todo). Ver [infrastructure-db.md](./infrastructure-db.md) hallazgo #52 para una inconsistencia real en esta cascada si alguna vez se usara.

---

## Hallazgo no relacionado, encontrado durante la auditoría

56. 🔴 **El asistente de IA (Lanzatito) está roto ahora mismo — confirmado con `tsc --noEmit` por dos agentes independientes, sin relación con el borrado de cuenta.** `app/api/ai/chat/route.ts:226` pasa el callback `onToolResult` en el lugar donde `buildReadTools`/`buildWriteTools` esperan un `accessContext: NaviAccessContext` (nunca se construye — existe `getNaviStoreAccessData` sin usar); `buildSystemPromptService` (línea 195) recibe un input sin el campo `accessContext`, ahora requerido. Tira `TypeError` en cada mensaje de chat, para dueño y empleado por igual — el `try/catch` de la ruta lo absorbe como 500 genérico. Causa raíz (confirmada con `git log --graph`): el merge `b20b905c` resolvió un conflicto quedándose con una versión de `route.ts` anterior al commit `5c8f5822` ("feature: add navi store selector and employee permission guards"), perdiendo ese wiring en silencio. Coincide con un spec abierto (`agent-os/specs/2026-10-02-navi-context-persistence/`) — parece una migración a medio terminar. No introducido por ninguna de las sesiones de fix de borrado de cuenta. No implementado todavía.
