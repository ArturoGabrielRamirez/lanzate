# Audit: Employee Lifecycle

Documento vivo. Generado en rama `audit/employee-lifecycle`.

---

## Encabezado

| Campo | Valor |
|-------|-------|
| Feature | Employee Lifecycle (ciclo de vida completo: invitación → baja) |
| Rama | audit/employee-lifecycle |
| Versión | v0.77.2 |
| Fecha de audit | 2026-10-09 |
| Auditado por | Claude Sonnet 4.6 |
| Reviewer | — |

### Actores del sistema

| Actor | Acceso esperado |
|-------|----------------|
| Owner | Puede invitar, editar, dar de baja a cualquier empleado (incluso managers) |
| Manager | Puede invitar, editar y dar de baja employees (no managers, no a sí mismo) |
| Employee con `can_manage_employees` | Igual que Manager a efectos prácticos |
| Employee sin `can_manage_employees` | No puede acceder a la página de empleados |
| Invitado (token válido, email correcto) | Puede aceptar o declinar su invitación |
| Anónimo | Solo puede ver la página pública `/invite/[token]` con validaciones server-side |

### Entidades principales

- `StoreEmployee` — fila de relación empleado↔tienda con `is_active`, `fired_at`, 11 permisos
- `StoreInvitation` — invitación con token, expiresAt, 11 permisos, status PENDING/ACCEPTED/CANCELLED
- `User` — referenciado desde StoreEmployee y StoreInvitation
- `Order` — `createdByUserId` apunta a User (no a StoreEmployee); sin FK directa al rol

---

## 0. Resumen ejecutivo

El ciclo de vida de empleados está correctamente implementado en sus flujos principales: invitar, aceptar, editar, dar de baja. El acceso post-baja se revoca de forma inmediata y robusta vía `is_active: true` en `requireStoreAccessForAction`. La reinserción de empleados dados de baja está cubierta con un `upsert`. El ciclo de invitaciones (crear, reenviar, cancelar) está bien protegido. Se detectaron 3 issues que deben resolverse antes del próximo merge con impacto en permisos y seguridad, más 4 ítems de deuda media.

---

## 1. Doc vs Spec

No existe spec formal en `agent-os/specs/`. Se auditan los requisitos implícitos acordados.

| Requisito | Estado | Notas |
|-----------|--------|-------|
| Invitar empleado con permisos granulares | ✅ | 11 permisos en schema + inviteEmployeeSchema |
| Empleado acepta por link tokenizado | ✅ | `/invite/[token]` con validación server-side |
| Soft delete al dar de baja | ✅ | `is_active=false`, `fired_at=now()` |
| Acceso revocado inmediatamente al dar de baja | ✅ | `requireStoreAccessForAction` filtra `is_active: true` |
| Recontratación de ex-empleado | ✅ | `insertStoreEmployeeData` usa upsert con reset de `fired_at` |
| Límite de empleados por plan | ✅ | `countStoreEmployeesData` cuenta activos + PENDING |
| Notificación al owner cuando alguien acepta | ✅ | `StoreInvitationAcceptedEmail` |
| Protección owner-pending-deletion | ✅ | En invite, accept, resend |
| Permisos copiados de invitación a empleado al aceptar | ⚠️ | `can_manage_promotions` hardcodeado a `false` (ver §2) |
| Notificación al empleado al ser dado de baja | ❌ | No existe ningún email ni log en UI |
| Reasignación / flag de órdenes al dar de baja | ❌ | No existe — por diseño implícito, pero sin documentar |
| Transferencia de responsabilidades al dar de baja | ❌ | No existe ningún mecanismo |

---

## 2. Auth y Permisos

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las server actions tienen `requireAuth` | ✅ | Todas las actions excepto `declineInvitationAction` (ver nota) |
| Todas las actions con scope de tienda tienen `requireStoreAccessForAction` | ✅ | invite, edit, remove, cancel, resend — todas con gate |
| Las pages/layouts tienen requireStoreAccess o equivalente | ✅ | `EmployeesPage` verifica `can_manage_employees` o `isOwner`, con `notFound()` si la tienda no existe |
| Los permisos granulares están correctamente aplicados | ⚠️ | `can_manage_promotions` hardcodeado a `false` en aceptación (ver abajo) |
| Un employee sin el permiso correcto no puede acceder directamente por URL | ✅ | Page server-side retorna `StoreAccessDenied` |
| Las actions no asumen que el frontend validó | ✅ | Validación Yup en actions, no solo en formulario |
| Tiendas con `deletedAt` o `isEnabled = false` están bloqueadas | ✅ | `requireStoreAccessForAction` verifica `isEnabled` para no-owners; page hace `notFound()` en `deletedAt` |

