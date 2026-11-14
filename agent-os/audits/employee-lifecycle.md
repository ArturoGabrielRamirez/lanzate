# Audit: Employee Lifecycle

Documento vivo. Generado en rama `audit/employee-lifecycle`.

---

## Encabezado

| Campo | Valor |
|-------|-------|
| Feature | Employee Lifecycle (ciclo de vida completo: invitación → baja) + MercadoPago/Branch payment permissions |
| Rama | audit/employee-lifecycle |
| Versión | v0.87.0 |
| Fecha de audit | 2026-10-13 |
| Auditado por | Claude Sonnet 4.6 |
| Reviewer | — |

### Actores del sistema

| Actor | Acceso esperado |
|-------|----------------|
| Owner | Puede invitar, editar, dar de baja a cualquier empleado (incluso managers). Único con acceso a configuración MP y MP account dashboard. |
| Manager | Puede invitar, editar y dar de baja employees (no managers, no a sí mismo). Sin acceso a MP. Puede gestionar sucursales y sus métodos de pago. |
| Employee con `can_manage_employees` | Igual que Manager a efectos prácticos |
| Employee con `can_manage_branches` | Puede crear, editar y eliminar sucursales y sus métodos de pago |
| Employee con `can_manage_store` | Puede acceder a `/settings/payments` — sección MP invisible (sin mensaje) |
| Employee sin permisos relevantes | No puede acceder a páginas de empleados ni settings |
| Invitado (token válido, email correcto) | Puede aceptar o declinar su invitación |
| Anónimo | Solo puede ver la página pública `/invite/[token]` con validaciones server-side |

### Entidades principales

- `StoreEmployee` — fila de relación empleado↔tienda con `is_active`, `fired_at`, 11 permisos
- `StoreInvitation` — invitación con token, expiresAt, 11 permisos, status PENDING/ACCEPTED/CANCELLED
- `User` — referenciado desde StoreEmployee y StoreInvitation
- `Order` — `createdByUserId` apunta a User (no a StoreEmployee); sin FK directa al rol
- `BranchPaymentMethod` — métodos de pago por sucursal

---

## 0. Resumen ejecutivo

El ciclo de vida de empleados está correctamente implementado en sus flujos principales. El acceso post-baja se revoca de forma inmediata y robusta. Los permisos MercadoPago están correctamente owner-only en todas las actions sensibles (connect, disconnect, account summary, connection status). Se detectaron **2 issues ALTA** nuevos en esta ronda: (1) `getAllBranchPaymentMethodsAction` es owner-only pero se llama desde un dialog accesible a empleados con `can_manage_branches` — un submit vacío elimina todos los métodos de pago de la sucursal; (2) invitaciones PENDING no se cancelan al dar de baja al manager que las envió. Hay 3 ítems MEDIA y varios de deuda baja documentados.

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
| Notificación al owner cuando alguien acepta | ✅ | `StoreInvitationAcceptedEmail` + AccountNotification |
| Protección owner-pending-deletion | ✅ | En invite, accept, resend |
| Permisos copiados de invitación a empleado al aceptar | ✅ | Corregido en fix/employee-promotions-permission v0.77.3 — todos los 11 permisos copiados incluyendo `can_manage_promotions` |
| Notificación al empleado al ser dado de baja | ✅ | Resuelto en `feature/employee-lifecycle-polish` v0.91.0 |
| Reasignación / flag de órdenes al dar de baja | ❌ | No existe — por diseño implícito, pero sin documentar |
| Transferencia de responsabilidades al dar de baja | ❌ | No existe ningún mecanismo |
| Empleados no pueden conectar/desconectar MP | ✅ | Todas las actions MP sensibles usan `getOwnedStoreByIdData` |
| Empleados no ven el MP account dashboard | ✅ | `if (!accessContext.isOwner) notFound()` en page |
| Empleados con `can_manage_branches` pueden gestionar métodos de pago | ✅ | Resuelto en `fix/branch-payment-methods-gate` v0.88.0 |

---

