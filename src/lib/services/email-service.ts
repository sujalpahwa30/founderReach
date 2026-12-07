import { prisma } from "../db";
import { ForbiddenRecipientError, NotFoundError, ValidationError } from "../errors";
import { safeJsonParse } from "../utils";
import { generatePersonalizedEmail } from "../ai/provider";
import { calculateFounderMatch, hydrateStartupForMatching } from "../matching";
import { sendTestOnlyEmail } from "../email-sender";
import { getRuntimeConfig, maskEmail } from "../env";
import { isDeliveryAwareStatus, type EditableEmailDraftStatusValue } from "../status";
import type { EmailToneValue } from "../validation";

export async function generateEmailForFounder(params: {
  founderId: string;
  tone: EmailToneValue;
  customAngle?: string;
}) {
  const profile = await prisma.userProfile.findFirst({
    orderBy: { updatedAt: "desc" },
    include: {
      experiences: true,
      projects: true,
      skills: true,
    },
  });

  if (!profile) {
    throw new ValidationError(
      "Please create or upload your profile before generating personalized emails."
    );
  }

  const founder = await prisma.founder.findUnique({
    where: { id: params.founderId },
    include: { startup: true },
  });

  if (!founder) {
    throw new NotFoundError("Founder not found.");
  }

  const startupInput = hydrateStartupForMatching(founder.startup);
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

  const match = calculateFounderMatch(candidateProfile, startupInput, {
    id: founder.id,
    name: founder.name,
    designation: founder.designation,
    bio: founder.bio,
  });

  const generated = await generatePersonalizedEmail({
    candidateName: profile.fullName,
    candidateHeadline: profile.headline,
    candidateSkills: candidateProfile.skills.map((s) => s.name),
    candidatePreferredRoles: candidateProfile.preferredRoles,
    candidateExperienceHighlights: candidateProfile.experiences.map(
      (e) => `${e.role} at ${e.company}`
    ),
    candidateProjectHighlights: candidateProfile.projects.map((p) => p.title),
    founderName: founder.name,
    founderDesignation: founder.designation,
    founderBio: founder.bio,
    startupName: founder.startup.name,
    startupDescription: founder.startup.description,
    startupIndustry: founder.startup.industry,
    startupHeadquarters: founder.startup.headquarters,
    startupStage: founder.startup.stage,
    startupTechnologies: startupInput.technologies,
    matchedSkills: match.matchedSkills,
    sharedInterests: match.sharedInterests,
    relevantProjects: match.relevantProjects,
    tone: params.tone,
    customAngle: params.customAngle,
  });

  return {
    ...generated,
    founderId: founder.id,
    founderName: founder.name,
    startupId: founder.startup.id,
    startupName: founder.startup.name,
    matchScore: match.overallScore,
  };
}

