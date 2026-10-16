# Tasks — feature/navi-guide

**Spec:** `agent-os/specs/navi-guide.md`  
**Branch:** feature/navi-guide  
**Estado:** pendiente

---

## Orden de implementación

Las tasks están numeradas en orden de dependencias. Las marcadas con el mismo número pueden hacerse en paralelo.

---

### TASK 01 — Constante NAVI_PRELOAD_EVENT

**Archivo:** `features/ai-assistant/constants/ai-assistant.constants.ts`

Agregar al final del bloque de constantes de sync/panel (cerca de `PANEL_SYNC_EVENT`):

```typescript
/**
 * DOM custom event name used to pre-load a question into Navi's input.
 * Detail shape: { question: string }
 * The panel listens for this and sets the textarea value without auto-submitting.
 */
export const NAVI_PRELOAD_EVENT = 'lanzatito:preload';
```

**Dependencias:** ninguna.

---

### TASK 02 — Preload listener en ChatInput

**Archivo:** `features/ai-assistant/components/ai-assistant-panel/chat-input.tsx`

Agregar un `useEffect` que escuche `NAVI_PRELOAD_EVENT` y pre-cargue el valor en el textarea **sin enviarlo**.

El estado del input vive en `value`/`setValue` y `valueRef` dentro de este componente — el lugar exacto para el listener. Ya tiene `textareaRef` para el focus.

```typescript
import { NAVI_PRELOAD_EVENT } from '@/features/ai-assistant/constants/ai-assistant.constants';

// Dentro del componente, después del useEffect de focus:
useEffect(() => {
  function handlePreload(e: Event) {
    const detail = (e as CustomEvent<{ question: string }>).detail;
    if (!detail?.question) return;
    valueRef.current = detail.question;
    setValue(detail.question);
    textareaRef.current?.focus();
  }
  window.addEventListener(NAVI_PRELOAD_EVENT, handlePreload);
  return () => window.removeEventListener(NAVI_PRELOAD_EVENT, handlePreload);
}, []); // sin dependencias — los refs son estables
```

**Verificación:** después de implementar, al disparar manualmente el evento desde la consola del browser con `window.dispatchEvent(new CustomEvent('lanzatito:preload', {detail:{question:'test'}}))`, el textarea debe mostrar "test" y el panel debe recibir el foco.

**Dependencias:** TASK 01.

---

### TASK 03 — System prompt: instrucción guía

**Archivo:** `features/ai-assistant/services/build-system-prompt.service.ts`

En la sección de `Restricciones` del prompt (después de la línea "Si el usuario pregunta algo fuera del contexto de la tienda, redirigilo amablemente"), agregar:

```
- Si el usuario pregunta cómo hacer algo que no podés ejecutar con tus herramientas (cómo conectar MercadoPago, cómo cancelar una orden, cómo invitar un empleado, cómo configurar algo, etc.), indicale que puede encontrar la respuesta en el Centro de ayuda de su tienda (menú lateral izquierdo → ícono de ayuda, sección "Guía") y mencioná qué sección corresponde. No inventes el proceso — envialo a la guía.
```

**Dependencias:** ninguna (cambio de string, sin imports nuevos).

---

### TASK 04 — Tipos de la feature guide

**Archivo nuevo:** `features/guide/types/guide.types.ts`

```typescript
export interface GuideItem {
  id: string;
  question: string;
  answer: string;
  naviQuestion?: string; // si está presente → mostrar AskNaviButton
}

export interface GuideSection {
  id: string;
  tag: string;              // mono data-plate, ej. "PRODUCTOS — 01"
  title: string;
  hasNaviCoverage: boolean;
  comingSoonNote?: string;  // nota al pie de la card, solo si no hay coverage
  items: GuideItem[];
}
```

**Dependencias:** ninguna.

---

### TASK 05 — Contenido estático del FAQ

**Archivo nuevo:** `features/guide/constants/guide-content.ts`

