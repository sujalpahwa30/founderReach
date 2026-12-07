import { afterEach, describe, expect, it } from "vitest";
import { getPublicRuntimeDiagnostics } from "@/lib/env";

const originalTestRecipient = process.env.TEST_RECIPIENT_EMAIL;

afterEach(() => {
  if (originalTestRecipient === undefined) {
    delete process.env.TEST_RECIPIENT_EMAIL;
  } else {
    process.env.TEST_RECIPIENT_EMAIL = originalTestRecipient;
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
});
