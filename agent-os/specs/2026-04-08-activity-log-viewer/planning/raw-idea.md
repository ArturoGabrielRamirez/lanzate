# Raw Idea: Activity Log Viewer

## User Description

A page in the store admin that lets the store owner see a chronological audit trail of everything that happens in their store: who created/edited/deleted products, who made a sale, who uploaded photos, who changed prices, who updated branches, etc. Uses the existing ActivityLog model and insertActivityLog infrastructure already in place.

## Key Facts

- ActivityLog model already exists with userId, storeId, action, entityType, entityId, details, metadata, createdAt
- Most actions are already logged (products, branches, media, inventory, auth)
- Only gap: ORDER actions need to be added (ORDER_CREATED, ORDER_COMPLETED, etc.)
- There is already a button in the store admin sidebar prepared for this page
- URL-based filters using nuqs (same pattern as products list)

## Notes

- Spec 2026-04-07-order-history-page was created by mistake and can be ignored.