Exportar `GUIDE_SECTIONS: GuideSection[]` con las 5 secciones definidas en la spec (§4).

Reglas del contenido:
- `naviQuestion` solo en ítems de las secciones Productos, Métricas y Sucursales
- Sección Órdenes: `hasNaviCoverage: false`, `comingSoonNote: "Navi podrá consultar órdenes en una próxima actualización."`
- Sección Configuración: `hasNaviCoverage: false`, sin `comingSoonNote`
- Los `id` deben ser slugs estables (ej. `"productos-agregar"`, `"metricas-ventas-mes"`)
- El contenido de `answer` puede incluir markdown básico: `**negrita**` y listas `- item`

Contenido completo según spec §4:

```typescript
import type { GuideSection } from '@/features/guide/types/guide.types';

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'productos',
    tag: 'PRODUCTOS — 01',
    title: 'Productos',
    hasNaviCoverage: true,
    items: [
      {
        id: 'productos-agregar',
        question: '¿Cómo agrego un producto?',
        answer: 'Andá a **Productos** en el menú y presioná el botón de agregar. Necesitás nombre, precio y stock mínimo. También podés pedírselo a Navi directamente.',
        naviQuestion: 'Quiero crear un producto nuevo',
      },
      {
        id: 'productos-editar-precio',
        question: '¿Cómo edito el precio de un producto?',
        answer: 'Desde la lista de productos, tocá el producto y editá el campo precio en la card de detalle. O decile a Navi el nombre del producto y el nuevo precio.',
        naviQuestion: 'Editar el precio de un producto',
      },
      {
        id: 'productos-buscar',
        question: '¿Cómo busco un producto?',
        answer: 'Usá el buscador en la parte superior de la sección Productos. También podés preguntarle a Navi por el nombre del producto.',
        naviQuestion: '¿Tengo el producto [nombre]?',
      },
      {
        id: 'productos-stock',
        question: '¿Cómo actualizo el stock?',
        answer: 'Desde el detalle del producto, en la card de inventario. También desde Navi si tenés el permiso de gestión de stock habilitado.',
        naviQuestion: 'Actualizar el stock de un producto',
      },
      {
        id: 'productos-listar',
        question: '¿Puedo ver todos mis productos?',
        answer: 'Sí, en la sección **Productos** están todos los activos. También podés pedirle a Navi que te liste el catálogo completo.',
        naviQuestion: '¿Cuántos productos activos tengo?',
      },
    ],
  },
  {
    id: 'metricas',
    tag: 'MÉTRICAS — 02',
    title: 'Métricas y ventas',
    hasNaviCoverage: true,
    items: [
      {
        id: 'metricas-ventas-mes',
        question: '¿Cómo veo mis ventas del mes?',
        answer: 'Entrá a **Analytics** en el menú lateral. Muestra ingresos totales, cantidad de pedidos y comparación con el período anterior. Navi también puede darte un resumen rápido.',
        naviQuestion: '¿Cuánto vendí en los últimos 30 días?',
      },
      {
        id: 'metricas-mas-vendidos',
        question: '¿Cuáles son mis productos más vendidos?',
        answer: 'En la sección Analytics, bajá hasta la tabla de productos. También podés preguntarle a Navi para un top 5 rápido.',
        naviQuestion: '¿Cuáles son mis productos más vendidos?',
      },
      {
        id: 'metricas-comparar',
        question: '¿Por qué bajaron mis ventas?',
        answer: 'Navi puede mostrarte los números de los últimos 30 días. Para comparar períodos más largos, usá la sección Analytics.',
        naviQuestion: 'Mostrame mis métricas de ventas',
      },
    ],
  },
  {
    id: 'sucursales',
    tag: 'SUCURSALES — 03',
    title: 'Sucursales',
    hasNaviCoverage: true,
    items: [
      {
        id: 'sucursales-listar',
        question: '¿Cómo veo mis sucursales?',
        answer: 'En **Operaciones → Sucursales**. Navi también puede listártelas con nombre y dirección.',
        naviQuestion: '¿Cuáles son mis sucursales?',
      },
      {
        id: 'sucursales-agregar',
        question: '¿Cómo agrego una sucursal?',
        answer: 'Desde **Operaciones → Sucursales → Agregar sucursal**. Por ahora Navi no puede crear sucursales — es una acción que requiere configuración manual.',
      },
      {
        id: 'sucursales-principal',
        question: '¿Qué es la sucursal principal?',
        answer: 'Es la sucursal por defecto del punto de venta y la que recibe el stock inicial. No puede eliminarse, pero podés cambiarle el nombre y dirección.',
      },
    ],
  },
  {
    id: 'ordenes',
    tag: 'ÓRDENES — 04',
    title: 'Órdenes',
    hasNaviCoverage: false,
    comingSoonNote: 'Navi podrá consultar órdenes en una próxima actualización.',
    items: [
      {
        id: 'ordenes-procesar',
        question: '¿Cómo proceso una orden?',
        answer: 'En **Órdenes**, tocá la orden y podés cambiar su estado, agregar pagos o completarla desde el detalle.',
      },
      {
        id: 'ordenes-cancelar',
        question: '¿Cómo cancelo una orden?',
        answer: 'Desde el detalle de la orden, con el botón **Cancelar**. Solo está disponible si la orden no fue completada. Las órdenes canceladas quedan en el historial.',
      },
      {
        id: 'ordenes-reembolso',
        question: '¿Cómo hago un reembolso?',
        answer: 'Desde el detalle de la orden, con el botón **Devolver**. Podés procesar el reembolso por MercadoPago (si el pago fue por esa vía) o registrar uno manual.',
      },
    ],
  },
  {
    id: 'configuracion',
    tag: 'CONFIGURACIÓN — 05',
    title: 'Configuración',
    hasNaviCoverage: false,
    items: [
      {
        id: 'config-mp',
        question: '¿Cómo conecto MercadoPago?',
        answer: 'Andá a **Configuración → Pagos → MercadoPago** y seguí los pasos de autorización. Necesitás una cuenta de MercadoPago activa.',
      },
      {
        id: 'config-nombre-tienda',
        question: '¿Cómo cambio el nombre de la tienda?',
        answer: 'En **Configuración → General**, editá el campo nombre y guardá los cambios.',
      },
      {
        id: 'config-empleado',
        question: '¿Cómo invito a un empleado?',
        answer: 'Desde **Operaciones → Empleados → Invitar empleado**. Ingresá el email y asigná los permisos que necesite.',
      },
    ],
  },
];
```

