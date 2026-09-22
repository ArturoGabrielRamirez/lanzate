# Raw Idea: mercadopago-tiers

## Feature Description

Conectar la infraestructura de billing ya existente (features/billing, features/subscriptions) con una UI completa de planes y suscripciones. Incluye:

1. Página /profile/billing con estado de suscripción actual, historial de pagos e invoice, y botón de upgrade — los componentes ya existen (subscription-status-card, billing-history-table, subscription-upgrade-button) pero la página está en coming soon.

2. Página /profile/billing/my-plan con comparación visual de planes FREE/PRO/ENTERPRISE y CTA de upgrade.

3. Flujo de upgrade: llama a create-subscription-checkout.action que ya existe, redirige a MercadoPago PreApproval, webhook ya implementado actualiza el accountType en DB.

4. Guards de límite ya implementados en servicios — solo falta agregar UI de "límite alcanzado, upgrade" en los lugares donde falte.

5. Ajustar los límites del plan en accountLimits.constants.ts — YA HECHO en este branch.

## Existing Infrastructure

- Webhook en /api/mercadopago
- Servicios: handle-payment-created, handle-payment-updated, subscription-preapproval-updated
- Componentes billing: subscription-status-card, billing-history-table, subscription-upgrade-button
- Plan config con precios
- ACCOUNT_LIMITS config

## Out of Scope

- Cancelación/downgrade de suscripción
- Portal de facturación avanzado
- Notificaciones push de pago
