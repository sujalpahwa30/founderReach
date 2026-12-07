import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import {
  AppError,
  ForbiddenRecipientError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors";
import { sendTestOnlyEmail } from "@/lib/email-sender";
import {
  saveEmailDraftForFounder,
  sendTestEmailForDraft,
} from "@/lib/services/email-service";

vi.mock("@/lib/email-sender", () => ({
  sendTestOnlyEmail: vi.fn(),
}));

const mockedSendTestOnlyEmail = vi.mocked(sendTestOnlyEmail);

const originalTestRecipient = process.env.TEST_RECIPIENT_EMAIL;
const TEST_RECIPIENT = "qa.person@example.com";
const MASKED_RECIPIENT = "qa*******@example.com";

function mockDelivery(
  deliveryMode: "SIMULATED_PREVIEW" | "RESEND_TEST",
  messageId: string | null = null
) {
  mockedSendTestOnlyEmail.mockResolvedValueOnce({
    deliveryMode,
    recipientEmail: TEST_RECIPIENT,
    recipientMasked: MASKED_RECIPIENT,
    sentAt: "2026-12-07T12:00:00.000Z",
    messageId,
    notice:
      deliveryMode === "RESEND_TEST"
        ? "Resend accepted the test email."
        : "Simulated preview recorded. No external email was transmitted.",
  });
}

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
    process.env.TEST_RECIPIENT_EMAIL = TEST_RECIPIENT;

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

  beforeEach(() => {
    mockedSendTestOnlyEmail.mockReset();
  });

  afterAll(async () => {
    if (originalTestRecipient === undefined) {
      delete process.env.TEST_RECIPIENT_EMAIL;
    } else {
      process.env.TEST_RECIPIENT_EMAIL = originalTestRecipient;
    }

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
    const draft = await prisma.emailDraft.findFirst({
      where: { userProfileId: tempProfileId, founderId: founderAId },
    });

    const previous = process.env.TEST_RECIPIENT_EMAIL;
    delete process.env.TEST_RECIPIENT_EMAIL;

    try {
      await expect(
        sendTestEmailForDraft({ draftId: draft!.id })
      ).rejects.toThrow(ForbiddenRecipientError);
    } finally {
      process.env.TEST_RECIPIENT_EMAIL = previous;
    }

    expect(mockedSendTestOnlyEmail).not.toHaveBeenCalled();

    const unchanged = await prisma.emailDraft.findUnique({
      where: { id: draft!.id },
    });
    expect(unchanged?.status).toBe("READY_FOR_REVIEW");
  });

  it("records a simulated preview as PREVIEW_RECORDED without marking the founder contacted", async () => {
    const draft = await prisma.emailDraft.findFirst({
      where: { userProfileId: tempProfileId, founderId: founderAId },
    });
    expect(draft).not.toBeNull();

    mockDelivery("SIMULATED_PREVIEW");

    const result = await sendTestEmailForDraft({ draftId: draft!.id });

    expect(result.deliveryMode).toBe("SIMULATED_PREVIEW");
    expect(result.status).toBe("PREVIEW_RECORDED");
    expect(result.recipientMasked).toBe(MASKED_RECIPIENT);
    expect(result).not.toHaveProperty("recipientEmail");
    expect(mockedSendTestOnlyEmail).toHaveBeenCalledWith(
      expect.objectContaining({ recipientEmail: TEST_RECIPIENT })
    );

    const savedDraft = await prisma.emailDraft.findUnique({
      where: { id: draft!.id },
    });
    expect(savedDraft?.status).toBe("PREVIEW_RECORDED");

    const outreach = await prisma.outreach.findUnique({
      where: {
        userProfileId_founderId: {
          userProfileId: tempProfileId,
          founderId: founderAId,
        },
      },
      include: { activities: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
    expect(outreach?.status).toBe("PREVIEW_RECORDED");
    expect(outreach?.lastDeliveryMode).toBe("SIMULATED_PREVIEW");
    expect(outreach?.lastTestRecipient).toBe(TEST_RECIPIENT);
    expect(outreach?.activities[0]?.type).toBe("SIMULATED_PREVIEW");
    expect(outreach?.status).not.toBe("CONTACTED_MANUALLY");
  });

  it("records a real Resend test as TEST_SENT", async () => {
    const draft = await prisma.emailDraft.findFirst({
      where: { userProfileId: tempProfileId, founderId: founderAId },
    });

    mockDelivery("RESEND_TEST", "email_test_123");

    const result = await sendTestEmailForDraft({ draftId: draft!.id });

    expect(result.deliveryMode).toBe("RESEND_TEST");
    expect(result.status).toBe("TEST_SENT");
    expect(result.messageId).toBe("email_test_123");

    const savedDraft = await prisma.emailDraft.findUnique({
      where: { id: draft!.id },
    });
    expect(savedDraft?.status).toBe("TEST_SENT");

    const outreach = await prisma.outreach.findUnique({
      where: {
        userProfileId_founderId: {
          userProfileId: tempProfileId,
          founderId: founderAId,
        },
      },
      include: { activities: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
    expect(outreach?.status).toBe("TEST_SENT");
    expect(outreach?.lastDeliveryMode).toBe("RESEND_TEST");
    expect(outreach?.activities[0]?.type).toBe("TEST_EMAIL_SENT");
  });

  it("does not update successful-delivery statuses when the provider fails", async () => {
    const draft = await saveEmailDraftForFounder({
      founderId: founderBId,
      subject: "Failure case",
      body: "This delivery must fail.",
      tone: "DIRECT",
      status: "READY_FOR_REVIEW",
      providerUsed: "template",
      evidenceUsed: [],
    });

    const outreachBefore = await prisma.outreach.findUnique({
      where: {
        userProfileId_founderId: {
          userProfileId: tempProfileId,
          founderId: founderBId,
        },
      },
      include: { activities: true },
    });
    const activityCountBefore = outreachBefore?.activities.length ?? 0;

    mockedSendTestOnlyEmail.mockRejectedValueOnce(
      new AppError("Email provider rejected test delivery", 502, "EMAIL_PROVIDER_ERROR")
    );

    await expect(sendTestEmailForDraft({ draftId: draft.id })).rejects.toThrow(AppError);

    const savedDraft = await prisma.emailDraft.findUnique({ where: { id: draft.id } });
    expect(savedDraft?.status).toBe("READY_FOR_REVIEW");

    const outreachAfter = await prisma.outreach.findUnique({
      where: {
        userProfileId_founderId: {
          userProfileId: tempProfileId,
          founderId: founderBId,
        },
      },
      include: { activities: true },
    });
    expect(outreachAfter?.status).toBe("READY_FOR_REVIEW");
    expect(outreachAfter?.lastDeliveryMode).toBe("NONE");
    expect(outreachAfter?.lastTestSentAt).toBeNull();
    expect(outreachAfter?.activities.length).toBe(activityCountBefore);
    expect(
      outreachAfter?.activities.some(
        (a) => a.type === "TEST_EMAIL_SENT" || a.type === "SIMULATED_PREVIEW"
      )
    ).toBe(false);
  });

  it("rejects test delivery for a draft owned by another profile", async () => {
    await expect(
      sendTestEmailForDraft({ draftId: foreignDraftId })
    ).rejects.toThrow(ValidationError);

    expect(mockedSendTestOnlyEmail).not.toHaveBeenCalled();
  });

  it("throws NotFoundError for a missing draft", async () => {
    await expect(
      sendTestEmailForDraft({ draftId: "non-existent-draft-id" })
    ).rejects.toThrow(NotFoundError);
  });
});
