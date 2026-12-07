-- CreateTable
CREATE TABLE "UserProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fullName" TEXT NOT NULL,
    "headline" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "location" TEXT NOT NULL DEFAULT '',
    "summary" TEXT NOT NULL DEFAULT '',
    "technicalInterestsJson" TEXT NOT NULL DEFAULT '[]',
    "preferredRolesJson" TEXT NOT NULL DEFAULT '[]',
    "preferredLocationsJson" TEXT NOT NULL DEFAULT '[]',
    "achievementsJson" TEXT NOT NULL DEFAULT '[]',
    "resumeFileName" TEXT,
    "resumeParsedAt" DATETIME,
    "rawResumeText" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Education" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userProfileId" TEXT NOT NULL,
    "institution" TEXT NOT NULL,
    "degree" TEXT NOT NULL,
    "fieldOfStudy" TEXT NOT NULL DEFAULT '',
    "startYear" TEXT NOT NULL DEFAULT '',
    "endYear" TEXT NOT NULL DEFAULT '',
    "gpa" TEXT NOT NULL DEFAULT '',
    "highlights" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Education_userProfileId_fkey" FOREIGN KEY ("userProfileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Experience" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userProfileId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'EMPLOYMENT',
    "company" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "location" TEXT NOT NULL DEFAULT '',
    "startDate" TEXT NOT NULL DEFAULT '',
    "endDate" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Experience_userProfileId_fkey" FOREIGN KEY ("userProfileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userProfileId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "technologiesJson" TEXT NOT NULL DEFAULT '[]',
    "url" TEXT NOT NULL DEFAULT '',
    "highlights" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Project_userProfileId_fkey" FOREIGN KEY ("userProfileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Skill" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userProfileId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'Technical',
    "proficiency" TEXT NOT NULL DEFAULT 'Intermediate',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Skill_userProfileId_fkey" FOREIGN KEY ("userProfileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Startup" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "website" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "industry" TEXT NOT NULL,
    "headquarters" TEXT NOT NULL,
    "stage" TEXT,
    "technologiesJson" TEXT NOT NULL DEFAULT '[]',
    "domainTagsJson" TEXT NOT NULL DEFAULT '[]',
    "sourceUrl" TEXT NOT NULL,
    "sourceName" TEXT NOT NULL DEFAULT 'Official Website',
    "researchDate" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Founder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "startupId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "designation" TEXT NOT NULL,
    "professionalProfileUrl" TEXT NOT NULL DEFAULT '',
    "email" TEXT,
    "emailSource" TEXT NOT NULL DEFAULT 'NONE',
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "verificationDate" DATETIME,
    "bio" TEXT NOT NULL DEFAULT '',
    "sourceUrl" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Founder_startupId_fkey" FOREIGN KEY ("startupId") REFERENCES "Startup" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Match" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userProfileId" TEXT NOT NULL,
    "startupId" TEXT NOT NULL,
    "founderId" TEXT NOT NULL,
    "overallScore" REAL NOT NULL,
    "skillScore" REAL NOT NULL,
    "roleScore" REAL NOT NULL,
    "industryScore" REAL NOT NULL,
    "experienceScore" REAL NOT NULL,
    "locationScore" REAL NOT NULL,
    "matchedSkillsJson" TEXT NOT NULL DEFAULT '[]',
    "sharedInterestsJson" TEXT NOT NULL DEFAULT '[]',
    "relevantProjectsJson" TEXT NOT NULL DEFAULT '[]',
    "explanation" TEXT NOT NULL,
    "calculatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Match_userProfileId_fkey" FOREIGN KEY ("userProfileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Match_startupId_fkey" FOREIGN KEY ("startupId") REFERENCES "Startup" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Match_founderId_fkey" FOREIGN KEY ("founderId") REFERENCES "Founder" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EmailDraft" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userProfileId" TEXT NOT NULL,
    "startupId" TEXT NOT NULL,
    "founderId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "tone" TEXT NOT NULL DEFAULT 'DIRECT',
    "providerUsed" TEXT NOT NULL DEFAULT 'template',
    "modelUsed" TEXT,
    "evidenceUsedJson" TEXT NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EmailDraft_userProfileId_fkey" FOREIGN KEY ("userProfileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EmailDraft_startupId_fkey" FOREIGN KEY ("startupId") REFERENCES "Startup" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EmailDraft_founderId_fkey" FOREIGN KEY ("founderId") REFERENCES "Founder" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Outreach" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userProfileId" TEXT NOT NULL,
    "startupId" TEXT NOT NULL,
    "founderId" TEXT NOT NULL,
    "emailDraftId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "notes" TEXT NOT NULL DEFAULT '',
    "followUpDate" DATETIME,
    "lastTestSentAt" DATETIME,
    "lastTestRecipient" TEXT,
    "lastDeliveryMode" TEXT NOT NULL DEFAULT 'NONE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Outreach_userProfileId_fkey" FOREIGN KEY ("userProfileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Outreach_startupId_fkey" FOREIGN KEY ("startupId") REFERENCES "Startup" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Outreach_founderId_fkey" FOREIGN KEY ("founderId") REFERENCES "Founder" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Outreach_emailDraftId_fkey" FOREIGN KEY ("emailDraftId") REFERENCES "EmailDraft" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "OutreachActivity" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "outreachId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "metadataJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OutreachActivity_outreachId_fkey" FOREIGN KEY ("outreachId") REFERENCES "Outreach" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Education_userProfileId_idx" ON "Education"("userProfileId");

-- CreateIndex
CREATE INDEX "Experience_userProfileId_idx" ON "Experience"("userProfileId");

-- CreateIndex
CREATE INDEX "Project_userProfileId_idx" ON "Project"("userProfileId");

-- CreateIndex
CREATE INDEX "Skill_userProfileId_idx" ON "Skill"("userProfileId");

-- CreateIndex
CREATE INDEX "Skill_name_idx" ON "Skill"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Startup_slug_key" ON "Startup"("slug");

-- CreateIndex
CREATE INDEX "Startup_industry_idx" ON "Startup"("industry");

-- CreateIndex
CREATE INDEX "Startup_headquarters_idx" ON "Startup"("headquarters");

-- CreateIndex
CREATE INDEX "Startup_stage_idx" ON "Startup"("stage");

-- CreateIndex
CREATE INDEX "Founder_startupId_idx" ON "Founder"("startupId");

-- CreateIndex
CREATE INDEX "Founder_verificationStatus_idx" ON "Founder"("verificationStatus");

-- CreateIndex
CREATE INDEX "Match_userProfileId_overallScore_idx" ON "Match"("userProfileId", "overallScore");

-- CreateIndex
CREATE INDEX "Match_startupId_idx" ON "Match"("startupId");

-- CreateIndex
CREATE UNIQUE INDEX "Match_userProfileId_founderId_key" ON "Match"("userProfileId", "founderId");

-- CreateIndex
CREATE INDEX "EmailDraft_userProfileId_idx" ON "EmailDraft"("userProfileId");

-- CreateIndex
CREATE INDEX "EmailDraft_founderId_idx" ON "EmailDraft"("founderId");

-- CreateIndex
CREATE INDEX "EmailDraft_status_idx" ON "EmailDraft"("status");

-- CreateIndex
CREATE INDEX "Outreach_userProfileId_status_idx" ON "Outreach"("userProfileId", "status");

-- CreateIndex
CREATE INDEX "Outreach_followUpDate_idx" ON "Outreach"("followUpDate");

-- CreateIndex
CREATE UNIQUE INDEX "Outreach_userProfileId_founderId_key" ON "Outreach"("userProfileId", "founderId");

-- CreateIndex
CREATE INDEX "OutreachActivity_outreachId_createdAt_idx" ON "OutreachActivity"("outreachId", "createdAt");
