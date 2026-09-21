# Spec Requirements: Polish Sprint v0.55

## Initial Description

Polish sprint de las últimas 3 features (sale-events v0.52, product-expiry v0.53, social-share v0.54).

Objetivos:

1) Mejorar UX/UI del flyer generator (fondo con color primario del store, tipografía del precio, posibles elementos gráficos).

2) Revisar y mejorar la coexistencia entre sale-events y product-expiry (conflictos visuales, estados que se pisan, producto vencido en campaña activa).

3) Mejorar el buscador de productos en el formulario de creación de campañas/ofertas — actualmente trae todos los productos y en tiendas con 1000+ productos satura el popup. Necesita búsqueda lazy/paginada o virtual scroll.

4) Revisión completa de los tres features para detectar cualquier otro punto de mejora UX/UI o bug menor que se haya escapado.

## Requirements Discussion

### First Round Questions

**Q1:** Para el flyer generator, ¿el fondo debería usar el `primaryColor` del StoreTheme en lugar del `backgroundColor` actual? ¿Se calcula contraste automático (WCAG) para el texto, o se mantiene el `textColor` fijo? ¿El elemento gráfico decorativo de fondo podría ser una variante oscurecida/aclarada del mismo `primaryColor`?
**Answer:** Fondo con `primaryColor` del StoreTheme (reemplaza `backgroundColor`). Texto con contraste automático vía cálculo WCAG de luminancia (blanco/negro según corresponda). Elemento gráfico de fondo con variante oscurecida/aclarada del mismo `primaryColor`. Sin gradientes complejos ni patrones externos.

Importante: el cálculo de contraste debe aplicarse a toda la jerarquía tipográfica del flyer — no solo al precio, sino también a dateRange, scopeLine y tagline (que hoy usan opacity: 0.75 sobre theme.textColor y quedarían ilegibles sobre un fondo primaryColor oscuro).

Fuera de scope: arreglar el sistema de theming general del store.

**Q2:** Para producto vencido en campaña activa: ¿la alerta debe aparecer en la fila de la tabla de campañas, en el detalle de la campaña, o en ambos? ¿Debería el sistema excluir automáticamente productos vencidos de las campañas, o solo alertar al admin?
**Answer:** Badge/alerta de solo lectura en la fila de la tabla de campañas (no solo en el detalle). Sin exclusión automática del producto ni cambios al storefront en V1.

Antes de implementar: analizar el costo del join. El query actual de campañas ya hace include de saleEventProducts con sus productos. Sumar un join a ProductExpiryBatch puede ser pesado con scope ALL_STORE. Alternativa a evaluar: campo `hasExpiredProducts: boolean` computado en background en vez de join en tiempo real.

Fuera de scope: integración profunda entre product-expiry y sale-events, exclusión automática, cambios de storefront.

**Q3:** Para el buscador de productos en campañas: ¿el nuevo buscador debe funcionar igual que el del POS (lazy search con debounce), o hay diferencias de comportamiento (multi-selección, filtros adicionales)? ¿Qué umbral de caracteres y cuántos resultados por página?
**Answer:** Reemplazar `getStoreProductsForSelect` (trae todo) por lazy search server-side con debounce (2+ caracteres → 20-30 resultados), portando el patrón de `features/pos/`.

Diferencia clave a resolver: el buscador del POS es selección única ("agregar uno a la vez al carrito"), mientras que el selector de campañas necesita multi-selección con checkboxes. Requiere adaptación real, no reutilización directa.

Sin virtual scroll.

**Q4:** Para la advertencia de vencimiento, ¿el ícono de warning debe aparecer en la fila de la tabla del listado de campañas (admin), en el detalle de campaña, o en ambos?
**Answer:** Ícono de warning en la fila de la tabla del listado de campañas (confirmado en la fila, no solo en el detalle).

**Q5:** ¿Hay bugs conocidos en los tres features (sale-events, product-expiry, social-share) que debamos incluir en el scope de este sprint?
**Answer:** Sin bugs adicionales fuera de lo que ya detectaste en el análisis de código.

**Q6:** ¿Qué queda explícitamente fuera del scope de este sprint?
**Answer:** Schema de DB, lógica de pricing, storefront público, sistema de theming general del store.

### Existing Code to Reference

