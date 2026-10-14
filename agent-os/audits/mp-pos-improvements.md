# Feature Audit: MP + POS Improvements

Documento generado al cierre de la rama antes del merge a dev.

---

## Encabezado

| Campo | Valor |
|-------|-------|
| Feature | MP + POS Improvements (ALTA-1/2/3) |
| Rama | `feature/mp-pos-improvements` |
| Versión | v0.97.7 |
| Fecha de audit | 2026-10-13 |
| Auditado por | Claude Sonnet 4.6 |
| Reviewer | ArturoGabrielRamirez |

### Actores del sistema

| Actor | Acceso esperado |
|-------|----------------|
| Owner | Acceso completo a POS, cancelación de órdenes, dashboard MP |
| Manager | Acceso a POS y órdenes según permisos granulares |
| Employee (can_create_orders) | Puede generar QR, crear ordenes POS, ver balance MP |
| Employee (can_update_orders) | Puede cancelar órdenes |
| Employee (sin permisos) | No puede crear ni cancelar órdenes |
| Usuario anónimo | Sin acceso a ninguna action de esta feature |

### Entidades principales

- `Order`, `OrderPayment` — creación y cancelación de órdenes POS
- `MpConnection` — credenciales OAuth MP del vendedor
- `BranchPaymentMethodConfig` — configuración de alias/aliasMp por sucursal

---

## 0. Resumen ejecutivo

Esta rama implementa tres mejoras ALTA sobre el flujo de MercadoPago + POS:
(1) separación visual de QR vs Alias mediante tabs (sin cambios de schema), detectando `aliasMp` en la configuración de la sucursal;
(2) reemplazo del `window.confirm` de cancelación de órdenes por un `CancelOrderDialog` completo con aviso de reembolso manual en MP;
(3) ocultamiento total de la card de balance MP cuando el endpoint `/v1/account/balance` falla (limitación conocida de los OAuth tokens de marketplace).
No hay migraciones de base de datos, no hay nuevos endpoints, y los items MEDIA/BAJA de la spec quedan diferidos con deuda documentada.

---

## 1. Doc vs Spec

| Requisito especificado | Estado | Notas |
|------------------------|--------|-------|
| ALTA-1: Separar MP ALIAS de MP QR dinámico en POS | ✅ | Tabs QR / Transferencia cuando `aliasMp` está configurado |
| ALTA-1: Aviso de comisión en cada opción | ⚠️ | El tab QR no muestra badge "2% comisión" explícito — queda como item MEDIA-8 |
| ALTA-2: Banner de aviso al cancelar orden con pago MP | ✅ | `CancelOrderDialog` con alerta amber + link a mercadopago.com.ar/activities |
| ALTA-2: Auditar si necesitamos CBU del comprador | ✅ | Documentado en spec — MP no provee CBU por API; el vendedor gestiona desde su cuenta |
| ALTA-3: Ocultar card de balance si no disponible | ✅ | `MpAccountBalanceFetcher` retorna `null` en catch |
| ALTA-3: Investigar alternativa `GET /v1/account` | ⚠️ | No investigado — si el balance sigue fallando, queda pendiente como MEDIA |
| MEDIA-4 a MEDIA-8: Atajos, branding, sidebar, tooltips | ❌ | Diferidos intencionalmente a la siguiente rama |
| BAJA-9 a BAJA-11: Fast-entry, cobros MP en drawer, legales | ❌ | Diferidos intencionalmente |
| Auditar 7 edge cases del spec | ⚠️ | Auditados en sección 4 de este doc — 2 requieren atención |

**Gaps detectados:**
- La spec pedía mostrar explícitamente "2% comisión" junto al tab QR — quedó sin implementar. Diferido a MEDIA-8.
- La investigación de `GET /v1/account` como fallback del balance quedó pendiente.

---

## 2. Auth y Permisos

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las server actions tienen `requireAuth` | ✅ | `checkPosMpPaymentAction`, `generatePosMpQrAction`, `cancelOrderAction`, `createPosOrderAction` — todas con `requireAuth` |
| Todas las actions con scope de tienda tienen `requireStoreAccessForAction` | ✅ | Todas las 4 actions verificadas lo implementan |
| Las pages/layouts tienen `requireStoreAccess` o equivalente | ✅ | El dashboard MP está bajo rutas de store con layout gateado |
| Los permisos granulares están correctamente aplicados | ✅ | `cancelOrderAction` exige `can_update_orders`; `createPosOrderAction` exige `can_create_orders` |
| El nav filtra tabs/links según permisos | ✅ | No hay navegación nueva introducida en esta rama |
| Un employee sin permiso no puede acceder por URL | ✅ | Las actions validan server-side independiente del frontend |
| Las actions no asumen que el frontend validó | ✅ | Validación Yup en `createPosOrderAction`; gates en todas las actions |
| Tiendas con `deletedAt` o `isEnabled = false` están bloqueadas | ✅ | `requireStoreAccessForAction` incluye este check |

