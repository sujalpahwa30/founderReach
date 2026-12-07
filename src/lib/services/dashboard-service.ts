import { prisma } from "../db";
import { safeJsonParse } from "../utils";

export async function getDashboardData() {
  const [totalStartups, totalFounders, profile] = await Promise.all([
    prisma.startup.count(),
    prisma.founder.count(),
    prisma.userProfile.findFirst({
      orderBy: { updatedAt: "desc" },
      include: {
        skills: true,
        educations: true,
        experiences: true,
        projects: true,
      },
    }),
  ]);

  const [
    matchingFoundersCount,
    emailsDraftedCount,
    testEmailsSentCount,
    previewsRecordedCount,
    topMatches,
    recentFounders,
    outreachRows,
    recentActivities,
  ] = await Promise.all([
    profile
      ? prisma.match.count({
          where: { userProfileId: profile.id, overallScore: { gte: 50 } },
        })
      : Promise.resolve(0),
    profile
      ? prisma.emailDraft.count({
          where: { userProfileId: profile.id },
        })
      : Promise.resolve(0),
    profile
      ? prisma.outreach.count({
          where: {
            userProfileId: profile.id,
            lastDeliveryMode: "RESEND_TEST",
            lastTestSentAt: { not: null },
          },
        })
      : Promise.resolve(0),
    profile
      ? prisma.outreach.count({
          where: {
            userProfileId: profile.id,
            lastDeliveryMode: "SIMULATED_PREVIEW",
            lastTestSentAt: { not: null },
          },
        })
      : Promise.resolve(0),
    profile
      ? prisma.match.findMany({
          where: { userProfileId: profile.id },
          orderBy: { overallScore: "desc" },
          take: 5,
          include: {
            founder: true,
            startup: true,
          },
        })
      : Promise.resolve([]),
    prisma.founder.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { startup: true },
    }),
    profile
      ? prisma.outreach.groupBy({
          by: ["status"],
          where: { userProfileId: profile.id },
          _count: { status: true },
        })
      : Promise.resolve([]),
    profile
      ? prisma.outreachActivity.findMany({
          where: { outreach: { userProfileId: profile.id } },
          orderBy: { createdAt: "desc" },
          take: 8,
          include: {
            outreach: {
              include: {
                founder: true,
                startup: true,
              },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const statusCounts = outreachRows.reduce<Record<string, number>>((acc, row) => {
    acc[row.status] = row._count.status;
    return acc;
  }, {});

  // Recommended next actions grounded in actual application state
  const nextActions: Array<{
    title: string;
    description: string;
    href: string;
    priority: "high" | "medium" | "low";
  }> = [];

  if (!profile) {
    nextActions.push({
      title: "Build or upload your candidate profile",
      description:
        "Upload a PDF/DOCX resume or enter your skills and projects so FounderReach can rank relevant Indian startups.",
      href: "/profile",
      priority: "high",
    });
  } else {
    if (profile.skills.length < 3) {
      nextActions.push({
        title: "Add more technical skills to sharpen matching",
        description: `You currently have ${profile.skills.length} skill(s) saved. Adding core stack keywords improves match precision.`,
        href: "/profile",
        priority: "medium",
      });
    }
    if (emailsDraftedCount === 0) {
      nextActions.push({
        title: "Generate your first personalized founder email",
        description:
          "Pick a top-ranked match in Discover and generate an evidence-backed introductory email.",
        href: "/discover",
        priority: "high",
      });
    } else if (testEmailsSentCount === 0 && previewsRecordedCount === 0) {
      nextActions.push({
        title: "Review and run a test delivery to your personal inbox",
        description:
          "Open Email Campaigns to inspect your draft, record a simulated preview, or send a real test email to your allowlisted address.",
        href: "/campaigns",
        priority: "high",
      });
    }
  }

  nextActions.push({
    title: "Explore curated Indian AI, SaaS & DevTools startups",
    description: `Browse ${totalStartups} verified companies and ${totalFounders} founders with documented source links.`,
    href: "/startups",
    priority: "low",
  });

  return {
    metrics: {
      totalStartups,
      totalFounders,
      matchingFounders: matchingFoundersCount,
      emailsDrafted: emailsDraftedCount,
      testEmailsSent: testEmailsSentCount,
      previewsRecorded: previewsRecordedCount,
    },
    hasProfile: Boolean(profile),
    profileSummary: profile
      ? {
          fullName: profile.fullName,
          headline: profile.headline,
          skillsCount: profile.skills.length,
          projectsCount: profile.projects.length,
          experiencesCount: profile.experiences.length,
        }
      : null,
    statusCounts,
    topMatches: topMatches.map((m) => ({
      founderId: m.founderId,
      founderName: m.founder.name,
      designation: m.founder.designation,
      startupId: m.startupId,
      startupSlug: m.startup.slug,
      startupName: m.startup.name,
      industry: m.startup.industry,
      headquarters: m.startup.headquarters,
      overallScore: m.overallScore,
      matchedSkills: safeJsonParse<string[]>(m.matchedSkillsJson, []),
      explanation: m.explanation,
    })),
    recentFounders: recentFounders.map((f) => ({
      id: f.id,
      name: f.name,
      designation: f.designation,
      startupName: f.startup.name,
      startupSlug: f.startup.slug,
      industry: f.startup.industry,
      headquarters: f.startup.headquarters,
      verificationStatus: f.verificationStatus,
      emailSource: f.emailSource,
    })),
    recentActivities: recentActivities.map((a) => ({
      id: a.id,
      type: a.type,
      summary: a.summary,
      founderName: a.outreach.founder.name,
      startupName: a.outreach.startup.name,
      createdAt: a.createdAt.toISOString(),
    })),
    nextActions,
  };
}