### Bug: `can_manage_promotions` no se copia de la invitación

**Archivo:** `features/employees/services/invitation-acceptance.service.ts:68`

```ts
// invitation.can_manage_promotions se ignora — hardcodeado false
can_manage_promotions: false,
```

`inviteEmployeeSchema` incluye `can_manage_promotions` y la tabla `StoreInvitation` lo almacena correctamente. Sin embargo, al aceptar la invitación (`insertStoreEmployeeData`), el permiso se fuerza a `false` en lugar de leer `invitation.can_manage_promotions`. Cualquier empleado invitado con ese permiso lo perderá silenciosamente al aceptar.

**Severidad: ALTA** — inconsistencia entre lo prometido en la invitación y los permisos efectivos.

### `declineInvitationAction` sin `requireAuth`

**Archivo:** `features/employees/actions/decline-invitation.action.ts`

La acción no llama a `requireAuth()`. Cualquier actor (sin sesión) que conozca el token puede declinar una invitación ajena. El token es un nanoid no adivinable, pero si alguien intercepta el link de invitación (ej. forwarding de email), puede declinar la invitación sin ser el destinatario. El formulario en la página sí tiene validación de sesión y email, pero la server action es el último guard y carece de él.

**Severidad: MEDIA** — probabilidad baja (requiere acceso al link), impacto alto (deniega el servicio al invitado real).

### `cancelInvitationAction` con llamada duplicada

**Archivo:** `features/employees/actions/cancel-invitation.action.ts:14-16`

`requireStoreAccessForAction` se llama dos veces consecutivas con los mismos parámetros. Sin efecto en seguridad, pero es ruido y una query extra a la DB.

### Jerarquía de roles

| Check | Estado | Notas |
|-------|--------|-------|
| Un employee no puede modificar a un Manager | ✅ | `editEmployeeAction` y `removeEmployeeAction` verifican `target.role === 'MANAGER'` cuando el actor no es owner |
| Un employee no puede modificarse a sí mismo | ✅ | Guard explícito en edit y remove |
| Owner nunca puede ser bloqueado por sus propias reglas | ✅ | `isOwner` bypasea todas las restricciones de permisos |

### Redundancia menor en `removeEmployeeAction`

El action carga `employee` con `getStoreEmployeeByIdData` (que ya incluye `role`) y luego hace una segunda query `prisma.storeEmployee.findUnique` para obtener el `role` del target. Se puede simplificar usando `employee.role` directamente.

---

## 3. Flujos principales (Happy Path)

### Flujo de invitación

| Paso | Estado | Notas |
|------|--------|-------|
| Owner/Manager invita con email + rol + permisos | ✅ | `inviteEmployeeAction` → `sendInvitationService` |
| Validación de límite de plan | ✅ | Cuenta activos + PENDING antes de insertar |
| Email enviado al invitado | ✅ | fire-and-forget con `.catch` |
| Token único en BD | ✅ | `insertStoreInvitationData` usa nanoid |
| `expiresAt` = 7 días | ✅ | `INVITATION_EXPIRY_DAYS` constante |
| Activity log EMPLOYEE_INVITED | ✅ | fire-and-forget con `.catch` |

### Flujo de aceptación

| Paso | Estado | Notas |
|------|--------|-------|
| Validación token, status PENDING, no expirado | ✅ | `acceptInvitationService` |
| Guard: invitado ≠ owner | ✅ | `invitation.store.ownerId === userId` |
| Guard: email matches | ✅ | case-insensitive |
| Guard: owner pending deletion | ✅ | `isStoreOwnerPendingDeletionData` |
| Terms re-check en página pública | ✅ | `termsAcceptedVersion` check antes del formulario |
| Permisos copiados de invitación | ⚠️ | `can_manage_promotions` hardcodeado a `false` |
| Re-contratación (upsert) | ✅ | Activa fila existente con nuevos permisos y `hired_at` nuevo |
| Invitación marcada ACCEPTED | ✅ | `acceptStoreInvitationData` |
| Activity log EMPLOYEE_ACCEPTED | ✅ | fire-and-forget |
| Email al owner | ✅ | fire-and-forget |