## 2. Auth y Permisos

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las server actions tienen `requireAuth` | ✅ | Todas incluidas `declineInvitationAction` (corregida en v0.77.4) |
| Todas las actions con scope de tienda tienen `requireStoreAccessForAction` | ✅ | invite, edit, remove, cancel, resend — todas con gate |
| Las pages/layouts tienen `requireStoreAccess` o equivalente | ✅ | Employees page, branch pages, MP account page — todas correctas |
| Los permisos granulares están correctamente aplicados | ✅ | Todos los 11 permisos copiados al aceptar; guards en edit/remove |
| Un employee sin el permiso correcto no puede acceder directamente por URL | ✅ | Page server-side retorna `StoreAccessDenied` o `notFound()` |
| Las actions no asumen que el frontend validó | ✅ | Validación Yup en actions |
| Tiendas con `deletedAt` o `isEnabled = false` están bloqueadas | ✅ | `requireStoreAccessForAction` verifica ambos |

### MercadoPago — Permisos owner-only

| Action | Gate | Estado |
|--------|------|--------|
| `disconnectMercadoPagoAction` | `getOwnedStoreByIdData` | ✅ owner-only |
| `initiateMercadoPagoConnectAction` | `getOwnedStoreByIdData` | ✅ owner-only |
| `getMpAccountSummaryAction` | `getOwnedStoreByIdData` | ✅ owner-only |
| `getMpConnectSectionDataAction` | `getOwnedStoreByIdData` | ✅ owner-only |
| `getMercadoPagoConnectionStatusAction` | `getOwnedStoreByIdData` | ✅ owner-only |
| `generatePosMpQrAction` | `requireStoreAccessForAction` (sin permiso) | ✅ correcto — empleados usan POS |
| `checkPosMpPaymentAction` | `requireStoreAccessForAction` (sin permiso) | ✅ correcto — empleados usan POS |
| `/settings/payments/mp-account` (page) | `if (!accessContext.isOwner) notFound()` | ✅ owner-only |
| `/settings/payments` (page) | `can_manage_store` o owner | ⚠️ ver §13 |

### Branch Payment Methods — Inconsistencia read/write

| Action | Gate | Estado |
|--------|------|--------|
| `updateBranchPaymentMethodsAction` | `can_manage_branches` | ✅ correcto |
| `getBranchPaymentMethodsAction` | `getOwnedStoreByIdData` | ❌ owner-only (inconsistente con write) |
| `getAllBranchPaymentMethodsAction` | `getOwnedStoreByIdData` | ❌ **CRÍTICO** — dialog del empleado carga vacío y destruye los métodos |
| `getMainBranchPaymentMethodsAction` | `getOwnedStoreByIdData` | ❌ owner-only (inconsistente) |

### Jerarquía de roles

| Check | Estado | Notas |
|-------|--------|-------|
| Un employee no puede modificar a un Manager | ✅ | Guard en edit y remove |
| Un employee no puede modificarse a sí mismo | ✅ | Guard explícito |
| Owner nunca puede ser bloqueado por sus propias reglas | ✅ | `isOwner` bypasea restricciones |
| Un employee no puede cancelar invitaciones del owner | ⚠️ | `cancelInvitationAction` solo verifica `can_manage_employees`, no verifica `invitedByUserId`. Ver §4. |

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
| Todos los 11 permisos copiados de invitación | ✅ | Corregido en v0.77.3 |
| Re-contratación (upsert) | ✅ | Activa fila existente con nuevos permisos y `hired_at` nuevo. *(2026-11-12, rama `feature/cash-employee-lifecycle`, en revisión: el upsert ya solo corre para una fila inactiva o inexistente. Un empleado **activo** que acepta otra invitación de la misma tienda recibe `errors.employees.alreadyMember`, conserva sus permisos y esa invitación pasa a `CANCELLED`. Vale para todas las tiendas. Ver [cajas, spec §4.12 y T27](../specs/2026-11-10-cajas/spec.md).)* |
| Activity log EMPLOYEE_ACCEPTED | ✅ | fire-and-forget |
| Email + AccountNotification al owner | ✅ | fire-and-forget |
| AccountNotification al empleado que acepta | ✅ | `ADDED_TO_STORE` |

