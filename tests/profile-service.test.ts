import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  getActiveProfile,
  SAMPLE_CANDIDATE_PROFILE,
  upsertActiveProfile,
} from "@/lib/services/profile-service";

/**
 * Integration test for the profile save transaction and deterministic match
 * recomputation. A temporary profile is created first so it becomes the active
 * profile; the real demo profile (if any) is left untouched.
 */
describe("Profile Service (SQLite Integration)", () => {
  let tempProfileId: string;
  let founderCount: number;

  beforeAll(async () => {
    founderCount = await prisma.founder.count();
    if (founderCount === 0) {
      throw new Error("Expected seeded founders in SQLite database.");
    }
    const temp = await prisma.userProfile.create({
      data: { fullName: "Vitest Profile Placeholder" },
    });
    tempProfileId = temp.id;
  });

  afterAll(async () => {
    await prisma.userProfile.deleteMany({ where: { id: tempProfileId } });
    await prisma.$disconnect();
  });

  it("saves the full profile, replaces child rows, and recomputes one match per founder", async () => {
    const saved = await upsertActiveProfile(SAMPLE_CANDIDATE_PROFILE);

    expect(saved.id).toBe(tempProfileId);
    expect(saved.fullName).toBe(SAMPLE_CANDIDATE_PROFILE.fullName);
    expect(saved.skills).toHaveLength(SAMPLE_CANDIDATE_PROFILE.skills.length);
    expect(saved.educations).toHaveLength(1);
    expect(saved.projects).toHaveLength(2);

    const matchCount = await prisma.match.count({
      where: { userProfileId: tempProfileId },
    });
    expect(matchCount).toBe(founderCount);

    const scored = await prisma.match.findMany({
      where: { userProfileId: tempProfileId },
      orderBy: { overallScore: "desc" },
      take: 1,
    });
    expect(scored[0].overallScore).toBeGreaterThan(0);
    expect(scored[0].explanation.length).toBeGreaterThan(10);
  });

  it("edits the profile in place without duplicating the profile or stale child rows", async () => {
    const edited = {
      ...SAMPLE_CANDIDATE_PROFILE,
      fullName: "Aarav Mehta (Edited)",
      skills: SAMPLE_CANDIDATE_PROFILE.skills.slice(0, 3),
      experiences: [],
      projects: [],
      achievements: [],
    };

    const saved = await upsertActiveProfile(edited);
    expect(saved.id).toBe(tempProfileId);
    expect(saved.fullName).toBe("Aarav Mehta (Edited)");
    expect(saved.skills).toHaveLength(3);
    expect(saved.experiences).toHaveLength(0);
    expect(saved.projects).toHaveLength(0);

    const profileCount = await prisma.userProfile.count({
      where: { id: tempProfileId },
    });
    expect(profileCount).toBe(1);

    const matchCount = await prisma.match.count({
      where: { userProfileId: tempProfileId },
    });
    expect(matchCount).toBe(founderCount);

    const active = await getActiveProfile();
    expect(active?.id).toBe(tempProfileId);
    expect(active?.fullName).toBe("Aarav Mehta (Edited)");
  });
});
