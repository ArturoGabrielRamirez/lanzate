# Feature Audit — social-login-guard

## Encabezado

| Campo | Valor |
|-------|-------|
| Feature | Fix: feature flags de login social (Facebook strict + Google guard) |
| Rama | fix/social-login-guard |
| Versión | v0.93.0 (pendiente bump) |
| Fecha de audit | 2026-10-13 |
| Auditado por | Claude Sonnet 4.6 |
| Reviewer | ArturoGabrielRamirez |

### Actores del sistema

| Actor | Acceso esperado |
|-------|----------------|
| Usuario anónimo | Ve los botones OAuth en la pantalla de login/signup |
| Cualquier usuario autenticado | N/A — los botones sólo aparecen pre-auth |

### Entidades principales

Ninguna. Esta feature no toca modelos Prisma — es puramente UI/frontend.

---

## 0. Resumen ejecutivo

Fix de dos bugs en los botones de autenticación social:
1. `FacebookAuthButton`: `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED = 'false'` era truthy con `!!`, habilitando el botón aunque el env var lo desactivaba. Corregido con `=== 'true'` (opt-in).
2. `GoogleAuthButton`: no tenía ningún guard; ahora usa `NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED !== 'false'` (opt-out, habilitado por defecto). Cuando está deshabilitado, ambos botones renderizan un wrapper `cursor-not-allowed` con tooltip "Próximamente". Scope mínimo: dos componentes cliente, sin server actions ni DB.

---

## 1. Doc vs Spec

No existe spec formal para este fix; los requisitos fueron acordados en conversación.

| Requisito acordado | Estado | Notas |
|--------------------|--------|-------|
| Facebook: `=== 'true'` para habilitar (opt-in) | ✅ | `FacebookAuthButton.tsx:54` |
| Google: `!== 'false'` para habilitar (opt-out, default habilitado) | ✅ | `GoogleAuthButton.tsx:51` |
| Botón deshabilitado → wrapper `cursor-not-allowed` + tooltip i18n | ✅ | Ambos componentes, pattern idéntico |
| Patrón consistente entre Facebook y Google | ✅ | Extract `button` const + conditional wrap |

**Gaps detectados:** Ninguno.

---

## 2. Auth y Permisos

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las server actions tienen `requireAuth` | N/A | No hay server actions nuevas en esta rama |
| Todas las actions con scope de tienda tienen `requireStoreAccessForAction` | N/A | — |
| Las pages/layouts tienen `requireStoreAccess` o equivalente | N/A | No hay pages nuevas |
| Los permisos granulares están correctamente aplicados | N/A | — |
| El nav filtra según permisos | N/A | — |
| Las actions no asumen que el frontend validó | N/A | — |
| Tiendas con `deletedAt` o `isEnabled = false` están bloqueadas | N/A | — |

### Jerarquía de roles
N/A — feature pre-autenticación, sin roles de tienda.

---

## 3. Flujos principales (Happy Path)

| Flujo | Estado | Notas |
|-------|--------|-------|
| Feature flag `true` → botón funcional y clickeable | ✅ | Comportamiento existente preservado |
| Feature flag `false` (o ausente para Facebook) → botón deshabilitado con tooltip | ✅ | Wrapper `cursor-not-allowed`, click no dispara acción |
| Feature flag ausente para Google → botón habilitado por defecto | ✅ | `!== 'false'` — undefined también habilita |
| Feature flag `'false'` string para Google → botón deshabilitado | ✅ | Verificado en código |

---

## 4. Estados límite y edge cases

| Caso | Estado | Notas |
|------|--------|-------|
| `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED = 'false'` → deshabilitado | ✅ | Bug original corregido |
| `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED = 'true'` → habilitado | ✅ | |
| `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED` ausente → deshabilitado | ✅ | `undefined === 'true'` es false |
| `NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED` ausente → habilitado | ✅ | `undefined !== 'false'` es true |
| `NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED = 'false'` → deshabilitado | ✅ | |
| `NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED = 'true'` → habilitado | ✅ | |
| Click en botón deshabilitado → no ejecuta OAuth | ✅ | Span wrapper no tiene onClick; Button sin handler activo |

---

## 5. Lógica de negocio y coherencia

| Check | Estado | Notas |
|-------|--------|-------|
| El flujo tiene sentido para el caso de uso | ✅ | Facebook experimental (opt-in), Google production-ready (opt-out) |
| Pattern consistente con cómo otros SaaS resuelven feature flags de OAuth | ✅ | Opt-in para beta, opt-out para GA es estándar |
| No hay fricción innecesaria | ✅ | Tooltip "Próximamente" comunica el estado claramente |
| Asimetría intencional Facebook/Google documentada | ✅ | Comentario en el JSDoc de `FacebookAuthButton` |

---

## 6. Integridad de datos

N/A — no hay writes a DB en esta feature.

| Check | Estado | Notas |
|-------|--------|-------|
| Operaciones con múltiples writes usan transacción | N/A | — |
| Migraciones | N/A | — |

---

## 7. POS

N/A — no toca stock, precios ni productos.

---

## 8. Multi-sucursal

N/A — feature pre-autenticación, sin scope de tienda.

---

## 9. UX y estados de interfaz

| Check | Estado | Notas |
|-------|--------|-------|
| Estado de loading durante OAuth | ✅ | `isPending` con `useTransition`, texto cambia a "Conectando..." |
| Estado de error con mensaje user-friendly | ✅ | Toast con `translateMessageKey` |
| Botón deshabilitado cuando feature está apagada, con tooltip | ✅ | `cursor-not-allowed` + `title={t("nav.comingSoon")}` |
| Feedback de éxito | ✅ | Toast "Redirigiendo..." + redirect a OAuth provider |
| El formulario no se puede enviar dos veces | ✅ | `disabled={isPending}` en el Button |
| Consistencia visual entre Facebook y Google deshabilitados | ✅ | Pattern idéntico en ambos componentes |

---

## 10. Internacionalización (i18n)

| Check | Estado | Notas |
|-------|--------|-------|
| Todos los strings usan `t()` | ✅ | No hay texto hardcodeado |
| `nav.comingSoon` existe en `es.json` | ✅ | `messages/es.json:96` |
| `nav.comingSoon` existe en `en.json` | ✅ | `messages/en.json:92` |
| Keys de `AUTH_OAUTH_UI_MESSAGES` existen | ✅ | Constante existente, no modificada |

---

## 11. Rendimiento y queries

N/A — componentes cliente puros, sin queries.

---

## 12. Deuda técnica generada

| Ítem | Prioridad | Rama sugerida | Fix sugerido |
|------|-----------|---------------|--------------|
| ~~El span wrapper `cursor-not-allowed` no hace que el Button interno aparezca visualmente deshabilitado~~ | RESUELTO | — | Agregado `pointer-events-none opacity-50` en esta misma rama |

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|---------------|-----------------|
| 0. Resumen ejecutivo | ✅ | — |
| 1. Doc vs Spec | ✅ | — |
| 2. Auth y Permisos | N/A | — |
| 3. Flujos principales | ✅ | — |
| 4. Edge cases | ✅ | — |
| 5. Lógica de negocio | ✅ | — |
| 6. Integridad de datos | N/A | — |
| 7. POS | N/A | — |
| 8. Multi-sucursal | N/A | — |
| 9. UX | ✅ | — |
| 10. i18n | ✅ | — |
| 11. Rendimiento | N/A | — |
| 12. Deuda técnica | ✅ | Ítem resuelto en misma rama |

**Decisión de merge:** ✅ Listo para mergear a dev