**Similar Features Identified:**
- Feature: POS product search - Path: `features/pos/` — lazy search con debounce, patrón a portar al selector de campañas
- Feature: Sale Events table - Path: `features/sale-events/` — tabla de campañas donde se agrega el badge/warning de producto vencido
- Feature: Product Expiry - Path: `features/product-expiry/` — lógica de vencimiento y batches a referenciar para el join o campo computado
- Feature: Social Share / Flyer Generator - Path: `features/social-share/` (incluyendo flyer service y generate-flyer-dialog) — componente a modificar para el nuevo theming

### Follow-up Questions

No se realizaron preguntas de seguimiento.

## Visual Assets

### Files Provided:

No visual assets provided.

### Visual Insights:

No visual assets provided.

## Requirements Summary

### Functional Requirements

**Flyer Generator — Theming con primaryColor:**
- Reemplazar `backgroundColor` del flyer por `primaryColor` del StoreTheme
- Calcular color de texto (blanco o negro) automáticamente usando luminancia WCAG
- El cálculo de contraste aplica a TODA la jerarquía tipográfica: precio, dateRange, scopeLine y tagline
- Nota: dateRange, scopeLine y tagline hoy usan `opacity: 0.75` sobre `theme.textColor`; deben migrarse al nuevo sistema de contraste para no quedar ilegibles
- Elemento gráfico decorativo de fondo: variante oscurecida/aclarada del mismo `primaryColor`
- Sin gradientes complejos ni patrones externos

**Sale Events + Product Expiry — Coexistencia:**
- Mostrar badge/ícono de warning de solo lectura en la fila de la tabla de campañas cuando la campaña contiene al menos un producto vencido
- Alerta solo informativa para el admin; sin exclusión automática de productos ni cambios al storefront
- Antes de implementar el join: analizar costo de performance. El query actual ya hace include de saleEventProducts con sus productos; agregar join a ProductExpiryBatch con scope ALL_STORE puede ser costoso
- Alternativa a evaluar: campo `hasExpiredProducts: boolean` computado en background en vez de join en tiempo real
- Decisión sobre join vs. campo computado debe quedar documentada en la spec técnica

**Buscador de Productos en Selector de Campañas:**
- Reemplazar `getStoreProductsForSelect` (carga todos los productos) por lazy search server-side
- Patrón base a portar: `features/pos/` (debounce, threshold mínimo de caracteres)
- Threshold: 2+ caracteres para disparar la búsqueda
- Resultados por página: 20-30 items
- Diferencia crítica: el selector de campañas requiere multi-selección con checkboxes; el POS es selección única. Requiere adaptación real, no reutilización directa del componente del POS
- Sin virtual scroll

### Reusability Opportunities

- Patrón de lazy search con debounce de `features/pos/` — portar y adaptar para multi-selección
- Componentes de tabla existentes en `features/sale-events/` para agregar la columna/celda de badge
- Lógica de batches de `features/product-expiry/` para determinar si un producto está vencido
- Componentes de flyer existentes en `features/social-share/` — modificar in-place, no reescribir

### Scope Boundaries

**In Scope:**
- Flyer generator: fondo con `primaryColor`, contraste automático WCAG para toda la tipografía, elemento decorativo con variante del `primaryColor`
- Sale Events: badge/warning de solo lectura en fila de tabla cuando hay productos vencidos en la campaña
- Selector de productos en campañas: lazy search server-side con debounce, multi-selección con checkboxes, 2+ chars / 20-30 resultados
- Análisis y decisión documentada sobre join en tiempo real vs. campo `hasExpiredProducts` computado en background

**Out of Scope:**
- Sistema de theming general del store
- Schema de base de datos (nuevas tablas o columnas)
- Lógica de pricing
- Storefront público
- Exclusión automática de productos vencidos de campañas activas
- Cambios al storefront cuando un producto vencido está en una campaña
- Integración profunda entre product-expiry y sale-events más allá del badge informativo
- Virtual scroll en el selector de productos

### Technical Considerations

- El cálculo de contraste WCAG debe implementarse como utilidad pura (función) para poder aplicarse a múltiples elementos del flyer
- El campo `hasExpiredProducts: boolean` en background es la alternativa preferida al join en tiempo real si el análisis de costo confirma que el join es prohibitivo con scope ALL_STORE
- El buscador lazy de campañas debe ser una adaptación del patrón del POS, no una copia directa, dado que necesita multi-selección
- Convención de código del proyecto: solo funciones (nunca clases), imports con `@/`, types en `types/`, componentes solo via actions
- Stack técnico: Next.js 16, feature-based architecture
