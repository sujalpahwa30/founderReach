import { describe, expect, it } from "vitest";
import { calculateFounderMatch, MATCH_WEIGHTS } from "@/lib/matching";

const baseStartup = {
  id: "startup-1",
  name: "Composio",
  description: "AI agent integration platform connecting LLMs to enterprise tools via MCP and OAuth.",
  industry: "Developer Tools",
  headquarters: "Bengaluru, India",
  stage: "Series A",
  technologies: ["Python", "TypeScript", "MCP", "OAuth", "Agent SDKs"],
  domainTags: ["AI Agents", "Developer Tools", "Automation"],
};

const baseFounder = {
  id: "founder-1",
  name: "Karan Vaidya",
  designation: "Co-Founder & CTO",
  bio: "Building agent tooling and developer experience.",
};

describe("Explainable Founder Matching Engine", () => {
  it("calculates deterministic weighted scores summing to exact weights", () => {
    const profile = {
      fullName: "Test Candidate",
      headline: "Full-Stack & AI Engineer",
      location: "Bengaluru, India",
      summary: "Builds developer tools and AI agent integrations.",
      skills: [
        { name: "TypeScript" },
        { name: "Python" },
        { name: "MCP" },
        { name: "OAuth" },
      ],
      technicalInterests: ["Developer Tools", "AI Agents"],
      preferredRoles: ["Founding Engineer", "AI Engineer"],
      preferredLocations: ["Bengaluru"],
      experiences: [
        {
          type: "INTERNSHIP",
          company: "DevLabs",
          role: "AI Engineer Intern",
          description: "Built TypeScript and Python agent SDKs.",
        },
      ],
      projects: [
        {
          title: "MCP Tool Router",
          description: "Built an MCP integration gateway in TypeScript and Python.",
          technologies: ["TypeScript", "Python", "MCP"],
        },
      ],
    };

    const result = calculateFounderMatch(profile, baseStartup, baseFounder);

    const expectedWeighted =
      result.skillScore * MATCH_WEIGHTS.skills +
      result.roleScore * MATCH_WEIGHTS.role +
      result.industryScore * MATCH_WEIGHTS.industry +
      result.experienceScore * MATCH_WEIGHTS.experience +
      result.locationScore * MATCH_WEIGHTS.location;

    expect(result.overallScore).toBeCloseTo(expectedWeighted, 1);
    expect(result.overallScore).toBeGreaterThan(70);
    expect(result.matchedSkills).toEqual(expect.arrayContaining(["TypeScript", "Python", "MCP"]));
    expect(result.sharedInterests).toContain("Developer Tools");
    expect(result.explanation).toContain("Composio");
    expect(result.explanation).toContain("Karan Vaidya");
  });

  it("differentiates strong skill/industry overlap vs mismatched industry", () => {
    const devToolsCandidate = {
      fullName: "Dev Candidate",
      headline: "Developer Tools Engineer",
      location: "Bengaluru",
      summary: "",
      skills: [{ name: "TypeScript" }, { name: "Python" }, { name: "MCP" }],
      technicalInterests: ["Developer Tools", "AI Agents"],
      preferredRoles: ["Full-Stack Engineer"],
      preferredLocations: ["Bengaluru"],
      experiences: [],
      projects: [],
    };

    const mismatchedStartup = {
      id: "startup-2",
      name: "VoiceOnlyCo",
      description: "Telephony voice biometrics engine.",
      industry: "Voice AI",
      headquarters: "Mumbai, India",
      stage: "Seed",
      technologies: ["Voice Biometrics", "SIP Telephony", "C++"],
      domainTags: ["Telecom", "Speech"],
    };

    const strongMatch = calculateFounderMatch(devToolsCandidate, baseStartup, baseFounder);
    const weakMatch = calculateFounderMatch(devToolsCandidate, mismatchedStartup, {
      id: "founder-2",
      name: "Other Founder",
      designation: "CEO",
      bio: "Telecom veteran.",
    });

    expect(strongMatch.overallScore).toBeGreaterThan(weakMatch.overallScore);
    expect(strongMatch.industryScore).toBeGreaterThan(weakMatch.industryScore);
  });

  it("does not infer engineering role relevance from industry labels alone", () => {
    const profile = {
      fullName: "Role Test",
      headline: "",
      location: "Bengaluru",
      summary: "",
      skills: [],
      technicalInterests: [],
      preferredRoles: ["Full-Stack Engineer", "Founding Engineer"],
      preferredLocations: ["Bengaluru"],
      experiences: [],
      projects: [],
    };

    const nonTechnicalFounder = {
      id: "f-ops",
      name: "Ops Founder",
      designation: "Co-Founder & CEO",
      bio: "Operations and compliance leader.",
    };

    const startups = [
      {
        id: "s-saas",
        name: "ComplianceCo",
        description: "Compliance automation for growing teams.",
        industry: "SaaS",
        headquarters: "Bengaluru, India",
        stage: "Seed",
        technologies: ["Compliance"],
        domainTags: ["Compliance"],
      },
      {
        id: "s-ai",
        name: "ResearchLab",
        description: "Foundation model research lab.",
        industry: "AI & ML",
        headquarters: "Bengaluru, India",
        stage: "Seed",
        technologies: ["PyTorch"],
        domainTags: ["Research"],
      },
      {
        id: "s-automation",
        name: "WorkflowCo",
        description: "Workflow automation for finance teams.",
        industry: "Automation",
        headquarters: "Bengaluru, India",
        stage: "Seed",
        technologies: ["Workflow"],
        domainTags: ["Finance"],
      },
    ];

    for (const startup of startups) {
      const result = calculateFounderMatch(profile, startup, nonTechnicalFounder);
      expect(result.roleScore).toBeLessThanOrEqual(30);
    }
  });

  it("keeps engineering role relevance when the founder or startup shows engineering evidence", () => {
    const profile = {
      fullName: "Role Test",
      headline: "",
      location: "Bengaluru",
      summary: "",
      skills: [],
      technicalInterests: [],
      preferredRoles: ["Full-Stack Engineer"],
      preferredLocations: ["Bengaluru"],
      experiences: [],
      projects: [],
    };

    const saasStartup = {
      id: "s-saas",
      name: "ComplianceCo",
      description: "Compliance automation for growing teams.",
      industry: "SaaS",
      headquarters: "Bengaluru, India",
      stage: "Seed",
      technologies: ["Compliance"],
      domainTags: ["Compliance"],
    };

    const nonTechnicalFounder = {
      id: "f-ops",
      name: "Ops Founder",
      designation: "Co-Founder & CEO",
      bio: "Operations and compliance leader.",
    };

    const technicalFounderResult = calculateFounderMatch(profile, saasStartup, {
      id: "f-cto",
      name: "Technical Founder",
      designation: "Co-Founder & CTO",
      bio: "Leads platform engineering.",
    });
    expect(technicalFounderResult.roleScore).toBeGreaterThanOrEqual(80);

    const devToolsStartup = {
      ...saasStartup,
      id: "s-devtools",
      name: "DevPlatform",
      description: "API platform for developer teams.",
      industry: "Developer Tools",
      technologies: ["TypeScript", "API"],
      domainTags: ["Developer Tools"],
    };
    const devToolsResult = calculateFounderMatch(profile, devToolsStartup, nonTechnicalFounder);
    expect(devToolsResult.roleScore).toBeGreaterThanOrEqual(80);

    const engineeringSaaS = {
      ...saasStartup,
      id: "s-eng-saas",
      name: "InfraSaaS",
      description: "Open-source backend infrastructure for engineering teams.",
    };
    const engineeringSaaSResult = calculateFounderMatch(
      profile,
      engineeringSaaS,
      nonTechnicalFounder
    );
    expect(engineeringSaaSResult.roleScore).toBeGreaterThanOrEqual(80);
  });

  it("handles missing founder or startup fields gracefully without NaN", () => {
    const emptyProfile = {
      fullName: "Sparse User",
      headline: "",
      location: "",
      summary: "",
      skills: [],
      technicalInterests: [],
      preferredRoles: [],
      preferredLocations: [],
      experiences: [],
      projects: [],
    };

    const sparseStartup = {
      id: "s-empty",
      name: "SparseStartup",
      description: "Early stage startup.",
      industry: "SaaS",
      headquarters: "India",
      stage: null,
      technologies: [],
      domainTags: [],
    };

    const res = calculateFounderMatch(emptyProfile, sparseStartup, {
      id: "f-empty",
      name: "Founder X",
      designation: "Founder",
      bio: "",
    });

    expect(Number.isNaN(res.overallScore)).toBe(false);
    expect(res.overallScore).toBeGreaterThanOrEqual(0);
    expect(res.overallScore).toBeLessThanOrEqual(100);
    expect(res.explanation.length).toBeGreaterThan(10);
  });

  it("scores a candidate with no skills as zero skill overlap without NaN", () => {
    const noSkillsProfile = {
      fullName: "No Skills",
      headline: "",
      location: "",
      summary: "",
      skills: [],
      technicalInterests: [],
      preferredRoles: [],
      preferredLocations: [],
      experiences: [],
      projects: [],
    };

    const res = calculateFounderMatch(noSkillsProfile, baseStartup, {
      id: "f-empty",
      name: "Founder X",
      designation: "",
      bio: "",
    });

    expect(res.skillScore).toBe(0);
    expect(res.matchedSkills).toHaveLength(0);
    expect(Number.isNaN(res.overallScore)).toBe(false);
    expect(res.overallScore).toBeGreaterThanOrEqual(0);
    expect(res.explanation.length).toBeGreaterThan(10);
  });

  it("ranks multiple founders in descending order by overall score", () => {
    const candidate = {
      fullName: "Aarav",
      headline: "Next.js & TypeScript Engineer",
      location: "Bengaluru",
      summary: "",
      skills: [{ name: "Next.js" }, { name: "TypeScript" }, { name: "PostgreSQL" }],
      technicalInterests: ["SaaS", "Open Source"],
      preferredRoles: ["Full-Stack Engineer"],
      preferredLocations: ["Bengaluru"],
      experiences: [],
      projects: [],
    };

    const candidates = [
      {
        startup: baseStartup,
        founder: baseFounder,
      },
      {
        startup: {
          id: "plane",
          name: "Plane",
          description: "Open-source project management in Next.js, TypeScript, and PostgreSQL.",
          industry: "SaaS",
          headquarters: "Bengaluru, India",
          stage: "Seed",
          technologies: ["Next.js", "TypeScript", "PostgreSQL", "Django"],
          domainTags: ["Open Source", "SaaS"],
        },
        founder: {
          id: "f-plane",
          name: "Vamsi Kurama",
          designation: "Co-Founder & CEO",
          bio: "Building open-source software.",
        },
      },
    ];

    const scored = candidates
      .map((c) => ({
        name: c.startup.name,
        score: calculateFounderMatch(candidate, c.startup, c.founder).overallScore,
      }))
      .sort((a, b) => b.score - a.score);

    expect(scored[0].name).toBe("Plane");
    expect(scored[0].score).toBeGreaterThan(scored[1].score);
  });
});
