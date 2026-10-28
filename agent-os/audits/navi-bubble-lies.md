# Feature Audit — navi-bubble-lies

---

## Encabezado

| Campo | Valor |
|-------|-------|
| Feature | Fix: eliminar bubble messages y suggestion chips mentirosos de Navi |
| Rama | fix/navi-bubble-lies |
| Versión | v0.100.4 (patch sobre refund-polish) |
| Fecha de audit | 2026-10-16 |
| Auditado por | Claude Sonnet 4.6 |
| Reviewer | ArturoGabrielRamirez |

### Actores del sistema

| Actor | Acceso esperado |
|-------|----------------|
| Owner | Ve las burbujas de Navi en su panel — afectado directamente |
| Manager | Ídem |
| Employee | Ídem |
| Usuario anónimo | N/A — Navi solo es visible para usuarios autenticados |

### Entidades principales

Ninguna. Esta rama es un cambio de constantes en frontend únicamente. Sin acceso a DB ni server actions.

---

## 0. Resumen ejecutivo

`fix/navi-bubble-lies` corrige cuatro strings engañosos en el asistente Navi:
- Eliminada 1 entrada de `BUBBLE_MESSAGES` que prometía ayuda con órdenes
- Reemplazadas 3 entradas de `BUBBLE_MESSAGES_BY_ROUTE['/orders']` por mensajes sobre lo que Navi *sí* puede hacer hoy (productos, sucursales, métricas)
- Eliminado 1 chip de `SUGGESTION_CHIPS` que preguntaba por últimos pedidos (Navi no tiene tool de órdenes); reemplazado por "¿Cómo edito un producto existente?"

Es un patch de UX honesta. Riesgo: mínimo. No toca lógica de negocio, DB ni permisos.

---

## 1. Doc vs Spec

Spec informal acordada en sesión: eliminar mensajes donde Navi promete capacidades que no tiene.

| Requisito especificado | Estado | Notas |
|------------------------|--------|-------|
| Eliminar `'¿Necesitás ayuda con tus órdenes?'` de `BUBBLE_MESSAGES` | ✅ | Línea 92 del archivo original, removida |
| Reemplazar los 3 mensajes de `BUBBLE_MESSAGES_BY_ROUTE['/orders']` | ✅ | Reemplazados por 2 mensajes honestos |
| Eliminar `'¿Cuáles son mis últimos pedidos?'` de `SUGGESTION_CHIPS` | ✅ | Reemplazado por `'¿Cómo edito un producto existente?'` |

**Gaps detectados:** Ninguno. La spec era exactamente los 3 cambios y los 3 están implementados.

---

## 2. Auth y Permisos

N/A — No hay server actions, no hay acceso a datos, no hay cambios en permisos. El archivo tocado es un módulo de constantes de frontend.

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las server actions tienen `requireAuth` | N/A | No hay actions |
| Todas las actions con scope de tienda tienen `requireStoreAccessForAction` | N/A | No hay actions |
| Las pages/layouts tienen `requireStoreAccess` o equivalente | N/A | No hay pages nuevas |
| Los permisos granulares están correctamente aplicados | N/A | |
| El nav filtra tabs/links según permisos | N/A | |
| Un employee sin el permiso correcto no puede acceder directamente por URL | N/A | |
| Las actions no asumen que el frontend validó | N/A | |
| Tiendas con `deletedAt` o `isEnabled = false` están bloqueadas | N/A | |

### Jerarquía de roles
| Check | Estado | Notas |
|-------|--------|-------|
| Un employee no puede modificar a un Manager | N/A | |
| Un employee no puede modificarse a sí mismo | N/A | |
| Owner nunca puede ser bloqueado por sus propias reglas | N/A | |

---

## 3. Flujos principales (Happy Path)

| Flujo | Estado | Notas |
|-------|--------|-------|
| Panel Navi en `/orders` → muestra mensaje honesto sobre productos/métricas | ✅ | `BUBBLE_MESSAGES_BY_ROUTE['/orders']` ahora tiene 2 mensajes válidos |
| Panel Navi en cualquier ruta → no aparece burbuja de órdenes | ✅ | Removido de `BUBBLE_MESSAGES` (fallback genérico) |
| Empty chat → chips no incluyen "últimos pedidos" | ✅ | `SUGGESTION_CHIPS` tiene 4 entries todas honestas |

---

## 4. Estados límite y edge cases

| Caso | Estado | Notas |
|------|--------|-------|
| `BUBBLE_MESSAGES_BY_ROUTE` tiene al menos 1 entry para `/orders` | ✅ | 2 entries — el selector no queda vacío |
| `SUGGESTION_CHIPS` sigue teniendo exactamente 4 entries (typed as const) | ✅ | 4 entries: stats, crear producto, más vendidos, editar producto |
| `BUBBLE_MESSAGES` sigue siendo un array no vacío | ✅ | 4 entries restantes |
| La key `/orders` en `BUBBLE_MESSAGES_BY_ROUTE` sigue presente (no se eliminó) | ✅ | Se reemplazó el contenido, no la key — no hay ruta sin mensajes |

