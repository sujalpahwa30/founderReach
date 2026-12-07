import { z } from "zod";
import { getRuntimeConfig, type AIProviderName, type RuntimeConfig } from "../env";
import {
  buildColdEmailSystemPrompt,
  buildColdEmailUserPrompt,
  type EmailGenerationContext,
} from "./prompts";

export interface GeneratedEmailResult {
  subject: string;
  body: string;
  providerUsed: AIProviderName;
  modelUsed: string | null;
  fallbackUsed: boolean;
  fallbackReason?: string;
  evidenceUsed: string[];
}

export interface EmailAIProvider {
  readonly name: AIProviderName;
  generateEmail(ctx: EmailGenerationContext): Promise<{
    subject: string;
    body: string;
    modelUsed: string | null;
  }>;
}

const aiResponseSchema = z.object({
  subject: z.string().trim().min(5).max(180),
  body: z.string().trim().min(30).max(2500),
});

const FORBIDDEN_HALLUCINATION_PHRASES = [
  /saw your (?:job posting|open role|hiring post)/i,
  /congratulations on (?:your|the) (?:new funding|ipo|recent announcement)/i,
  /we met at/i,
  /our mutual friend/i,
];

export function collectVerifiedEvidence(ctx: EmailGenerationContext): string[] {
  const evidence: string[] = [
    `Startup: ${ctx.startupName} (${ctx.startupIndustry}, ${ctx.startupHeadquarters})`,
    `Founder: ${ctx.founderName} (${ctx.founderDesignation})`,
  ];
  if (ctx.matchedSkills.length > 0) {
    evidence.push(`Shared skills/tech: ${ctx.matchedSkills.slice(0, 5).join(", ")}`);
  }
  if (ctx.sharedInterests.length > 0) {
    evidence.push(`Aligned interests: ${ctx.sharedInterests.slice(0, 3).join(", ")}`);
  }
  if (ctx.relevantProjects.length > 0) {
    evidence.push(`Relevant background: ${ctx.relevantProjects.slice(0, 2).join("; ")}`);
  }
  return evidence;
}

export function validateGeneratedEmailContent(
  rawText: string
): { subject: string; body: string } | null {
  let jsonCandidate = rawText.trim();
  const fenced = jsonCandidate.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    jsonCandidate = fenced[1].trim();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonCandidate);
  } catch {
    return null;
  }

  const result = aiResponseSchema.safeParse(parsed);
  if (!result.success) return null;

  const combined = `${result.data.subject}\n${result.data.body}`;
  if (FORBIDDEN_HALLUCINATION_PHRASES.some((re) => re.test(combined))) {
    return null;
  }

  return result.data;
}

export class DeterministicTemplateProvider implements EmailAIProvider {
  public readonly name: AIProviderName = "template";

  async generateEmail(ctx: EmailGenerationContext) {
    const founderFirst = ctx.founderName.replace(/^Dr\.\s+/i, "").split(" ")[0] || ctx.founderName;
    const roleText =
      ctx.candidatePreferredRoles[0] ||
      ctx.candidateHeadline ||
      "engineering and product work";

    const hasSkills = ctx.matchedSkills.length > 0;
    const hasProjects = ctx.relevantProjects.length > 0 || ctx.candidateProjectHighlights.length > 0;
    const hasExp = ctx.candidateExperienceHighlights.length > 0;

    let subject: string;
    if (ctx.tone === "TECHNICAL" && hasSkills) {
      subject = `${ctx.matchedSkills.slice(0, 2).join(" & ")} work — reaching out to ${ctx.startupName}`;
    } else if (ctx.tone === "CONCISE") {
      subject = `Quick intro — ${roleText} interested in ${ctx.startupName}`;
    } else {
      subject = `Intro from a ${roleText} following ${ctx.startupName}'s work`;
    }

    const openingByTone: Record<EmailGenerationContext["tone"], string> = {
      DIRECT: `Hi ${founderFirst},\n\nI came across ${ctx.startupName} while researching ${ctx.startupIndustry} teams in India and wanted to introduce myself briefly.`,
      WARM: `Hi ${founderFirst},\n\nI have been following ${ctx.startupName}'s work in ${ctx.startupIndustry} (${ctx.startupHeadquarters}) and wanted to reach out directly.`,
      CONCISE: `Hi ${founderFirst},\n\nReaching out briefly because ${ctx.startupName}'s focus in ${ctx.startupIndustry} aligns closely with what I build.`,
      TECHNICAL: `Hi ${founderFirst},\n\nI've been exploring ${ctx.startupName}'s ${ctx.startupTechnologies.slice(0, 3).join(", ") || ctx.startupIndustry} focus and wanted to share a quick note on my background.`,
    };

    const connectionLines: string[] = [];
    if (hasSkills) {
      connectionLines.push(
        `My hands-on stack includes ${ctx.matchedSkills.slice(0, 4).join(", ")}, which overlaps directly with ${ctx.startupName}'s technical domain.`
      );
    }
    if (hasProjects) {
      const highlight = ctx.relevantProjects[0] || ctx.candidateProjectHighlights[0];
      connectionLines.push(`Recently, I worked on ${highlight}.`);
    } else if (hasExp) {
      connectionLines.push(`Previously, my background includes ${ctx.candidateExperienceHighlights[0]}.`);
    } else if (ctx.candidateSkills.length > 0) {
      connectionLines.push(
        `I build primarily with ${ctx.candidateSkills.slice(0, 4).join(", ")}.`
      );
    }

    if (ctx.customAngle?.trim()) {
      connectionLines.push(ctx.customAngle.trim());
    }

    const closing =
      ctx.tone === "CONCISE"
        ? `If you're open to connecting with engineers interested in ${roleText}, I'd appreciate a quick 10-minute chat or sharing my portfolio.`
        : `I'm looking for opportunities in ${roleText}${ctx.startupHeadquarters ? ` (${ctx.startupHeadquarters} or remote)` : ""} and would welcome the chance to connect or share my work if it's relevant to your team.`;

    const body = [
      openingByTone[ctx.tone],
      connectionLines.length > 0
        ? connectionLines.join(" ")
        : `I'm building my career around ${ctx.startupIndustry} and wanted to learn more about your team's engineering priorities.`,
      closing,
      `Best regards,\n${ctx.candidateName}`,
    ].join("\n\n");

    return {
      subject,
      body,
      modelUsed: "deterministic-template-v1",
    };
  }
}

