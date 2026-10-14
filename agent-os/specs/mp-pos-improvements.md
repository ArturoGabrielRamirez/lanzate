# Spec: MP + POS Improvements

**Rama**: `feature/mp-pos-improvements`  
**Base**: `dev` (v0.97.7)  
**Estado**: Planificación

---

## Contexto

Luego de integrar el flujo completo de MercadoPago QR en POS (v0.97.x), surgen una serie de mejoras de UX, flujo y auditoría. Esta rama las consolida.

---

## Items por prioridad

### ALTA — Flujos rotos o bloqueantes

#### 1. Separar MP ALIAS (transferencia) de MP QR dinámico
**Problema**: Si una tienda tiene configurado ALIAS en MP, al seleccionar "MercadoPago" en POS aparece el QR generativo + el bloque de ALIAS, lo que confunde el flujo. El QR tiene comisión de marketplace (2%), la transferencia por ALIAS puede no tenerla.
**Fix propuesto**:
- Separar en dos métodos de pago distintos: `MERCADOPAGO_QR` y `MERCADOPAGO_TRANSFER`
- O: detectar si hay ALIAS configurado y mostrar tab dentro del bloque MP
- Mostrar aviso de comisión en cada opción

#### 2. Cancelación de orden Lanzate → MP: auditoría y aviso
**Problema**: Al cancelar una orden en Lanzate que fue pagada por QR de MP, el dinero ya está en la cuenta del vendedor. Lanzate no hace refund automático a MP.
**Necesita**:
- Banner de aviso en pantalla de cancelación si `paymentMethod === MERCADOPAGO`: "El reembolso debe hacerse desde tu cuenta de MercadoPago"
- Link directo a mercadopago.com.ar/activities
- Auditar: ¿necesitamos CBU/Alias del comprador para devolver? ¿MP provee eso?
- Documentar política en Legales

#### 3. Balance de cuenta MP — investigar endpoint
**Problema**: `/v1/account/balance` siempre falla para sellers marketplace con OAuth token. "Balance no disponible en este momento."
**Necesita**:
- Investigar si el scope del OAuth token incluye `read:balance`
- Alternativa: usar `GET /v1/account` para info básica de cuenta
- O: ocultar la card de balance si no está disponible y mostrar solo cobros

---

### MEDIA — UX y accesibilidad

#### 4. Atajos MP en "Mi tienda" (dashboard de store)
**Pantalla**: `/stores/{subdomain}/operations` (Image 37)
**Propuesta**: En el área de atajos rápidos (barra superior de íconos), agregar:
- Ícono MP → si no conectado: va a `/settings/payments` con scroll a MP
- Ícono MP → si conectado: va a `/settings/payments/mp-account`
- Podría ser un ícono diferenciado (monedero/link) ya que MP tiene su propio logo