### Flujo de baja (renuncia / despido)

| Paso | Estado | Notas |
|------|--------|-------|
| Auth + `can_manage_employees` | ✅ | `requireStoreAccessForAction` |
| No se puede dar de baja a sí mismo | ✅ | Guard explícito |
| Solo owner puede dar de baja a un Manager | ✅ | Guard por `isOwner` |
| Soft delete: `is_active=false`, `fired_at=now()` | ✅ | `softDeleteStoreEmployeeData`. *(2026-11-12, rama `feature/cash-employee-lifecycle`, en revisión: quitar y renunciar corren en una transacción que bloquea la tienda y la fila del empleado y, si la persona tiene un turno de caja abierto, lo cierra sin conteo antes de desactivarla. Ver [cajas, spec §4.12](../specs/2026-11-10-cajas/spec.md).)* |
| Acceso revocado en la próxima request | ✅ | Filtra `is_active: true` |
| `revalidatePath` después del soft delete | ✅ | Invalida cache server-side |
| Activity log EMPLOYEE_REMOVED | ✅ | En `removeEmployeeService` |
| **Email al empleado dado de baja** | ✅ | Resuelto en `feature/employee-lifecycle-polish` v0.91.0 |
| **Órdenes del empleado → flag / reasignación** | ❌ | No existe ningún mecanismo |
| **Invitaciones PENDING enviadas por el empleado dado de baja** | ❌ | No se cancelan — ver §4 |

### Flujo de edición de permisos

| Paso | Estado | Notas |
|------|--------|-------|
| Auth + `can_manage_employees` | ✅ | |
| No puede editar Manager si no es owner | ✅ | |
| No puede editarse a sí mismo | ✅ | |
| Schema Yup valida todos los campos | ✅ | `editEmployeeSchema` |
| Todos los 11 permisos actualizados | ✅ | `updateStoreEmployeeData`. *(2026-11-12, rama `feature/cash-employee-lifecycle`, en revisión: la edición corre en una transacción con la fila del empleado bloqueada; el "antes" del historial se lee bajo ese bloqueo y sacar "Operar caja" cierra sin conteo el turno abierto de la persona. Ver [cajas, spec §4.12, S8](../specs/2026-11-10-cajas/spec.md).)* |
| Activity log | ✅ | En `editEmployeeService` |

### Flujo de edición de métodos de pago de sucursal (empleado con `can_manage_branches`)

| Paso | Estado | Notas |
|------|--------|-------|
| Página de detalle de sucursal accesible | ✅ | `requireStoreAccess(..., 'can_manage_branches')` |
| Lista de métodos actuales visible | ✅ | RSC llama `getBranchPaymentMethodsData()` directamente |
| Dialog "Configurar" → carga opciones disponibles | ❌ | `getAllBranchPaymentMethodsAction` falla → dialog carga vacío |
| Submit del dialog vacío | ❌ | `updateBranchPaymentMethodsAction` sucede (bien gateado) con array vacío → **borra todos los métodos** |

---

## 4. Estados límite y edge cases

