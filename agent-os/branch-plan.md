# Branch Plan & Pending Items

Documento vivo: plan de ramas y deuda técnica acumulada durante el desarrollo.
Actualizar al abrir/cerrar cada rama.

---

## Estado actual — 2026-10-02

### Rama activa: `feature/product-categories`
**Estado: en desarrollo**

#### Qué se hizo en `feature/product-expiry-polish` (v0.66.0)
- UX rewrite de la tabla de vencimientos: status left-border, botón "+ Lote" primario, em-dash para código vacío, affordance de lápiz al hover, sub-header mejorado
- Fix AlertDaysEditor stepper: `onMouseDown` + `keepFocus()` para que − / + nunca disparen blur del input (incluso cuando el botón está disabled al llegar a min=1)
- Fix serialización RSC → Client: campos `Decimal` de Prisma convertidos a `Number()` antes de cruzar el boundary
- Sync de `VariantInventory` desde lotes en: creación, `approve-batch-adjustment` (PERDIDA_TOTAL + RENOVADO), `resolve-batch-hold`
- Fix formulario de edición: campo Stock carga valor real (suma de `VariantInventory`) en lugar de siempre "Sin límite"
- Campo Stock deshabilitado con tooltip + link "Ir a Vencimientos" + aviso amarillo cuando el producto trackea vencimiento
- `defaultVariantId` en `TrackedProductRow`: el dialog "Agregar lote" ahora pasa variantId correcto, cerrando el gap de `variant_id = null` para lotes nuevos
- Reconciliación SQL one-time: `variant_inventory` sincronizado desde lotes existentes (Coca Cola 40 → 100 uds)
- Badge de vencimientos movido de "Productos" a "Operaciones" en sidebar y topnav
- Botón "Desactivar" con guard `activeBatchCount > 0` en tabla de tracked products
- i18n completo en todos los componentes nuevos de expiry
- Interfaces y constantes movidas a `types/` y `constants/` respectivos

---

## Deuda técnica pendiente

### 1. Lotes viejos con `variant_id = null` (MEDIA)
**Qué pasa:** Los lotes creados ANTES del fix del dialog tienen `variant_id = null` en `product_batches`.
El deductor FIFO del POS los salta (`pos-order-transaction.service.ts` línea ~170):
```ts
if (!item.variantId) continue
```
**Consecuencia:** Las ventas POS de productos con lotes viejos no descuentan de los lotes, solo de `VariantInventory`. El drift se acumula con el tiempo.

**Fix pendiente — SQL one-time:**
```sql
UPDATE product_batches pb
SET variant_id = (
  SELECT pv.id FROM product_variants pv
  WHERE pv.product_id = pb.product_id
  ORDER BY pv.created_at ASC
  LIMIT 1
)
WHERE pb.variant_id IS NULL
  AND EXISTS (
    SELECT 1 FROM products p
    WHERE p.id = pb.product_id AND p.tracks_expiry = true
  );
```
Hacer esto en una rama pequeña de fix, o al inicio de la siguiente rama que toque expiry.

### 2. Página `/products/expiry` vieja (BAJA)
Antes del refactor existía `/stores/[subdomain]/products/expiry`. Debería redirigir a `/operations/expiry` o eliminarse. No rompe nada porque requiere navegación directa.

---

## Ideas futuras anotadas durante desarrollo

### Lote inicial en formulario de creación de producto
Al activar `tracksExpiry`, aparece sección colapsable "Lote inicial (opcional)" en el step de Config/Opciones, sin salir a Operaciones. Elimina el 90% de la fricción actual.
```
[✓] Seguimiento por vencimiento
  ┌─ Lote inicial (opcional) ────────────────────┐
  │  Cantidad   Fecha vencimiento    Código lote  │
  └──────────────────────────────────────────────┘
```

### Badge de vencimiento próximo en POS
Para productos con `tracksExpiry = true` y lotes near-expiry, badge discreto en el item del POS. Solo visual — la deducción FIFO ya ocurre automáticamente. Ayuda al empleado a priorizar la rotación física.

