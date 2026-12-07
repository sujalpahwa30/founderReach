import { afterEach, describe, expect, it } from "vitest";
import { getPublicRuntimeDiagnostics, maskEmail } from "@/lib/env";

const originalTestRecipient = process.env.TEST_RECIPIENT_EMAIL;
const originalResendKey = process.env.RESEND_API_KEY;
const originalOpenAiKey = process.env.OPENAI_COMPATIBLE_API_KEY;

afterEach(() => {
  if (originalTestRecipient === undefined) {
    delete process.env.TEST_RECIPIENT_EMAIL;
  } else {
    process.env.TEST_RECIPIENT_EMAIL = originalTestRecipient;
  }
  if (originalResendKey === undefined) {
    delete process.env.RESEND_API_KEY;
  } else {
    process.env.RESEND_API_KEY = originalResendKey;
  }
  if (originalOpenAiKey === undefined) {
    delete process.env.OPENAI_COMPATIBLE_API_KEY;
  } else {
    process.env.OPENAI_COMPATIBLE_API_KEY = originalOpenAiKey;
  }
});

describe("Public runtime diagnostics", () => {
  it("never exposes the raw test recipient email", () => {
    process.env.TEST_RECIPIENT_EMAIL = "person@example.com";

    const diagnostics = getPublicRuntimeDiagnostics();

    expect(diagnostics.testRecipientConfigured).toBe(true);
    expect(diagnostics.testRecipientMasked).toBe("pe****@example.com");
    expect(JSON.stringify(diagnostics)).not.toContain("person@example.com");
    expect(diagnostics).not.toHaveProperty("testRecipientEmail");
  });

  it("reports an unconfigured allowlist without a masked value", () => {
    delete process.env.TEST_RECIPIENT_EMAIL;

    const diagnostics = getPublicRuntimeDiagnostics();

    expect(diagnostics.testRecipientConfigured).toBe(false);
    expect(diagnostics.testRecipientMasked).toBeNull();
    expect(diagnostics).not.toHaveProperty("testRecipientEmail");
  });

  it("never exposes Resend or AI provider credentials", () => {
    process.env.TEST_RECIPIENT_EMAIL = "person@example.com";
    process.env.RESEND_API_KEY = "re_secret_test_key";
    process.env.OPENAI_COMPATIBLE_API_KEY = "sk-secret-provider-key";

    const serialized = JSON.stringify(getPublicRuntimeDiagnostics());

    expect(serialized).not.toContain("re_secret_test_key");
    expect(serialized).not.toContain("sk-secret-provider-key");
    expect(serialized).not.toContain("person@example.com");
    expect(getPublicRuntimeDiagnostics().resendConfigured).toBe(true);
  });

  it("masks malformed configured addresses instead of returning them raw", () => {
    process.env.TEST_RECIPIENT_EMAIL = "not-an-email";

    const diagnostics = getPublicRuntimeDiagnostics();

    expect(diagnostics.testRecipientMasked).not.toBe("not-an-email");
    expect(JSON.stringify(diagnostics)).not.toContain("not-an-email");
    expect(maskEmail("not-an-email").startsWith("no")).toBe(true);
    expect(maskEmail("not-an-email")).not.toContain("email");
  });
});