---

## 5. Lógica de negocio y coherencia

| Check | Estado | Notas |
|-------|--------|-------|
| Los mensajes nuevos corresponden a tools reales que Navi tiene hoy | ✅ | `list_products`, `list_branches`, `get_stats`, `create_product`, `edit_product` |
| Los mensajes en `/orders` redirigen hacia lo que Navi puede hacer (no dejan al usuario sin sugerencias) | ✅ | "¿Necesitás ayuda con tus productos o sucursales?" y "¿Querés ver las métricas de tu tienda?" |
| El chip reemplazante (`¿Cómo edito un producto existente?`) tiene cobertura real en Navi | ✅ | Tool `edit_product` activo |
| No hay otros mensajes engañosos detectados en las constantes | ✅ | Revisado todo `BUBBLE_MESSAGES`, `BUBBLE_MESSAGES_BY_ROUTE`, `SUGGESTION_CHIPS` |

**Inconsistencias o mejoras detectadas:**
- `BUBBLE_MESSAGES_BY_ROUTE` tiene entry `/orders` con mensajes que no son específicos de órdenes — esto es aceptable como placeholder hasta que existan tools de órdenes (`feature/navi-orders-tool`). Cuando ese tool llegue, reemplazar con mensajes específicos.

---

## 6. Integridad de datos

N/A — No hay writes a DB, no hay transactions, no hay migraciones.

| Check | Estado | Notas |
|-------|--------|-------|
| Operaciones con múltiples writes usan transacción Prisma | N/A | Sin acceso a DB |
| Las migraciones son idempotentes | N/A | Sin migraciones |
| No hay rutas de código que puedan crear registros huérfanos | N/A | Sin DB |

---

## 7. POS (Punto de Venta)

N/A — No toca stock, precios, productos, variantes ni inventario.

---

## 8. Multi-sucursal

N/A — Cambio de constantes globales, no hay scope de sucursal.

---

## 9. UX y estados de interfaz

| Check | Estado | Notas |
|-------|--------|-------|
| El usuario en `/orders` recibe sugerencias de Navi coherentes con lo que puede hacer | ✅ | Antes recibía promesas falsas de consulta de órdenes |
| Los chips del empty state son todos accionables por Navi | ✅ | 4 de 4 chips tienen tool coverage |
| No hay chips o burbujas que generen "No tengo acceso a eso" como primera respuesta | ✅ | Eliminado el chip de órdenes que era el principal ofensor |

---

## 10. Internacionalización (i18n)

| Check | Estado | Notas |
|-------|--------|-------|
| Todos los strings visibles usan `t()` | N/A | Las constantes del bubble no pasan por i18n — son strings directos en constantes, igual que antes del fix |
| Todas las keys existen en `messages/es.json` | N/A | No se agregaron keys |
| Todas las keys existen en `messages/en.json` | N/A | |

**Nota:** Los `BUBBLE_MESSAGES` y `SUGGESTION_CHIPS` son strings en español hardcodeados en las constantes, no keys de i18n. Esto es una deuda técnica preexistente, no generada por esta rama.

---

## 11. Rendimiento y queries

N/A — Solo cambio de constantes. Sin queries, sin efectos de red.

---

## 12. Deuda técnica generada

| Ítem | Prioridad | Rama sugerida | Fix sugerido |
|------|-----------|---------------|--------------|
| `BUBBLE_MESSAGES_BY_ROUTE['/orders']` tiene mensajes genéricos de placeholder | Baja | `feature/navi-orders-tool` | Cuando se implemente `list_orders`, reemplazar por mensajes específicos de órdenes |
| Bubble messages y suggestion chips no están en i18n (deuda preexistente) | Baja | `feature/navi-i18n-strings` | Mover a `messages/*.json` como keys bajo `aiAssistant.bubbles.*` |

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|---------------|-----------------|
| 0. Resumen ejecutivo | ✅ | — |
| 1. Doc vs Spec | ✅ | — |
| 2. Auth y Permisos | N/A | — |
| 3. Flujos principales | ✅ | — |
| 4. Edge cases | ✅ | — |
| 5. Lógica de negocio | ✅ | Deuda: `/orders` con mensajes genéricos hasta `navi-orders-tool` |
| 6. Integridad de datos | N/A | — |
| 7. POS | N/A | — |
| 8. Multi-sucursal | N/A | — |
| 9. UX | ✅ | — |
| 10. i18n | N/A | Deuda preexistente de strings en constantes |
| 11. Rendimiento | N/A | — |
| 12. Deuda técnica | ✅ | 2 ítems documentados, ninguno bloquea |

**Decisión de merge:** ✅ Listo — fix mínimo, sin riesgos, 14✅ 0⚠️ 0❌ (el resto N/A)
