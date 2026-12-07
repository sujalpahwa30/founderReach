import { describe, expect, it, vi } from "vitest";
import { assertAllowedTestRecipient, sendTestOnlyEmail } from "@/lib/email-sender";
import { AppError, ForbiddenRecipientError } from "@/lib/errors";
import type { RuntimeConfig } from "@/lib/env";

const baseConfig: RuntimeConfig = {
  aiProvider: "template",
  ollamaBaseUrl: "http://127.0.0.1:11434",
  ollamaModel: "llama3.1:8b",
  aiRequestTimeoutMs: 5000,
  openAiCompatibleBaseUrl: "",
  openAiCompatibleApiKey: "",
  openAiCompatibleModel: "",
  testRecipientEmail: "sujal.test@example.com",
  resendApiKey: "",
  emailFromAddress: "FounderReach <onboarding@resend.dev>",
};

describe("Test-Only Email Sender & Allowlist", () => {
  it("allows sending to the configured TEST_RECIPIENT_EMAIL in simulated mode", async () => {
    const result = await sendTestOnlyEmail(
      {
        recipientEmail: "Sujal.Test@example.com",
        subject: "Intro to Sarvam AI",
        body: "Hello from FounderReach.",
        founderName: "Dr. Vivek Raghavan",
        startupName: "Sarvam AI",
      },
      baseConfig
    );

    expect(result.deliveryMode).toBe("SIMULATED_PREVIEW");
    expect(result.recipientEmail).toBe("sujal.test@example.com");
    expect(result.recipientMasked).toBe("su********@example.com");
    expect(result.messageId).toBeNull();
    expect(result.notice).not.toContain("sujal.test@example.com");
  });

  it("does not call the Resend client in simulated mode", async () => {
    const mockSend = vi.fn();

    const result = await sendTestOnlyEmail(
      {
        recipientEmail: "sujal.test@example.com",
        subject: "Simulated",
        body: "No external email should be transmitted.",
        founderName: "Liyas Thomas",
        startupName: "Hoppscotch",
      },
      baseConfig,
      () => ({ emails: { send: mockSend } })
    );

    expect(result.deliveryMode).toBe("SIMULATED_PREVIEW");
    expect(mockSend).not.toHaveBeenCalled();
  });

  it("delivers via Resend when RESEND_API_KEY and TEST_RECIPIENT_EMAIL are configured", async () => {
    const mockSend = vi.fn().mockResolvedValue({
      data: { id: "email_123" },
      error: null,
    });
    const result = await sendTestOnlyEmail(
      {
        recipientEmail: "sujal.test@example.com",
        subject: "Intro",
        body: "Body text",
        founderName: "Liyas Thomas",
        startupName: "Hoppscotch",
      },
      { ...baseConfig, resendApiKey: "re_test_key" },
      () => ({ emails: { send: mockSend } })
    );

    expect(result.deliveryMode).toBe("RESEND_TEST");
    expect(result.messageId).toBe("email_123");
    expect(result.recipientMasked).toBe("su********@example.com");
    expect(result.notice).not.toContain("sujal.test@example.com");
    expect(mockSend).toHaveBeenCalledTimes(1);

    const call = mockSend.mock.calls[0][0];
    expect(call.to).toBe("sujal.test@example.com");
    expect(call.to).not.toContain("founder");
  });

  it("rejects founder or arbitrary email addresses", async () => {
    expect(() =>
      assertAllowedTestRecipient("founder@sarvam.ai", "sujal.test@example.com")
    ).toThrow(ForbiddenRecipientError);

    await expect(
      sendTestOnlyEmail(
        {
          recipientEmail: "hello@tooljet.com",
          subject: "Intro",
          body: "Body",
          founderName: "Navaneeth",
          startupName: "ToolJet",
        },
        baseConfig
      )
    ).rejects.toThrow(ForbiddenRecipientError);
  });

  it("rejects delivery when TEST_RECIPIENT_EMAIL is not configured", async () => {
    await expect(
      sendTestOnlyEmail(
        {
          recipientEmail: "sujal.test@example.com",
          subject: "Intro",
          body: "Body",
          founderName: "Liyas Thomas",
          startupName: "Hoppscotch",
        },
        { ...baseConfig, testRecipientEmail: "" }
      )
    ).rejects.toThrow(ForbiddenRecipientError);
  });

  it("surfaces clean AppError when email provider fails", async () => {
    const failingSend = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "Invalid API key" },
    });

    await expect(
      sendTestOnlyEmail(
        {
          recipientEmail: "sujal.test@example.com",
          subject: "Intro",
          body: "Body",
          founderName: "Liyas Thomas",
          startupName: "Hoppscotch",
        },
        { ...baseConfig, resendApiKey: "re_bad" },
        () => ({ emails: { send: failingSend } })
      )
    ).rejects.toThrow(AppError);
  });
});
