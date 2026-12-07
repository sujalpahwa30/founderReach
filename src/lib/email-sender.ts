import { Resend } from "resend";
import { getRuntimeConfig, maskEmail, type RuntimeConfig } from "./env";
import { AppError, ForbiddenRecipientError } from "./errors";

export interface SendTestEmailInput {
  recipientEmail: string;
  subject: string;
  body: string;
  founderName: string;
  startupName: string;
}

export interface SendTestEmailResult {
  deliveryMode: "RESEND_TEST" | "SIMULATED_PREVIEW";
  recipientEmail: string;
  recipientMasked: string;
  sentAt: string;
  messageId: string | null;
  notice: string;
}

/**
 * Enforces the assignment safety rule:
 * Emails can ONLY be sent to the configured personal TEST_RECIPIENT_EMAIL.
 * Every other recipient (including real founder emails) is strictly rejected.
 */
export function assertAllowedTestRecipient(
  requestedRecipient: string,
  configuredTestEmail: string
): string {
  const normalizedRequested = requestedRecipient.trim().toLowerCase();
  const normalizedAllowlist = configuredTestEmail.trim().toLowerCase();

  if (!normalizedAllowlist) {
    throw new ForbiddenRecipientError(
      "No TEST_RECIPIENT_EMAIL allowlist is configured in .env. Set TEST_RECIPIENT_EMAIL to your own personal email address before testing delivery."
    );
  }

  if (normalizedRequested !== normalizedAllowlist) {
    throw new ForbiddenRecipientError(
      `Recipient "${requestedRecipient}" is blocked. FounderReach only permits sending to the configured TEST_RECIPIENT_EMAIL allowlist to prevent accidental outreach to real founders.`
    );
  }

  return normalizedAllowlist;
}

export async function sendTestOnlyEmail(
  input: SendTestEmailInput,
  overrideConfig?: RuntimeConfig,
  resendFactory?: (apiKey: string) => {
    emails: {
      send: (args: {
        from: string;
        to: string;
        subject: string;
        text: string;
      }) => Promise<{ data: { id: string } | null; error: { message: string } | null }>;
    };
  }
): Promise<SendTestEmailResult> {
  const config = overrideConfig ?? getRuntimeConfig();

  // Always check allowlist first — even for simulated previews, never permit founder recipients.
  const allowedRecipient = assertAllowedTestRecipient(
    input.recipientEmail,
    config.testRecipientEmail
  );

  const prefixedSubject = `[TEST PREVIEW for ${input.founderName} @ ${input.startupName}] ${input.subject}`;
  const nowIso = new Date().toISOString();
  const recipientMasked = maskEmail(allowedRecipient);

  if (!config.resendApiKey) {
    return {
      deliveryMode: "SIMULATED_PREVIEW",
      recipientEmail: allowedRecipient,
      recipientMasked,
      sentAt: nowIso,
      messageId: null,
      notice:
        "Simulated preview recorded (RESEND_API_KEY is not configured). No external email was transmitted.",
    };
  }

  const resend = resendFactory ? resendFactory(config.resendApiKey) : new Resend(config.resendApiKey);

  try {
    const response = await resend.emails.send({
      from: config.emailFromAddress,
      to: allowedRecipient,
      subject: prefixedSubject,
      text: `${input.body}\n\n---\nFounderReach Test-Only Delivery (Target preview: ${input.founderName}, ${input.startupName})`,
    });

    if (response.error) {
      throw new AppError(
        `Email provider rejected test delivery: ${response.error.message}`,
        502,
        "EMAIL_PROVIDER_ERROR"
      );
    }

    return {
      deliveryMode: "RESEND_TEST",
      recipientEmail: allowedRecipient,
      recipientMasked,
      sentAt: nowIso,
      messageId: response.data?.id ?? null,
      notice: `Resend accepted a real test email for your allowlisted address (${recipientMasked}). Provider acceptance does not confirm inbox delivery.`,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    const msg = error instanceof Error ? error.message : "Email provider request failed";
    throw new AppError(`Test email delivery failed: ${msg}`, 502, "EMAIL_PROVIDER_ERROR");
  }
}