**Dependencias:** TASK 04.

---

### TASK 06 — Componente AskNaviButton

**Archivo nuevo:** `features/guide/components/ask-navi-button.tsx`

Componente client que dispara los dos eventos: preload + open panel.

```typescript
"use client";

import { MessageCircle } from 'lucide-react';

import {
  NAVI_PRELOAD_EVENT,
  PANEL_SYNC_EVENT,
} from '@/features/ai-assistant/constants/ai-assistant.constants';
import { Button } from '@/features/global/components/button/button';

interface AskNaviButtonProps {
  question: string;
}

export function AskNaviButton({ question }: AskNaviButtonProps) {
  function handleClick() {
    window.dispatchEvent(
      new CustomEvent(NAVI_PRELOAD_EVENT, { detail: { question } })
    );
    window.dispatchEvent(
      new CustomEvent(PANEL_SYNC_EVENT, { detail: { open: true } })
    );
  }

  return (
    <Button variant="ghost" size="sm" onClick={handleClick} className="gap-1.5 text-xs h-7">
      <MessageCircle className="size-3.5" />
      Preguntar a Navi
    </Button>
  );
}
```

**Nota:** El ícono `✦` del spec se implementa como `MessageCircle` (Lucide) para mantener consistencia con los demás botones de la app.

