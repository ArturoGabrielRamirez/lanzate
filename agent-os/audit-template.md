# Feature Audit Template

Documento vivo. Completar al cerrar cada rama antes del merge a dev.
Guardarlo en `agent-os/audits/<feature-slug>.md` con el resultado de cada sección.

---

## Cómo usar este template

1. Copiarlo a `agent-os/audits/<feature-slug>.md`
2. Completar el encabezado
3. Leer la spec en `agent-os/specs/<feature>.md` si existe
4. Recorrer cada sección — marcar ✅ si está cubierto, ⚠️ si es parcial, ❌ si falta, N/A si no aplica
5. Para cada ⚠️ o ❌ que no se arregle en la misma rama, sumar una fila a la tabla **"Abierto"** de `agent-os/branch-plan.md` (prioridad, con quién hablarlo y cómo se verificó). Si es de UI o de componentes globales, va en la sección 6 de `agent-os/refactor-log.md`. Un pendiente vive en un solo lugar, y el archivo de la auditoría solo lo describe y enlaza.
6. No mergear si hay ❌ en Auth/Permisos o Integridad de Datos
7. Al cerrar la rama, volver a la tabla "Abierto" y tachar o borrar las filas que esta rama resolvió; lo cerrado queda en `agent-os/branch-history.md`

---

## Encabezado

| Campo | Valor |
|-------|-------|
| Feature | |
| Rama | |
| Versión | |
| Fecha de audit | |
| Auditado por | |
| Reviewer | |

### Actores del sistema
> Listar quién interactúa con esta feature y con qué rol.

| Actor | Acceso esperado |
|-------|----------------|
| Owner | |
| Manager | |
| Employee (con permiso X) | |
| Employee (sin permiso) | |
| Usuario anónimo | |

### Entidades principales
> Listar los modelos Prisma que toca esta feature.

---

## 0. Resumen ejecutivo

> 3-5 líneas. Estado general de la feature: qué se construyó, si está completo, si hay riesgos importantes. Pensarlo como lo que le dirías a alguien que no leyó el código.

---

## 1. Doc vs Spec

> Si existe `agent-os/specs/<feature>.md`, verificar que lo especificado está implementado.
> Si no existe spec formal, documentar los requisitos implícitos que se acordaron en conversación.

| Requisito especificado | Estado | Notas |
|------------------------|--------|-------|
| | | |

**Gaps detectados:** (lo que estaba en la spec pero quedó sin implementar, o lo que se implementó diferente)

---

## 2. Auth y Permisos

**Pregunta central:** ¿Cualquier actor que no debería acceder, puede hacerlo de alguna forma?

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las server actions tienen `requireAuth` | | |
| Todas las actions con scope de tienda tienen `requireStoreAccessForAction` | | |
| Las pages/layouts tienen `requireStoreAccess` o equivalente | | |
| Los permisos granulares (`can_manage_*`) están correctamente aplicados | | |
| El nav (TopNav / SideNav) filtra tabs/links según permisos | | |
| Un employee sin el permiso correcto no puede acceder directamente por URL | | |
| Las actions no asumen que el frontend validó — validan server-side también | | |
| Tiendas con `deletedAt` o `isEnabled = false` están bloqueadas | | |

### Jerarquía de roles
| Check | Estado | Notas |
|-------|--------|-------|
| Un employee no puede modificar a un Manager (si aplica) | | |
| Un employee no puede modificarse a sí mismo | | |
| Owner nunca puede ser bloqueado por sus propias reglas | | |

---

## 3. Flujos principales (Happy Path)

> Para cada flujo, verificar que el estado final en DB es el esperado.

| Flujo | Estado | Notas |
|-------|--------|-------|
| Creación (flujo completo) | | |
| Edición (flujo completo) | | |
| Eliminación / desactivación | | |
| Flujo de aprobación (si existe) | | |
| Flujo de rechazo / cancelación (si existe) | | |

---

## 4. Estados límite y edge cases

**Pregunta central:** ¿Qué pasa cuando los datos no son los esperados?

| Caso | Estado | Notas |
|------|--------|-------|
| Entidad no existe (ID inválido o eliminado) → retorna 404/error claro | | |
| Cantidad = 0 → comportamiento definido | | |
| Lista vacía → empty state en UI | | |
| Campo opcional nulo → no rompe nada | | |
| Entidad relacionada eliminada (cascade / SetNull / Restrict) → definido | | |
| Operación sobre tienda cerrada / deshabilitada → bloqueada | | |
| Operación concurrente (dos usuarios al mismo tiempo) → resultado predecible | | |
| Datos en estado intermedio (ej: aprobación pendiente) → UI refleja el estado | | |
| Re-ejecución de una acción ya ejecutada → idempotente o error claro | | |

---

## 5. Lógica de negocio y coherencia

