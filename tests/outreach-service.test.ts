import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import { listOutreachRecords, upsertOutreachRecord } from "@/lib/services/outreach-service";

describe("Outreach Tracker Service (SQLite Integration)", () => {
  let testProfileId: string;
  let sampleFounderId: string;

  beforeAll(async () => {
    const founder = await prisma.founder.findFirst({
      select: { id: true },
    });
    if (!founder) {
      throw new Error("Expected seeded founders in SQLite database.");
    }
    sampleFounderId = founder.id;

    // Always create an isolated temporary profile (newest = active) so these
    // tests never mutate or delete a real profile's outreach records.
    const created = await prisma.userProfile.create({
      data: { fullName: "Vitest Outreach Candidate" },
    });
    testProfileId = created.id;
  });

  afterAll(async () => {
    await prisma.userProfile.delete({ where: { id: testProfileId } });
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

  it("returns only a masked test recipient in outreach list responses", async () => {
    const active = await prisma.userProfile.findFirst({
      orderBy: { updatedAt: "desc" },
      select: { id: true },
    });
    expect(active).not.toBeNull();

    await prisma.outreach.update({
      where: {
        userProfileId_founderId: {
          userProfileId: active!.id,
          founderId: sampleFounderId,
        },
      },
      data: {
        status: "PREVIEW_RECORDED",
        lastDeliveryMode: "SIMULATED_PREVIEW",
        lastTestRecipient: "qa.person@example.com",
        lastTestSentAt: new Date("2026-12-07T12:00:00.000Z"),
      },
    });

    const records = await listOutreachRecords();
    const record = records.find((r) => r.founder.id === sampleFounderId);

    expect(record?.lastTestRecipientMasked).toBe("qa*******@example.com");
    expect(record).not.toHaveProperty("lastTestRecipient");
    expect(JSON.stringify(record)).not.toContain("qa.person@example.com");
  });

  it("sanitizes outreach mutation responses", async () => {
    const record = await upsertOutreachRecord({
      founderId: sampleFounderId,
      status: "PREVIEW_RECORDED",
    });

    expect(record).not.toHaveProperty("lastTestRecipient");
    expect(record).toHaveProperty("lastTestRecipientMasked");
    expect(record.status).toBe("PREVIEW_RECORDED");
  });
});
