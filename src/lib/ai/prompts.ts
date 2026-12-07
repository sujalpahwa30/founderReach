import type { EmailToneValue } from "../validation";

export interface EmailGenerationContext {
  candidateName: string;
  candidateHeadline: string;
  candidateSkills: string[];
  candidatePreferredRoles: string[];
  candidateExperienceHighlights: string[];
  candidateProjectHighlights: string[];
  founderName: string;
  founderDesignation: string;
  founderBio: string;
  startupName: string;
  startupDescription: string;
  startupIndustry: string;
  startupHeadquarters: string;
  startupStage: string | null;
  startupTechnologies: string[];
  matchedSkills: string[];
  sharedInterests: string[];
  relevantProjects: string[];
  tone: EmailToneValue;
  customAngle?: string;
}

export function buildColdEmailSystemPrompt(): string {
  return [
    "You are an expert career communications assistant helping a job seeker draft a short, authentic introductory cold email to a startup founder in India.",
    "STRICT GROUNDING RULES:",
    "1. Use ONLY the verified facts provided in the JSON context.",
    "2. NEVER invent a job opening, hiring opportunity, personal connection, founder opinion, unverified technology stack, or candidate achievement.",
    "3. If overlap facts are sparse, write a concise, honest, lower-specificity introductory note rather than fabricating connections.",
    "4. Keep the tone natural, grounded, and respectful—avoid generic AI clichés (no 'I hope this finds you well', 'thrilled', 'game-changer', 'synergy', or hollow flattery).",
    "5. Keep the email body under 145 words.",
    '6. Output valid JSON ONLY with exact keys: {"subject": string, "body": string}.',
  ].join("\n");
}

export function buildColdEmailUserPrompt(ctx: EmailGenerationContext): string {
  // Send ONLY minimal, relevant structured context—never raw resumes, phone numbers, or sensitive PII.
  const sanitizedPayload = {
    candidate: {
      firstName: ctx.candidateName.split(" ")[0] || ctx.candidateName,
      headline: ctx.candidateHeadline || null,
      topSkills: ctx.candidateSkills.slice(0, 6),
      targetRoles: ctx.candidatePreferredRoles.slice(0, 3),
      relevantHighlights: [
        ...ctx.relevantProjects.slice(0, 2),
        ...ctx.candidateProjectHighlights.slice(0, 2),
        ...ctx.candidateExperienceHighlights.slice(0, 2),
      ].slice(0, 3),
    },
    founder: {
      name: ctx.founderName,
      designation: ctx.founderDesignation,
      bio: ctx.founderBio,
    },
    startup: {
      name: ctx.startupName,
      industry: ctx.startupIndustry,
      headquarters: ctx.startupHeadquarters,
      stage: ctx.startupStage,
      summary: ctx.startupDescription,
      documentedTechnologies: ctx.startupTechnologies.slice(0, 6),
    },
    verifiedOverlap: {
      matchedSkills: ctx.matchedSkills.slice(0, 5),
      sharedInterests: ctx.sharedInterests.slice(0, 3),
    },
    requestedTone: ctx.tone,
    optionalCandidateNote: ctx.customAngle?.trim() || null,
  };

  return `Draft a personalized introductory email using ONLY these verified facts:\n${JSON.stringify(sanitizedPayload, null, 2)}`;
}
