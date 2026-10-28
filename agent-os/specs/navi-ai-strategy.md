# Estrategia IA / Navi — Análisis y Decisiones Pendientes

**Fecha:** 2026-10-16  
**Contexto:** Sesión de análisis estratégico pre-polish de Navi. No es un spec de implementación — es una fuente de verdad para tomar decisiones antes de picar código.

---

## 1. Estado actual del stack de IA

| Componente | Implementación actual |
|---|---|
| Modelo principal | `gemini-3.8-flash` (configurable via `AI_MODEL_ID`) |
| Modelo resumen | `gemini-2.0-flash-lite` (hardcodeado en `summarize-conversation.service.ts`) |
| Provider SDK | `@ai-sdk/google` via Vercel AI SDK v4 |
| Tools disponibles | 5: `list_products`, `list_branches`, `get_stats`, `create_product`, `edit_product` |
| Quota in-app | FREE=20, PRO=100, ENTERPRISE=1000 mensajes/mes por user |
| Quota WhatsApp | **Comparte el mismo contador** que in-app — se descuenta del dueño de la tienda |
| Retención historial | FREE=7 días, PRO=30 días, ENTERPRISE=90 días |

---

## 2. El problema de Navi: promete más de lo que puede cumplir

### Bubble messages que mienten hoy

```
/orders: "¿Tenés pedidos pendientes para revisar?"
/orders: "¿Necesitás ayuda para gestionar tus órdenes?"
Suggestion chip: "¿Cuáles son mis últimos pedidos?"
```

Navi no tiene ningún tool de órdenes. Si el usuario hace clic, recibe "no tengo acceso a pedidos" — lo opuesto a lo prometido.

### Features del sistema que Navi ignora completamente

| Feature | Existe en la app | Navi la conoce |
|---|---|---|
| Órdenes / POS | ✅ | ❌ |
| Reembolsos | ✅ (v0.100.4) | ❌ |
| MercadoPago (saldo, cobros) | ✅ | ❌ |
| Vencimientos de lotes | ✅ | ❌ |
| Campañas / sale events | ✅ | ❌ |
| Notificaciones | ✅ | ❌ |
| Empleados (detalle) | ✅ | ❌ |
| Transferencias de stock | ✅ | ❌ |

**Conclusión:** El valor real de Navi hoy es exclusivamente gestión de catálogo (crear/editar productos) + stats básicas. Todo lo demás es decoración.

### ¿Tiene sentido el botón "Preguntar a Navi" en la guía dado esto?

**Sí, con condiciones:**
1. La guía muestra respuestas estáticas para el 80% de casos — cero tokens, cero quota.
2. El botón "Preguntar a Navi" pre-carga la pregunta en el input pero **no la envía automáticamente** — el usuario decide si quema un mensaje.
3. A medida que se agregan tools (órdenes, MP, vencimientos), el botón se vuelve más valioso.
4. **No mostrar el botón para secciones donde Navi no tiene cobertura** (e.g., órdenes, pagos) hasta que se implementen esos tools.

---

## 3. Modelo de IA: ¿Gemini o Anthropic?

### Comparativa para el caso de uso de Lanzate

| Criterio | Gemini Flash | Claude Haiku | Claude Sonnet |
|---|---|---|---|
| Costo input | ~$0.075/1M tokens | ~$0.80/1M tokens | ~$3/1M tokens |
| Costo output | ~$0.30/1M tokens | ~$4/1M tokens | ~$15/1M tokens |
| Tool use reliability | Bueno | Muy bueno | Excelente |
| Español | Muy bueno | Bueno | Excelente |
| Streaming | ✅ | ✅ | ✅ |
| Velocidad | Muy rápido | Rápido | Moderado |

**Relación de costo:** Claude Haiku es ~10x más caro que Gemini Flash. Claude Sonnet es ~40x más caro.

### Recomendación para Lanzate

**Mantener Gemini Flash como modelo principal.** Las razones:
- El stack de tools de Navi es simple (5 tools, schemas Zod claros) — no requiere el razonamiento de Sonnet.
- El ahorro de costo permite aumentar quotas sin aumentar el costo por usuario (ver sección 5).
- Si la fiabilidad en tool use se vuelve un problema real, considerar **Claude Haiku** para las operaciones de escritura (`create_product`, `edit_product`) y mantener Flash para lectura — arquitectura de routing por intención.

