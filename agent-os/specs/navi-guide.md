# Spec — feature/navi-guide

**Fecha:** 2026-10-16  
**Branch base:** dev (v0.100.5)  
**Rama:** feature/navi-guide  
**Versión objetivo:** v0.101.0 (minor — nueva página)

---

## 1. Problema que resuelve

Navi hoy solo puede ayudar con productos, sucursales y métricas — pero no hay ningún lugar en la app donde el usuario sepa esto. El resultado: usuarios que descubren Navi por accidente, no saben qué pedirle, y se frustran cuando no puede ayudarlos con órdenes o pagos.

Esta feature crea el **Centro de ayuda** de Lanzate: una página por tienda con respuestas estáticas para el 80% de dudas frecuentes, más botones de "Preguntar a Navi" en las secciones donde Navi tiene cobertura real. Cero quota para preguntas frecuentes. Navi como escalado opcional, no default.

---

## 2. Alcance

### Incluido en esta rama

- Página `/stores/[subdomain]/guide` con contenido estático de FAQ
- Botón "Preguntar a Navi" por pregunta — solo donde Navi tiene tool coverage real
- Mecanismo de pre-carga: abre el panel Navi y pre-llena el input (sin auto-enviar)
- Entrada en el sidebar fijo de la tienda (shortcut `9`)
- i18n completo: `es` + `en`
- Estilo: sistema IndustrialCard (corner marks, mono data-plate)

### Excluido (diferido)

- Zustand global para estado del panel (ver `feature/navi-context-persistence`)
- Botones en secciones sin cobertura (órdenes, pagos, empleados) — se agregan cuando lleguen los tools
- Búsqueda dentro de la guía
- Links a guía desde tooltips de ayuda en otras páginas
- Integración con WhatsApp

---

## 3. Cobertura real de Navi (fuente de verdad)

Derivada de `features/ai-assistant/services/ai-tools.service.ts`:

| Área | Tools | Navi puede |
|------|-------|------------|
| **Productos** | `list_products`, `create_product`, `edit_product` | Consultar, crear, editar, buscar |
| **Sucursales** | `list_branches` | Listar con nombre, dirección, ID |
| **Métricas** | `get_stats` | Ingresos + pedidos 30 días, top productos, variación |
| Órdenes | — | ❌ ninguna |
| Pagos/Reembolsos | — | ❌ ninguna |
| Empleados | — | ❌ ninguna |
| MercadoPago | — | ❌ ninguna |
| Vencimientos | — | ❌ ninguna |

Solo las 3 primeras áreas tienen botón "Preguntar a Navi".

---

## 4. Estructura de la página

```
/stores/[subdomain]/guide
```

### Cabecera

```
[IndustrialCard tag="LANZATE — GUÍA" rev="v1"]
  Título: "Centro de ayuda"
  Descripción: "Respuestas frecuentes sobre tu tienda. Navi puede ayudarte con lo que está marcado ✦"
```

### Secciones — una IndustrialCard por área temática

Cada sección tiene:
- Tag del área (ej. `PRODUCTOS — 01`)
- Lista de preguntas con respuesta expandible (accordion)
- Botón "Preguntar a Navi" en preguntas con coverage (aparece junto a la respuesta)

#### Sección 1 — Productos ✦ (cobertura Navi)

| Pregunta | Respuesta estática | Botón Navi |
|----------|-------------------|------------|
| ¿Cómo agrego un producto? | Andá a **Productos → +** o decile a Navi "Quiero crear un producto". Necesitás nombre, precio y stock. | "Crear un producto nuevo" |
| ¿Cómo edito el precio de un producto? | Desde la lista, tocá el producto y editá el campo precio. O decile a Navi el nombre del producto y el nuevo precio. | "Editar el precio de [nombre]" → pregunta libre |
| ¿Cómo busco un producto? | Usá el buscador en la parte superior de Productos, o preguntale a Navi por el nombre. | "Buscar el producto [nombre]" |
| ¿Cómo actualizo el stock? | Desde el detalle del producto, en la card de inventario. También desde Navi si tenés el permiso `can_manage_stock`. | "Actualizar el stock de [nombre]" |
| ¿Puedo ver todos mis productos? | Sí — en la sección Productos están todos los activos. Navi puede listártelos también. | "¿Cuántos productos activos tengo?" |

#### Sección 2 — Métricas y ventas ✦ (cobertura Navi)

| Pregunta | Respuesta estática | Botón Navi |
|----------|-------------------|------------|
| ¿Cómo veo mis ventas del mes? | En **Analytics** o preguntándole a Navi. Muestra ingresos, pedidos y variación vs mes anterior. | "¿Cuánto vendí en los últimos 30 días?" |
| ¿Cuáles son mis productos más vendidos? | Analytics → sección productos. Navi puede darte el top 5 por unidades. | "¿Cuáles son mis productos más vendidos?" |
| ¿Por qué bajaron mis ventas? | Navi puede mostrarte los números, pero el análisis de causas es tuyo. Compará períodos en Analytics. | "Mostrame mis métricas de ventas" |