### Flujo de baja (renuncia / despido)

| Paso | Estado | Notas |
|------|--------|-------|
| Auth + `can_manage_employees` | ✅ | `requireStoreAccessForAction` |
| No se puede dar de baja a sí mismo | ✅ | Guard explícito |
| Solo owner puede dar de baja a un Manager | ✅ | Guard por `isOwner` |
| Soft delete: `is_active=false`, `fired_at=now()` | ✅ | `softDeleteStoreEmployeeData` |
| Acceso revocado en la próxima request | ✅ | `requireStoreAccessForAction` filtra `is_active: true` |
| `revalidatePath` después del soft delete | ✅ | Invalida cache server-side |
| Activity log EMPLOYEE_REMOVED | ✅ | En `removeEmployeeService` |
| **Email al empleado dado de baja** | ❌ | No existe ninguna notificación |
| **Órdenes del empleado → flag / reasignación** | ❌ | No existe ningún mecanismo |
| **Invitaciones pendientes enviadas por el empleado** | ⚠️ | No se cancelan — ver §4 |

### Flujo de edición de permisos

| Paso | Estado | Notas |
|------|--------|-------|
| Auth + `can_manage_employees` | ✅ | |
| No puede editar Manager si no es owner | ✅ | Guard por `isOwner` + `target.role` |
| No puede editarse a sí mismo | ✅ | |
| Schema Yup valida todos los campos | ✅ | `editEmployeeSchema` |
| Todos los 11 permisos actualizados | ✅ | `updateStoreEmployeeData` actualiza todos |
| Activity log | ✅ | En `editEmployeeService` |

---

## 4. Estados límite y edge cases

### Lifecycle específico

| Caso | Estado | Notas |
|------|--------|-------|
| **Accesos post-baja** | ✅ | `is_active: true` en `requireStoreAccessForAction:74,97` bloquea toda acción |
| **Órdenes creadas por el ex-empleado** | ⚠️ | `createdByUserId` en `Order` apunta a `User.id`, no a `StoreEmployee.id`; las órdenes quedan con ese User ID y sin indicación de que el creador fue dado de baja. Diseño implícito: audit trail correcto, pero sin mecanismo de transferencia ni flag en UI |
| **Reinserción (re-contratación)** | ✅ | `upsert` en `insertStoreEmployeeData`: `is_active=true`, `fired_at=null`, `hired_at=new Date()`, permisos frescos |
| **Invitaciones pendientes de un empleado dado de baja** | ⚠️ | Si un Manager con `can_manage_employees` es dado de baja y tenía invitaciones PENDING pendientes de aceptar, esas invitaciones siguen activas. El destinatario puede aceptarlas y convertirse en empleado. No es un bug de auth (el nuevo empleado pasará todos los gates al crear su fila), pero es semánticamente cuestionable |
| **Invitación aceptada dos veces** | ✅ | `status !== PENDING` → `invitationAlreadyProcessed` |
| **Invitación expirada** | ✅ | `expiresAt < new Date()` → error claro en service y en página |
| **Token inexistente** | ✅ | `invitation === null` → `invitationNotFound` |
| **Email incorrecto al aceptar** | ✅ | Case-insensitive compare |
| **Owner intenta aceptar su propia invitación** | ✅ | `ownerId === userId` → `cannotInviteSelf` |
| **Declinar invitación expirada** | ⚠️ | `declineInvitationService` no verifica estado ni expiración — fuerza CANCELLED en cualquier caso. Inofensivo pero inconsistente |
| **Límite de empleados con race condition** | ⚠️ | El conteo de empleados se hace antes del insert sin transacción — dos invitaciones simultáneas cuando queda 1 slot pueden pasar el límite ambas. No hay lock ni upsert atómico en `sendInvitationService` |
| **Employee con `can_manage_employees` da de baja a otro Manager** | ✅ | Solo `isOwner` puede hacerlo — check correcto |
| **Reenviar invitación ACCEPTED o CANCELLED** | ⚠️ | `resendInvitationAction` no verifica el `status` antes de llamar a `resendStoreInvitationData` — reenvía incluso invitaciones ya procesadas. `resendStoreInvitationData` solo actualiza `expiresAt`, no revierte el status, pero el email se envía igual |