**Cuándo cambiar:**
- Si los usuarios reportan errores sistemáticos de tool use que no se resuelven con mejoras al system prompt.
- Si se agregan tools más complejas (multi-step, condicionales) que requieren mejor razonamiento.

---

## 4. El problema estructural del WhatsApp: quota compartida

### Problema actual

El contador `AiUsage.callsUsed` es **por usuario** (dueño de la tienda). Tanto el chat in-app como todas las consultas de clientes por WhatsApp descuentan del mismo pool.

**Escenario real en FREE:**
- Dueño chatea in-app para crear 3 productos: −5 mensajes
- 3 clientes mandan mensajes por WhatsApp durante el mes: −3 mensajes
- Total: 8 mensajes en 2 días → quota casi agotada antes de que el mes avance

### Arquitecturas posibles

#### Opción A: Separar contadores (más simple, implementable ya)

```
AiUsage (per user) → in-app chat del dueño
AiUsageStore (per store) → mensajes de clientes por WhatsApp
```

- FREE tienda: 50 mensajes/mes de clientes WhatsApp
- PRO tienda: 500 mensajes/mes
- ENTERPRISE: sin límite práctico

Requiere: nueva tabla `AiUsageStore` o campo adicional en `Store`, cambio mínimo en `app/api/whatsapp/webhook/route.ts`.

**Recomendación: esta opción para V1.**

#### Opción B: Routing por intención (sin LLM para queries simples)

Antes de llamar al modelo, clasificar la consulta:
- Si coincide con un pattern de FAQ (precio, horarios, métodos de pago, link tienda) → respuesta estática instantánea, cero tokens.
- Si requiere datos de la tienda o escritura → LLM.

Reduce costo drásticamente pero requiere mantener un pequeño clasificador o lista de patrones.

#### Opción C: Canal bot público + canal directo propietario

**Dos modos de WhatsApp:**

| Modo | Quién lo usa | Quota | Modelo |
|---|---|---|---|
| **Bot compartido** (número Lanzate) | Clientes de la tienda | Por tienda, no por cliente | Flash Lite |
| **Bot propio** (número del dueño via WABA) | El dueño desde su WhatsApp personal | Quota del dueño | Flash completo |

El bot compartido ya existe. El bot propio requeriría que el dueño conecte su número de WhatsApp Business (WABA), lo que es un proyecto mayor.

**Valor del bot propio:** El dueño puede recibir notificaciones, consultar stats y hacer acciones desde su WhatsApp personal, sin abrir la app. Diferente al canal del cliente.

#### Opción D: "Delegado a su WhatsApp" (handoff bot → humano)

El bot intenta responder. Si el cliente usa palabras como "hablar con alguien", "quiero un humano", "necesito ayuda real", el bot envía el número de WhatsApp del dueño para que continúen la conversación directamente.

Implementación: detectar intención de handoff en el system prompt + tool `escalate_to_human(ownerWhatsappNumber)`.

---

## 5. Calibración de quotas — análisis de uso real

### Problema con las quotas actuales

**FREE: 20 mensajes/mes es insuficiente para uso genuino.**

Casos de uso comunes:
- Crear 5 productos nuevos: ~5-8 mensajes (incluyendo correcciones)
- Revisar stats semanales: 4 mensajes/mes
- **Total para un usuario light: ~12 mensajes/mes** → se queda sin quota en 2 semanas de uso básico.

El FREE debería alcanzar para que el usuario pruebe el valor real antes de decidir pagar. Con 20 mensajes, muchos nunca llegan a ese punto.

### Quotas sugeridas

| Plan | Actual | Sugerido | Razonamiento |
|---|---|---|---|
| FREE | 20/mes | 50/mes | ~2 sesiones productivas; suficiente para "probar de verdad" |
| PRO | 100/mes | 300/mes | ~10/día; cubre uso diario sin ansiedad |
| ENTERPRISE | 1000/mes | Sin límite o 5000 | Elimina la fricción para equipos grandes |

**Costo estimado del cambio (FREE 50 msgs, Flash):**
- Un mensaje promedio ~200 tokens input + 300 output = ~500 tokens
- 50 msgs × 500 tokens = 25.000 tokens/usuario/mes
- A $0.075/1M tokens input + $0.30/1M output: ~$0.003/usuario/mes
- Con 1000 usuarios FREE activos: ~$3/mes de costo incremental. Completamente absorbible.

### El bug del "nunca funciona al exceder las cuotas"

