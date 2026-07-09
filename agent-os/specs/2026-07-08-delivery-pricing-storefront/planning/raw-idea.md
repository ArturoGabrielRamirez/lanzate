# Raw Idea: Delivery Pricing en el Storefront del Comprador

**Date:** 2026-07-08
**Branch:** feature/storefront-delivery-pricing

## Description

Delivery pricing en el storefront del comprador. Incluye:

1. Aplicar shippingFlatRate al total de la orden cuando fulfillment = DELIVERY, respetando umbral shippingFreeAbove si subtotal >= umbral → envío gratis
2. Línea "Envío" en CheckoutOrderSummary (sidebar del checkout) mostrando monto o "Gratis"
3. Exponer shippingFlatRate + shippingFreeAbove en la UI de configuración del admin (StoreCheckoutSettings)
4. Checkbox T&C antes del botón confirmar compra, linkea a /legal de la tienda

## Context

- El schema StoreCheckoutSettings ya existe en Prisma con esos campos
- Bug confirmado en testing: cargo de delivery no se aplica al total
- Specs van en: agent-os/specs/
