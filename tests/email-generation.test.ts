import { afterEach, describe, expect, it, vi } from "vitest";
import {
  generatePersonalizedEmail,
  validateGeneratedEmailContent,
} from "@/lib/ai/provider";
import type { EmailGenerationContext } from "@/lib/ai/prompts";
import type { RuntimeConfig } from "@/lib/env";

const baseContext: EmailGenerationContext = {
  candidateName: "Aarav Mehta",
  candidateHeadline: "Full-Stack & AI Engineer",
  candidateSkills: ["TypeScript", "Next.js", "Python"],
  candidatePreferredRoles: ["Founding Engineer"],
  candidateExperienceHighlights: ["Full-Stack Intern at DevStudio"],
  candidateProjectHighlights: ["AgentEval LLM Gateway"],
  founderName: "Rohit Agarwal",
  founderDesignation: "Co-Founder & CEO",
  founderBio: "Building AI Gateway and LLMOps reliability tools.",
  startupName: "Portkey",
  startupDescription: "Full-stack LLMOps and AI Gateway platform.",
  startupIndustry: "AI & ML",
  startupHeadquarters: "Bengaluru, India",
  startupStage: "Acquired",
  startupTechnologies: ["AI Gateway", "LLMOps", "Guardrails"],
  matchedSkills: ["TypeScript", "AI Gateway"],
  sharedInterests: ["LLMOps"],
  relevantProjects: ["AgentEval LLM Gateway"],
  tone: "DIRECT",
};

const templateConfig: RuntimeConfig = {
  aiProvider: "template",
  ollamaBaseUrl: "http://127.0.0.1:11434",
  ollamaModel: "llama3.1:8b",
  aiRequestTimeoutMs: 1000,
  openAiCompatibleBaseUrl: "",
  openAiCompatibleApiKey: "",
  openAiCompatibleModel: "",
  testRecipientEmail: "",
  resendApiKey: "",
  emailFromAddress: "test@example.com",
};

describe("AI Email Generation & Guardrails", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("generates a grounded deterministic template email", async () => {
    const result = await generatePersonalizedEmail(baseContext, templateConfig);
    expect(result.providerUsed).toBe("template");
    expect(result.fallbackUsed).toBe(false);
    expect(result.subject).toContain("Portkey");
    expect(result.body).toContain("Hi Rohit,");
    expect(result.body).toContain("AgentEval LLM Gateway");
    expect(result.evidenceUsed.length).toBeGreaterThan(0);
  });

  it("generates an honest lower-specificity email when profile info is sparse", async () => {
    const sparseContext: EmailGenerationContext = {
      ...baseContext,
      candidateHeadline: "",
      candidateSkills: [],
      candidatePreferredRoles: [],
      candidateExperienceHighlights: [],
      candidateProjectHighlights: [],
      matchedSkills: [],
      sharedInterests: [],
      relevantProjects: [],
    };
    const result = await generatePersonalizedEmail(sparseContext, templateConfig);
    expect(result.subject.length).toBeGreaterThan(5);
    expect(result.body).toContain("Hi Rohit,");
    expect(result.body).not.toContain("undefined");
    expect(result.body).not.toContain("saw your job posting");
  });

  it("blocks unsupported claims in model responses", () => {
    const fabricated = JSON.stringify({
      subject: "Applying to your role",
      body: "Hi Rohit, I saw your job posting on LinkedIn and wanted to say we met at a conference last year.",
    });
    expect(validateGeneratedEmailContent(fabricated)).toBeNull();

    const valid = JSON.stringify({
      subject: "Quick intro regarding Portkey",
      body: "Hi Rohit, I've been building LLM gateway tooling in TypeScript and wanted to introduce myself briefly.",
    });
    expect(validateGeneratedEmailContent(valid)).not.toBeNull();
  });

  it("falls back gracefully when Ollama is unavailable", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("ECONNREFUSED"));
    const result = await generatePersonalizedEmail(baseContext, {
      ...templateConfig,
      aiProvider: "ollama",
    });

    expect(result.providerUsed).toBe("template");
    expect(result.fallbackUsed).toBe(true);
    expect(result.fallbackReason).toContain("ollama unavailable");
    expect(result.body).toContain("Portkey");
  });

  it("falls back gracefully when an AI provider returns malformed JSON", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ message: { content: "Not valid JSON at all" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const result = await generatePersonalizedEmail(baseContext, {
      ...templateConfig,
      aiProvider: "ollama",
    });

    expect(result.providerUsed).toBe("template");
    expect(result.fallbackUsed).toBe(true);
    expect(result.fallbackReason).toContain("invalid or ungrounded JSON");
  });
});