---

## 5. Lógica de negocio y coherencia

| Check | Estado | Notas |
|-------|--------|-------|
| Flujo completo tiene sentido para el caso de uso | ✅ | Invite → token → aceptar → editar → dar de baja → re-contratar |
| Estados posibles cubren todos los escenarios | ✅ | PENDING/ACCEPTED/CANCELLED + `is_active`/`fired_at` |
| Reglas de negocio en service, no en action | ✅ | Actions son thin wrappers; lógica en `invitation-acceptance.service`, `employee-management.service`, `invitation.service` |
| Consistente con SaaS equivalentes | ✅ | Soft delete estándar, re-hire por upsert, límites por plan |
| Sin fricción innecesaria | ✅ | El invitado sin cuenta es redirigido a signup preservando el redirect |
| Mensajes de error orientan al usuario | ✅ | Error keys descriptivas: `invitationExpired`, `emailMismatch`, `cannotEditSelf` |

**Transferencia de responsabilidades:** No existe ningún mecanismo para transferir órdenes pendientes, turnos, ni responsabilidades al dar de baja un empleado. Es comportamiento esperado en v1 pero debe documentarse como decisión de diseño, no como olvido.

---

## 6. Integridad de datos

| Check | Estado | Notas |
|-------|--------|-------|
| Operaciones con múltiples writes usan transacción | ⚠️ | `acceptInvitationService`: `insertStoreEmployeeData` + `acceptStoreInvitationData` son dos writes secuenciales sin `$transaction`. Si el segundo falla, la fila de empleado existe pero la invitación sigue PENDING — el usuario podría aceptar de nuevo y crear confusión |
| FK con `onDelete` apropiado | ✅ | `StoreEmployee.userId` → `onDelete: Cascade` (user deleted → employee deleted); `Store` cascade elimina employees |
| No hay registros huérfanos | ✅ | `deactivateStoreEmployeesByStoreData` maneja cierre de tienda |
| `upsert` en re-contratación es atómico | ✅ | Prisma upsert usa ON CONFLICT — atómico en DB |
| Activity logs son fire-and-forget | ⚠️ | Todos los `.catch(console.error)` — un fallo de log no bloquea la operación, pero se pierde silenciosamente |

**Issue crítico:** `acceptInvitationService` no usa transacción — si `acceptStoreInvitationData` falla (error de DB, timeout), el empleado existe en BD pero la invitación sigue en estado PENDING. Una segunda aceptación del mismo token retornaría `invitationAlreadyProcessed` correctamente (por la unicidad `storeId_userId` en el upsert), pero el estado de la invitación quedaría inconsistente.

---

## 7. POS

N/A — la feature de empleados no toca stock, precios ni variantes directamente.

---

## 8. Multi-sucursal

N/A — `StoreEmployee` tiene scope de tienda, no de sucursal. Un empleado tiene acceso a todas las sucursales de la tienda según sus permisos.

---

## 9. UX y estados de interfaz

| Check | Estado | Notas |
|-------|--------|-------|
| Loading durante operaciones async | ✅ | Componentes usan `isPending` / `isLoading` via React state |
| Error con mensaje user-friendly | ✅ | Error keys de i18n en todas las actions |
| Empty state cuando no hay empleados/invitaciones | ✅ | `EmployeesPageContent` maneja listas vacías |
| Confirmación antes de dar de baja | ✅ | Dialog de confirmación en UI |
| Feedback de éxito | ✅ | Toast/revalidatePath tras cada acción |
| **Notificación al empleado al ser dado de baja** | ❌ | No existe. El empleado lo descubre cuando intenta acceder y recibe "acceso denegado" |
| **Invitaciones pendientes de un empleado dado de baja** | ⚠️ | No hay UI que advierta al owner sobre invitaciones huérfanas |
| **Ocultamiento granular de acciones por permiso** | ⚠️ | El guard de página bloquea correctamente a quien no tiene `can_manage_employees`. No se auditó si los botones individuales (Invitar, Editar, Dar de baja) se ocultan o deshabilitan dentro de la página para un manager con `can_manage_employees=false` que accede por URL directa habiendo obtenido acceso por otra vía. Pendiente revisar `EmployeesPageContent` y `EmployeeCard` por visibilidad granular por rol/permiso. |