export async function saveEmailDraftForFounder(params: {
  id?: string;
  founderId: string;
  subject: string;
  body: string;
  tone: EmailToneValue;
  status: EditableEmailDraftStatusValue;
  providerUsed: string;
  modelUsed?: string | null;
  evidenceUsed: string[];
}) {
  const profile = await prisma.userProfile.findFirst({
    orderBy: { updatedAt: "desc" },
    select: { id: true },
  });
  if (!profile) {
    throw new ValidationError("Please create your profile before saving drafts.");
  }

  const founder = await prisma.founder.findUnique({
    where: { id: params.founderId },
    select: { id: true, name: true, startupId: true },
  });
  if (!founder) {
    throw new NotFoundError("Founder not found.");
  }

  // When editing an existing draft, confirm it belongs to the active profile and
  // to the founder being addressed. This prevents a draft from being silently
  // re-assigned to a different founder or overwritten across profiles.
  if (params.id) {
    const existingDraft = await prisma.emailDraft.findUnique({
      where: { id: params.id },
      select: { id: true, userProfileId: true, founderId: true },
    });
    if (!existingDraft) {
      throw new NotFoundError("Email draft not found.");
    }
    if (existingDraft.userProfileId !== profile.id) {
      throw new ValidationError(
        "This email draft belongs to a different profile and cannot be updated."
      );
    }
    if (existingDraft.founderId !== founder.id) {
      throw new ValidationError(
        "This email draft is linked to a different founder. Generate a new draft instead of changing its recipient."
      );
    }
  }

  const saved = params.id
    ? await prisma.emailDraft.update({
        where: { id: params.id },
        data: {
          subject: params.subject,
          body: params.body,
          tone: params.tone,
          status: params.status,
          providerUsed: params.providerUsed,
          modelUsed: params.modelUsed ?? null,
          evidenceUsedJson: JSON.stringify(params.evidenceUsed),
        },
      })
    : await prisma.emailDraft.create({
        data: {
          userProfileId: profile.id,
          startupId: founder.startupId,
          founderId: founder.id,
          subject: params.subject,
          body: params.body,
          tone: params.tone,
          status: params.status,
          providerUsed: params.providerUsed,
          modelUsed: params.modelUsed ?? null,
          evidenceUsedJson: JSON.stringify(params.evidenceUsed),
        },
      });

  // Sync or create an Outreach record and log activity
  const existingOutreach = await prisma.outreach.findUnique({
    where: {
      userProfileId_founderId: {
        userProfileId: profile.id,
        founderId: founder.id,
      },
    },
  });

  const targetOutreachStatus = params.status;

  if (!existingOutreach) {
    const outreach = await prisma.outreach.create({
      data: {
        userProfileId: profile.id,
        startupId: founder.startupId,
        founderId: founder.id,
        emailDraftId: saved.id,
        status: targetOutreachStatus,
      },
    });
    await prisma.outreachActivity.create({
      data: {
        outreachId: outreach.id,
        type: "DRAFT_CREATED",
        summary: `Saved email draft "${params.subject.slice(0, 80)}" (${params.tone} tone).`,
      },
    });
  } else {
    await prisma.outreach.update({
      where: { id: existingOutreach.id },
      data: {
        emailDraftId: saved.id,
        ...(isDeliveryAwareStatus(existingOutreach.status)
          ? { status: targetOutreachStatus }
          : {}),
      },
    });
    await prisma.outreachActivity.create({
      data: {
        outreachId: existingOutreach.id,
        type: params.id ? "DRAFT_UPDATED" : "DRAFT_CREATED",
        summary: `Updated email draft "${params.subject.slice(0, 80)}".`,
      },
    });
  }

  return {
    ...saved,
    evidenceUsed: safeJsonParse<string[]>(saved.evidenceUsedJson, []),
    createdAt: saved.createdAt.toISOString(),
    updatedAt: saved.updatedAt.toISOString(),
  };
}

export async function listEmailDrafts() {
  const drafts = await prisma.emailDraft.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      founder: true,
      startup: true,
    },
  });

  return drafts.map((d) => ({
    id: d.id,
    subject: d.subject,
    body: d.body,
    tone: d.tone,
    providerUsed: d.providerUsed,
    modelUsed: d.modelUsed,
    status: d.status,
    evidenceUsed: safeJsonParse<string[]>(d.evidenceUsedJson, []),
    createdAt: d.createdAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
    founder: {
      id: d.founder.id,
      name: d.founder.name,
      designation: d.founder.designation,
      email: d.founder.email,
      emailSource: d.founder.emailSource,
      verificationStatus: d.founder.verificationStatus,
    },
    startup: {
      id: d.startup.id,
      slug: d.startup.slug,
      name: d.startup.name,
      industry: d.startup.industry,
      headquarters: d.startup.headquarters,
    },
  }));
}

export interface SendTestEmailForDraftResult {
  deliveryMode: "RESEND_TEST" | "SIMULATED_PREVIEW";
  /** Saved draft/outreach status after a successful delivery attempt. */
  status: "PREVIEW_RECORDED" | "TEST_SENT";
  recipientMasked: string;
  sentAt: string;
  messageId: string | null;
  notice: string;
}