**Pregunta central:** ¿El flujo tiene sentido de punta a punta para el negocio real? ¿Es consistente con estándares de la industria?

| Check | Estado | Notas |
|-------|--------|-------|
| El flujo completo tiene sentido para el caso de uso principal | | |
| Los estados posibles de la entidad cubren todos los escenarios reales | | |
| Las reglas de negocio están en el service (no en el componente ni en la action) | | |
| El comportamiento es consistente con cómo otros SaaS resuelven el mismo problema | | |
| No hay decisiones de diseño que generen fricción innecesaria al usuario | | |
| Los mensajes de error orientan al usuario hacia una acción correctiva | | |

**Inconsistencias o mejoras de negocio detectadas:**
> Anotar cualquier aspecto del flujo que no siga las mejores prácticas de la industria o que genere confusión.

---

## 6. Integridad de datos

**Pregunta central:** ¿Puede el sistema quedar en un estado inconsistente?

| Check | Estado | Notas |
|-------|--------|-------|
| Operaciones con múltiples writes usan transacción Prisma (`$transaction`) | | |
| Los sync entre tablas relacionadas son parte de la misma transacción | | |
| Las migraciones son idempotentes (safe to run twice) | | |
| Las migraciones no borran datos sin un plan de rollback | | |
| Foreign keys con `onDelete` definido apropiadamente (Cascade / Restrict / SetNull) | | |
| No hay rutas de código que puedan crear registros huérfanos | | |
| Los campos `Decimal` de Prisma se serializan correctamente al cruzar RSC boundary | | |

---

## 7. POS (Punto de Venta)

> Si la feature no toca stock, precios, productos o variantes: marcar todo N/A.

| Check | Estado | Notas |
|-------|--------|-------|
| El deductor FIFO del POS sigue funcionando con los nuevos datos | | |
| Los cambios de stock se reflejan en `VariantInventory` (source of truth del POS) | | |
| Las variantes afectadas tienen `variantId` no nulo en todas las tablas relevantes | | |
| Una venta POS no puede dejar stock negativo | | |
| Una venta POS de un producto sin stock → error claro | | |

---

## 8. Multi-sucursal

> Si la feature es global (sin scope de branch): marcar todo N/A.

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las queries filtran por `branchId` donde corresponde | | |
| Los datos de una sucursal no son visibles desde otra | | |
| La sucursal principal (main) tiene comportamiento especial si aplica | | |
| Transferencias entre sucursales mantienen integridad | | |

---

## 9. UX y estados de interfaz

**Pregunta central:** ¿El usuario siempre sabe en qué estado está el sistema?

| Check | Estado | Notas |
|-------|--------|-------|
| Estado de loading durante operaciones async | | |
| Estado de error con mensaje user-friendly (no stack trace) | | |
| Empty state cuando no hay datos | | |
| Botones deshabilitados cuando la acción no es válida, con tooltip explicativo | | |
| Confirmación antes de acciones destructivas | | |
| Feedback de éxito (toast / redirección / actualización de UI) | | |
| El formulario no se puede enviar dos veces (double submit) | | |
| La UI refleja el estado real del servidor (no solo el estado local) | | |

---

## 10. Internacionalización (i18n)

| Check | Estado | Notas |
|-------|--------|-------|
| Todos los strings visibles usan `t()` (no hay texto hardcodeado) | | |
| Todas las keys existen en `messages/es.json` | | |
| Todas las keys existen en `messages/en.json` | | |
| Los mensajes de error del servidor son keys de i18n (no strings directos) | | |
| Las fechas y números usan el formateador del locale | | |

---

## 11. Rendimiento y queries

| Check | Estado | Notas |
|-------|--------|-------|
| No hay N+1 queries (loops con queries adentro) | | |
| Los campos seleccionados en Prisma son solo los necesarios (no `findMany` sin select) | | |
| Las queries de listas tienen paginación o límite | | |
| Los índices de Prisma cubren los campos más consultados | | |
| Las queries costosas usan `cache()` de React donde tiene sentido | | |

---

## 12. Deuda técnica generada

> Listar todo lo que se dejó para después, con fix sugerido cuando aplica.

| Ítem | Prioridad | Rama sugerida | Fix sugerido |
|------|-----------|---------------|--------------|
| | | | |

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|---------------|-----------------|
| 0. Resumen ejecutivo | | |
| 1. Doc vs Spec | | |
| 2. Auth y Permisos | | |
| 3. Flujos principales | | |
| 4. Edge cases | | |
| 5. Lógica de negocio | | |
| 6. Integridad de datos | | |
| 7. POS | | |
| 8. Multi-sucursal | | |
| 9. UX | | |
| 10. i18n | | |
| 11. Rendimiento | | |
| 12. Deuda técnica | | |

**Decisión de merge:** ✅ Listo / ⚠️ Merge con deuda documentada / ❌ Bloquea merge