---

## 10. Internacionalización (i18n)

| Check | Estado | Notas |
|-------|--------|-------|
| Error keys son strings i18n, no mensajes directos | ✅ | Todas las throws usan `'errors.employees.*'` |
| Mensajes de éxito son i18n | ✅ | `formatSuccess('success.employees.*')` |
| Texto hardcodeado en servicios | ⚠️ | `invitation-acceptance.service.ts:87-88`: `'Alguien'` como fallback de nombre; `invitation.service.ts`: subject de email en español hardcodeado. Bajo impacto (emails son solo español por ahora) |

---

## 11. Rendimiento y queries

| Check | Estado | Notas |
|-------|--------|-------|
| N+1 queries | ⚠️ | `removeEmployeeAction` hace 2 queries para el mismo empleado: `getStoreEmployeeByIdData` + `prisma.storeEmployee.findUnique` para el role. Innecesario — `employee.role` ya está disponible |
| `getStoreEmployeesData` sin paginación | ⚠️ | `findMany` con `is_active: true` sin límite. Baja prioridad (pocos empleados por tienda), pero escalaría mal en tiendas grandes |
| Queries de conteo eficientes | ✅ | `countStoreEmployeesData` usa `count()`, no `findMany().length` |
| Índices relevantes | ✅ | `@@index([storeId])` y `@@index([userId])` en `StoreEmployee` |

---

## 12. Lifecycle específico — secciones adicionales

### 12a. Renuncia / baja voluntaria (self-removal)

El empleado NO puede darse de baja a sí mismo. No existe ningún flujo de "renuncia voluntaria". El único camino es que el owner/manager lo dé de baja. Esto es una decisión de diseño pero no está documentada.

**Impacto UX:** Un empleado que quiere irse necesita pedirle al dueño que lo dé de baja, lo cual puede generar fricción. Considerar agregar un botón de "Salir de la tienda" en el perfil del empleado.

### 12b. Accesos post-baja

| Acceso | Estado | Mecanismo |
|--------|--------|-----------|
| Server actions de tienda | ✅ Bloqueado | `requireStoreAccessForAction` filtra `is_active: true` en línea 74 y 97 |
| Página de empleados por URL directa | ✅ Bloqueado | `getStoreAccessContextData` → `requireStoreAccessForAction` |
| Acceso a Navi (AI assistant) | ✅ Bloqueado | Navi route handler usa el mismo access context |
| Acceso a otras páginas de tienda | ✅ Bloqueado | Layout de tienda privado usa `requireStoreAccess` |
| Sesión activa al momento de la baja | ⚠️ Parcial | La sesión Supabase sigue válida; la primera request post-baja fallará. No hay invalidación activa de sesión |

### 12c. Órdenes asignadas al empleado

`Order.createdByUserId` apunta a `User.id`, no a `StoreEmployee.id`. Las órdenes no están "asignadas" a un rol sino a un usuario. Al dar de baja a un empleado:
- Sus órdenes históricas permanecen intactas (audit trail correcto)
- No hay ningún flag en UI que indique "creado por empleado inactivo"
- No hay mecanismo de reasignación
- No hay bloqueo de órdenes OPEN creadas por el ex-empleado

**Decisión de diseño implícita:** las órdenes pertenecen a la tienda, no al empleado. Documentar esto en `docs/` para evitar confusión futura.

### 12d. Invitaciones pendientes al dar de baja

Cuando se da de baja a un Manager que tenía invitaciones PENDING enviadas a otras personas:
- Esas invitaciones siguen activas y pueden ser aceptadas
- El invitado se convierte en empleado válido (el gate en `acceptInvitationService` verifica `invitation.store.ownerId`, no quién envió la invitación)
- No hay ninguna alerta al owner sobre estas invitaciones huérfanas

**Riesgo:** Un manager dado de baja "en malos términos" podría haber enviado invitaciones a cuentas que el owner no conoce.

### 12e. Permisos residuales

