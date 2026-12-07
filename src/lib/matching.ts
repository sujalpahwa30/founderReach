import { safeJsonParse } from "./utils";

export interface MatchCandidateProfile {
  fullName: string;
  headline: string;
  location: string;
  summary: string;
  skills: Array<{ name: string; category?: string }>;
  technicalInterests: string[];
  preferredRoles: string[];
  preferredLocations: string[];
  experiences: Array<{ type: string; company: string; role: string; description: string }>;
  projects: Array<{ title: string; description: string; technologies: string[] }>;
}

export interface MatchStartupInput {
  id: string;
  name: string;
  description: string;
  industry: string;
  headquarters: string;
  stage: string | null;
  technologies: string[];
  domainTags: string[];
}

export interface MatchFounderInput {
  id: string;
  name: string;
  designation: string;
  bio: string;
}

export interface MatchBreakdown {
  overallScore: number;
  skillScore: number;
  roleScore: number;
  industryScore: number;
  experienceScore: number;
  locationScore: number;
  matchedSkills: string[];
  sharedInterests: string[];
  relevantProjects: string[];
  explanation: string;
}

export const MATCH_WEIGHTS = {
  skills: 0.35,
  role: 0.25,
  industry: 0.2,
  experience: 0.1,
  location: 0.1,
} as const;

const TOKEN_STOPWORDS = new Set([
  "and",
  "the",
  "for",
  "with",
  "from",
  "into",
  "that",
  "this",
  "your",
  "using",
  "based",
  "build",
  "building",
  "platform",
  "software",
  "company",
  "india",
  "indian",
  "startup",
]);

function normalizeToken(value: string): string {
  return value.trim().toLowerCase();
}

function tokenize(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .split(/[^a-z0-9+#.]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2 && !TOKEN_STOPWORDS.has(t))
    )
  );
}

function clampScore(value: number): number {
  return Math.round(Math.max(0, Math.min(100, value)) * 10) / 10;
}

function normalizeCity(city: string): string {
  const lower = city.toLowerCase();
  if (lower.includes("bangalore") || lower.includes("bengaluru")) return "bengaluru";
  if (lower.includes("gurugram") || lower.includes("gurgaon") || lower.includes("delhi") || lower.includes("ncr")) {
    return "delhi-ncr";
  }
  if (lower.includes("mumbai")) return "mumbai";
  if (lower.includes("chennai")) return "chennai";
  if (lower.includes("hyderabad")) return "hyderabad";
  if (lower.includes("kochi")) return "kochi";
  if (lower.includes("pune")) return "pune";
  if (lower.includes("remote")) return "remote";
  return lower.trim();
}

const ENGINEERING_SIGNAL_TOKENS = new Set([
  "developer",
  "developers",
  "engineering",
  "engineer",
  "engineers",
  "infrastructure",
  "api",
  "apis",
  "sdk",
  "sdks",
  "devops",
  "backend",
  "frontend",
  "database",
  "databases",
  "runtime",
  "compiler",
  "cli",
]);

const TECHNICAL_DESIGNATION_TOKENS = new Set([
  "cto",
  "engineering",
  "engineer",
  "architect",
  "developer",
  "technical",
  "technology",
]);

function hasEngineeringSignal(tokens: Set<string>): boolean {
  if (Array.from(ENGINEERING_SIGNAL_TOKENS).some((token) => tokens.has(token))) {
    return true;
  }
  if (tokens.has("open") && tokens.has("source")) return true;
  if (tokens.has("full") && tokens.has("stack")) return true;
  return false;
}

/**
 * Deterministic, explainable weighted matching algorithm.
 * Weights: Skills 35%, Role 25%, Industry/Domain 20%, Experience/Projects 10%, Location 10%.
 */