export async function sendTestEmailForDraft(params: {
  draftId: string;
}): Promise<SendTestEmailForDraftResult> {
  const profile = await prisma.userProfile.findFirst({
    orderBy: { updatedAt: "desc" },
    select: { id: true },
  });
  if (!profile) {
    throw new ValidationError("Please create your profile before sending test emails.");
  }

  const draft = await prisma.emailDraft.findUnique({
    where: { id: params.draftId },
    include: {
      founder: true,
      startup: true,
    },
  });

  if (!draft) {
    throw new NotFoundError("Email draft not found.");
  }

  if (draft.userProfileId !== profile.id) {
    throw new ValidationError(
      "This email draft belongs to a different profile and cannot be used for test delivery."
    );
  }

  // The recipient is never accepted from the client. Read the configured
  // allowlist server-side and let sendTestOnlyEmail re-validate it.
  const configuredRecipient = getRuntimeConfig().testRecipientEmail;
  if (!configuredRecipient) {
    throw new ForbiddenRecipientError(
      "No TEST_RECIPIENT_EMAIL allowlist is configured in .env. Set TEST_RECIPIENT_EMAIL to your own personal email address before testing delivery."
    );
  }

  const delivery = await sendTestOnlyEmail({
    recipientEmail: configuredRecipient,
    subject: draft.subject,
    body: draft.body,
    founderName: draft.founder.name,
    startupName: draft.startup.name,
  });

  if (delivery.deliveryMode !== "RESEND_TEST" && delivery.deliveryMode !== "SIMULATED_PREVIEW") {
    throw new Error("Unexpected email delivery mode.");
  }
  const isRealDelivery = delivery.deliveryMode === "RESEND_TEST";
  const finalStatus = isRealDelivery ? "TEST_SENT" : "PREVIEW_RECORDED";
  const recipientMasked = maskEmail(delivery.recipientEmail);

  await prisma.$transaction(async (tx) => {
    await tx.emailDraft.update({
      where: { id: draft.id },
      data: { status: finalStatus },
    });

    const outreach = await tx.outreach.upsert({
      where: {
        userProfileId_founderId: {
          userProfileId: draft.userProfileId,
          founderId: draft.founderId,
        },
      },
      update: {
        emailDraftId: draft.id,
        status: finalStatus,
        lastTestSentAt: new Date(delivery.sentAt),
        lastTestRecipient: delivery.recipientEmail,
        lastDeliveryMode: delivery.deliveryMode,
      },
      create: {
        userProfileId: draft.userProfileId,
        startupId: draft.startupId,
        founderId: draft.founderId,
        emailDraftId: draft.id,
        status: finalStatus,
        lastTestSentAt: new Date(delivery.sentAt),
        lastTestRecipient: delivery.recipientEmail,
        lastDeliveryMode: delivery.deliveryMode,
      },
    });

    await tx.outreachActivity.create({
      data: {
        outreachId: outreach.id,
        type: isRealDelivery ? "TEST_EMAIL_SENT" : "SIMULATED_PREVIEW",
        summary: isRealDelivery
          ? `Resend accepted a real test email for ${recipientMasked} (for ${draft.founder.name} @ ${draft.startup.name}).`
          : `Recorded a simulated preview for ${recipientMasked} (for ${draft.founder.name} @ ${draft.startup.name}). No external email was transmitted.`,
        metadataJson: JSON.stringify({
          deliveryMode: delivery.deliveryMode,
          messageId: delivery.messageId,
          recipientMasked,
        }),
      },
    });
  });

  return {
    deliveryMode: delivery.deliveryMode,
    status: finalStatus,
    recipientMasked,
    sentAt: delivery.sentAt,
    messageId: delivery.messageId,
    notice: delivery.notice,
  };
}
