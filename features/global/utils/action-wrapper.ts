/**
 * Action wrapper utility for consistent error handling in Server Actions
 *
 * This wrapper provides a centralized error handling mechanism for all
 * Server Actions, ensuring consistent error responses and logging
 * across the application.
 */

import { Prisma } from "@prisma/client";
import { ValidationError } from "yup";

import { CASH_REGISTERS_ERROR_MESSAGES } from "@/features/cash-registers/constants/messages";
import {
  GLOBAL_ERROR_MESSAGES,
  GLOBAL_PRISMA_MESSAGES,
} from "@/features/global/constants";
import { type ActionFunction, type ServerResponse } from "@/features/global/types";
import { formatError } from "@/features/global/utils/format-response";
import { isLockTimeoutError } from "@/features/global/utils/lock-timeout-error";
import { isUniqueViolationOn, uniqueViolationFields } from "@/features/global/utils/unique-violation";
import { PRODUCT_ERROR_MESSAGES } from "@/features/products/constants/messages";

/**
 * Wraps a Server Action with error handling
 *
 * This function wraps any Server Action to provide automatic error handling
 * and consistent error response formatting. All errors are caught, logged,
 * and returned as standardized ServerError responses.
 *
 * Handles the following error types:
 * - Yup ValidationError: Returns first validation error message
 * - A row-lock wait that timed out (Postgres 55P03): Returns `errors.cashRegisters.busy` ("try again in a few seconds")
 * - Prisma PrismaClientKnownRequestError: Converts database errors to user-friendly messages
 * - Generic Error: Returns error message
 * - Unknown: Returns generic fallback message
 *
 * @template T - The type of the payload returned on success
 * @param action - The Server Action function to wrap
 * @returns A promise that resolves to a ServerResponse
 *
 * @example
 * ```ts
 * export async function getUserAction() {
 *   return actionWrapper(async () => {
 *     const user = await getUserData();
 *     return formatSuccess("User fetched successfully", user);
 *   });
 * }
 * ```
 */
export async function actionWrapper<T = unknown>(
  action: ActionFunction<T>,
): Promise<ServerResponse<T>> {
  try {
    return await action();
  } catch (error) {
    // Allow Next.js redirect errors to pass through
    // redirect() throws an error with digest starting with 'NEXT_REDIRECT'
    if (isRedirectError(error)) {
      throw error;
    }

    // Handle Yup validation errors
    if (error instanceof ValidationError) {
      return formatError(
        error.errors[0] || GLOBAL_ERROR_MESSAGES.VALIDATION_FAILED,
      );
    }

    // A row-lock wait that outlasted `lock_timeout` (Postgres 55P03): someone
    // else is writing the same store, employee, branch, register or shift.
    // Checked before the Prisma branches because it does not always arrive as
    // a PrismaClientKnownRequestError (see isLockTimeoutError) — and when it
    // does (P2010), the generic "operation failed" says nothing about retrying.
    // agent-os/specs/2026-11-10-cajas/spec.md §4.0.
    if (isLockTimeoutError(error)) {
      return formatError(CASH_REGISTERS_ERROR_MESSAGES.BUSY);
    }

    // Handle Prisma database errors
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      const prismaError = normalizePrismaError(error);
      return formatError(prismaError.key, prismaError.values);
    }

    // Handle generic Prisma errors
    if (error instanceof Prisma.PrismaClientValidationError) {
      return formatError(GLOBAL_ERROR_MESSAGES.INVALID_DATA);
    }

    // Return formatted error response for generic errors. Business-rule errors
    // that carry i18n values (e.g. PosOrderError) keep them.
    if (error instanceof Error) {
      const { messageValues } = error as Error & { messageValues?: Parameters<typeof formatError>[1] };
      return formatError(error.message, messageValues);
    }

    // Fallback for unknown error types
    return formatError(GLOBAL_ERROR_MESSAGES.UNEXPECTED);
  }
}

/**
 * Checks if an error is a Next.js redirect error
 *
 * @param error - Error to check
 * @returns True if the error is a redirect error
 *
 * @internal
 */
function isRedirectError(error: unknown): boolean {
  return (
    error instanceof Error &&
    "digest" in error &&
    typeof error.digest === "string" &&
    error.digest.startsWith("NEXT_REDIRECT")
  );
}

/**
 * Normalizes Prisma error codes to user-friendly messages
 *
 * @param error - Prisma error to normalize
 * @returns User-friendly error message
 *
 * @internal
 */
function normalizePrismaError(error: Prisma.PrismaClientKnownRequestError): {
  key: string;
  values?: Record<string, string | number | Date>;
} {
  switch (error.code) {
    case "P2002": {
      // A SKU is unique per store: the generic message would name the first
      // column, `store_id` (agent-os/audits/sales-bajo-sku-per-store.md)
      if (isUniqueViolationOn(error, ["storeId", "sku"])) {
        return { key: PRODUCT_ERROR_MESSAGES.VARIANT_SKU_EXISTS };
      }
      // One open shift per person per store (cash_shifts_one_open_per_user_idx,
      // agent-os/specs/2026-11-10-cajas/spec.md §3.4, §4.3): backstops two
      // openings of the same person racing on different registers, which
      // nothing else serializes.
      if (isUniqueViolationOn(error, ["storeId", "openedByUserId"])) {
        return { key: CASH_REGISTERS_ERROR_MESSAGES.SHIFT_ALREADY_OPEN };
      }
      // Unique constraint violation
      const field = uniqueViolationFields(error)?.[0] || "field";
      return {
        key: GLOBAL_PRISMA_MESSAGES.UNIQUE_CONSTRAINT,
        values: { field },
      };
    }
    case "P2025":
      // Record not found
      return { key: GLOBAL_PRISMA_MESSAGES.RECORD_NOT_FOUND };
    case "P2003":
      // Foreign key constraint violation
      return { key: GLOBAL_PRISMA_MESSAGES.FOREIGN_KEY_VIOLATION };
    case "P2014":
      // Required relation violation
      return { key: GLOBAL_PRISMA_MESSAGES.REQUIRED_RELATION_VIOLATION };
    case "P2000":
      // Value too long
      return { key: GLOBAL_PRISMA_MESSAGES.VALUE_TOO_LONG };
    case "P2001":
      // Record does not exist
      return { key: GLOBAL_PRISMA_MESSAGES.RELATED_RECORD_MISSING };
    default:
      // Generic database error
      return { key: GLOBAL_PRISMA_MESSAGES.OPERATION_FAILED };
  }
}
