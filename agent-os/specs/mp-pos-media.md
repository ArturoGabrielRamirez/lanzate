# Spec: MP + POS Polish (MEDIA/BAJA)

**Rama**: `feature/mp-pos-media`  
**Base**: `dev` (v0.97.8)  
**Estado**: Planificación

---

## Contexto

Deuda MEDIA y BAJA diferida de `feature/mp-pos-improvements` (v0.97.8). Los ALTA items (QR/Alias tabs, cancel warning MP, balance oculto) ya están en producción. Esta rama cierra el resto: claridad de comisiones, branding MP, accesos directos, y UX menor del POS.

---

## Items por prioridad

### MEDIA-1 — Badge comisión en tab QR del POS

**Problema**: Al seleccionar el tab "QR" en el checkout POS, el usuario no sabe que ese método tiene una comisión de plataforma del 2%.  
**Fix**:
- Junto al label del tab "QR", mostrar `(+X%)` donde X es el fee rate de la tienda
- Solo mostrar si `feeRate > 0` (FREE plan = 2%, PRO/ENTERPRISE = 0%)
- El fee rate ya está en `commission.constants.ts` y en `resolveSellerCheckoutCredentialsService`
- Sourced desde `BranchPaymentMethodConfig` o store context — no hace falta un nuevo fetch

**Dónde**: `features/sales/components/checkout-form/steps/checkout-single-step.tsx` — bloque del tab switcher QR/Alias

---

### MEDIA-2 — Tooltip de comisión en card de Configuración MP

**Problema**: La card de MercadoPago en `/settings/payments` muestra "Comisión Lanzate: 2%" sin aclarar que aplica solo al cobro por QR.  
**Fix**:
- Agregar un ícono de info (`Info` de lucide) junto al label "Comisión Lanzate"
- Tooltip (Radix `Tooltip`): "Esta comisión aplica solo al cobro por QR de MercadoPago. Efectivo, transferencia y alias no tienen comisión de Lanzate."
- No mencionar la comisión de MP (3-6%) — es información de MP, no nuestra

**Dónde**: `features/marketplace/components/mercadopago-connect-card.tsx` — sección de comisión visible cuando `status === 'CONNECTED'`

---

### MEDIA-3 — Branding MP en card de conexión

