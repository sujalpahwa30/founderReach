import { prisma } from "../db";
import { safeJsonParse } from "../utils";

export interface StartupFilters {
  query?: string;
  industry?: string;
  location?: string;
  stage?: string;
}

export async function listStartupsWithFounders(filters: StartupFilters = {}) {
  const startups = await prisma.startup.findMany({
    include: {
      founders: {
        orderBy: { name: "asc" },
      },
    },
    orderBy: { name: "asc" },
  });

  const q = filters.query?.trim().toLowerCase() ?? "";
  const ind = filters.industry?.trim().toLowerCase() ?? "";
  const loc = filters.location?.trim().toLowerCase() ?? "";
  const stg = filters.stage?.trim().toLowerCase() ?? "";

  return startups
    .map((s) => ({
      ...s,
      technologies: safeJsonParse<string[]>(s.technologiesJson, []),
      domainTags: safeJsonParse<string[]>(s.domainTagsJson, []),
      researchDate: s.researchDate.toISOString(),
    }))
    .filter((s) => {
      if (ind && ind !== "all" && s.industry.toLowerCase() !== ind) return false;
      if (loc && loc !== "all" && !s.headquarters.toLowerCase().includes(loc)) return false;
      if (stg && stg !== "all" && (s.stage ?? "").toLowerCase() !== stg) return false;
      if (q) {
        const hay = `${s.name} ${s.description} ${s.industry} ${s.headquarters} ${s.technologies.join(" ")} ${s.founders.map((f) => `${f.name} ${f.designation}`).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
}

export async function getStartupDetail(idOrSlug: string) {
  const startup = await prisma.startup.findFirst({
    where: {
      OR: [{ id: idOrSlug }, { slug: idOrSlug }],
    },
    include: {
      founders: {
        orderBy: { name: "asc" },
        include: {
          matches: {
            orderBy: { calculatedAt: "desc" },
            take: 1,
          },
        },
      },
    },
  });

  if (!startup) return null;

  return {
    ...startup,
    technologies: safeJsonParse<string[]>(startup.technologiesJson, []),
    domainTags: safeJsonParse<string[]>(startup.domainTagsJson, []),
    researchDate: startup.researchDate.toISOString(),
    founders: startup.founders.map((f) => ({
      ...f,
      verificationDate: f.verificationDate ? f.verificationDate.toISOString() : null,
      latestMatch: f.matches[0]
        ? {
            ...f.matches[0],
            matchedSkills: safeJsonParse<string[]>(f.matches[0].matchedSkillsJson, []),
            sharedInterests: safeJsonParse<string[]>(f.matches[0].sharedInterestsJson, []),
            relevantProjects: safeJsonParse<string[]>(f.matches[0].relevantProjectsJson, []),
          }
        : null,
    })),
  };
}

export async function getFounderDetail(id: string) {
  const founder = await prisma.founder.findUnique({
    where: { id },
    include: {
      startup: true,
      matches: {
        orderBy: { calculatedAt: "desc" },
        take: 1,
      },
      emailDrafts: {
        orderBy: { updatedAt: "desc" },
        take: 5,
      },
      outreaches: {
        orderBy: { updatedAt: "desc" },
        take: 1,
        include: {
          activities: {
            orderBy: { createdAt: "desc" },
            take: 10,
          },
        },
      },
    },
  });

  if (!founder) return null;

  return {
    ...founder,
    verificationDate: founder.verificationDate ? founder.verificationDate.toISOString() : null,
    startup: {
      ...founder.startup,
      technologies: safeJsonParse<string[]>(founder.startup.technologiesJson, []),
      domainTags: safeJsonParse<string[]>(founder.startup.domainTagsJson, []),
      researchDate: founder.startup.researchDate.toISOString(),
    },
    latestMatch: founder.matches[0]
      ? {
          ...founder.matches[0],
          matchedSkills: safeJsonParse<string[]>(founder.matches[0].matchedSkillsJson, []),
          sharedInterests: safeJsonParse<string[]>(founder.matches[0].sharedInterestsJson, []),
          relevantProjects: safeJsonParse<string[]>(founder.matches[0].relevantProjectsJson, []),
        }
      : null,
    emailDrafts: founder.emailDrafts.map((d) => ({
      ...d,
      evidenceUsed: safeJsonParse<string[]>(d.evidenceUsedJson, []),
      createdAt: d.createdAt.toISOString(),
      updatedAt: d.updatedAt.toISOString(),
    })),
    outreach: founder.outreaches[0] ?? null,
  };
}

export async function listDiscoverMatches(filters: {
  query?: string;
  industry?: string;
  location?: string;
  stage?: string;
  sortBy?: "score_desc" | "score_asc" | "startup_asc";
}) {
  const profile = await prisma.userProfile.findFirst({
    orderBy: { updatedAt: "desc" },
    select: { id: true, fullName: true },
  });

  const founders = await prisma.founder.findMany({
    include: {
      startup: true,
      matches: profile
        ? {
            where: { userProfileId: profile.id },
            take: 1,
          }
        : { take: 0 },
      outreaches: profile
        ? {
            where: { userProfileId: profile.id },
            take: 1,
          }
        : { take: 0 },
    },
  });

  const q = filters.query?.trim().toLowerCase() ?? "";
  const ind = filters.industry?.trim().toLowerCase() ?? "";
  const loc = filters.location?.trim().toLowerCase() ?? "";
  const stg = filters.stage?.trim().toLowerCase() ?? "";

  const rows = founders
    .map((f) => {
      const m = f.matches[0];
      const technologies = safeJsonParse<string[]>(f.startup.technologiesJson, []);
      const domainTags = safeJsonParse<string[]>(f.startup.domainTagsJson, []);
      return {
        founderId: f.id,
        founderName: f.name,
        designation: f.designation,
        professionalProfileUrl: f.professionalProfileUrl,
        email: f.email,
        emailSource: f.emailSource,
        verificationStatus: f.verificationStatus,
        startupId: f.startup.id,
        startupSlug: f.startup.slug,
        startupName: f.startup.name,
        website: f.startup.website,
        industry: f.startup.industry,
        headquarters: f.startup.headquarters,
        stage: f.startup.stage,
        technologies,
        domainTags,
        overallScore: m?.overallScore ?? 0,
        skillScore: m?.skillScore ?? 0,
        roleScore: m?.roleScore ?? 0,
        industryScore: m?.industryScore ?? 0,
        experienceScore: m?.experienceScore ?? 0,
        locationScore: m?.locationScore ?? 0,
        matchedSkills: safeJsonParse<string[]>(m?.matchedSkillsJson, []),
        sharedInterests: safeJsonParse<string[]>(m?.sharedInterestsJson, []),
        relevantProjects: safeJsonParse<string[]>(m?.relevantProjectsJson, []),
        explanation:
          m?.explanation ??
          `${f.name} (${f.designation}) at ${f.startup.name}. Save your profile to compute personalized match scores.`,
        outreachStatus: f.outreaches[0]?.status ?? null,
      };
    })
    .filter((row) => {
      if (ind && ind !== "all" && row.industry.toLowerCase() !== ind) return false;
      if (loc && loc !== "all" && !row.headquarters.toLowerCase().includes(loc)) return false;
      if (stg && stg !== "all" && (row.stage ?? "").toLowerCase() !== stg) return false;
      if (q) {
        const hay = `${row.founderName} ${row.designation} ${row.startupName} ${row.industry} ${row.headquarters} ${row.technologies.join(" ")} ${row.explanation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

  const sortBy = filters.sortBy ?? "score_desc";
  rows.sort((a, b) => {
    if (sortBy === "score_asc") return a.overallScore - b.overallScore;
    if (sortBy === "startup_asc") return a.startupName.localeCompare(b.startupName);
    return b.overallScore - a.overallScore || a.startupName.localeCompare(b.startupName);
  });

  return {
    hasProfile: Boolean(profile),
    profileName: profile?.fullName ?? null,
    matches: rows,
  };
}

/**
 * Lightweight founder list for dropdowns (campaign recipient picker, outreach
 * quick-add). Avoids loading full startup records, evidence JSON, and outreach
 * state that those screens never display.
 */
export async function listFounderOptions(options: {
  sortBy?: "score_desc" | "startup_asc";
} = {}) {
  const profile = await prisma.userProfile.findFirst({
    orderBy: { updatedAt: "desc" },
    select: { id: true },
  });

  const founders = await prisma.founder.findMany({
    select: {
      id: true,
      name: true,
      designation: true,
      startup: { select: { name: true, industry: true } },
      matches: profile
        ? {
            where: { userProfileId: profile.id },
            select: { overallScore: true },
            take: 1,
          }
        : { take: 0 },
    },
  });

  const rows = founders.map((founder) => ({
    id: founder.id,
    name: founder.name,
    designation: founder.designation,
    startupName: founder.startup.name,
    industry: founder.startup.industry,
    overallScore: founder.matches[0]?.overallScore ?? 0,
  }));

  const sortBy = options.sortBy ?? "score_desc";
  rows.sort((a, b) => {
    if (sortBy === "startup_asc") {
      return a.startupName.localeCompare(b.startupName) || a.name.localeCompare(b.name);
    }
    return b.overallScore - a.overallScore || a.startupName.localeCompare(b.startupName);
  });

  return {
    hasProfile: Boolean(profile),
    founders: rows,
  };
}
