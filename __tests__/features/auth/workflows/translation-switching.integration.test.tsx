import { describe, expect, it } from "bun:test";
import { type ValidationError } from "yup";

import {
  createLoginSchema,
  createResetPasswordRequestSchema,
  createResetPasswordSchema,
  createSignupSchema,
  createUpdateProfileSchema,
} from "@/features/auth/schemas/schemaFactory";

describe("Auth schema key contract", () => {
  it("returns validation keys instead of localized strings for signup", async () => {
    const schema = createSignupSchema();

    try {
      await schema.validate({
        email: "invalid-email",
        password: "Password123",
        confirmPassword: "Password123",
      });
      expect(true).toBe(false);
    } catch (error: unknown) {
      const validationError = error as ValidationError;
      expect(validationError.message).toBe("auth.validation.email.invalid");
    }
  });

  it("returns key for profile rule when no fields are provided", async () => {
    const schema = createUpdateProfileSchema();

    try {
      await schema.validate({});
      expect(true).toBe(false);
    } catch (error: unknown) {
      const validationError = error as ValidationError;
      expect(validationError.message).toBe(
        "auth.validation.profile.atLeastOneField"
      );
    }
  });

  it("exposes all auth schemas without translation injection", () => {
    expect(createSignupSchema()).toBeDefined();
    expect(createLoginSchema()).toBeDefined();
    expect(createResetPasswordRequestSchema()).toBeDefined();
    expect(createResetPasswordSchema()).toBeDefined();
    expect(createUpdateProfileSchema()).toBeDefined();
  });
});