**Dependencias:** TASK 01.

---

### TASK 07 — Componente GuideItem

**Archivo nuevo:** `features/guide/components/guide-item.tsx`

Ítem individual: pregunta colapsable + respuesta + botón Navi opcional. Usa estado local para el expand.

```typescript
"use client";

import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

import { AskNaviButton } from '@/features/guide/components/ask-navi-button';
import type { GuideItem as GuideItemType } from '@/features/guide/types/guide.types';
import { cn } from '@/features/shadcn/utils/cn';

interface GuideItemProps {
  item: GuideItemType;
}

export function GuideItem({ item }: GuideItemProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border-b border-border last:border-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium hover:bg-muted/40 transition-colors"
      >
        <span>{item.question}</span>
        <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform duration-200', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="px-4 pb-3 flex flex-col gap-2">
          {/* Respuesta — renderizar con whitespace-pre-line para saltos de línea */}
          <p className="text-sm text-muted-foreground whitespace-pre-line">{item.answer}</p>
          {item.naviQuestion && <AskNaviButton question={item.naviQuestion} />}
        </div>
      )}
    </div>
  );
}
```

**Nota sobre markdown en `answer`:** V1 usa texto plano con whitespace-pre-line. El negrita `**texto**` del contenido se elimina del guide-content.ts o se usa un componente de texto simple. No agregar react-markdown para esto — es overhead innecesario en una página estática.

**Dependencias:** TASKS 04, 06.

---

### TASK 08 — Componente GuideSection

**Archivo nuevo:** `features/guide/components/guide-section.tsx`

IndustrialCard wrapeando la lista de ítems.

```typescript
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { GuideItem } from '@/features/guide/components/guide-item';
import type { GuideSection as GuideSectionType } from '@/features/guide/types/guide.types';

interface GuideSectionProps {
  section: GuideSectionType;
}

export function GuideSection({ section }: GuideSectionProps) {
  return (
    <IndustrialCard tag={section.tag}>
      <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{section.title}</h2>
        {section.hasNaviCoverage && (
          <span className="font-mono text-[10px] tracking-wide text-primary/70">✦ NAVI</span>
        )}
      </div>

      <div className="divide-y divide-border">
        {section.items.map((item) => (
          <GuideItem key={item.id} item={item} />
        ))}
      </div>

      {section.comingSoonNote && (
        <div className="px-4 py-2 border-t border-border">
          <p className="font-mono text-[10px] text-muted-foreground tracking-wide">{section.comingSoonNote}</p>
        </div>
      )}
    </IndustrialCard>
  );
}
```

**Dependencias:** TASKS 04, 07.

---

### TASK 09 — Componente GuidePageContent

**Archivo nuevo:** `features/guide/components/guide-page-content.tsx`

Shell de la página — recibe las secciones y renderiza la cabecera + grid de cards.

```typescript
import { GuideSection } from '@/features/guide/components/guide-section';
import { GUIDE_SECTIONS } from '@/features/guide/constants/guide-content';

export function GuidePageContent() {
  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <div>
        <h1 className="text-lg font-semibold">Centro de ayuda</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Respuestas frecuentes sobre tu tienda. Las secciones marcadas con{' '}
          <span className="text-primary/70 font-mono">✦ NAVI</span> pueden responderse directamente desde el asistente.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {GUIDE_SECTIONS.map((section) => (
          <GuideSection key={section.id} section={section} />
        ))}
      </div>
    </div>
  );
}
```

**Nota de layout:** 2 columnas en md+, 1 columna en mobile. Las 5 cards quedan como 2+2+1. Si se ven bien en diseño, dejar así; si la última queda muy ancha, agregar `lg:grid-cols-3` o `md:grid-cols-2 lg:grid-cols-[1fr_1fr]`.

**Dependencias:** TASKS 05, 08.

