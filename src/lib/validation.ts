import { z } from "zod";
import {
  EDITABLE_EMAIL_DRAFT_STATUS_VALUES,
  OUTREACH_STATUS_VALUES,
} from "./status";

export const educationInputSchema = z.object({
  id: z.string().optional(),
  institution: z.string().trim().min(1, "Institution name is required").max(200),
  degree: z.string().trim().min(1, "Degree is required").max(200),
  fieldOfStudy: z.string().trim().max(200).optional().default(""),
  startYear: z.string().trim().max(20).optional().default(""),
  endYear: z.string().trim().max(20).optional().default(""),
  gpa: z.string().trim().max(30).optional().default(""),
  highlights: z.string().trim().max(600).optional().default(""),
});

export const experienceInputSchema = z.object({
  id: z.string().optional(),
  type: z.enum(["EMPLOYMENT", "INTERNSHIP"]).default("EMPLOYMENT"),
  company: z.string().trim().min(1, "Company name is required").max(200),
  role: z.string().trim().min(1, "Role title is required").max(200),
  location: z.string().trim().max(150).optional().default(""),
  startDate: z.string().trim().max(40).optional().default(""),
  endDate: z.string().trim().max(40).optional().default(""),
  description: z.string().trim().max(1500).optional().default(""),
});

export const projectInputSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "Project title is required").max(200),
  description: z.string().trim().max(1500).optional().default(""),
  technologies: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  url: z.string().trim().max(400).optional().default(""),
  highlights: z.string().trim().max(600).optional().default(""),
});

export const skillInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Skill name is required").max(80),
  category: z.string().trim().max(60).optional().default("Technical"),
  proficiency: z.string().trim().max(40).optional().default("Intermediate"),
});

export const userProfileInputSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required").max(160),
  headline: z.string().trim().max(240).optional().default(""),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .or(z.literal(""))
    .optional()
    .default(""),
  phone: z.string().trim().max(40).optional().default(""),
  location: z.string().trim().max(150).optional().default(""),
  summary: z.string().trim().max(2000).optional().default(""),
  technicalInterests: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
  preferredRoles: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
  preferredLocations: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
  achievements: z.array(z.string().trim().min(1).max(300)).max(30).default([]),
  resumeFileName: z.string().trim().max(255).nullable().optional(),
  educations: z.array(educationInputSchema).max(20).default([]),
  experiences: z.array(experienceInputSchema).max(30).default([]),
  projects: z.array(projectInputSchema).max(30).default([]),
  skills: z.array(skillInputSchema).max(80).default([]),
});

export type UserProfileInput = z.infer<typeof userProfileInputSchema>;

export const emailToneSchema = z.enum(["DIRECT", "WARM", "CONCISE", "TECHNICAL"]);
export type EmailToneValue = z.infer<typeof emailToneSchema>;

export const generateEmailSchema = z.object({
  founderId: z.string().trim().min(1, "Founder ID is required"),
  tone: emailToneSchema.default("DIRECT"),
  customAngle: z.string().trim().max(400).optional().default(""),
});

export const saveEmailDraftSchema = z.object({
  id: z.string().trim().optional(),
  founderId: z.string().trim().min(1, "Founder ID is required"),
  subject: z.string().trim().min(1, "Subject is required").max(220),
  body: z.string().trim().min(1, "Email body is required").max(6000),
  tone: emailToneSchema.default("DIRECT"),
  status: z.enum(EDITABLE_EMAIL_DRAFT_STATUS_VALUES).default("DRAFT"),
  providerUsed: z.string().trim().max(60).optional().default("template"),
  modelUsed: z.string().trim().max(120).nullable().optional(),
  evidenceUsed: z.array(z.string()).optional().default([]),
});

export const sendTestEmailSchema = z
  .object({
    // The recipient is intentionally not accepted from the client. The server
    // always reads TEST_RECIPIENT_EMAIL and the allowlist is enforced there.
    draftId: z.string().trim().min(1, "Draft ID is required"),
  })
  .strict();

export const outreachStatusSchema = z.enum(OUTREACH_STATUS_VALUES);

export type OutreachStatusValue = z.infer<typeof outreachStatusSchema>;

export const upsertOutreachSchema = z.object({
  founderId: z.string().trim().min(1, "Founder ID is required"),
  status: outreachStatusSchema.optional(),
  notes: z.string().trim().max(4000).optional(),
  followUpDate: z.string().trim().nullable().optional(),
  emailDraftId: z.string().trim().nullable().optional(),
});
