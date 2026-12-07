import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import { listOutreachRecords, upsertOutreachRecord } from "@/lib/services/outreach-service";

describe("Outreach Tracker Service (SQLite Integration)", () => {
  let testProfileId: string | null = null;
  let sampleFounderId: string;

  beforeAll(async () => {
    const founder = await prisma.founder.findFirst({
      select: { id: true },
    });
    if (!founder) {
      throw new Error("Expected seeded founders in SQLite database.");
    }
    sampleFounderId = founder.id;

    // Only create a temporary profile if none exists yet, and clean up afterwards
    const existing = await prisma.userProfile.findFirst({ select: { id: true } });
    if (!existing) {
      const created = await prisma.userProfile.create({
        data: { fullName: "Vitest Outreach Candidate" },
      });
      testProfileId = created.id;
    }
  });

  afterAll(async () => {
    if (testProfileId) {
      await prisma.userProfile.delete({ where: { id: testProfileId } });
    } else {
      const active = await prisma.userProfile.findFirst({
        orderBy: { updatedAt: "desc" },
        select: { id: true },
      });
      if (active) {
        await prisma.outreach.deleteMany({
          where: { userProfileId: active.id, founderId: sampleFounderId },
        });
      }
    }
    await prisma.$disconnect();
  });

  it("creates outreach record, updates statuses, and logs activity history", async () => {
    await upsertOutreachRecord({
      founderId: sampleFounderId,
      status: "PLANNED_OUTREACH",
      notes: "Initial research completed",
      followUpDate: "2026-12-15",
    });

    await upsertOutreachRecord({
      founderId: sampleFounderId,
      status: "CONTACTED_MANUALLY",
      notes: "Sent LinkedIn connection note manually",
    });

    const records = await listOutreachRecords({ status: "CONTACTED_MANUALLY" });
    const match = records.find((r) => r.founder.id === sampleFounderId);

    expect(match).toBeDefined();
    expect(match?.status).toBe("CONTACTED_MANUALLY");
    expect(match?.notes).toBe("Sent LinkedIn connection note manually");
    expect(match?.activities.length).toBeGreaterThanOrEqual(2);
  });

  it("throws NotFoundError for missing founder contact records", async () => {
    await expect(
      upsertOutreachRecord({
        founderId: "non-existent-founder-id",
        status: "DRAFT",
      })
    ).rejects.toThrow(NotFoundError);
  });
});