---

## Prioridad de ramas acordada

| # | Rama | Estado | Notas |
|---|------|--------|-------|
| 1 | `feature/product-expiry-polish` | ✅ Mergeada v0.66.0 | Ver arriba |
| 2 | `feature/product-categories` | Pendiente | Categorías dinámicas. Única página stub que afecta el flujo principal de carga de productos |
| 3 | `feature/notifications-ui` | Pendiente | Notificador global en header (vencimientos, órdenes, stock crítico). El modelo en DB existe pero sin UI |
| 4 | `feature/navi-context-persistence` | Pendiente | Chat state en Zustand global + selector de tienda desde /dashboard + contexto empleado |
| 5 | `feature/navi-knowledge-v1` | Pendiente | FAQ/guía in-app en system prompt. Recién aquí, cuando UX de la app esté fija |

---

## Backlog completo — features diferidas

### Navi / IA
| Feature | Rama sugerida | Notas |
|---------|--------------|-------|
| Navi context persistence | `feature/navi-context-persistence` | Chat state en Zustand, selector de tienda desde /dashboard, contexto empleado |
| Navi knowledge base | `feature/navi-knowledge-v1` | Ver detalle completo más abajo |
| WhatsApp QR pre-fill | `feature/whatsapp-qr-prefill` | QR pre-carga subdomain en mensaje inicial para que el bot arranque con contexto de tienda |
| WhatsApp B2C chatbot | — (análisis previo) | Chatbot de pedidos conversacionales. Analizar valor vs tienda pública antes de encarar |

### Productos
| Feature | Rama sugerida | Notas |
|---------|--------------|-------|
| Barcode lookup al crear producto | `feature/barcode-product-lookup` | ZXing ya está. Stack: Open Food Facts → Open Beauty Facts → UPCitemdb → ez-catalog. Códigos ARG (779*): ez-catalog primero. Límites: 30 lookups/mes plan free, ilimitado en paid. Ver detalle completo más abajo |
| Crop no destructivo V2 | `feature/nondestructive-crop-v2` | Guardar coordenadas de crop (x, y, w, h, scale) en vez de imagen croppeada. Ya hay groundwork. Ideas extra: frame libre, bg-removal, CDN cropping |
| ESLint conventions V1 | `feature/eslint-conventions` | Reglas AST custom para button/input nativos, types inline, constantes. Sesión conjunta con compañero senior |

### Órdenes y ventas
| Feature | Rama sugerida | Notas |
|---------|--------------|-------|
| QUOTE → OPEN conversion | `feature/orders-quote-flow` | Nueva action con reserva de stock. Para negocios con presupuestos previos a confirmar |
| Restock selectivo por ítem al cancelar | `feature/orders-selective-restock` | Al cancelar orden, elegir qué ítems restockear. Útil con muchos SKUs |
| CSV export de órdenes | `feature/orders-csv-export` | Básico para contabilidad. Rama pequeña |
| Internal notes en órdenes | `feature/orders-internal-notes` | Notas operativas internas, no visibles al cliente |
| /my-orders como tab en perfil | `feature/account-my-orders` | Historial del cliente bajo ProfileAdminSidebar |
| Unclaim de órdenes | `feature/orders-unclaim` | Liberar una orden reclamada (edge case operativo) |

### Analytics
| Feature | Rama sugerida | Notas |
|---------|--------------|-------|
| Analytics V2 | `feature/store-analytics-v2` | Category breakdown widget (top 5 + donut), side-by-side branch comparison, PDF report con gráficos y branding |

### Tienda y configuración
| Feature | Rama sugerida | Notas |
|---------|--------------|-------|
| Opening hours UX | `feature/opening-hours-ux` | Wheel picker de horarios, validación de overlaps, copy-schedule entre días |
| Payment methods avanzado | `feature/payment-methods-advanced` | Marcas de tarjeta, QR upload, WhatsApp como método, visibilidad por canal (POS vs tienda pública) |

