import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { safeJsonParse } from "../utils";
import type { UserProfileInput } from "../validation";
import { calculateFounderMatch, hydrateStartupForMatching } from "../matching";

export interface HydratedProfile {
  id: string;
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  technicalInterests: string[];
  preferredRoles: string[];
  preferredLocations: string[];
  achievements: string[];
  resumeFileName: string | null;
  resumeParsedAt: string | null;
  updatedAt: string;
  educations: Array<{
    id: string;
    institution: string;
    degree: string;
    fieldOfStudy: string;
    startYear: string;
    endYear: string;
    gpa: string;
    highlights: string;
  }>;
  experiences: Array<{
    id: string;
    type: "EMPLOYMENT" | "INTERNSHIP";
    company: string;
    role: string;
    location: string;
    startDate: string;
    endDate: string;
    description: string;
  }>;
  projects: Array<{
    id: string;
    title: string;
    description: string;
    technologies: string[];
    url: string;
    highlights: string;
  }>;
  skills: Array<{
    id: string;
    name: string;
    category: string;
    proficiency: string;
  }>;
}

export async function getActiveProfile(): Promise<HydratedProfile | null> {
  const profile = await prisma.userProfile.findFirst({
    orderBy: { updatedAt: "desc" },
    include: {
      educations: { orderBy: { createdAt: "asc" } },
      experiences: { orderBy: { createdAt: "asc" } },
      projects: { orderBy: { createdAt: "asc" } },
      skills: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!profile) return null;

  return {
    id: profile.id,
    fullName: profile.fullName,
    headline: profile.headline,
    email: profile.email,
    phone: profile.phone,
    location: profile.location,
    summary: profile.summary,
    technicalInterests: safeJsonParse<string[]>(profile.technicalInterestsJson, []),
    preferredRoles: safeJsonParse<string[]>(profile.preferredRolesJson, []),
    preferredLocations: safeJsonParse<string[]>(profile.preferredLocationsJson, []),
    achievements: safeJsonParse<string[]>(profile.achievementsJson, []),
    resumeFileName: profile.resumeFileName,
    resumeParsedAt: profile.resumeParsedAt ? profile.resumeParsedAt.toISOString() : null,
    updatedAt: profile.updatedAt.toISOString(),
    educations: profile.educations.map((e) => ({
      id: e.id,
      institution: e.institution,
      degree: e.degree,
      fieldOfStudy: e.fieldOfStudy,
      startYear: e.startYear,
      endYear: e.endYear,
      gpa: e.gpa,
      highlights: e.highlights,
    })),
    experiences: profile.experiences.map((ex) => ({
      id: ex.id,
      type: ex.type,
      company: ex.company,
      role: ex.role,
      location: ex.location,
      startDate: ex.startDate,
      endDate: ex.endDate,
      description: ex.description,
    })),
    projects: profile.projects.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      technologies: safeJsonParse<string[]>(p.technologiesJson, []),
      url: p.url,
      highlights: p.highlights,
    })),
    skills: profile.skills.map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category,
      proficiency: s.proficiency,
    })),
  };
}

