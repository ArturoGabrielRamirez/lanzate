The product expiry feature (already implemented) is too hidden — users can only manage batches (lotes) from inside each individual product's detail page. The goal is to create a centralized `/operations/expiry` view that:
- Shows products WITH expiry tracking enabled and their batches, with status indicators (ACTIVE, NEAR_EXPIRY, EXPIRED)
- Shows products WITHOUT expiry tracking enabled so the admin can see what's missing coverage
- Allows creating new batches (lotes) directly from this view via a popup/dialog, without navigating to each product separately
- Optionally allows enabling expiry tracking for a product directly from this view
- Also add a badge/counter on the admin dashboard showing how many batches are EXPIRED or NEAR_EXPIRY

The current implementation lives in `features/product-expiry/` and the route `/operations/expiry` may already exist as a stub.
