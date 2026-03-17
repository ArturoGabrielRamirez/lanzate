# Raw Idea: Activity Logs / Historial

## Problems to solve

Add operation logging/history to two areas:

1. **Auth operations** — log: signup, login, logout, password reset request, password reset completion, profile updates

2. **Store operations** — log: store creation, store updates, store deletion (if applicable)

## Goals
- Provide an audit trail for users and admins
- Follow the existing feature-based pattern (actions → services → data)
- Non-blocking: log failures must never break the main operation
- Reuse or extend any existing logging infrastructure if present