export async function upsertActiveProfile(input: UserProfileInput): Promise<HydratedProfile> {
  const existing = await prisma.userProfile.findFirst({
    orderBy: { updatedAt: "desc" },
    select: { id: true },
  });

  const savedProfileId = await prisma.$transaction(async (tx) => {
    const baseData = {
      fullName: input.fullName,
      headline: input.headline,
      email: input.email,
      phone: input.phone,
      location: input.location,
      summary: input.summary,
      technicalInterestsJson: JSON.stringify(input.technicalInterests),
      preferredRolesJson: JSON.stringify(input.preferredRoles),
      preferredLocationsJson: JSON.stringify(input.preferredLocations),
      achievementsJson: JSON.stringify(input.achievements),
      resumeFileName: input.resumeFileName ?? undefined,
      resumeParsedAt: input.resumeFileName ? new Date() : undefined,
    };

    let profileId: string;
    if (existing) {
      await tx.userProfile.update({
        where: { id: existing.id },
        data: baseData,
      });
      profileId = existing.id;
      await tx.education.deleteMany({ where: { userProfileId: profileId } });
      await tx.experience.deleteMany({ where: { userProfileId: profileId } });
      await tx.project.deleteMany({ where: { userProfileId: profileId } });
      await tx.skill.deleteMany({ where: { userProfileId: profileId } });
    } else {
      const created = await tx.userProfile.create({ data: baseData });
      profileId = created.id;
    }

    if (input.educations.length > 0) {
      await tx.education.createMany({
        data: input.educations.map((e) => ({
          userProfileId: profileId,
          institution: e.institution,
          degree: e.degree,
          fieldOfStudy: e.fieldOfStudy,
          startYear: e.startYear,
          endYear: e.endYear,
          gpa: e.gpa,
          highlights: e.highlights,
        })),
      });
    }

    if (input.experiences.length > 0) {
      await tx.experience.createMany({
        data: input.experiences.map((ex) => ({
          userProfileId: profileId,
          type: ex.type,
          company: ex.company,
          role: ex.role,
          location: ex.location,
          startDate: ex.startDate,
          endDate: ex.endDate,
          description: ex.description,
        })),
      });
    }

    if (input.projects.length > 0) {
      await tx.project.createMany({
        data: input.projects.map((p) => ({
          userProfileId: profileId,
          title: p.title,
          description: p.description,
          technologiesJson: JSON.stringify(p.technologies),
          url: p.url,
          highlights: p.highlights,
        })),
      });
    }

    if (input.skills.length > 0) {
      await tx.skill.createMany({
        data: input.skills.map((s) => ({
          userProfileId: profileId,
          name: s.name,
          category: s.category,
          proficiency: s.proficiency,
        })),
      });
    }

    return profileId;
  });

  await recomputeMatchesForProfile(savedProfileId);

  const hydrated = await getActiveProfile();
  if (!hydrated) {
    throw new Error("Failed to load saved profile.");
  }
  return hydrated;
}

export async function recomputeMatchesForProfile(userProfileId: string): Promise<number> {
  const profile = await prisma.userProfile.findUnique({
    where: { id: userProfileId },
    include: {
      experiences: true,
      projects: true,
      skills: true,
    },
  });
  if (!profile) return 0;

  const [startups, existingMatches] = await Promise.all([
    prisma.startup.findMany({
      include: { founders: true },
    }),
    prisma.match.findMany({
      where: { userProfileId: profile.id },
      select: { founderId: true },
    }),
  ]);

  const existingFounderIds = new Set(existingMatches.map((match) => match.founderId));

  const candidateProfile = {
    fullName: profile.fullName,
    headline: profile.headline,
    location: profile.location,
    summary: profile.summary,
    skills: profile.skills.map((s) => ({ name: s.name, category: s.category })),
    technicalInterests: safeJsonParse<string[]>(profile.technicalInterestsJson, []),
    preferredRoles: safeJsonParse<string[]>(profile.preferredRolesJson, []),
    preferredLocations: safeJsonParse<string[]>(profile.preferredLocationsJson, []),
    experiences: profile.experiences.map((e) => ({
      type: e.type,
      company: e.company,
      role: e.role,
      description: e.description,
    })),
    projects: profile.projects.map((p) => ({
      title: p.title,
      description: p.description,
      technologies: safeJsonParse<string[]>(p.technologiesJson, []),
    })),
  };

  // Build every write up front and send them in a single transaction. The
  // previous implementation awaited one upsert per founder, which cost ~400ms
  // for 43 founders because each write was its own database round trip.
  const operations: Prisma.PrismaPromise<unknown>[] = [];
  const calculatedAt = new Date();
  let count = 0;

  for (const startup of startups) {
    const startupInput = hydrateStartupForMatching(startup);
    for (const founder of startup.founders) {
      const breakdown = calculateFounderMatch(candidateProfile, startupInput, {
        id: founder.id,
        name: founder.name,
        designation: founder.designation,
        bio: founder.bio,
      });

      const matchData = {
        startupId: startup.id,
        overallScore: breakdown.overallScore,
        skillScore: breakdown.skillScore,
        roleScore: breakdown.roleScore,
        industryScore: breakdown.industryScore,
        experienceScore: breakdown.experienceScore,
        locationScore: breakdown.locationScore,
        matchedSkillsJson: JSON.stringify(breakdown.matchedSkills),
        sharedInterestsJson: JSON.stringify(breakdown.sharedInterests),
        relevantProjectsJson: JSON.stringify(breakdown.relevantProjects),
        explanation: breakdown.explanation,
      };

      if (existingFounderIds.has(founder.id)) {
        operations.push(
          prisma.match.update({
            where: {
              userProfileId_founderId: {
                userProfileId: profile.id,
                founderId: founder.id,
              },
            },
            data: { ...matchData, calculatedAt },
          })
        );
      } else {
        operations.push(
          prisma.match.create({
            data: {
              userProfileId: profile.id,
              founderId: founder.id,
              ...matchData,
              calculatedAt,
            },
          })
        );
      }
      count++;
    }
  }

  if (operations.length > 0) {
    await prisma.$transaction(operations);
  }

  return count;
}