| Caso | Estado | Notas |
|------|--------|-------|
| **Accesos post-baja** | ✅ | `is_active: true` en `requireStoreAccessForAction` bloquea toda acción |
| **Órdenes creadas por el ex-empleado** | ⚠️ | `createdByUserId` apunta a `User.id`; órdenes quedan sin flag de "creado por inactivo" — diseño implícito, sin mecanismo de transferencia |
| **Reinserción (re-contratación)** | ✅ | `upsert` con `is_active=true`, `fired_at=null`, permisos frescos |
| **Invitaciones PENDING del empleado dado de baja** | ❌ | `removeEmployeeService` solo hace soft-delete, sin cancelar PENDING invitations donde `invitedByUserId = employee.userId`. El nuevo empleado puede aceptar una invitación enviada por un manager ya dado de baja. |
| **`cancelInvitationAction` sin check de ownership de la invitación** | ✅ | Resuelto en `fix/employee-offboarding-cleanup` v0.89.0 — check `invitedByUserId !== dbUser.id` para non-owners |
| **Invitación aceptada dos veces** | ✅ | `status !== PENDING` → `invitationAlreadyProcessed` |
| **Invitación expirada** | ✅ | `expiresAt < new Date()` → error claro |
| **Token inexistente** | ✅ | `invitation === null` → `invitationNotFound` |
| **Email incorrecto al aceptar** | ✅ | Case-insensitive compare |
| **Owner intenta aceptar su propia invitación** | ✅ | `ownerId === userId` → `cannotInviteSelf` |
| **Declinar invitación expirada o cancelada** | ⚠️ | `declineInvitationService` no verifica status ni expiración — fuerza CANCELLED en cualquier caso. Inofensivo pero inconsistente. |
| **Límite de empleados con race condition** | ⚠️ | Conteo antes del insert sin transacción ni lock — dos invitaciones simultáneas cuando queda 1 slot pueden pasar el límite |
| **Dialog de métodos de pago en sucursal (no-owner)** | ✅ | Resuelto en `fix/branch-payment-methods-gate` v0.88.0 |
| **Sesión activa al momento de la baja** | ⚠️ | Sesión Supabase sigue válida; primera request post-baja falla. Sin invalidación activa |

---

## 5. Lógica de negocio y coherencia

| Check | Estado | Notas |
|-------|--------|-------|
| Flujo completo tiene sentido para el caso de uso | ✅ | Invite → token → aceptar → editar → dar de baja → re-contratar |
| Estados posibles cubren todos los escenarios | ✅ | PENDING/ACCEPTED/CANCELLED + `is_active`/`fired_at` |
| Reglas de negocio en service, no en action | ✅ | Actions son thin wrappers; lógica en services |
| Consistente con SaaS equivalentes | ✅ | Soft delete estándar, re-hire por upsert, límites por plan |
| Sin fricción innecesaria | ✅ | Invitado sin cuenta redirigido a signup con redirect preservado |
| Mensajes de error orientan al usuario | ✅ | Error keys descriptivas |

**Inconsistencias detectadas:**
- Las 3 actions de lectura de branch payment methods son owner-only pero la write es `can_manage_branches` — asimetría que rompe el flujo de edición para empleados con ese permiso.
- Empleado con `can_manage_store` ve `/settings/payments` pero la sección MP desaparece sin mensaje de "solo el owner puede gestionar esto".

---

## 6. Integridad de datos

| Check | Estado | Notas |
|-------|--------|-------|
| Operaciones con múltiples writes usan transacción | ✅ | `acceptInvitationService` — corregido en v0.77.5 |
| FK con `onDelete` apropiado | ✅ | `StoreEmployee.userId` → `onDelete: Cascade`; `Store` cascade elimina employees |
| No hay registros huérfanos | ✅ | `deactivateStoreEmployeesByStoreData` maneja cierre de tienda |
| `upsert` en re-contratación es atómico | ✅ | Prisma upsert usa ON CONFLICT |
| Activity logs son fire-and-forget | ⚠️ | Todos los `.catch(console.error)` — fallo de log silencioso |
| **Baja de empleado sin cancelar sus invitaciones PENDING** | ✅ | Resuelto en `fix/employee-offboarding-cleanup` v0.89.0 |

---

## 7. POS

N/A — la feature de empleados no toca stock, precios ni variantes.

---

## 8. Multi-sucursal

N/A — `StoreEmployee` tiene scope de tienda, no de sucursal. Un empleado tiene acceso a todas las sucursales de la tienda según sus permisos.

---

## 9. UX y estados de interfaz

| Check | Estado | Notas |
|-------|--------|-------|
| Loading durante operaciones async | ✅ | `isPending` / `isLoading` via React state |
| Error con mensaje user-friendly | ✅ | Error keys de i18n en todas las actions |
| Empty state cuando no hay empleados/invitaciones | ✅ | Manejado en `EmployeesPageContent` |
| Confirmación antes de dar de baja | ✅ | Dialog de confirmación en UI |
| Feedback de éxito | ✅ | Toast/revalidatePath tras cada acción |
| **Notificación al empleado al ser dado de baja** | ✅ | Resuelto en `feature/employee-lifecycle-polish` v0.91.0 |
| **Dialog de métodos de pago vacío (empleado)** | ✅ | Resuelto en `fix/branch-payment-methods-gate` v0.88.0 |
| **Sección MP invisible en `/settings/payments` para `can_manage_store`** | ⚠️ | La sección desaparece sin explicación. Debería mostrar "Solo el propietario puede gestionar MercadoPago" |
| **Invitaciones huérfanas post-baja** | ⚠️ | No hay UI que advierta al owner sobre invitaciones enviadas por un manager dado de baja |

