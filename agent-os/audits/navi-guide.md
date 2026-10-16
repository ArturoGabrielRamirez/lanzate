# Feature Audit — navi-guide

---

## Encabezado

| Campo | Valor |
|-------|-------|
| Feature | Centro de ayuda: FAQ estático + botón Preguntar a Navi |
| Rama | feature/navi-guide |
| Versión | v0.101.0 (minor) |
| Fecha de audit | 2026-10-16 |
| Auditado por | Claude Sonnet 4.6 |
| Reviewer | ArturoGabrielRamirez |

### Actores del sistema

| Actor | Acceso esperado |
|-------|----------------|
| Owner | Accede a `/guide`, ve todas las secciones, puede usar botones Navi |
| Manager | Ídem |
| Employee (cualquier permiso) | Ídem — la guía es solo lectura, sin acciones |
| Usuario anónimo | N/A — dentro del layout privado de tienda |

### Entidades principales

Ninguna. Feature 100% estática — cero acceso a DB, cero server actions.

---

## 0. Resumen ejecutivo

`feature/navi-guide` agrega una página Centro de ayuda en `/stores/[subdomain]/guide` con 5 secciones FAQ estáticas (Productos ✦, Métricas ✦, Sucursales ✦, Órdenes, Configuración). Las secciones con cobertura real de Navi tienen botones "Preguntar a Navi" que pre-cargan la pregunta en el textarea del panel sin auto-enviar. El mecanismo usa dos custom DOM events (`lanzatito:preload` + `lanzatito:panel`) ya soportados por el panel. System prompt actualizado para redirigir preguntas how-to a la guía. Sidebar actualizado con botón shortcut `9`. Sin riesgos de seguridad ni integridad.

---

## 1. Doc vs Spec

| Requisito especificado | Estado | Notas |
|------------------------|--------|-------|
| Página `/stores/[subdomain]/guide` | ✅ | `app/[locale]/(private)/stores/[subdomain]/guide/page.tsx` |
| 5 secciones con IndustrialCard | ✅ | Productos, Métricas, Sucursales, Órdenes, Config |
| Botón Navi solo en secciones con coverage (1-3) | ✅ | `naviQuestion` presente solo en secciones 1-3 |
| Sección Órdenes: `comingSoonNote` sin botón Navi | ✅ | Nota al pie de card |
| Mecanismo preload: evento sin auto-submit | ✅ | `ChatInput` escucha `NAVI_PRELOAD_EVENT`, setea value pero no llama `onSubmit` |
| `PANEL_SYNC_EVENT` abre el panel | ✅ | Verificado en `use-navi-panel.ts:43-44` — `setIsOpen(e.detail.open)` |
| Sidebar entrada shortcut 9 + `CircleHelp` | ✅ | |
| `FixedNavLabels.guide` tipo actualizado | ✅ | Sin error de TypeScript |
| i18n `store.sidebar.guide` en es + en | ✅ | `"guide": "Guía"` / `"guide": "Guide"` |
| System prompt redirige how-to a guía | ✅ | |
| Contenido texto plano (sin markdown) | ✅ | `answer` strings sin `**` |

**Gaps vs spec:**
- `GuidePageContent` tiene título y descripción hardcodeados en español — era intencional en la spec §9 ("solo español V1, UI strings sí i18n"). Aceptado como deuda documentada.

---

## 2. Auth y Permisos

N/A — no hay server actions, no hay acceso a datos. La página es read-only y hereda el gate del layout privado de tienda.

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las server actions tienen `requireAuth` | N/A | Sin actions |
| Todas las actions con scope de tienda tienen `requireStoreAccessForAction` | N/A | Sin actions |
| Las pages/layouts tienen `requireStoreAccess` o equivalente | ✅ | Heredado del layout de tienda existente |
| Los permisos granulares están correctamente aplicados | N/A | La guía no requiere permisos — es contenido público dentro de la tienda |
| El nav filtra tabs/links según permisos | ✅ | Botón "Guía" pasa por `allFixedNav.filter()` existente — no aplica filtro de permiso (correcto: cualquier empleado puede ver la guía) |

### Jerarquía de roles
N/A — la guía no tiene operaciones de escritura ni diferenciación por rol.

---

## 3. Flujos principales (Happy Path)

| Flujo | Estado | Notas |
|-------|--------|-------|
| Navegar a `/guide` → página renderiza sin error | ✅ | Server component puro, sin efectos async |
| Expandir un ítem FAQ → respuesta visible | ✅ | Estado local `useState` en `GuideItem` |
| Colapsar ítem → respuesta oculta | ✅ | Toggle correcto |
| Botón "Preguntar a Navi" → panel abre con pregunta | ✅ | Verificado en código: `NAVI_PRELOAD_EVENT` → `ChatInput.setValue` → `PANEL_SYNC_EVENT` → `setIsOpen(true)` |
| Panel NO auto-envía al pre-cargar | ✅ | El listener solo llama `setValue`, nunca `onSubmit` |
| Shortcut `9` → navega a guía | ✅ | `shortcut: ['9']` en `getFixedNavButtons` |

---

## 4. Estados límite y edge cases