**Posibles causas a investigar:**
1. `incrementCallsUsedData` puede fallar silenciosamente (usa `update` sin upsert — si el record de `AiUsage` no existe, falla sin crear).
2. `QuotaExhaustedView` se muestra pero el usuario no entiende qué hacer (no hay CTA claro de upgrade).
3. El check de quota ocurre al inicio del request pero el increment ocurre en `onFinish` — si la respuesta se interrumpe antes de `onFinish`, el contador no incrementa y el mensaje "se regala".
4. El WhatsApp puede estar contando pero el in-app no (o viceversa) si hay mismatch en el `userId` lookup.

**Acción recomendada:** Agregar logging del quota state en cada request (userId, planType, used, limit, allowed) y reproducir el bug con un usuario concreto.

---

## 6. Modelo freemium correcto para Navi

### Principio base

> El quota debería proteger el costo, no frustrar al usuario.

### Propuesta de capas

| Capa | Costo | Quota | Quién |
|---|---|---|---|
| **FAQ estática** | $0 | ∞ | Cualquier usuario, cualquier plan |
| **Consultas de lectura** (stats, productos, sucursales) | Bajo (Flash Lite) | Pool separado, generoso | Cualquier usuario |
| **Operaciones de escritura** (create/edit producto) | Medio (Flash) | Quota del plan | Usuario autenticado con plan |
| **WhatsApp clientes** | Bajo (Flash Lite) | Por tienda, no por usuario | Clientes del negocio |
| **WhatsApp dueño** | Medio | Quota del plan (dueño) | Dueño autenticado |

Esta arquitectura requiere routing por intención antes de llamar al modelo completo.

---

## 7. Decisiones pendientes (requieren resolución antes de implementar)

| # | Decisión | Opciones | Recomendación |
|---|---|---|---|
| D1 | ¿Separar quota WhatsApp de quota in-app? | A, B, C, D (ver sección 4) | **Opción A** a corto plazo |
| D2 | ¿Subir cuotas FREE/PRO? | Mantener / Subir | **Subir** (50/300/5000) |
| D3 | ¿Gemini o Anthropic? | Mantener Gemini / Migrar | **Mantener Gemini**, revisar si tool use falla |
| D4 | ¿La guía/FAQ llama a Navi o es completamente estática? | Estática / Híbrida | **Híbrida**: estática + botón pre-carga (no auto-envía) |
| D5 | ¿Mostrar botón "Preguntar a Navi" en secciones sin cobertura? | Mostrar / Ocultar | **Ocultar** hasta tener el tool correspondiente |
| D6 | ¿Bot propio (WABA) para el dueño? | Diferir / V2 | **Diferir** — es un proyecto independiente |
| D7 | ¿Handoff bot → humano en WhatsApp? | Diferir / Implementar | **Implementar** como mejora al bot existente (simple: tool + detection) |

---

## 8. Ramas sugeridas en orden de prioridad

### Inmediato (bloqueos actuales)
1. **`fix/navi-bubble-lies`** — Eliminar bubble messages y suggestion chips para secciones sin tool coverage. 30 min.

### Corto plazo (pre-lanzamiento)
2. **`feature/navi-guide`** — Página guía/FAQ por tienda + botón "Preguntar a Navi" (solo secciones con cobertura real). Sin Zustand.
3. **`fix/quota-calibration`** — Subir FREE 20→50, PRO 100→300. Separar quota WhatsApp (nueva tabla/campo). Fix del posible bug de increment.

### Mediano plazo
4. **`feature/navi-orders-tool`** — Agregar `list_orders`, `get_order_detail` a Navi. Habilita las bubble messages de órdenes.
5. **`feature/navi-context-persistence`** — Zustand global para estado del panel. Necesario para que la guía no interrumpa la conversación.
6. **`feature/whatsapp-handoff`** — Detección de intención de escalado humano + tool `escalate_to_human`.

### Post-lanzamiento
7. **`feature/navi-mp-tool`** — Tool para consultar balance + cobros recientes de MercadoPago.
8. **`feature/navi-intent-routing`** — Clasificador pre-LLM para FAQ responses estáticas en WhatsApp (costo cero para queries simples).
9. **`feature/whatsapp-own-number`** — WABA propio para el dueño. Proyecto mayor, evaluar demanda primero.

---

*Fuente de verdad: este archivo. Actualizar al tomar decisiones. Vincular con `agent-os/branch-plan.md`.*
