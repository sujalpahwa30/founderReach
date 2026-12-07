import { prisma } from "../db";
import { maskEmail } from "../env";
import { NotFoundError, ValidationError } from "../errors";
import type { OutreachStatusValue } from "../validation";

/**
 * Public, browser-safe representation of an outreach record. The raw
 * lastTestRecipient value is retained only in the database for audit purposes.
 */
function toPublicOutreachRecord(record: {
  id: string;
  status: string;
  notes: string;
  followUpDate: Date | null;
  lastTestSentAt: Date | null;
  lastTestRecipient: string | null;
  lastDeliveryMode: string;
  updatedAt: Date;
}) {
  return {
    id: record.id,
    status: record.status,
    notes: record.notes,
    followUpDate: record.followUpDate ? record.followUpDate.toISOString() : null,
    lastTestSentAt: record.lastTestSentAt ? record.lastTestSentAt.toISOString() : null,
    lastTestRecipientMasked: record.lastTestRecipient
      ? maskEmail(record.lastTestRecipient)
      : null,
    lastDeliveryMode: record.lastDeliveryMode,
    updatedAt: record.updatedAt.toISOString(),
  };
}

export async function listOutreachRecords(filters?: {
  status?: string;
  query?: string;
}) {
  const profile = await prisma.userProfile.findFirst({
    orderBy: { updatedAt: "desc" },
    select: { id: true },
  });

  if (!profile) {
    return [];
  }

  const rows = await prisma.outreach.findMany({
    where: {
      userProfileId: profile.id,
      ...(filters?.status && filters.status !== "ALL"
        ? { status: filters.status as OutreachStatusValue }
        : {}),
    },
    orderBy: { updatedAt: "desc" },
    include: {
      founder: true,
      startup: true,
      emailDraft: true,
      activities: {
        orderBy: { createdAt: "desc" },
        take: 15,
      },
    },
  });

  const q = filters?.query?.trim().toLowerCase() ?? "";
  return rows
    .filter((r) => {
      if (!q) return true;
      const hay = `${r.founder.name} ${r.founder.designation} ${r.startup.name} ${r.startup.industry} ${r.notes} ${r.status}`.toLowerCase();
      return hay.includes(q);
    })
    .map((r) => ({
      id: r.id,
      status: r.status,
      notes: r.notes,
      followUpDate: r.followUpDate ? r.followUpDate.toISOString() : null,
      lastTestSentAt: r.lastTestSentAt ? r.lastTestSentAt.toISOString() : null,
      lastTestRecipientMasked: r.lastTestRecipient ? maskEmail(r.lastTestRecipient) : null,
      lastDeliveryMode: r.lastDeliveryMode,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      founder: {
        id: r.founder.id,
        name: r.founder.name,
        designation: r.founder.designation,
        email: r.founder.email,
        emailSource: r.founder.emailSource,
        verificationStatus: r.founder.verificationStatus,
      },
      startup: {
        id: r.startup.id,
        slug: r.startup.slug,
        name: r.startup.name,
        industry: r.startup.industry,
        headquarters: r.startup.headquarters,
      },
      emailDraft: r.emailDraft
        ? {
            id: r.emailDraft.id,
            subject: r.emailDraft.subject,
            status: r.emailDraft.status,
          }
        : null,
      activities: r.activities.map((a) => ({
        id: a.id,
        type: a.type,
        summary: a.summary,
        createdAt: a.createdAt.toISOString(),
      })),
    }));
}

export async function upsertOutreachRecord(params: {
  founderId: string;
  status?: OutreachStatusValue;
  notes?: string;
  followUpDate?: string | null;
  emailDraftId?: string | null;
}) {
  const profile = await prisma.userProfile.findFirst({
    orderBy: { updatedAt: "desc" },
    select: { id: true },
  });
  if (!profile) {
    throw new ValidationError("Please create your profile before tracking outreach.");
  }

  const founder = await prisma.founder.findUnique({
    where: { id: params.founderId },
    select: { id: true, name: true, startupId: true },
  });
  if (!founder) {
    throw new NotFoundError("Founder contact record not found.");
  }

  const parsedFollowUp =
    params.followUpDate === undefined
      ? undefined
      : params.followUpDate === null || params.followUpDate === ""
        ? null
        : new Date(params.followUpDate);

  if (parsedFollowUp instanceof Date && Number.isNaN(parsedFollowUp.getTime())) {
    throw new ValidationError("Invalid follow-up date.");
  }

  const existing = await prisma.outreach.findUnique({
    where: {
      userProfileId_founderId: {
        userProfileId: profile.id,
        founderId: founder.id,
      },
    },
  });

  if (!existing) {
    const created = await prisma.outreach.create({
      data: {
        userProfileId: profile.id,
        startupId: founder.startupId,
        founderId: founder.id,
        status: params.status ?? "PLANNED_OUTREACH",
        notes: params.notes ?? "",
        followUpDate: parsedFollowUp ?? null,
        emailDraftId: params.emailDraftId ?? null,
      },
    });

    await prisma.outreachActivity.create({
      data: {
        outreachId: created.id,
        type: "STATUS_CHANGED",
        summary: `Added ${founder.name} to outreach tracker with status ${created.status}.`,
      },
    });

    return toPublicOutreachRecord(created);
  }

  const updated = await prisma.outreach.update({
    where: { id: existing.id },
    data: {
      ...(params.status !== undefined ? { status: params.status } : {}),
      ...(params.notes !== undefined ? { notes: params.notes } : {}),
      ...(parsedFollowUp !== undefined ? { followUpDate: parsedFollowUp } : {}),
      ...(params.emailDraftId !== undefined ? { emailDraftId: params.emailDraftId } : {}),
    },
  });

  const activityEntries: Array<{
    outreachId: string;
    type: "STATUS_CHANGED" | "NOTE_ADDED" | "FOLLOW_UP_SCHEDULED";
    summary: string;
  }> = [];

  if (params.status && params.status !== existing.status) {
    activityEntries.push({
      outreachId: updated.id,
      type: "STATUS_CHANGED",
      summary: `Status changed from ${existing.status} to ${params.status}.`,
    });
  }
  if (params.notes !== undefined && params.notes !== existing.notes && params.notes.trim()) {
    activityEntries.push({
      outreachId: updated.id,
      type: "NOTE_ADDED",
      summary: `Updated notes: "${params.notes.slice(0, 90)}${params.notes.length > 90 ? "..." : ""}"`,
    });
  }
  if (
    parsedFollowUp !== undefined &&
    (parsedFollowUp?.toISOString() ?? null) !== (existing.followUpDate?.toISOString() ?? null)
  ) {
    activityEntries.push({
      outreachId: updated.id,
      type: "FOLLOW_UP_SCHEDULED",
      summary: parsedFollowUp
        ? `Follow-up scheduled for ${parsedFollowUp.toLocaleDateString("en-IN")}.`
        : "Cleared follow-up date.",
    });
  }

  if (activityEntries.length > 0) {
    await prisma.outreachActivity.createMany({ data: activityEntries });
  }

  return toPublicOutreachRecord(updated);
}