---

## 10. Internacionalización (i18n)

| Check | Estado | Notas |
|-------|--------|-------|
| Error keys son strings i18n | ✅ | Todas las throws usan `'errors.employees.*'` |
| Mensajes de éxito son i18n | ✅ | `formatSuccess('success.employees.*')` |
| Texto hardcodeado menor | ⚠️ | `'Alguien'` como fallback de nombre en `invitation-acceptance.service.ts` y `invitation.service.ts`; subject de email en español hardcodeado. Bajo impacto. |

---

## 11. Rendimiento y queries

| Check | Estado | Notas |
|-------|--------|-------|
| N+1 queries | ✅ | Corregido en v0.77.6 — `removeEmployeeAction` ya no hace doble query para `role` |
| `getStoreEmployeesData` sin paginación | ⚠️ | `findMany` con `is_active: true` sin límite. Baja prioridad. |
| Queries de conteo eficientes | ✅ | `countStoreEmployeesData` usa `count()` |
| Índices relevantes | ✅ | `@@index([storeId])` y `@@index([userId])` en `StoreEmployee` |

---

## 12. Lifecycle — secciones adicionales

### 12a. Renuncia voluntaria (self-removal)

El empleado NO puede darse de baja a sí mismo. Sin botón de "salir de la tienda". Decisión de diseño no documentada. Ítem diferido.

### 12b. Accesos post-baja

| Acceso | Estado | Mecanismo |
|--------|--------|-----------|
| Server actions de tienda | ✅ Bloqueado | `requireStoreAccessForAction` filtra `is_active: true` |
| Páginas por URL directa | ✅ Bloqueado | `getStoreAccessContextData` → `requireStoreAccess` |
| Navi (AI assistant) | ✅ Bloqueado | Mismo access context |
| Sesión activa al momento de la baja | ⚠️ Parcial | Sesión Supabase sigue válida; primera request post-baja falla. Sin invalidación activa. |

### 12c. Órdenes asignadas al empleado

`Order.createdByUserId` → `User.id`. Órdenes históricas intactas (audit trail correcto). Sin flag "creado por empleado inactivo". Sin mecanismo de reasignación. Diseño implícito para v1.

### 12d. Invitaciones pendientes al dar de baja

**`removeEmployeeService`** solo llama `softDeleteStoreEmployeeData(employeeId)`. No cancela invitaciones PENDING donde `invitedByUserId = employee.userId`. Un manager dado de baja "en malos términos" podría haber enviado invitaciones que el owner desconoce — esas siguen activas y aceptables.

Fix: en `removeEmployeeService`, después del soft-delete:
```ts
await prisma.storeInvitation.updateMany({
  where: { invitedByUserId: employeeUserId, status: 'PENDING' },
  data: { status: 'CANCELLED' },
});
```

### 12e. Permisos residuales

Los permisos de `StoreEmployee` no se borran al dar de baja — solo `is_active=false`. Si se re-contrata, recibe permisos de la nueva invitación. ✅ Correcto.

---

## 13. MercadoPago + Empleados

### 13a. Actions owner-only — todos correctos

| Action | Gate | Estado |
|--------|------|--------|
| `disconnectMercadoPagoAction` | `getOwnedStoreByIdData` | ✅ |
| `initiateMercadoPagoConnectAction` | `getOwnedStoreByIdData` | ✅ |
| `getMpAccountSummaryAction` | `getOwnedStoreByIdData` | ✅ |
| `getMpConnectSectionDataAction` | `getOwnedStoreByIdData` | ✅ |
| `getMercadoPagoConnectionStatusAction` | `getOwnedStoreByIdData` | ✅ |
| `/settings/payments/mp-account` (page) | `if (!accessContext.isOwner) notFound()` | ✅ |