export function calculateFounderMatch(
  profile: MatchCandidateProfile,
  startup: MatchStartupInput,
  founder: MatchFounderInput
): MatchBreakdown {
  const startupCorpus = `${startup.name} ${startup.description} ${startup.industry} ${startup.technologies.join(" ")} ${startup.domainTags.join(" ")}`.toLowerCase();
  const founderCorpus = `${founder.designation} ${founder.bio}`.toLowerCase();
  const startupTokens = new Set(tokenize(startupCorpus));
  const founderTokens = new Set(tokenize(founderCorpus));
  const founderIsTechnical = Array.from(TECHNICAL_DESIGNATION_TOKENS).some((token) =>
    founderTokens.has(token)
  );
  const startupHasEngineeringSignal =
    startup.industry === "Developer Tools" || hasEngineeringSignal(startupTokens);

  // 1. Skill similarity (35%)
  const userSkillNames = profile.skills.map((s) => s.name.trim()).filter(Boolean);
  const projectTechs = profile.projects.flatMap((p) => p.technologies);
  const allUserSkills = Array.from(new Set([...userSkillNames, ...projectTechs]));

  const startupTechTokens = new Set([
    ...startup.technologies.map(normalizeToken),
    ...startup.domainTags.map(normalizeToken),
    ...tokenize(startup.description),
  ]);

  const matchedSkills: string[] = [];
  for (const skill of allUserSkills) {
    const norm = normalizeToken(skill);
    if (!norm) continue;
    const directHit =
      startupTechTokens.has(norm) ||
      startup.technologies.some(
        (t) => normalizeToken(t).includes(norm) || norm.includes(normalizeToken(t))
      ) ||
      startupCorpus.includes(norm);
    if (directHit) {
      matchedSkills.push(skill);
    }
  }

  let skillScore = 0;
  if (startup.technologies.length > 0 && allUserSkills.length > 0) {
    const denominator = Math.max(1, Math.min(startup.technologies.length, 5));
    const coverage = matchedSkills.length / denominator;
    skillScore = clampScore(Math.min(100, coverage * 100));
  } else if (allUserSkills.length === 0) {
    skillScore = 0;
  }

  // 2. Role relevance (25%)
  const preferredRoles = profile.preferredRoles.map(normalizeToken).filter(Boolean);
  const roleMatches = new Set<string>();
  let roleScore = 0;

  if (preferredRoles.length > 0) {
    for (const role of preferredRoles) {
      if (role.includes("engineer") || role.includes("developer") || role.includes("architect") || role.includes("intern")) {
        if (founderIsTechnical || startupHasEngineeringSignal) {
          roleMatches.add(role);
        }
      }
      if ((role.includes("ai") || role.includes("ml")) && (startup.industry === "AI & ML" || startupCorpus.includes("ai") || startupCorpus.includes("llm"))) {
        roleMatches.add(role);
      }
      if (role.includes("product") && (founderCorpus.includes("ceo") || founderCorpus.includes("product") || (startup.stage ?? "").toLowerCase().includes("seed"))) {
        roleMatches.add(role);
      }
      if (role.includes("full-stack") || role.includes("frontend") || role.includes("backend")) {
        const webTech = ["react", "next.js", "typescript", "node.js", "python", "django", "vue.js", "postgresql", "api"];
        if (webTech.some((t) => startupCorpus.includes(t)) || startup.industry === "Developer Tools") {
          roleMatches.add(role);
        }
      }
    }

    const baseRoleRatio = roleMatches.size / preferredRoles.length;
    const isTechnicalFounderBonus =
      founderCorpus.includes("cto") ||
      founderCorpus.includes("chief science") ||
      founderCorpus.includes("architect") ||
      founderCorpus.includes("creator")
        ? 15
        : 5;
    roleScore = clampScore(Math.min(100, baseRoleRatio * 85 + (roleMatches.size > 0 ? isTechnicalFounderBonus : 20)));
  } else if (profile.headline) {
    const headlineTokens = tokenize(profile.headline);
    const hits = headlineTokens.filter((t) => startupCorpus.includes(t) || founderCorpus.includes(t));
    roleScore = clampScore(hits.length > 0 ? Math.min(85, 40 + hits.length * 15) : 30);
  }

  // 3. Industry / domain interest (20%)
  const userInterests = profile.technicalInterests.map((i) => i.trim()).filter(Boolean);
  const sharedInterests: string[] = [];
  for (const interest of userInterests) {
    const norm = normalizeToken(interest);
    const tokens = tokenize(interest);
    const isIndustryHit =
      normalizeToken(startup.industry) === norm ||
      startup.domainTags.some((tag) => normalizeToken(tag).includes(norm) || norm.includes(normalizeToken(tag))) ||
      tokens.some((t) => startupCorpus.includes(t));
    if (isIndustryHit) {
      sharedInterests.push(interest);
    }
  }

  let industryScore = 0;
  if (userInterests.length > 0) {
    industryScore = clampScore(
      Math.min(100, (sharedInterests.length / Math.max(1, Math.min(userInterests.length, 3))) * 100)
    );
  } else {
    industryScore = 25;
  }

  // 4. Experience & project relevance (10%)
  const startupKeywords = new Set([
    ...tokenize(startup.description),
    ...startup.technologies.map(normalizeToken),
    ...startup.domainTags.map(normalizeToken),
  ]);

  const relevantProjects: string[] = [];
  let projectOverlapCount = 0;

  for (const proj of profile.projects) {
    const projTokens = [
      ...tokenize(proj.title),
      ...tokenize(proj.description),
      ...proj.technologies.map(normalizeToken),
    ];
    const hits = projTokens.filter((t) => startupKeywords.has(t) || startupCorpus.includes(t));
    if (hits.length >= 1) {
      relevantProjects.push(proj.title);
      projectOverlapCount += hits.length;
    }
  }

  for (const exp of profile.experiences) {
    const expTokens = [...tokenize(exp.role), ...tokenize(exp.description)];
    const hits = expTokens.filter((t) => startupKeywords.has(t));
    if (hits.length >= 1) {
      relevantProjects.push(`${exp.role} at ${exp.company}`);
      projectOverlapCount += hits.length;
    }
  }

  const dedupRelevantProjects = Array.from(new Set(relevantProjects)).slice(0, 4);
  const experienceScore =
    profile.projects.length === 0 && profile.experiences.length === 0
      ? 0
      : clampScore(Math.min(100, dedupRelevantProjects.length * 35 + projectOverlapCount * 10));

  // 5. Location preference (10%)
  const userLocations = [profile.location, ...profile.preferredLocations]
    .map((l) => l.trim())
    .filter(Boolean);
  const startupCity = normalizeCity(startup.headquarters);
  let locationScore = 40; // Default neutral when user hasn't specified preferences

  if (userLocations.length > 0) {
    const normalizedUserCities = userLocations.map(normalizeCity);
    const exactMatch = normalizedUserCities.some((city) => city && startupCity.includes(city));
    const wantsRemote = normalizedUserCities.includes("remote");
    const wantsIndia = normalizedUserCities.includes("india");

    if (exactMatch) {
      locationScore = 100;
    } else if (wantsRemote || wantsIndia) {
      locationScore = 75;
    } else {
      locationScore = 25;
    }
  }

  const overallScore = clampScore(
    skillScore * MATCH_WEIGHTS.skills +
      roleScore * MATCH_WEIGHTS.role +
      industryScore * MATCH_WEIGHTS.industry +
      experienceScore * MATCH_WEIGHTS.experience +
      locationScore * MATCH_WEIGHTS.location
  );

  // Build concise, factual, non-fabricated explanation
  const reasonParts: string[] = [];
  if (matchedSkills.length > 0) {
    reasonParts.push(
      `Matches ${matchedSkills.length} documented ${startup.name} technologies (${matchedSkills.slice(0, 4).join(", ")})`
    );
  }
  if (sharedInterests.length > 0) {
    reasonParts.push(`aligns with your interest in ${sharedInterests.slice(0, 2).join(" & ")}`);
  }
  if (dedupRelevantProjects.length > 0) {
    reasonParts.push(`connects to your background (${dedupRelevantProjects[0]})`);
  }
  if (locationScore >= 90) {
    reasonParts.push(`located in your preferred hub (${startup.headquarters})`);
  }

  const explanation =
    reasonParts.length > 0
      ? `${founder.name} (${founder.designation}) at ${startup.name} is relevant because the profile ${reasonParts.join("; ")}.`
      : `${founder.name} (${founder.designation}) leads ${startup.name} in ${startup.industry} (${startup.headquarters}). Add more skills or project details to sharpen overlap explanations.`;

  return {
    overallScore,
    skillScore,
    roleScore,
    industryScore,
    experienceScore,
    locationScore,
    matchedSkills: Array.from(new Set(matchedSkills)).slice(0, 10),
    sharedInterests: Array.from(new Set(sharedInterests)).slice(0, 6),
    relevantProjects: dedupRelevantProjects,
    explanation,
  };
}

export function hydrateStartupForMatching(startup: {
  id: string;
  name: string;
  description: string;
  industry: string;
  headquarters: string;
  stage: string | null;
  technologiesJson: string;
  domainTagsJson: string;
}): MatchStartupInput {
  return {
    id: startup.id,
    name: startup.name,
    description: startup.description,
    industry: startup.industry,
    headquarters: startup.headquarters,
    stage: startup.stage,
    technologies: safeJsonParse<string[]>(startup.technologiesJson, []),
    domainTags: safeJsonParse<string[]>(startup.domainTagsJson, []),
  };
}