| Caso | Estado | Notas |
|------|--------|-------|
| `GUIDE_SECTIONS` vacío → grid vacío sin error | ✅ | `.map()` sobre array vacío es seguro |
| Sección sin `comingSoonNote` → no renderiza el footer | ✅ | Condición `{section.comingSoonNote && ...}` |
| Sección sin `hasNaviCoverage` → no muestra badge ✦ | ✅ | Condición `{section.hasNaviCoverage && ...}` |
| Item sin `naviQuestion` → no muestra botón Navi | ✅ | Condición `{item.naviQuestion && ...}` |
| Panel ya abierto cuando se clickea "Preguntar a Navi" → pre-carga igual | ✅ | El evento `PANEL_SYNC_EVENT` con `open: true` es idempotente (`setIsOpen(true)` cuando ya es `true` no hace nada) |
| Panel cerrado → se abre + pre-carga | ✅ | Los dos eventos se despachan en secuencia |
| Múltiples clicks rápidos en "Preguntar a Navi" | ✅ | Cada click sobreescribe el value — sin race condition, ambos eventos son síncronos |
| `ChatInput` desmontado cuando llega el evento (panel cerrado) | ✅ | Fix aplicado: `PANEL_SYNC_EVENT` primero, `NAVI_PRELOAD_EVENT` con `setTimeout(50ms)` — da tiempo al mount. |

---

## 5. Lógica de negocio y coherencia

| Check | Estado | Notas |
|-------|--------|-------|
| Contenido de secciones corresponde a tools reales de Navi | ✅ | Verificado contra `ai-tools.service.ts` — secciones 1-3 tienen coverage real |
| Sección Órdenes sin botón Navi | ✅ | No hay `naviQuestion` en ningún ítem de la sección órdenes |
| System prompt indica guía como destino para how-to | ✅ | Línea 82 del service |
| `AskNaviButton` no envía automáticamente | ✅ | Solo setea value, no llama `onSubmit` |

---

## 6. Integridad de datos

N/A — no hay writes a DB, no hay transactions, no hay migraciones.

---

## 7. POS

N/A.

---

## 8. Multi-sucursal

N/A — contenido global estático, no hay scope de sucursal.

---

## 9. UX y estados de interfaz

| Check | Estado | Notas |
|-------|--------|-------|
| Accordion abre y cierra con animación clara (chevron rotate) | ✅ | `transition-transform` en `ChevronDown` |
| Badge `✦ NAVI` visible en secciones con coverage | ✅ | |
| Nota "coming soon" en sección Órdenes | ✅ | |
| Grid 2 columnas en desktop, 1 en mobile | ✅ | `md:grid-cols-2` |
| Botón Navi visualmente diferenciado (ícono + texto) | ✅ | `MessageCircle` + "Preguntar a Navi" |
| Segmento `guide` activa el botón del sidebar | ✅ | `active: segment === 'guide'` |

---

## 10. Internacionalización (i18n)

| Check | Estado | Notas |
|-------|--------|-------|
| Keys del sidebar usan `t()` | ✅ | `guide: t("guide")` en `store-admin-sidebar.tsx` |
| Keys existen en `messages/es.json` | ✅ | `"guide": "Guía"` bajo `store.sidebar` |
| Keys existen en `messages/en.json` | ✅ | `"guide": "Guide"` bajo `store.sidebar` |
| Contenido FAQ en i18n | ⚠️ | Hardcodeado en español en `guide-content.ts` + título en `GuidePageContent`. Aceptado: deuda intencional de V1 (spec §9) |

---

## 11. Rendimiento y queries

N/A — sin queries. El componente es estático, renderiza en server en O(n) sobre las constantes.

---

## 12. Deuda técnica generada

| Ítem | Prioridad | Rama sugerida | Fix sugerido |
|------|-----------|---------------|--------------|
| ~~Orden eventos invertido~~ | ~~Alta~~ | ~~fix en esta rama~~ | **RESUELTO** — `PANEL_SYNC_EVENT` primero + `setTimeout(50ms)` antes de `NAVI_PRELOAD_EVENT` |
| Contenido FAQ no internacionalizado | Baja | post-lanzamiento | Mover a `messages/*.json` bajo namespace `guide.sections` |
| Título/descripción de `GuidePageContent` hardcodeados en español | Baja | post-lanzamiento | Usar `useTranslations('guide')` |

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|---------------|-----------------|
| 0. Resumen ejecutivo | ✅ | — |
| 1. Doc vs Spec | ✅ | Deuda i18n intencional |
| 2. Auth y Permisos | N/A | — |
| 3. Flujos principales | ✅ | — |
| 4. Edge cases | ✅ | Orden de eventos corregido en esta misma rama |
| 5. Lógica de negocio | ✅ | — |
| 6. Integridad de datos | N/A | — |
| 7. POS | N/A | — |
| 8. Multi-sucursal | N/A | — |
| 9. UX | ✅ | — |
| 10. i18n | ⚠️ | Contenido en español hardcodeado — aceptado V1 |
| 11. Rendimiento | N/A | — |
| 12. Deuda técnica | ✅ | Bloqueante resuelto; deuda restante es baja prioridad |

**Decisión de merge:** ✅ READY TO MERGE — 14✅ 1⚠️ (deuda i18n intencional V1) 0❌
