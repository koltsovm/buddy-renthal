import { describe, expect, it } from "vitest";

import { passwordSchema, registerSchema } from "./registerValidation";

describe("registration validation", () => {
  it("accepts short passwords without special characters", () => {
    expect(passwordSchema.parse("a")).toBe("a");
    expect(passwordSchema.parse("password")).toBe("password");
    expect(() => passwordSchema.parse("")).toThrow();
  });

  it("requires matching passwords and valid account details", () => {
    const data = {
      name: "Иван",
      email: "ivan@example.com",
      password: "password",
      confirmPassword: "password",
    };
    expect(registerSchema.safeParse(data).success).toBe(true);
    expect(
      registerSchema.safeParse({ ...data, confirmPassword: "other" }).success,
    ).toBe(false);
    expect(registerSchema.safeParse({ ...data, name: "И" }).success).toBe(
      false,
    );
    expect(
      registerSchema.safeParse({ ...data, email: "invalid" }).success,
    ).toBe(false);
  });
});