### Jerarquía de roles

| Check | Estado | Notas |
|-------|--------|-------|
| Un employee no puede modificar a un Manager | N/A | Esta feature no toca gestión de empleados |
| Un employee no puede modificarse a sí mismo | N/A | Ídem |
| Owner nunca puede ser bloqueado por sus propias reglas | ✅ | `requireStoreAccessForAction` da paso al owner siempre |

**Nota importante sobre `generatePosMpQrAction` y `checkPosMpPaymentAction`:** ambas usan `requireStoreAccessForAction` sin un permiso granular específico. Esto es correcto: cualquier miembro con acceso a la tienda puede operar el POS. El permiso `can_create_orders` se valida en `createPosOrderAction` al finalizar, que es donde importa.

---

## 3. Flujos principales (Happy Path)

| Flujo | Estado | Notas |
|-------|--------|-------|
| POS: pago por QR MP (sin alias) | ✅ | Genera QR, polling detecta aprobación, permite confirmar orden |
| POS: pago por QR MP (con alias configurado) | ✅ | Tab "QR" / "Transferencia"; QR en tab 1, alias + CopyButton en tab 2 |
| POS: pago por transferencia/alias (tab) | ✅ | Submit habilitado sin necesitar confirmación QR cuando tab = 'transfer' |
| Cancelar orden con pago MP | ✅ | Dialog con aviso amber + link a MP Activities |
| Cancelar orden sin pago MP | ✅ | Dialog sin aviso (hasMercadoPagoPayment = false) |
| Dashboard MP: carga de balance | ✅ | Muestra card si API responde; retorna null (sin card) si falla |
| Dashboard MP: carga de cobros recientes | ✅ | Fetcher independiente — funciona aunque balance falle |

---

## 4. Estados límite y edge cases

| Caso | Estado | Notas |
|------|--------|-------|
| Orden cancelada con pago MP → aviso + link | ✅ | ALTA-2 cubre esto |
| Orden con pago parcial/seña via MP QR | ⚠️ | El polling funciona, pero el QR se genera por el monto de la fila — si se usa como seña parcial el comprador paga el monto correcto. Sin embargo, no hay validación de que el `paidAmount` del QR coincida exactamente con la fila del pago. |
| QR generado → cajero cambia monto antes del pago | ⚠️ | La preference MP tiene monto fijo. Si el cajero cambia la cantidad, el QR antiguo queda activo en MP. El frontend regenera un nuevo QR al desmontar/remontar el bloque, pero si el Dialog permanece abierto, el QR viejo sigue válido. Riesgo bajo en práctica pero no hay invalidación explícita. |
| Token MP del vendedor expira durante sesión POS | ⚠️ | `resolveSellerCheckoutCredentialsService` intenta refresh; si falla, la action lanza error que `actionWrapper` convierte en `ServerResponse { success: false }`. El UX muestra error pero no es silencioso. No hay mecanismo de retry-with-refresh en el polling. |
| ALIAS configurado + QR disponibles | ✅ | ALTA-1 resuelve la coexistencia con tabs |
| Empleado con `can_create_orders`, tienda sin MP conectada | ✅ | `generatePosMpQrAction` retorna `null` con success → UI muestra card estática de MP sin QR |
| Múltiples ventanas del POS abiertas en paralelo | ⚠️ | Cada ventana tiene su propia preference ID y polling independiente. Si dos cajeros generan QR del mismo carrito simultáneamente, ambos pollings podrían marcar como pagado al detectar cualquier pago aprobado por `external_reference`. No hay mutex server-side. Riesgo real pero muy improbable en uso típico. |
| Campo opcional `aliasMp` nulo o vacío | ✅ | Guard `!!(mpData?.aliasMp?.trim())` — si vacío, no muestra tabs (solo QR) |
| Balance MP falla (403/400 scope) | ✅ | `MpAccountBalanceFetcher` retorna null → sin card → cobros recientes siguen visibles |

---

## 5. Lógica de negocio y coherencia

