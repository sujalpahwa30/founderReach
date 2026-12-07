import { describe, expect, it } from "vitest";
import {
  extractTextFromResumeBuffer,
  parseResumeFile,
  parseResumeText,
  validateResumeFileMeta,
} from "@/lib/resume-parser";
import { ResumeParseError } from "@/lib/errors";
import { userProfileInputSchema } from "@/lib/validation";

/**
 * Generates a minimal valid single-page PDF buffer containing the provided ASCII text.
 */
function createMinimalPdfBuffer(text: string): Buffer {
  const escaped = text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const streamContent = `BT\n/F1 12 Tf\n72 720 Td\n(${escaped}) Tj\nET`;
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, "ascii")} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "ascii"));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, "ascii");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, "ascii");
}

describe("Resume Parser & Profile Validation", () => {
  it("parses a valid PDF resume upload locally", async () => {
    const pdfBuf = createMinimalPdfBuffer(
      "Riya Sharma riya@example.com Bengaluru TypeScript React Python"
    );
    const result = await parseResumeFile(pdfBuf, "riya-resume.pdf", "application/pdf");
    expect(result.extracted.email).toBe("riya@example.com");
    expect(result.extracted.skills.map((s) => s.name)).toEqual(
      expect.arrayContaining(["TypeScript", "React", "Python"])
    );
    expect(result.extracted.resumeFileName).toBe("riya-resume.pdf");
  });

  it("extracts structured sections from resume text", () => {
    const sampleText = `
      Karan Deshmukh
      karan.d@example.com | +91 9876543210 | Bengaluru
      Education
      IIT Madras B.Tech Computer Science 2021 - 2025 CGPA 9.1
      Internships
      Full-Stack Engineering Intern - DevFlow Labs
      • Built Next.js and PostgreSQL analytics dashboards
      Projects
      VectorSearch
      • Semantic search engine built with Python, PyTorch, and Docker
      Skills
      TypeScript, Next.js, Python, PostgreSQL, Docker
      Achievements
      Winner at Smart India Hackathon 2024
    `;
    const parsed = parseResumeText(sampleText, "karan.docx");
    expect(parsed.extracted.fullName).toBe("Karan Deshmukh");
    expect(parsed.extracted.location).toBe("Bengaluru");
    expect(parsed.extracted.educations.length).toBeGreaterThan(0);
    expect(parsed.extracted.experiences.length).toBeGreaterThan(0);
    expect(parsed.extracted.experiences[0].type).toBe("INTERNSHIP");
    expect(parsed.extracted.projects.length).toBeGreaterThan(0);
    expect(parsed.extracted.achievements).toContain("Winner at Smart India Hackathon 2024");
  });

  it("rejects unsupported file types", () => {
    expect(() => validateResumeFileMeta("resume.txt", "text/plain", 1024)).toThrow(
      ResumeParseError
    );
    expect(() => validateResumeFileMeta("malware.exe", "application/octet-stream", 500)).toThrow(
      ResumeParseError
    );
  });

  it("rejects malformed PDF and DOCX documents", async () => {
    const badPdf = Buffer.from("NOT_A_PDF_HEADER_12345", "utf8");
    await expect(
      extractTextFromResumeBuffer(badPdf, "broken.pdf", "application/pdf")
    ).rejects.toThrow(ResumeParseError);

    const badDocx = Buffer.from("NOT_A_ZIP_HEADER", "utf8");
    await expect(
      extractTextFromResumeBuffer(
        badDocx,
        "broken.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      )
    ).rejects.toThrow(ResumeParseError);
  });

  it("handles missing profile fields with warnings and enforces Zod validation", () => {
    const sparse = parseResumeText("Minimal Resume Text With No Email Or Skills");
    expect(sparse.warnings.length).toBeGreaterThan(0);

    const invalidProfile = userProfileInputSchema.safeParse({
      fullName: "",
      email: "not-an-email",
    });
    expect(invalidProfile.success).toBe(false);
  });

  it("normalizes the Bangalore alias and extracts contact details", () => {
    const parsed = parseResumeText(
      "Priya Nair\npriya.nair@example.com | +91 9876543210 | Bangalore\nSkills\nTypeScript, React, Python"
    );

    expect(parsed.extracted.fullName).toBe("Priya Nair");
    expect(parsed.extracted.phone).toBe("+91 9876543210");
    expect(parsed.extracted.preferredLocations).toContain("Bengaluru");
    expect(parsed.extracted.preferredLocations).not.toContain("Bangalore");
  });

  it("does not invent education or experience sections that are absent", () => {
    const parsed = parseResumeText(
      "Priya Nair\npriya@example.com\nBengaluru\nI build web apps with TypeScript."
    );

    expect(parsed.extracted.educations).toHaveLength(0);
    expect(parsed.extracted.experiences).toHaveLength(0);
    expect(parsed.warnings.join(" ")).toMatch(/education/i);
  });

  it("validates file extension, empty files, and the 5 MB limit", () => {
    expect(validateResumeFileMeta("RESUME.PDF", "application/pdf", 1024)).toBe(".pdf");
    expect(
      validateResumeFileMeta("resume.docx", "application/octet-stream", 1024)
    ).toBe(".docx");

    expect(() => validateResumeFileMeta("empty.pdf", "application/pdf", 0)).toThrow(
      /empty/i
    );
    expect(() =>
      validateResumeFileMeta("big.pdf", "application/pdf", 5 * 1024 * 1024 + 1)
    ).toThrow(/5 MB/);
  });
});