export class OllamaProvider implements EmailAIProvider {
  public readonly name: AIProviderName = "ollama";
  constructor(private readonly config: RuntimeConfig) {}

  async generateEmail(ctx: EmailGenerationContext) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.aiRequestTimeoutMs);

    try {
      const response = await fetch(`${this.config.ollamaBaseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.config.ollamaModel,
          stream: false,
          format: "json",
          messages: [
            { role: "system", content: buildColdEmailSystemPrompt() },
            { role: "user", content: buildColdEmailUserPrompt(ctx) },
          ],
          options: { temperature: 0.3 },
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama returned HTTP ${response.status}`);
      }

      const payload = (await response.json()) as {
        message?: { content?: string };
      };
      const rawContent = payload?.message?.content ?? "";
      const validated = validateGeneratedEmailContent(rawContent);
      if (!validated) {
        throw new Error("Ollama returned invalid or ungrounded JSON output.");
      }

      return {
        subject: validated.subject,
        body: validated.body,
        modelUsed: this.config.ollamaModel,
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}

export class OpenAICompatibleProvider implements EmailAIProvider {
  public readonly name: AIProviderName = "openai-compatible";
  constructor(private readonly config: RuntimeConfig) {}

  async generateEmail(ctx: EmailGenerationContext) {
    if (
      !this.config.openAiCompatibleBaseUrl ||
      !this.config.openAiCompatibleApiKey ||
      !this.config.openAiCompatibleModel
    ) {
      throw new Error("OpenAI-compatible provider is not fully configured.");
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.aiRequestTimeoutMs);

    try {
      const response = await fetch(`${this.config.openAiCompatibleBaseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.config.openAiCompatibleApiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.config.openAiCompatibleModel,
          temperature: 0.3,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: buildColdEmailSystemPrompt() },
            { role: "user", content: buildColdEmailUserPrompt(ctx) },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenAI-compatible API returned HTTP ${response.status}`);
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const rawContent = payload?.choices?.[0]?.message?.content ?? "";
      const validated = validateGeneratedEmailContent(rawContent);
      if (!validated) {
        throw new Error("Model returned invalid or ungrounded JSON output.");
      }

      return {
        subject: validated.subject,
        body: validated.body,
        modelUsed: this.config.openAiCompatibleModel,
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}

export function resolveEmailProvider(config: RuntimeConfig): EmailAIProvider {
  if (config.aiProvider === "ollama") {
    return new OllamaProvider(config);
  }
  if (config.aiProvider === "openai-compatible") {
    return new OpenAICompatibleProvider(config);
  }
  return new DeterministicTemplateProvider();
}

export async function generatePersonalizedEmail(
  ctx: EmailGenerationContext,
  overrideConfig?: RuntimeConfig
): Promise<GeneratedEmailResult> {
  const config = overrideConfig ?? getRuntimeConfig();
  const evidenceUsed = collectVerifiedEvidence(ctx);
  const primaryProvider = resolveEmailProvider(config);
  const fallbackProvider = new DeterministicTemplateProvider();

  if (primaryProvider.name === "template") {
    const out = await fallbackProvider.generateEmail(ctx);
    return {
      ...out,
      providerUsed: "template",
      fallbackUsed: false,
      evidenceUsed,
    };
  }

  try {
    const out = await primaryProvider.generateEmail(ctx);
    return {
      ...out,
      providerUsed: primaryProvider.name,
      fallbackUsed: false,
      evidenceUsed,
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Provider unavailable";
    const out = await fallbackProvider.generateEmail(ctx);
    return {
      ...out,
      providerUsed: "template",
      fallbackUsed: true,
      fallbackReason: `${primaryProvider.name} unavailable (${reason}); used deterministic grounded template.`,
      evidenceUsed,
    };
  }
}
