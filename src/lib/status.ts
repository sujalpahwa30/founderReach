/**
 * Shared email delivery and outreach status definitions.
 *
 * This module is deliberately free of server-only imports so it can be used by
 * Zod validation, server services, and client components without pulling the
 * Prisma client into the browser bundle.
 */

export const EMAIL_DRAFT_STATUS_VALUES = [
  "DRAFT",
  "READY_FOR_REVIEW",
  "PREVIEW_RECORDED",
  "TEST_SENT",
] as const;

export type EmailDraftStatusValue = (typeof EMAIL_DRAFT_STATUS_VALUES)[number];

/** Draft statuses a user may set directly through the editor. */
export const EDITABLE_EMAIL_DRAFT_STATUS_VALUES = ["DRAFT", "READY_FOR_REVIEW"] as const;

export type EditableEmailDraftStatusValue =
  (typeof EDITABLE_EMAIL_DRAFT_STATUS_VALUES)[number];

export const OUTREACH_STATUS_VALUES = [
  "DRAFT",
  "READY_FOR_REVIEW",
  "PREVIEW_RECORDED",
  "TEST_SENT",
  "PLANNED_OUTREACH",
  "CONTACTED_MANUALLY",
  "REPLIED",
  "INTERESTED",
  "NOT_INTERESTED",
  "ARCHIVED",
] as const;

export type OutreachStatusValue = (typeof OUTREACH_STATUS_VALUES)[number];

export const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  READY_FOR_REVIEW: "Ready for Review",
  PREVIEW_RECORDED: "Preview Recorded",
  TEST_SENT: "Test Email Sent",
  PLANNED_OUTREACH: "Planned Outreach",
  CONTACTED_MANUALLY: "Contacted Manually",
  REPLIED: "Replied",
  INTERESTED: "Interested",
  NOT_INTERESTED: "Not Interested",
  ARCHIVED: "Archived",
};

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status.replace(/_/g, " ");
}

/**
 * Statuses that describe the latest draft/delivery state. Outreach rows in
 * these states may safely be kept in sync when the user saves an edited draft.
 */
export const DELIVERY_AWARE_STATUS_VALUES: readonly string[] = [
  "DRAFT",
  "READY_FOR_REVIEW",
  "PREVIEW_RECORDED",
  "TEST_SENT",
];

export function isDeliveryAwareStatus(status: string): boolean {
  return DELIVERY_AWARE_STATUS_VALUES.includes(status);
}
