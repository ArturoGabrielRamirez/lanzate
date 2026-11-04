import { notFound } from "next/navigation"

import { GLOBAL_ERROR_MESSAGES, GLOBAL_PRISMA_MESSAGES } from "@/features/global/constants/messages"

const MESSAGE_KEY_PATTERN = /^[a-z][\w-]*(\.[\w-]+)+$/i

/**
 * What to do when a server action could not load the data a page needs.
 *
 * - An expected business failure (the record does not exist, no access, closed store...)
 *   comes back as an i18n key: show the 404 page, as before.
 * - An unexpected failure (database down, raw error text, "unexpected", any Prisma error
 *   other than "record not found") is thrown so the route's `error.tsx` can show a retry
 *   instead of a misleading 404.
 */
export function notFoundOrThrow(result: { message?: string | null }): never {
    const message = result.message ?? ""
    const isMessageKey = MESSAGE_KEY_PATTERN.test(message)
    const isUnexpectedKey =
        message === GLOBAL_ERROR_MESSAGES.UNEXPECTED ||
        (message.startsWith("global.prisma.") && message !== GLOBAL_PRISMA_MESSAGES.RECORD_NOT_FOUND)

    if (!isMessageKey || isUnexpectedKey) {
        throw new Error(message || GLOBAL_ERROR_MESSAGES.UNEXPECTED)
    }

    notFound()
}