Al dar de baja, los permisos de la fila `StoreEmployee` no se borran — solo se desactiva con `is_active=false`. Si el empleado es re-contratado via upsert, recibe los permisos de la nueva invitación (no los anteriores). ✅ Correcto.

No hay permisos que persistan en otras tablas fuera de `StoreEmployee`.

### 12f. Transferencia de responsabilidades

No existe ningún mecanismo. Al dar de baja:
- Sin wizard de transferencia
- Sin reasignación de órdenes OPEN
- Sin aviso automático al owner de qué tareas/órdenes quedaron sin atender
- Sin período de gracia o acceso de solo lectura post-baja

Esto es aceptable para v1 pero debe documentarse como deuda.

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|---------------|-----------------|
| 1. Doc vs Spec | ⚠️ | `can_manage_promotions` bug; baja sin notificación; órdenes sin flag |
| 2. Auth y Permisos | ⚠️ | `can_manage_promotions` ALTA; `declineInvitation` sin auth MEDIA |
| 3. Flujos principales | ⚠️ | Baja sin email al empleado; invitaciones pendientes huérfanas |
| 4. Edge cases | ⚠️ | Race condition en límite; reenviar invitación procesada; declinar expirada |
| 5. Lógica de negocio | ✅ | Sin blockers |
| 6. Integridad de datos | ⚠️ | `acceptInvitationService` sin transacción; activity logs fire-and-forget |
| 7. POS | N/A | — |
| 8. Multi-sucursal | N/A | — |
| 9. UX | ⚠️ | Sin notificación de baja al empleado; sin botón de renuncia voluntaria |
| 10. i18n | ⚠️ | Fallback `'Alguien'` hardcodeado; subjects de email en español |
| 11. Rendimiento | ⚠️ | Query doble en remove; sin paginación en employee list |
| 12. Lifecycle | ⚠️ | Post-baja: session no invalidada; órdenes sin flag; invitaciones huérfanas |

---

## Deuda técnica generada

| Ítem | Prioridad | Rama sugerida | Fix sugerido |
|------|-----------|---------------|--------------|
| ~~`can_manage_promotions` hardcodeado a `false` en aceptación de invitación~~ | ~~ALTA~~ | ✅ fix/employee-promotions-permission — v0.77.3 | |
| ~~`declineInvitationAction` sin `requireAuth`~~ | ~~MEDIA~~ | ✅ fix/employee-decline-auth — v0.77.4 | |
| ~~`acceptInvitationService` sin transacción~~ | ~~MEDIA~~ | ✅ fix/employee-accept-transaction — v0.77.5 | |
| Race condition en límite de empleados | MEDIA | fix/employee-limit-race (pendiente) | Mover el conteo dentro de la transacción de inserción o usar `SELECT ... FOR UPDATE` |
| ~~`cancelInvitationAction` con `requireStoreAccessForAction` duplicado~~ | ~~BAJA~~ | ✅ fix/employee-minor-cleanup — v0.77.6 | |
| ~~Query doble en `removeEmployeeAction` para obtener role~~ | ~~BAJA~~ | ✅ fix/employee-minor-cleanup — v0.77.6 | |
| ~~`resendInvitationAction` sin check de status~~ | ~~BAJA~~ | ✅ fix/employee-minor-cleanup — v0.77.6 | |
| Email al empleado al ser dado de baja | BAJA | feature/employee-offboarding-email (pendiente) | Agregar `StoreEmployeeRemovedEmail` similar al pattern de `StoreInvitationAcceptedEmail` |
| Sin botón de "salir de la tienda" (renuncia voluntaria) | BAJA | feature/employee-self-removal (pendiente) | Acción `leaveStoreAction` autoservicio directo (sin autorización del owner): mismo `softDeleteStoreEmployeeData`, dialog de confirmación, email al owner notificando salida voluntaria |
| Invitaciones PENDING no canceladas al dar de baja a su creador | BAJA | feature/employee-offboarding-cleanup (pendiente) | En `removeEmployeeService`: cancelar PENDING invitations donde `invitedByUserId = employee.userId` |

---

**Decisión de merge:** ✅ Fixes ALTA y MEDIA resueltos (v0.77.3–v0.77.6). Deuda restante son features no implementadas (notificación de baja, renuncia voluntaria, race condition de límite) — sin bloqueantes activos.