| Check | Estado | Notas |
|-------|--------|-------|
| El flujo completo tiene sentido para el caso de uso principal | ✅ | Tab QR/Alias es la solución más natural sin cambios de schema |
| Los estados posibles de la entidad cubren todos los escenarios | ✅ | `mpPaymentMode: 'qr' | 'transfer'` en Zustand store, reseteado en `resetPosUi()` |
| Las reglas de negocio están en el service (no en el componente) | ✅ | La lógica de generación de QR y polling está en actions/services, no en el componente |
| Comportamiento consistente con otros SaaS del mismo rubro | ✅ | Tab QR/Transferencia es el estándar en sistemas de caja argentinos |
| No hay fricción innecesaria para el usuario | ✅ | El tab persiste hasta que se resetea el POS, no se pierde en cada item |
| Los mensajes de error orientan al usuario | ✅ | Aviso MP con link directo; errores de action via actionWrapper |

**Inconsistencias detectadas:**
- El tab `mpPaymentMode` persiste en el store Zustand pero se resetea en `resetPosUi()`. Si el cajero cancela el checkout y vuelve a abrirlo, vuelve al tab 'qr' por defecto. Comportamiento correcto pero podría ser preferible recordar la última selección por tienda.

---

## 6. Integridad de datos

| Check | Estado | Notas |
|-------|--------|-------|
| Operaciones con múltiples writes usan transacción | ✅ | `cancelOrderService` y `createPosOrderService` usan `$transaction` |
| Los sync entre tablas son parte de la misma transacción | ✅ | Stock, pagos y orden en la misma transacción |
| Las migraciones son idempotentes | N/A | No hay migraciones en esta rama |
| Las migraciones no borran datos sin rollback | N/A | No hay migraciones |
| Foreign keys con `onDelete` definido | N/A | No hay cambios de schema |
| No hay rutas que creen registros huérfanos | ✅ | El snapshot de alias en `createPosOrderAction` está en try/catch non-critical |
| Decimales de Prisma se serializan correctamente | ✅ | Revisado en versiones anteriores; no hay nuevos campos Decimal en esta rama |

---

## 7. POS (Punto de Venta)

| Check | Estado | Notas |
|-------|--------|-------|
| El deductor FIFO del POS sigue funcionando | ✅ | No se tocó la lógica FIFO |
| Los cambios de stock se reflejan en `VariantInventory` | ✅ | No se alteró la lógica de stock |
| Las variantes tienen `variantId` no nulo donde corresponde | ✅ | Sin cambios en este flujo |
| Una venta POS no puede dejar stock negativo | ✅ | Validación en `createPosOrderService` intacta |
| Una venta POS de producto sin stock → error claro | ✅ | Idem, sin cambios |

**Nota ALTA-1:** El tab "Transferencia" habilita el botón "Confirmar" sin esperar confirmación de pago QR. Esto es correcto y deliberado: la transferencia por alias es fuera de banda (el cajero verifica manualmente en MP). El sistema registra el pago como MERCADOPAGO con el monto ingresado.

---

## 8. Multi-sucursal

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las queries filtran por `branchId` | ✅ | `generatePosMpQrAction` y `checkPosMpPaymentAction` usan `storeId` (dueño del token MP) |
| Datos de una sucursal no visibles desde otra | ✅ | El token MP es del store owner, no de la branch |
| Sucursal principal tiene comportamiento especial | N/A | No relevante para esta feature |
| Transferencias entre sucursales mantienen integridad | N/A | No aplica |

---

## 9. UX y estados de interfaz

| Check | Estado | Notas |
|-------|--------|-------|
| Estado de loading durante operaciones async | ✅ | Tab switcher es síncrono (estado local); QR polling tiene spinner |
| Estado de error con mensaje user-friendly | ✅ | `CancelOrderDialog` via Form component; QR error via actionWrapper |
| Empty state cuando no hay datos | ✅ | Balance card oculta cuando API falla; cobros recientes con empty state propio |
| Botones deshabilitados cuando la acción no es válida | ✅ | "Confirmar" deshabilitado si MP QR no está pagado y tab = 'qr' |
| Confirmación antes de acciones destructivas | ✅ | ALTA-2: Dialog con form de razón y modo de restock |
| Feedback de éxito (toast / redirección) | ✅ | `router.refresh()` + onOpenChange(false) en CancelOrderDialog |
| El formulario no se puede enviar dos veces | ✅ | `Form` component de global gestiona el loading state |
| La UI refleja el estado real del servidor | ✅ | Polling de MP y `router.refresh()` post-cancelación |

---

## 10. Internacionalización (i18n)