#### Sección 3 — Sucursales ✦ (cobertura Navi)

| Pregunta | Respuesta estática | Botón Navi |
|----------|-------------------|------------|
| ¿Cómo veo mis sucursales? | En **Operaciones → Sucursales**. Navi puede listártelas con nombre y dirección. | "¿Cuáles son mis sucursales?" |
| ¿Cómo agrego una sucursal? | Desde Operaciones → Sucursales → Agregar. Navi todavía no puede crear sucursales. | — (sin botón) |
| ¿Qué es la sucursal principal? | Es la sucursal por defecto del POS y la que recibe el stock inicial. No se puede eliminar. | — |

#### Sección 4 — Órdenes (sin cobertura Navi aún)

Solo respuestas estáticas, sin botones Navi. Nota al final de la card: *"Navi podrá consultar órdenes en una próxima actualización."*

| Pregunta | Respuesta estática |
|----------|-------------------|
| ¿Cómo proceso una orden? | En **Órdenes → [ID de orden]**. Podés cambiar el estado, agregar pagos o emitir reembolso. |
| ¿Cómo cancelo una orden? | Desde el detalle de la orden → botón "Cancelar". Solo disponible si la orden no fue completada. |
| ¿Cómo hago un reembolso? | Desde el detalle de la orden → "Devolver". Podés procesar por MercadoPago o registrar un reembolso manual. |

#### Sección 5 — Configuración (sin cobertura Navi aún)

| Pregunta | Respuesta estática |
|----------|-------------------|
| ¿Cómo conecto MercadoPago? | En **Configuración → Pagos → MercadoPago**. |
| ¿Cómo cambio el nombre de la tienda? | **Configuración → General**. |
| ¿Cómo invito a un empleado? | **Operaciones → Empleados → Invitar**. |

---

## 5. Mecanismo de pre-carga Navi (sin Zustand)

### Problema
El panel Navi vive en el layout de la tienda. La guía necesita poder decirle "abrí y ponés esta pregunta en el input" sin Zustand global.

### Solución: DOM custom event + localStorage fallback

```typescript
// Nuevo evento en ai-assistant.constants.ts
export const NAVI_PRELOAD_EVENT = 'lanzatito:preload';

// Shape del detail
interface NaviPreloadEventDetail {
  question: string;
}
```

**Flujo al presionar "Preguntar a Navi":**
1. `window.dispatchEvent(new CustomEvent(NAVI_PRELOAD_EVENT, { detail: { question } }))`
2. `window.dispatchEvent(new CustomEvent(PANEL_SYNC_EVENT, { detail: { open: true } }))` (ya existe)
3. El `AiAssistantPanel` escucha `NAVI_PRELOAD_EVENT` → setea el valor del input (no lo envía)
4. El panel se abre con la pregunta pre-cargada y el cursor en el input

**¿Qué hay que modificar en el panel?**  
`features/ai-assistant/components/ai-assistant-panel/ai-assistant-panel.tsx` — agregar un `useEffect` que escuche `NAVI_PRELOAD_EVENT` y llame al setter del input.

El setter del input depende de cómo está manejado hoy el estado del textarea. Si usa estado local `useState`, el effect simplemente hace `setInputValue(question)`. Si usa ref, hace `ref.current.value = question`.

### Comportamiento del botón

```typescript
function AskNaviButton({ question }: { question: string }) {
  const handleClick = () => {
    window.dispatchEvent(new CustomEvent(NAVI_PRELOAD_EVENT, { detail: { question } }));
    window.dispatchEvent(new CustomEvent(PANEL_SYNC_EVENT, { detail: { open: true } }));
  };
  return <Button variant="ghost" size="sm" onClick={handleClick}>Preguntar a Navi ✦</Button>;
}
```

---

## 6. Entrada en el sidebar

Agregar en `getFixedNavButtons` (shortcut `9`):

```typescript
{
  icon: <CircleHelp className="size-5" />,
  label: labels.guide,
  href: `${storeBase}/guide`,
  active: segment === 'guide',
  shortcut: ['9'],
}
```

**i18n keys necesarias (FixedNavLabels):**
- `es`: `guide: "Guía"`
- `en`: `guide: "Guide"`

---

## 7. Estructura de archivos

```
app/[locale]/(private)/stores/[subdomain]/guide/
  page.tsx                           ← Server component, no auth beyond layout

features/guide/
  components/
    guide-page-content.tsx           ← Client component (accordion state)
    guide-section.tsx                ← IndustrialCard wrapper con lista de ítems
    guide-item.tsx                   ← Pregunta + respuesta expandible + botón Navi
    ask-navi-button.tsx              ← Botón que despacha los custom events
    index.ts
  constants/
    guide-content.ts                 ← Contenido estático de FAQ en español + inglés
    index.ts
  types/
    guide.types.ts
```

**No hay actions, services ni data** — la guía es 100% estática. Sin queries a DB.

---

## 8. Tipos