### 13b. POS — correctamente accesible a empleados

`generatePosMpQrAction` y `checkPosMpPaymentAction` usan `requireStoreAccessForAction` sin permiso específico — correcto: cualquier empleado activo puede cobrar en el POS.

### 13c. `/settings/payments` para empleados con `can_manage_store`

La página es accesible a empleados con `can_manage_store`. Renderiza `PaymentsMercadoPagoConnectSection`, que llama `getMpConnectSectionDataAction` → owner-only → retorna `null` → componente retorna `null`. La sección MP desaparece sin mensaje.

**Impacto:** UX confusa — empleado con `can_manage_store` ve la página de pagos incompleta sin saber por qué.

**Fix sugerido:** Pasar `isOwner` al componente como prop y mostrar un card informativo "Solo el propietario puede gestionar la conexión de MercadoPago" en lugar de `null`.

---

## 14. Branch Payment Methods + Empleados

### 14a. Bug crítico: borrado accidental de métodos de pago

**Archivo:** `features/stores/actions/get-all-branch-payment-methods.action.ts` + `features/stores/components/edit-branch-payment-methods-dialog.tsx`

Flujo bugueado para empleado con `can_manage_branches`:
1. Accede a `/stores/[subdomain]/operations/branches/[branchId]` ✅ (page gateada con `can_manage_branches`)
2. Ve los métodos actuales en `BranchPaymentMethodsSection` ✅ (RSC llama `getBranchPaymentMethodsData()` directo)
3. Hace clic en "Configurar" → `EditBranchPaymentMethodsDialog` se abre
4. Dialog llama `getAllBranchPaymentMethodsAction(branchId, storeId)` → falla silenciosamente (no es owner) → carga `methods = []`
5. Empleado ve el dialog vacío, no sabe que hubo error
6. Hace clic en "Guardar" → llama `updateBranchPaymentMethodsAction({ methods: [] })` → **SUCEDE** (correctamente gateada con `can_manage_branches`) → **borra todos los métodos de pago de la sucursal**

**Severidad: ALTA** — pérdida de datos no reversible sin acceso del owner; el empleado no recibe ninguna advertencia.

**Fix:** cambiar `getAllBranchPaymentMethodsAction` (y `getBranchPaymentMethodsAction`, `getMainBranchPaymentMethodsAction`) de `getOwnedStoreByIdData` a `requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_branches')`.

### 14b. Inconsistencia read/write en payment method actions

| Action | Gate actual | Gate correcto |
|--------|-------------|---------------|
| `updateBranchPaymentMethodsAction` | `can_manage_branches` ✅ | — |
| `getBranchPaymentMethodsAction` | owner-only ❌ | `can_manage_branches` |
| `getAllBranchPaymentMethodsAction` | owner-only ❌ | `can_manage_branches` |
| `getMainBranchPaymentMethodsAction` | owner-only ❌ | `can_manage_branches` o `can_manage_store` |

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|---------------|-----------------|
| 1. Doc vs Spec | ✅ | Baja con notificación ✅ v0.91.0; invitaciones huérfanas ✅ v0.89.0; branch payments ✅ v0.88.0 |
| 2. Auth y Permisos | ✅ | Branch payment methods ✅ v0.88.0; invitaciones PENDING ✅ v0.89.0; cancelInvitation ownership ✅ v0.89.0 |
| 3. Flujos principales | ✅ | Dialog branch payments ✅ v0.88.0; email baja ✅ v0.91.0; invitaciones huérfanas ✅ v0.89.0 |
| 4. Edge cases | ✅ | Race condition ✅ v0.90.0; cancelInvitation ownership ✅ v0.89.0; declinar expirada (inofensivo) |
| 5. Lógica de negocio | ✅ | Asimetría branch payments ✅ v0.88.0; MP invisible ✅ v0.88.0 |
| 6. Integridad de datos | ✅ | Invitaciones PENDING canceladas al dar de baja ✅ v0.89.0 |
| 7. POS | N/A | — |
| 8. Multi-sucursal | N/A | — |
| 9. UX | ⚠️ | Dialog vacío sin error; MP invisible sin mensaje; sin notificación de baja |
| 10. i18n | ⚠️ | Fallback `'Alguien'` hardcodeado; subjects de email en español |
| 11. Rendimiento | ⚠️ | Sin paginación en employee list |
| 12. Lifecycle | ⚠️ | Sesión no invalidada; invitaciones huérfanas |
| 13. MP + empleados | ⚠️ | Actions owner-only ✅; /settings/payments UX confusa |
| 14. Branch payments + empleados | ❌ | getAllBranchPaymentMethodsAction causa borrado accidental |

