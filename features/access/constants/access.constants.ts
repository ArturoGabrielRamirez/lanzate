/** Default threshold (minutes) to consider a session as "expiring soon". */
export const SESSION_EXPIRING_THRESHOLD_MINUTES = 5;

/** Default gate mode when access is denied. */
export const ACCESS_GATE_DEFAULT_MODE = 'hide' as const;

/** Tailwind classes applied to content when the gate is in `disable` mode. */
export const ACCESS_DISABLED_CLASSES = 'opacity-50 pointer-events-none cursor-not-allowed';
