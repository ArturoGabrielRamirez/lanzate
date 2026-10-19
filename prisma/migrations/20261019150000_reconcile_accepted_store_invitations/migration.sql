-- acceptInvitationService created the StoreEmployee but never marked the
-- StoreInvitation as ACCEPTED, so accepted invitations stayed PENDING (shown in
-- "Pending invitations", counted against the employee limit, and re-acceptable).
-- One-time reconciliation: any PENDING invitation whose email already belongs to
-- an active employee of the same store is marked ACCEPTED.
UPDATE "store_invitations" si
SET "status" = 'ACCEPTED',
    "accepted_at" = COALESCE(si."accepted_at", se."hired_at")
FROM "store_employees" se
JOIN "users" u ON u."id" = se."user_id"
WHERE si."status" = 'PENDING'
  AND se."store_id" = si."store_id"
  AND se."is_active" = true
  AND lower(u."email") = lower(si."email");