---

### TASK 10 — Index barrel de guide/components

**Archivo nuevo:** `features/guide/components/index.ts`

```typescript
export { GuidePageContent } from './guide-page-content';
export { GuideSection } from './guide-section';
export { GuideItem } from './guide-item';
export { AskNaviButton } from './ask-navi-button';
```

**Dependencias:** TASKS 06, 07, 08, 09.

---

### TASK 11 — Página

**Archivo nuevo:** `app/[locale]/(private)/stores/[subdomain]/guide/page.tsx`

Server component puro — no necesita auth adicional (hereda del layout de tienda).

```typescript
import { GuidePageContent } from '@/features/guide/components';

export default function GuidePage() {
  return <GuidePageContent />;
}
```

**Dependencias:** TASK 09.

---

### TASK 12 — Tipo FixedNavLabels: agregar `guide`

**Archivo:** `features/stores/types/sidebar.types.ts`

Agregar `guide: string` a la interfaz `FixedNavLabels`:

```typescript
export interface FixedNavLabels {
  back: string
  dashboard: string
  products: string
  orders: string
  operations: string
  history: string
  analytics: string
  promotions: string
  settings: string
  guide: string   // ← agregar
}
```

**Dependencias:** ninguna.

---

### TASK 13 — Sidebar constants: botón Guía

**Archivo:** `features/stores/constants/store-admin-sidebar.constants.tsx`

En `getFixedNavButtons`, agregar al final del array (antes del `]`):

```typescript
{
  icon: <CircleHelp className="size-5" />,
  label: labels.guide,
  href: `${storeBase}/guide`,
  active: segment === 'guide',
  shortcut: ['9'],
},
```

`CircleHelp` ya está importado en el componente sidebar (verificado: aparece en `store-admin-sidebar.tsx`). Si no está en `store-admin-sidebar.constants.tsx`, agregar el import de `lucide-react`.

**Dependencias:** TASK 12.

---

### TASK 14 — Sidebar component: label `guide`

**Archivo:** `features/stores/components/store-admin-sidebar.tsx`

En el objeto `fixedNavLabels`, agregar:

```typescript
guide: t("guide"),
```

**Dependencias:** TASK 12.

---

### TASK 15 — i18n: `store.sidebar.guide`

**Archivos:** `messages/es.json` y `messages/en.json`

En la sección `store.sidebar`, agregar la key `guide`:

```json
// es.json
"guide": "Guía"

// en.json
"guide": "Guide"
```

**Dependencias:** ninguna.

---

### TASK 16 — Limpieza del answer content: quitar markdown manual

Al volver a TASK 05 luego de implementar TASK 07, revisar los `answer` del `guide-content.ts` y eliminar el markdown `**negrita**` ya que el componente usa texto plano. Reemplazar con texto directo (ej. `"Andá a Productos en el menú"` en vez de `"Andá a **Productos** en el menú"`).

**Dependencias:** TASK 07 (para saber el renderer final).

---

## Checklist final antes del audit

- [ ] `NAVI_PRELOAD_EVENT` exportado desde constants
- [ ] `ChatInput` recibe y pre-llena el input correctamente (verificado en browser)
- [ ] Panel Navi NO auto-envía al pre-cargar
- [ ] System prompt tiene la instrucción de guía
- [ ] Las 5 secciones renderizan con contenido correcto
- [ ] Solo secciones 1-3 muestran botón "Preguntar a Navi"
- [ ] Sección Órdenes muestra nota "coming soon"
- [ ] Grid responde en mobile (1 col) y desktop (2 col)
- [ ] Sidebar muestra "Guía" con shortcut 9
- [ ] `segment === 'guide'` activa el botón correctamente
- [ ] i18n: `t("guide")` en sidebar no rompe TypeScript (FixedNavLabels actualizado)
- [ ] Sin strings hardcodeados en componentes (todo pasa por guide-content.ts o i18n)
