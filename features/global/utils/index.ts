/**
 * Global utilities index file
 *
 * Exports all utility functions for easier imports
 */

export { actionWrapper } from "@/features/global/utils/action-wrapper";
export { formatResponse, formatError, formatSuccess } from "@/features/global/utils/format-response";
export { deepMerge } from "@/features/global/utils/deep-merge";
export { translateMessageKey } from "@/features/global/utils/translate-message-key";
export { formatCurrency, formatNumber } from "@/features/global/utils/format-currency";
export { formatMoney } from "@/features/global/utils/format-money";
export { formatDisplayDate, formatDisplayDateTime } from "@/features/global/utils/format-display-date";
export { formatTime } from "@/features/global/utils/format-time";
export { slugify } from "@/features/global/utils/slugify";
export { fireLog } from "@/features/global/utils/fire-log";
export { sleep } from "@/features/global/utils/sleep";
export { randomUuid } from "@/features/global/utils/random-uuid";
// sha256 is NOT re-exported here: it uses node:crypto, and any client component importing this
// barrel would pull ~120 KB of crypto/stream polyfills into the browser. Import it directly from
// "@/features/global/utils/hash" in server code.
export { getNextVisibleStep } from "@/features/global/utils/step-navigation";
export { clickInSelectedRow } from "@/features/global/utils/click-in-selected-row";
export { firstParam } from "@/features/global/utils/first-param";