```typescript
// features/guide/types/guide.types.ts

export interface GuideItem {
  id: string;
  question: string;
  answer: string;           // puede incluir markdown básico (bold, listas)
  naviQuestion?: string;    // si presente → mostrar botón "Preguntar a Navi"
}

export interface GuideSection {
  id: string;
  tag: string;              // mono data-plate label, ej. "PRODUCTOS — 01"
  title: string;
  hasNaviCoverage: boolean; // true → muestra badge "✦ Navi disponible"
  comingSoon?: string;      // si present → nota "Navi podrá X en una próxima actualización"
  items: GuideItem[];
}
```

---

## 9. Internacionalización

### Claves en `messages/es.json` y `messages/en.json`

Bajo namespace `guide`:

```json
{
  "guide": {
    "title": "Centro de ayuda",
    "description": "Respuestas frecuentes sobre tu tienda. Navi puede ayudarte con lo que está marcado ✦.",
    "askNavi": "Preguntar a Navi",
    "comingSoonNavi": "Navi podrá {feature} en una próxima actualización.",
    "naviCoverage": "✦ Navi disponible",
    "sections": { ... }   // ver constants/guide-content.ts — las keys van aquí
  }
}
```

El contenido de las preguntas y respuestas va directamente en el objeto `GuideSection[]` exportado desde `guide-content.ts` (en español). Para inglés se crea una constante paralela `GUIDE_SECTIONS_EN`. La página detecta el locale y usa la correcta.

**Alternativa más simple** (recomendada para V1): todo el contenido solo en español. La internacionalización del contenido se deja para una v2 cuando haya más volumen. Las keys de UI (`title`, `description`, `askNavi`) sí van bilingüe.

---

## 10. Ruta y acceso

- **Ruta:** `app/[locale]/(private)/stores/[subdomain]/guide/page.tsx`
- **Auth:** heredada del layout de tienda — no necesita gate adicional
- **Permisos:** accesible por Owner, Manager y cualquier Employee (es solo lectura)
- **No hay datos sensibles:** el contenido es estático, no muestra info de la tienda

---

## 11. Decisiones de diseño

| Decisión | Opción elegida | Razón |
|----------|---------------|-------|
| ¿Accordion o todo expandido? | Accordion — uno a la vez | Evita scroll excesivo con 15+ preguntas |
| ¿Botón Navi dentro del accordion o fuera? | Dentro, visible al expandir | No ocupa espacio cuando el ítem está cerrado |
| ¿Una card por sección o todo en una? | Una IndustrialCard por sección | Más legible, permite scroll por sección |
| ¿Contenido i18n o solo español V1? | Solo español V1 | Reduce complejidad; inglés en v2 |
| ¿Ruta en sidebar o floating button? | Sidebar, shortcut 9 | Consistente con el resto de la navegación |
| ¿Pre-carga con event o Zustand? | Custom event (`lanzatito:preload`) | Zustand viene en `navi-context-persistence` |

---

## 11b. Navi → Guía (system prompt, Opción A)

Se agrega una instrucción al system prompt en `build-system-prompt.service.ts`:

> *"Si el usuario pregunta cómo hacer algo que no podés ejecutar con tus herramientas (por ejemplo: cómo conectar MercadoPago, cómo cancelar una orden, cómo invitar un empleado), indicale que puede encontrar la respuesta en el Centro de ayuda de su tienda (menú lateral → Guía) y mencioná qué sección corresponde. No inventes el proceso — envialo a la guía."*

Esto no consume herramientas ni datos. Es solo instrucción de comportamiento. La Opción B (pre-filtro de intención sin LLM) queda diferida a `feature/navi-intent-routing`.

---

## 12. Qué NO hace esta feature

- No crea un chatbot FAQ (respuestas estáticas, no LLM)
- No trackea qué preguntas abre el usuario
- No sugiere preguntas basado en la página actual
- No tiene buscador interno
- No muestra si Navi tiene quota disponible antes de que el usuario haga click

---

## 13. Criterios de aceptación

- [ ] `/stores/[subdomain]/guide` carga sin error en auth y sin auth
- [ ] Las 5 secciones renderizan con su contenido correcto
- [ ] El accordion abre y cierra correctamente
- [ ] El botón "Preguntar a Navi" despacha el evento y el panel se abre con la pregunta pre-cargada
- [ ] El panel NO envía la pregunta automáticamente — el usuario debe presionar enviar
- [ ] Las secciones sin cobertura (Órdenes, Config) NO tienen botón Navi
- [ ] El sidebar muestra "Guía" con shortcut 9
- [ ] Funciona en mobile (stacking de cards, botones accesibles)
- [ ] i18n: no hay strings hardcodeados en español en los componentes

---

## 14. Deuda conocida al nacer

| Ítem | Rama futura |
|------|-------------|
| Zustand para pre-carga más robusta (sin event race conditions en SSR) | `feature/navi-context-persistence` |
| Botones Navi en órdenes/pagos cuando existan los tools | `feature/navi-orders-tool` + `feature/navi-mp-tool` |
| Inglés para el contenido de FAQ | post-lanzamiento |
| Buscador dentro de la guía | post-lanzamiento |