#### 5. Card de MP con mejor branding (Image 39)
**Propuesta**:
- Usar el logo oficial de MercadoPago SVG (ya tenemos `@mercadopago/sdk-react`)
- O ícono representativo de pago/QR (actualmente usa ícono genérico de link)
- Colores brand de MP (#009EE3 azul) como acento en el badge "Conectado"

#### 6. MP Account en sidebar de configuración (Image 40)
**Propuesta**: Si el store tiene MP conectado, agregar tab "Cuenta MP" en el sidebar de Configuración → Pagos, con acceso directo al dashboard sin el botón "Ver cuenta".
- O: integrar directamente las cards de balance y cobros en la página de Pagos cuando está conectado

#### 7. Comisión Lanzate — claridad en tarjeta de configuración (Image 38)
**Propuesta** en la card donde se muestra "Comisión Lanzate: 2%":
- Agregar tooltip/info: "Esta comisión aplica únicamente al cobro por QR de MercadoPago. Efectivo, transferencia manual y otros métodos no tienen comisión de Lanzate."
- Aclarar que para eliminar la comisión → contratar plan de pago
- NO mostrar la comisión de MP (entre 3-6% según caso) — es info de MP, no nuestra

#### 8. Info de comisión en selector de métodos de pago
**Propuesta**: En el dropdown de selección de método en el POS, mostrar junto a "MercadoPago QR" una etiqueta pequeña "(+2% comisión)" y junto a CASH/efectivo "Sin comisión".
- Solo mostrar si la tienda tiene fee configurado

---

### BAJA — Features nuevas

#### 9. Carga masiva de productos (fast-entry)
**Problema**: Para cargar muchos productos nuevos rápido (ej.: llegó mercadería), el flujo actual es lento (un producto a la vez).
**Propuesta**:
- Modal de "carga rápida": campo de nombre → precio → stock → Enter → siguiente
- Soporte de barcode scan (cámara o lector): pre-llena el nombre/EAN
- Lista acumulativa de productos a crear, revisión antes de guardar batch
- Valida: nombre requerido, precio > 0, stock >= 0

#### 10. Cobros MP en drawer "Últimas ventas" del POS (shortcut L)
**Propuesta**: En el drawer de últimas ventas POS, agregar sección "Últimas transferencias MP" con los pagos recientes de la cuenta.
- Si el email del pagador coincide con un usuario de Lanzate → sugerir adjudicar a ese cliente
- Guardar nombre/email en el campo Cliente de la orden

#### 11. Recuperación de Legales
**Problema**: Se perdieron los contenidos de la tabla `Legal` en un reset de DB.
**Acciones**:
- Revisar `git log` para commits que tocaron la carpeta `backup/` de la app anterior
- Buscar en backups locales de la app vieja (hecha a mano)
- Si no se recuperan: recrear los textos de Términos y Privacidad desde cero
- Evaluar mover legales a archivos Markdown en el repo (no DB) para no perderlos de nuevo

---

## Auditoría requerida

### MP + POS — Casos edge a auditar
- [ ] Orden cancelada con pago MP: ¿qué pasa? → aviso + link MP
- [ ] Orden parcial/depósito con MP QR: ¿funciona el polling?
- [ ] QR generado → vendedor cambia precio antes de que comprador pague → ¿qué pasa?
- [ ] Token MP del vendedor expira durante sesión POS activa → ¿falla silencioso?
- [ ] ALIAS configurado: ¿bloquea o compite con el flujo QR?
- [ ] Empleado con `can_create_orders` pero sin MP conectado la tienda → experiencia correcta
- [ ] Multiple QR abiertos en paralelo (dos ventanas) → ¿polling se solapa?

### Template de auditoría
Usar `agent-os/audit-template.md` con foco en:
- Auth/permisos de acciones MP
- IDOR guards en `storeId` de acciones
- Rate limiting implícito en polling
- UX degradada cuando MP API está caída

---

## Notas técnicas

- **Balance API**: `GET /v1/account/balance` requiere scope que los OAuth tokens de marketplace posiblemente no incluyen. Investigar `GET /v1/users/{user_id}` como alternativa.
- **MERCADOPAGO en branch methods**: el método se gestiona en la conexión MP, no en la tabla `BranchPaymentMethod`. Por eso el efecto de branch methods no lo "veía" y lo sobreescribía con CASH → ya corregido en v0.97.7.
- **Refund MP**: la API de MP permite crear refunds con `POST /v1/payments/{id}/refunds`. Requiere el `payment_id` (no el `preference_id`). Si guardamos `externalReference` en la orden de Lanzate, podemos buscar el `payment_id` vía `Payment.search({ external_reference })`.

---

## Decisiones pendientes

1. ¿Separamos `MERCADOPAGO_QR` y `MERCADOPAGO_TRANSFER` como métodos distintos en el schema?
2. ¿Hacemos el refund de MP desde Lanzate (con aviso) o solo linkeamos a MP?
3. ¿Guardamos `externalReference`/`paymentId` de MP en la orden de Lanzate para trazabilidad?
4. ¿Movemos los Legales a archivos `.md` en repo para evitar pérdidas futuras?