**Problema**: La card de MercadoPago usa un ícono genérico. MercadoPago tiene identidad visual reconocible que refuerza la confianza.  
**Fix**:
- Reemplazar el ícono genérico por el logo SVG oficial de MercadoPago (inline, no external fetch)
- Badge "Conectado": acento azul MP (#009EE3) en lugar del color genérico actual
- Mantener dark mode: en dark, el logo MP puede invertirse o usar la variante blanca

**Notas técnicas**:
- `@mercadopago/sdk-react` ya está instalado — verificar si expone el SVG del logo
- Si no lo expone, inlinear el SVG directamente en el componente
- El color #009EE3 solo en el badge "Conectado", no en toda la card

**Dónde**: `features/marketplace/components/mercadopago-connect-card.tsx`

---

### MEDIA-4 — Acceso directo a MP desde dashboard de tienda

**Problema**: Para llegar a la configuración o dashboard de MercadoPago, el usuario debe ir a Configuración → Pagos → MercadoPago. No hay shortcut desde la vista de operaciones diarias.  
**Fix**:
- En la barra de atajos rápidos del dashboard de tienda, agregar ícono/botón MP
- Si no conectado: lleva a `/stores/{subdomain}/settings/payments` (con scroll/highlight a la sección MP)
- Si conectado: lleva a `/stores/{subdomain}/settings/payments/mp-account`
- Usar el logo MP (resultado de MEDIA-3) como ícono del atajo

**Dónde**: identificar el componente de atajos rápidos en el dashboard de tienda

---

### MEDIA-5 — Pestaña "Cuenta MP" en sidebar de Configuración

**Problema**: Cuando MP está conectado, el acceso al dashboard de cuenta está enterrado detrás de un botón "Ver cuenta" en la card de configuración.  
**Fix opción A** (preferida): Agregar tab "Cuenta MP" en el sidebar de Configuración → Pagos, visible solo cuando `status === 'CONNECTED'`. El tab abre `/settings/payments/mp-account` directamente.  
**Fix opción B**: Integrar las cards de balance y cobros recientes directamente en la página de Pagos cuando MP está conectado (sin necesidad de navegar a una subpágina).

**Decisión antes de implementar**: opción A es más simple y mantiene la arquitectura actual. Opción B requiere mover los RSC fetchers a la página de Pagos.

**Dónde**: sidebar/tabs de `/settings/payments`

---

### BAJA-1 — Cobros MP en drawer "Últimas ventas" del POS

**Problema**: El drawer "Últimas ventas" (shortcut L en el POS) muestra las últimas órdenes de Lanzate pero no las transferencias recientes de MP. El cajero tiene que abrir la app de MP para verificar si llegó un pago por alias.  
**Fix**:
- Agregar sección "Últimas transferencias MP" en el drawer de últimas ventas
- Mostrar los últimos N cobros de `getMpRecentPaymentsService` (ya existe)
- Incluir: monto, fecha, descripción del pagador (si disponible), estado
- Si MP no está conectado: no mostrar la sección

**Dónde**: `features/sales/components/pos-last-orders-drawer.tsx` + `features/marketplace/services/get-mp-recent-payments.service.ts`

---

### BAJA-2 — Regenerar QR si cambia el monto con Dialog abierto

**Problema**: Si el cajero abre el checkout POS, MP genera un QR con monto X. Si luego cambia el monto de la fila MERCADOPAGO sin cerrar el Dialog, el QR sigue apuntando al monto viejo.  
**Fix**:
- En `MpDynamicQrBlock`, recibir el `amount` como prop y agregar un `useEffect` que detecte cambios
- Si `amount` cambia mientras el QR ya fue generado → resetear estado local y regenerar automáticamente
- Mostrar brevemente un spinner durante la regeneración

**Dónde**: `features/marketplace/components/mp-dynamic-qr-block.tsx`

---

## Lo que NO entra en esta rama

- Carga masiva de productos fast-entry → `feature/fast-product-entry`
- Recuperación de legales → `feature/legal-recovery`
- Fallback balance `GET /v1/account` → pendiente investigación OAuth scopes (ver branch-plan Detalle MP account dashboard)
- MP Point (terminal física) → `feature/mp-point` — requiere hardware y decisión de diseño
- Split de comisión → `feature/mp-split` — requiere definir modelo de negocio

---

## Notas técnicas

- **Fee rate**: disponible en `commission.constants.ts` como `LANZATE_FEE_RATE`. Para MEDIA-1, leer del context de la tienda (ya se pasa como prop en el POS o se puede obtener del store data).
- **Logo MP SVG**: si `@mercadopago/sdk-react` no lo expone como componente standalone, extraer el SVG del paquete o inlinear una versión simplificada del logomark.
- **Sidebar de Configuración**: verificar cómo está estructurado el nav de settings (`/settings/payments`) — si es un array de tabs en el layout, agregar la condición `mpConnected && { label: 'Cuenta MP', href: '...mp-account' }`.
- **`getMpRecentPaymentsService`**: ya existe desde `feature/mp-account-dashboard`. Verificar si el tipo de retorno es compatible con lo que necesita el drawer del POS.

---

## Auditoría requerida

Correr `/audit mp-pos-media` antes del merge. Foco en:
- MEDIA-4: que el link de atajo use `href` correcto según estado de conexión (no hardcoded)
- BAJA-1: que el drawer no haga fetch a MP si la tienda no tiene conexión activa
- BAJA-2: que el reset del QR no genere loops de regeneración infinita
