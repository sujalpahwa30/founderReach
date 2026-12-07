export type AIProviderName = "template" | "ollama" | "openai-compatible";

export interface RuntimeConfig {
  aiProvider: AIProviderName;
  ollamaBaseUrl: string;
  ollamaModel: string;
  aiRequestTimeoutMs: number;
  openAiCompatibleBaseUrl: string;
  openAiCompatibleApiKey: string;
  openAiCompatibleModel: string;
  testRecipientEmail: string;
  resendApiKey: string;
  emailFromAddress: string;
}

export function getRuntimeConfig(): RuntimeConfig {
  const rawProvider = (process.env.AI_PROVIDER ?? "template").toLowerCase();
  const aiProvider: AIProviderName =
    rawProvider === "ollama" || rawProvider === "openai-compatible"
      ? rawProvider
      : "template";

  const timeoutParsed = Number(process.env.AI_REQUEST_TIMEOUT_MS ?? "15000");

  return {
    aiProvider,
    ollamaBaseUrl: (process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434").replace(/\/+$/, ""),
    ollamaModel: process.env.OLLAMA_MODEL ?? "llama3.1:8b",
    aiRequestTimeoutMs: Number.isFinite(timeoutParsed) && timeoutParsed > 0 ? timeoutParsed : 15000,
    openAiCompatibleBaseUrl: (process.env.OPENAI_COMPATIBLE_BASE_URL ?? "").replace(/\/+$/, ""),
    openAiCompatibleApiKey: process.env.OPENAI_COMPATIBLE_API_KEY ?? "",
    openAiCompatibleModel: process.env.OPENAI_COMPATIBLE_MODEL ?? "",
    testRecipientEmail: (process.env.TEST_RECIPIENT_EMAIL ?? "").trim(),
    resendApiKey: (process.env.RESEND_API_KEY ?? "").trim(),
    emailFromAddress: (process.env.EMAIL_FROM_ADDRESS ?? "FounderReach Test <onboarding@resend.dev>").trim(),
  };
}

/**
 * Returns a sanitized summary safe to display in the Settings UI.
 * Never exposes API keys or secret tokens.
 */
export function getPublicRuntimeDiagnostics() {
  const cfg = getRuntimeConfig();
  return {
    aiProvider: cfg.aiProvider,
    ollamaBaseUrl: cfg.ollamaBaseUrl,
    ollamaModel: cfg.ollamaModel,
    aiRequestTimeoutMs: cfg.aiRequestTimeoutMs,
    openAiCompatibleConfigured: Boolean(
      cfg.openAiCompatibleBaseUrl && cfg.openAiCompatibleApiKey && cfg.openAiCompatibleModel
    ),
    openAiCompatibleModel: cfg.openAiCompatibleModel || null,
    testRecipientConfigured: Boolean(cfg.testRecipientEmail),
    testRecipientMasked: cfg.testRecipientEmail
      ? maskEmail(cfg.testRecipientEmail)
      : null,
    resendConfigured: Boolean(cfg.resendApiKey),
    emailMode:
      cfg.testRecipientEmail && cfg.resendApiKey
        ? ("RESEND_TEST" as const)
        : ("SIMULATED_PREVIEW" as const),
  };
}

/**
 * Masks an email address for safe display in the UI and public API responses.
 * The complete configured address must never be returned to the browser.
 */
export function maskEmail(email: string): string {
  const trimmed = email.trim();
  if (!trimmed) return "";

  const at = trimmed.lastIndexOf("@");
  if (at <= 0 || at === trimmed.length - 1) {
    // Mask malformed values too, so a misconfigured allowlist cannot leak.
    const visible = trimmed.slice(0, 2);
    return `${visible}${"*".repeat(Math.max(1, trimmed.length - 2))}`;
  }

  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  const visible = local.slice(0, 2);
  return `${visible}${"*".repeat(Math.max(1, local.length - 2))}@${domain}`;
}
