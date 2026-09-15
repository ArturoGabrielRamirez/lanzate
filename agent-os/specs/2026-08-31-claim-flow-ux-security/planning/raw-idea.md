# Raw Idea: Claim Flow UX & Security Improvements

## Feature Description

Mejorar UX y seguridad del flujo /my-orders/claim. El flujo ya existe pero tiene problemas: página muestra solo conteo sin lista real, botón único hace updateMany ciego, redirige al dashboard sin resumen post-claim, layout con contenido flotando en vacío visual.

## Cambios necesarios

1. Fetchear órdenes reales server-side y mostrar lista (número de venta, tienda, total, fecha) antes de confirmar
2. Tres opciones: "Vincular todos" / "Elegir cuáles" (checkboxes) / "No son mis pedidos"
3. Post-claim: redirigir a /my-orders con banner "Se vincularon N pedidos → Ver pedidos"
4. Si rechaza todo: skip claim, redirigir al dashboard sin ruido
5. Layout con estructura visual apropiada

## Context

- The claim flow page at /my-orders/claim already exists
- Current issues:
  - Shows only order count, no real list
  - Single button does a blind updateMany (no selection)
  - Redirects to dashboard with no post-claim summary
  - Layout has content floating in visual emptiness
- Related notes captured in project_claim_flow_ux.md memory entry