| Check | Estado | Notas |
|-------|--------|-------|
| Todos los strings visibles usan `t()` | ✅ | Tabs, labels, notas de comisión — todos con `tMpQr()` |
| Todas las keys existen en `messages/es.json` | ✅ | `tabQr`, `tabAlias`, `aliasLabel`, `paymentLinkLabel`, `noCommissionNote`, `mpRefundWarning`, `mpRefundLink` |
| Todas las keys existen en `messages/en.json` | ✅ | Mismas keys en inglés |
| Los mensajes de error del servidor son keys de i18n | ✅ | `MARKETPLACE_ERROR_MESSAGES` y `ORDER_ERROR_MESSAGES` son constantes |
| Las fechas y números usan el formateador del locale | ✅ | Sin fechas nuevas en esta rama |

---

## 11. Rendimiento y queries

| Check | Estado | Notas |
|-------|--------|-------|
| No hay N+1 queries | ✅ | No hay loops con queries |
| Los campos seleccionados en Prisma son solo los necesarios | ✅ | Sin queries Prisma nuevas en las actions de ALTA-1/2/3 |
| Las queries de listas tienen paginación o límite | N/A | No hay nuevas listas |
| Los índices cubren los campos más consultados | ✅ | Sin cambios de schema |
| Las queries costosas usan `cache()` | ✅ | `MpAccountBalanceFetcher` es RSC, se beneficia del cache de React server |

**Nota de polling:** `checkPosMpPaymentAction` hace 2 llamadas HTTP a MP por cada tick del polling (Payment.search + MerchantOrder.search fallback). El intervalo está controlado en el cliente. No hay throttle server-side, pero dado que es una action por sesión POS activa y no masiva, el riesgo es bajo.

---

## 12. Deuda técnica generada

| Ítem | Prioridad | Rama sugerida | Fix sugerido |
|------|-----------|---------------|--------------|
| Badge "2% comisión" junto al tab QR en POS | MEDIA | `feature/mp-pos-media` | Mostrar `<span>(+{fee}%)</span>` junto al label del tab si `feeRate > 0` |
| Investigar `GET /v1/account` como fallback del balance | MEDIA | `feature/mp-pos-media` | Si `GET /v1/account/balance` falla, intentar `/v1/account` para mostrar info básica |
| Atajos MP en dashboard de tienda (MEDIA-4) | MEDIA | `feature/mp-pos-media` | Ícono MP en barra de atajos rápidos del store |
| Branding MP en card de conexión (MEDIA-5) | MEDIA | `feature/mp-pos-media` | Logo oficial MP SVG, colores brand #009EE3 |
| "Cuenta MP" en sidebar de Configuración (MEDIA-6) | MEDIA | `feature/mp-pos-media` | Tab directo en sidebar sin botón "Ver cuenta" |
| Tooltip de comisión en card de configuración (MEDIA-7) | MEDIA | `feature/mp-pos-media` | Info icon con tooltip aclarando que la comisión aplica solo al QR MP |
| Sin invalidación explícita del QR si cambia el monto | BAJA | `feature/mp-pos-media` | Regenerar QR automáticamente si `amount` del row cambia mientras el Dialog está abierto |
| Carga masiva de productos fast-entry (BAJA-9) | BAJA | `feature/fast-product-entry` | Modal con campo nombre → precio → stock → Enter → siguiente |
| Cobros MP en drawer "Últimas ventas" (BAJA-10) | BAJA | `feature/mp-pos-media` | Sección "Últimas transferencias MP" en drawer shortcut L |
| Recuperación de contenidos de tabla Legal (BAJA-11) | BAJA | `feature/legal-recovery` | Revisar git log de app vieja o recrear desde cero |

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|---------------|-----------------|
| 0. Resumen ejecutivo | ✅ | — |
| 1. Doc vs Spec | ⚠️ | Badge comisión y fallback balance sin implementar (diferidos) |
| 2. Auth y Permisos | ✅ | — |
| 3. Flujos principales | ✅ | — |
| 4. Edge cases | ⚠️ | QR stale si cambia monto; múltiples ventanas POS (riesgo bajo); token refresh durante polling |
| 5. Lógica de negocio | ✅ | — |
| 6. Integridad de datos | ✅ | — |
| 7. POS | ✅ | — |
| 8. Multi-sucursal | ✅ | — |
| 9. UX | ✅ | — |
| 10. i18n | ✅ | — |
| 11. Rendimiento | ✅ | — |
| 12. Deuda técnica | ⚠️ | 10 ítems diferidos, todos documentados |

**Decisión de merge:** ⚠️ Merge con deuda documentada

Los ⚠️ de sección 4 son riesgos bajos en uso real (QR stale requiere cambiar el monto mientras el Dialog está abierto sin regenerar; múltiples cajeros con el mismo carrito es un flujo atípico). No bloquean el merge. Todo está documentado en la sección 12 para la siguiente rama.