### Infraestructura
| Feature | Rama sugerida | Notas |
|---------|--------------|-------|
| Legal content i18n | `feature/legal-i18n` | Columna `locale` en tabla de legal content para multi-idioma |
| GDPR anonymization | `feature/gdpr-anonymization` | `cleanup_user_references()` y `cleanup_expired_retention()` — pendiente antes de expansión a mercados con GDPR |
| BatchAdjustmentType `CARGA_ERRONEA` | próxima rama que toque Prisma | Nuevo tipo de ajuste para cuando se activó seguimiento por error. Sin `costAmount`. Cierra los lotes con historial limpio y habilita desactivar tracking. Actualmente el flujo es: reportar con PERDIDA_TOTAL escribiendo motivo en el campo `reason`. |

---

## Detalle: Navi Knowledge Base / In-App FAQ (`feature/navi-knowledge-v1`)

**Por qué:** La app no tiene FAQ ni guía de usuario. Navi puede cubrir ese rol: explicar cómo usar Lanzate Y ofrecer ejecutar la acción en la misma conversación ("¿querés que lo haga yo?"). La documentación vive junto al asistente y se puede extender con el tiempo.

### Paso 1 — Knowledge base en system prompt
- Agregar sección "Guía de Lanzate" a `build-system-prompt.service.ts`
- Cubrir los 10–15 casos más preguntados: habilitar vencimiento, cargar productos, gestionar sucursales, configurar métodos de pago, ver estadísticas, etc.
- Formato: mini-guías en texto estructurado, sin URLs hardcodeadas
- El system prompt crece pero es asumible para 10–15 FAQs

### Paso 2 — Oferta contextual de acción
- Instrucción en system prompt: si el usuario pregunta cómo hacer algo que Navi puede ejecutar (crear producto, editar precio, etc.), al final de la explicación preguntar: *"Si querés, podés decirme los datos y lo hago por vos — nombre, precio y stock son suficientes para empezar."*
- No ejecutar sin datos concretos del usuario; solo ofrecer.

### Versión futura (post-MVP)
- **RAG**: recuperar fragmentos relevantes de documentación completa sin saturar el system prompt
- **Links a secciones de UI**: mostrar rutas reales si se resuelve el hardcoding
- **Docs dinámicos**: base de conocimiento editable desde DB o CMS sin tocar código

---

## Detalle: Barcode Lookup (`feature/barcode-product-lookup`)

Stack de APIs en orden de fallback:

| # | API | Costo | Key | Límite | Cubre |
|---|-----|-------|-----|--------|-------|
| 1 | Open Food Facts | Gratis | No | Sin límite | Alimentos/bebidas global + ARG |
| 2 | Open Beauty Facts | Gratis | No | Sin límite | Cosméticos/cuidado personal |
| 3 | UPCitemdb | Gratis 100/día | Sí (gratis) | 100/día, 6/min | General global (495M+ productos) |
| 4 | ez-catalog (Huggian) | 50/mes gratis | Sí (gratis) | 50/mes | Argentina no-alimenticio |

**Lógica de fallback:**
- Códigos EAN-13 que arrancan en `779` (prefijo ARG) → ez-catalog primero, luego Open Food Facts
- Resto → Open Food Facts → Open Beauty Facts → UPCitemdb → ez-catalog

**Modelo de costos Lanzate:**
- Plan free: 30 lookups/mes por cuenta
- Planes paid: ilimitado (UPCitemdb 100/día cubre bien; ez-catalog paid ~$10-20 USD/mes a escala)

**Descartados:** Go-UPC (pago), BarcodeNest (menos datos), Barcodelookup.com (pago), Brocade.io (archivado dic 2025), EcomSource (10/día sandbox).

**Cobertura ARG:** Open Food Facts cubre marcas masivas (Arcor, Mastellone, Molinos) pero débil en marcas chicas sin código GS1 oficial. ez-catalog es el único con foco local real para no-alimenticios argentinos.

---

## Versión actual
**v0.66.0** — post product-expiry-polish
