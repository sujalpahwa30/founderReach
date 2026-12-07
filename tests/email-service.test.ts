import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  ForbiddenRecipientError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors";
import {
  saveEmailDraftForFounder,
  sendTestEmailForDraft,
} from "@/lib/services/email-service";

/**
 * Integration tests for draft persistence and the test-only send guard.
 * These use the real seeded SQLite database, but create an isolated temporary
 * profile (which becomes the "active" profile because it is newest) and remove
 * it afterwards. Cascading deletes clean up matches, drafts, outreach rows and
 * activity records.
 */
describe("Email Service (SQLite Integration)", () => {
  let tempProfileId: string;
  let otherProfileId: string;
  let founderAId: string;
  let founderBId: string;
  let founderAStartupId: string;
  let foreignDraftId: string;

  beforeAll(async () => {
    const founders = await prisma.founder.findMany({
      take: 2,
      select: { id: true, startupId: true },
    });
    if (founders.length < 2) {
      throw new Error("Expected at least two seeded founders in SQLite database.");
    }
    founderAId = founders[0].id;
    founderAStartupId = founders[0].startupId;
    founderBId = founders[1].id;

    // Older profile owns a pre-existing draft used to verify ownership checks.
    const other = await prisma.userProfile.create({
      data: { fullName: "Vitest Other Profile" },
    });
    otherProfileId = other.id;
    const foreignDraft = await prisma.emailDraft.create({
      data: {
        userProfileId: other.id,
        startupId: founderAStartupId,
        founderId: founderAId,
        subject: "Foreign draft",
        body: "Belongs to another profile.",
        tone: "DIRECT",
        status: "DRAFT",
        providerUsed: "template",
      },
    });
    foreignDraftId = foreignDraft.id;

    // Newest profile becomes the active one for the service layer.
    const temp = await prisma.userProfile.create({
      data: { fullName: "Vitest Email Profile" },
    });
    tempProfileId = temp.id;
  });

  afterAll(async () => {
    await prisma.userProfile.deleteMany({
      where: { id: { in: [tempProfileId, otherProfileId] } },
    });
    await prisma.$disconnect();
  });

  it("creates a draft, syncs an outreach record, and logs the activity", async () => {
    const draft = await saveEmailDraftForFounder({
      founderId: founderAId,
      subject: "Intro from a builder",
      body: "Hi there, quick introduction.",
      tone: "DIRECT",
      status: "DRAFT",
      providerUsed: "template",
      evidenceUsed: ["Shared skills: TypeScript"],
    });

    expect(draft.status).toBe("DRAFT");
    expect(draft.evidenceUsed).toEqual(["Shared skills: TypeScript"]);

    const outreach = await prisma.outreach.findUnique({
      where: {
        userProfileId_founderId: {
          userProfileId: tempProfileId,
          founderId: founderAId,
        },
      },
      include: { activities: true },
    });
    expect(outreach).not.toBeNull();
    expect(outreach?.status).toBe("DRAFT");
    expect(outreach?.emailDraftId).toBe(draft.id);
    expect(outreach?.activities.some((a) => a.type === "DRAFT_CREATED")).toBe(true);
  });

  it("updates an existing draft and advances outreach status to READY_FOR_REVIEW", async () => {
    const existing = await prisma.emailDraft.findFirst({
      where: { userProfileId: tempProfileId, founderId: founderAId },
    });
    expect(existing).not.toBeNull();

    const updated = await saveEmailDraftForFounder({
      id: existing!.id,
      founderId: founderAId,
      subject: "Edited subject line",
      body: "Edited body copy.",
      tone: "WARM",
      status: "READY_FOR_REVIEW",
      providerUsed: "template",
      evidenceUsed: [],
    });

    expect(updated.id).toBe(existing!.id);
    expect(updated.subject).toBe("Edited subject line");
    expect(updated.status).toBe("READY_FOR_REVIEW");

    const outreach = await prisma.outreach.findUnique({
      where: {
        userProfileId_founderId: {
          userProfileId: tempProfileId,
          founderId: founderAId,
        },
      },
    });
    expect(outreach?.status).toBe("READY_FOR_REVIEW");
  });

  it("rejects re-assigning a draft to a different founder", async () => {
    const existing = await prisma.emailDraft.findFirst({
      where: { userProfileId: tempProfileId, founderId: founderAId },
    });

    await expect(
      saveEmailDraftForFounder({
        id: existing!.id,
        founderId: founderBId,
        subject: "Wrong founder",
        body: "This should not be allowed.",
        tone: "DIRECT",
        status: "DRAFT",
        providerUsed: "template",
        evidenceUsed: [],
      })
    ).rejects.toThrow(ValidationError);
  });

  it("rejects updating a draft owned by another profile", async () => {
    await expect(
      saveEmailDraftForFounder({
        id: foreignDraftId,
        founderId: founderAId,
        subject: "Cross-profile write",
        body: "This should not be allowed.",
        tone: "DIRECT",
        status: "DRAFT",
        providerUsed: "template",
        evidenceUsed: [],
      })
    ).rejects.toThrow(ValidationError);
  });

  it("throws NotFoundError when updating a draft that does not exist", async () => {
    await expect(
      saveEmailDraftForFounder({
        id: "non-existent-draft-id",
        founderId: founderAId,
        subject: "Ghost",
        body: "Nothing here.",
        tone: "DIRECT",
        status: "DRAFT",
        providerUsed: "template",
        evidenceUsed: [],
      })
    ).rejects.toThrow(NotFoundError);
  });

  it("blocks test delivery when no TEST_RECIPIENT_EMAIL allowlist is configured", async () => {
    // The test environment has an empty TEST_RECIPIENT_EMAIL, so every address
    // must be rejected server-side before any status mutation occurs.
    const draft = await prisma.emailDraft.findFirst({
      where: { userProfileId: tempProfileId, founderId: founderAId },
    });

    await expect(
      sendTestEmailForDraft({
        draftId: draft!.id,
        recipientEmail: "someone@example.com",
      })
    ).rejects.toThrow(ForbiddenRecipientError);

    const unchanged = await prisma.emailDraft.findUnique({
      where: { id: draft!.id },
    });
    expect(unchanged?.status).toBe("READY_FOR_REVIEW");
  });
});