---

## Deuda técnica generada

| Ítem | Prioridad | Rama sugerida | Fix sugerido |
|------|-----------|---------------|--------------|
| **getAllBranchPaymentMethodsAction owner-only → borrado accidental de métodos de pago** | ✅ RESUELTO | `fix/branch-payment-methods-gate` v0.88.0 | Read actions de branch payments cambiadas a `can_manage_branches`; card MP owner-only en /settings/payments |
| **Invitaciones PENDING no canceladas al dar de baja al manager** | ✅ RESUELTO | `fix/employee-offboarding-cleanup` v0.89.0 | Cancelar invitations PENDING al dar de baja; non-owners solo pueden cancelar sus propias invitaciones |
| `cancelInvitationAction` sin check de ownership de la invitación | ✅ RESUELTO | `fix/employee-offboarding-cleanup` v0.89.0 | Check `!accessContext.isOwner && invitation.invitedByUserId !== dbUser.id` agregado |
| Sección MP invisible sin mensaje para `can_manage_store` | ✅ RESUELTO | `fix/branch-payment-methods-gate` v0.88.0 | Card MP owner-only con mensaje informativo en /settings/payments |
| Race condition en límite de empleados | ✅ RESUELTO | `fix/employee-limit-race` v0.90.0 | Advisory lock por storeId en transacción Prisma para conteo+inserción atómica |
| Email al empleado al ser dado de baja | ✅ RESUELTO | `feature/employee-lifecycle-polish` v0.91.0 | `StoreEmployeeRemovedEmail` implementado |
| Sin botón de renuncia voluntaria | ✅ RESUELTO | `feature/employee-lifecycle-polish` v0.91.0 | `leaveStoreAction` + botón "Renunciar" en fila propia + email al owner |
| Sin indicador "ex-empleado" en órdenes | ⚠️ BAJA | `feature/orders-employee-indicator` | Flag visual en order list cuando `createdByUserId` tiene `is_active=false` en `StoreEmployee` |
| Sesión Supabase no invalidada al dar de baja | ⚠️ BAJA | N/A — complejidad alta | Supabase no tiene API de invalidación de sesión por user; la primera request fallará igual |
| `'Alguien'` hardcodeado en invitation services | ⚠️ BAJA | cleanup en cualquier rama que toque emails | Reemplazar con key i18n |
| ~~`can_manage_promotions` hardcodeado a `false` en aceptación~~ | ~~ALTA~~ | ✅ v0.77.3 | |
| ~~`declineInvitationAction` sin `requireAuth`~~ | ~~MEDIA~~ | ✅ v0.77.4 | |
| ~~`acceptInvitationService` sin transacción~~ | ~~MEDIA~~ | ✅ v0.77.5 | |
| ~~`cancelInvitationAction` con doble `requireStoreAccessForAction`~~ | ~~BAJA~~ | ✅ v0.77.6 | |
| ~~Query doble en `removeEmployeeAction` para obtener role~~ | ~~BAJA~~ | ✅ v0.77.6 | |
| ~~`resendInvitationAction` sin check de status~~ | ~~BAJA~~ | ✅ v0.77.6 | |

---

**Decisión de merge:** ✅ Todos los bloqueantes resueltos — P1 (branch payments) en v0.88.0, L1 (invitaciones PENDING) en v0.89.0, race condition en v0.90.0, email/renuncia en v0.91.0.
