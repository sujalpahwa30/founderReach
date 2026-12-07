-- SQLite stores Prisma enums as TEXT columns without CHECK constraints, so
-- adding PREVIEW_RECORDED requires no table rebuild. This migration applies
-- the new enum values and backfills historical rows only where the recorded
-- delivery mode provides reliable evidence.

-- Outreach rows record the mode of their most recent test delivery.
-- Simulated previews were previously stored as TEST_SENT; reclassify only
-- those rows. Rows whose lastDeliveryMode is NONE or RESEND_TEST are left
-- untouched because their historical outcome cannot be established.
UPDATE "Outreach"
SET "status" = 'PREVIEW_RECORDED'
WHERE "status" = 'TEST_SENT'
  AND "lastDeliveryMode" = 'SIMULATED_PREVIEW';

-- Drafts are linked to Outreach through EmailDraft.id = Outreach.emailDraftId.
-- Only reclassify a draft when a linked outreach row proves the last delivery
-- was a simulated preview with a recorded timestamp.
UPDATE "EmailDraft"
SET "status" = 'PREVIEW_RECORDED'
WHERE "status" = 'TEST_SENT'
  AND EXISTS (
    SELECT 1
    FROM "Outreach"
    WHERE "Outreach"."emailDraftId" = "EmailDraft"."id"
      AND "Outreach"."lastDeliveryMode" = 'SIMULATED_PREVIEW'
      AND "Outreach"."lastTestSentAt" IS NOT NULL
  );
