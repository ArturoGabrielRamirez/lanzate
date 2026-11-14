/**
 * Tests for actionWrapper utility
 *
 * These tests verify that actionWrapper properly handles different error types
 * and returns consistent ServerResponse format across all scenarios.
 *
 * Errors the wrapper produces itself come back as i18n keys (GLOBAL_PRISMA_MESSAGES,
 * GLOBAL_ERROR_MESSAGES) with their interpolation values, which the client translates.
 */

import { Prisma } from "@prisma/client";
import { describe, expect, it } from "bun:test";
import * as yup from "yup";

import { CASH_REGISTERS_ERROR_MESSAGES } from "@/features/cash-registers/constants/messages";
import { GLOBAL_ERROR_MESSAGES, GLOBAL_PRISMA_MESSAGES } from "@/features/global/constants";
import { actionWrapper } from "@/features/global/utils/action-wrapper";
import { formatSuccess } from "@/features/global/utils/format-response";
import { PRODUCT_ERROR_MESSAGES } from "@/features/products/constants/messages";

describe("actionWrapper", () => {
  it("should return success response when action succeeds", async () => {
    const result = await actionWrapper(async () => {
      return formatSuccess("Operation successful", { id: "123" });
    });

    expect(result.hasError).toBe(false);
    expect(result.message).toBe("Operation successful");
    expect(result.payload).toEqual({ id: "123" });
  });

  it("should handle Yup validation errors", async () => {
    const schema = yup.object({
      email: yup.string().email().required(),
    });

    const result = await actionWrapper(async () => {
      await schema.validate({ email: "invalid-email" });
      return formatSuccess("Success", null);
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBe(null);
    expect(result.message).toContain("email");
  });

  it("should handle Prisma unique constraint errors", async () => {
    const result = await actionWrapper(async () => {
      throw new Prisma.PrismaClientKnownRequestError(
        "Unique constraint failed",
        {
          code: "P2002",
          clientVersion: "5.0.0",
          meta: { target: ["email"] },
        }
      );
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBe(null);
    expect(result.message).toBe(GLOBAL_PRISMA_MESSAGES.UNIQUE_CONSTRAINT);
    // The conflicting field goes along for the translated message
    expect(result.messageValues).toEqual({ field: "email" });
  });

  // The SKU is unique per store (agent-os/audits/sales-bajo-sku-per-store.md):
  // with the adapter the error carries the database columns, store_id first
  it("names the SKU, not store_id, when a SKU repeats in the store", async () => {
    const result = await actionWrapper(async () => {
      throw new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "7.2.0",
        meta: { driverAdapterError: { cause: { constraint: { fields: ['"store_id"', '"sku"'] } } } },
      });
    });

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(PRODUCT_ERROR_MESSAGES.VARIANT_SKU_EXISTS);
  });

  it("another per-store unique index keeps the generic message", async () => {
    const result = await actionWrapper(async () => {
      throw new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "7.2.0",
        meta: { driverAdapterError: { cause: { constraint: { fields: ["store_id", "normalized_name"] } } } },
      });
    });

    expect(result.message).toBe(GLOBAL_PRISMA_MESSAGES.UNIQUE_CONSTRAINT);
    expect(result.messageValues).toEqual({ field: "store_id" });
  });

  it("should handle Prisma record not found errors", async () => {
    const result = await actionWrapper(async () => {
      throw new Prisma.PrismaClientKnownRequestError("Record not found", {
        code: "P2025",
        clientVersion: "5.0.0",
      });
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBe(null);
    expect(result.message).toBe(GLOBAL_PRISMA_MESSAGES.RECORD_NOT_FOUND);
  });

  it.each([
    ["P2003", GLOBAL_PRISMA_MESSAGES.FOREIGN_KEY_VIOLATION],
    ["P2014", GLOBAL_PRISMA_MESSAGES.REQUIRED_RELATION_VIOLATION],
    ["P2000", GLOBAL_PRISMA_MESSAGES.VALUE_TOO_LONG],
    ["P2001", GLOBAL_PRISMA_MESSAGES.RELATED_RECORD_MISSING],
    ["P9999", GLOBAL_PRISMA_MESSAGES.OPERATION_FAILED],
  ])("should map the Prisma error code %s to its message key", async (code, key) => {
    const result = await actionWrapper(async () => {
      throw new Prisma.PrismaClientKnownRequestError("Database error", {
        code,
        clientVersion: "5.0.0",
      });
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBe(null);
    expect(result.message).toBe(key);
  });

  // Stage 14b: a row-lock wait that outlasted lock_timeout (Postgres 55P03) says "try again",
  // whatever shape it arrives in. The real shapes are confirmed in lock-timeout-real-error.dbtest.ts.
  describe("a lock wait that timed out (55P03)", () => {
    it("a raw query's P2010 error returns errors.cashRegisters.busy, not the generic database error", async () => {
      const result = await actionWrapper(async () => {
        throw new Prisma.PrismaClientKnownRequestError(
          "Raw query failed. Code: `55P03`. Message: `ERROR: canceling statement due to lock timeout`",
          {
            code: "P2010",
            clientVersion: "7.2.0",
            meta: { driverAdapterError: { cause: { originalCode: "55P03" } } },
          }
        );
      });

      expect(result.hasError).toBe(true);
      expect(result.payload).toBe(null);
      expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.BUSY);
      expect(result.message).toBe("errors.cashRegisters.busy");
    });

    it("a model query's adapter error (not a Prisma error) with the driver error as cause returns busy", async () => {
      const result = await actionWrapper(async () => {
        throw Object.assign(new Error("DriverAdapterError"), { cause: { originalCode: "55P03" } });
      });

      expect(result.hasError).toBe(true);
      expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.BUSY);
    });

    it("a wrapper that only keeps Postgres' text returns busy", async () => {
      const result = await actionWrapper(async () => {
        throw new Error("canceling statement due to lock timeout");
      });

      expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.BUSY);
    });

    it("a P2010 with another SQLSTATE keeps the generic database error", async () => {
      const result = await actionWrapper(async () => {
        throw new Prisma.PrismaClientKnownRequestError("Raw query failed. Code: `42P01`. Message: `relation does not exist`", {
          code: "P2010",
          clientVersion: "7.2.0",
          meta: { code: "42P01", driverAdapterError: { cause: { originalCode: "42P01" } } },
        });
      });

      expect(result.message).toBe(GLOBAL_PRISMA_MESSAGES.OPERATION_FAILED);
    });

    it("a deadlock (40P01) is not a lock timeout: keeps its previous result", async () => {
      const result = await actionWrapper(async () => {
        throw new Prisma.PrismaClientKnownRequestError("Raw query failed. Code: `40P01`. Message: `deadlock detected`", {
          code: "P2010",
          clientVersion: "7.2.0",
          meta: { driverAdapterError: { cause: { originalCode: "40P01" } } },
        });
      });

      expect(result.message).toBe(GLOBAL_PRISMA_MESSAGES.OPERATION_FAILED);
    });

    it("the other Prisma errors and the business-rule errors are untouched", async () => {
      const unique = await actionWrapper(async () => {
        throw new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
          code: "P2002",
          clientVersion: "7.2.0",
          meta: { target: ["email"] },
        });
      });
      const business = await actionWrapper(async () => {
        throw new Error("errors.store.hasOpenCashShifts");
      });
      const validation = await actionWrapper(async () => {
        throw new Prisma.PrismaClientValidationError("bad input", { clientVersion: "7.2.0" });
      });

      expect(unique.message).toBe(GLOBAL_PRISMA_MESSAGES.UNIQUE_CONSTRAINT);
      expect(business.message).toBe("errors.store.hasOpenCashShifts");
      expect(validation.message).toBe(GLOBAL_ERROR_MESSAGES.INVALID_DATA);
    });
  });

  it("should handle generic errors", async () => {
    const result = await actionWrapper(async () => {
      throw new Error("Something went wrong");
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBe(null);
    expect(result.message).toBe("Something went wrong");
  });

  it("should handle unknown error types", async () => {
    const result = await actionWrapper(async () => {
      throw "String error";
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBe(null);
    expect(result.message).toBe(GLOBAL_ERROR_MESSAGES.UNEXPECTED);
  });

  it("should maintain ServerResponse format consistency", async () => {
    const successResult = await actionWrapper(async () => {
      return formatSuccess("Success", { data: "test" });
    });

    const errorResult = await actionWrapper(async () => {
      throw new Error("Error");
    });

    // Both should have same structure
    expect(successResult).toHaveProperty("message");
    expect(successResult).toHaveProperty("payload");
    expect(successResult).toHaveProperty("hasError");

    expect(errorResult).toHaveProperty("message");
    expect(errorResult).toHaveProperty("payload");
    expect(errorResult).toHaveProperty("hasError");
  });
});
