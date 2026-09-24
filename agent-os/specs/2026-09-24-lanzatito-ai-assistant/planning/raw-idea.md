# Raw Idea: Asistente IA "Lanzatito"

Captured: 2026-09-24

## Description (verbatim)

Asistente IA "Lanzatito" — mascota cohete en-app con chat, tools Prisma y quota por plan.

- Fase 1: backend IA con streamText + tools de lectura (productos, sucursales, stats)
- Fase 2: UI panel flotante cohete con estados animados Framer Motion
- Fase 3: tools de escritura (crear/editar productos desde el chat con animación de cards reales)
- Vercel AI SDK v4 ya instalado en el proyecto

## Phases

### Fase 1 — Backend IA
- streamText (Vercel AI SDK v4)
- Tools de lectura via Prisma: productos, sucursales, stats
- Quota por plan (rate limiting / usage cap)

### Fase 2 — UI Flotante
- Panel flotante con mascota cohete "Lanzatito"
- Estados animados con Framer Motion
- Integración con el chat de Fase 1

### Fase 3 — Tools de Escritura
- Crear productos desde el chat
- Editar productos desde el chat
- Animacion de cards reales al ejecutar las acciones

## Technical Context

- Vercel AI SDK v4 already installed in the project
- Prisma ORM already in use for data access
- Framer Motion already in use for animations
- Feature-based architecture: new feature under `features/ai-assistant/`