export const SAMPLE_CANDIDATE_PROFILE: UserProfileInput = {
  fullName: "Aarav Mehta",
  headline: "Full-Stack & AI Engineer · Next.js, TypeScript, Python",
  email: "aarav.mehta.demo@example.com",
  phone: "+91 98765 00000",
  location: "Bengaluru, India",
  summary:
    "Final-year CS undergrad and founding engineering intern who has built full-stack TypeScript web apps, LLM evaluation pipelines, and developer tools.",
  technicalInterests: ["AI & ML", "Developer Tools", "AI Agents", "LLMOps", "Open Source", "SaaS"],
  preferredRoles: ["Founding Engineer", "Full-Stack Engineer", "AI Engineer"],
  preferredLocations: ["Bengaluru", "Remote", "Chennai"],
  achievements: [
    "Top 5 finalist at ETHIndia / AI Agents Hackathon 2025",
    "Merged open-source PRs to TypeScript developer tooling",
  ],
  resumeFileName: null,
  educations: [
    {
      institution: "National Institute of Technology Karnataka (NITK)",
      degree: "B.Tech",
      fieldOfStudy: "Computer Science and Engineering",
      startYear: "2022",
      endYear: "2026",
      gpa: "8.9/10",
      highlights: "Systems & Applied AI coursework",
    },
  ],
  experiences: [
    {
      type: "INTERNSHIP",
      company: "Kalaari-backed DevTools Studio (Demo)",
      role: "Full-Stack Engineering Intern",
      location: "Bengaluru",
      startDate: "May 2025",
      endDate: "Aug 2025",
      description:
        "Built Next.js, TypeScript, and PostgreSQL workflow dashboards, REST APIs, and automated observability hooks.",
    },
  ],
  projects: [
    {
      title: "AgentEval — Open-Source LLM Guardrails & Gateway",
      description:
        "Built an AI gateway and evaluation harness using TypeScript, Next.js, Python, Docker, and PostgreSQL to catch hallucinations and measure latency.",
      technologies: ["TypeScript", "Next.js", "Python", "PostgreSQL", "Docker", "LLM Evaluation"],
      url: "https://github.com/example/agenteval",
      highlights: "Reduced test regression triage time by 40%",
    },
    {
      title: "VoiceDesk — Multilingual Support Agent Prototype",
      description:
        "Real-time speech-to-text and LLM orchestration prototype with React and Node.js.",
      technologies: ["React", "Node.js", "Speech-to-Text", "AI Agents"],
      url: "",
      highlights: "",
    },
  ],
  skills: [
    { name: "TypeScript", category: "Technical", proficiency: "Advanced" },
    { name: "Next.js", category: "Technical", proficiency: "Advanced" },
    { name: "React", category: "Technical", proficiency: "Advanced" },
    { name: "Python", category: "Technical", proficiency: "Advanced" },
    { name: "Node.js", category: "Technical", proficiency: "Intermediate" },
    { name: "PostgreSQL", category: "Database", proficiency: "Intermediate" },
    { name: "Docker", category: "Infrastructure", proficiency: "Intermediate" },
    { name: "AI Gateway", category: "AI / ML", proficiency: "Intermediate" },
    { name: "LLM Evaluation", category: "AI / ML", proficiency: "Intermediate" },
    { name: "MCP (Model Context Protocol)", category: "AI / ML", proficiency: "Intermediate" },
  ],
};
