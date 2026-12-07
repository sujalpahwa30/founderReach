import path from "path";
import mammoth from "mammoth";
import { ResumeParseError } from "./errors";
import type { UserProfileInput } from "./validation";

export const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_EXTENSIONS = new Set([".pdf", ".docx"]);
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/x-pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/octet-stream", // Some browsers send octet-stream for .docx
]);

const KNOWN_SKILLS = [
  "TypeScript",
  "JavaScript",
  "Python",
  "Java",
  "Go",
  "Rust",
  "C++",
  "React",
  "Next.js",
  "Node.js",
  "NestJS",
  "Vue.js",
  "Nuxt.js",
  "Tailwind CSS",
  "SQL",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "SQLite",
  "Redis",
  "Prisma",
  "GraphQL",
  "REST APIs",
  "Docker",
  "Kubernetes",
  "AWS",
  "GCP",
  "Azure",
  "PyTorch",
  "TensorFlow",
  "LangChain",
  "LLM",
  "LLMs",
  "RAG",
  "NLP",
  "Machine Learning",
  "Deep Learning",
  "FastAPI",
  "Django",
  "Spring Boot",
  "Ruby on Rails",
  "Git",
  "CI/CD",
  "Linux",
];

const KNOWN_LOCATIONS = [
  "Bengaluru",
  "Bangalore",
  "Mumbai",
  "Delhi",
  "NCR",
  "Gurugram",
  "Noida",
  "Hyderabad",
  "Chennai",
  "Pune",
  "Kochi",
  "Remote",
  "India",
];

const KNOWN_INTERESTS = [
  "AI & ML",
  "LLMOps",
  "AI Agents",
  "Developer Tools",
  "SaaS",
  "Voice AI",
  "Open Source",
  "Automation",
  "Cloud Infrastructure",
  "MLOps",
  "Backend Systems",
  "Full-Stack Engineering",
];

const KNOWN_ROLES = [
  "Full-Stack Engineer",
  "Software Engineer",
  "Founding Engineer",
  "Backend Engineer",
  "Frontend Engineer",
  "AI Engineer",
  "ML Engineer",
  "Product Engineer",
  "Developer Advocate",
  "Platform Engineer",
  "Engineering Intern",
  "Full-Stack Intern",
];

export interface ResumeParseResult {
  extracted: UserProfileInput;
  warnings: string[];
  extractedCharacterCount: number;
}

export function validateResumeFileMeta(fileName: string, mimeType: string, sizeBytes: number) {
  if (!fileName || !fileName.trim()) {
    throw new ResumeParseError("No file name provided.", 400);
  }
  const ext = path.extname(fileName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new ResumeParseError(
      `Unsupported file format "${ext || "unknown"}". Please upload a PDF (.pdf) or Word (.docx) document.`,
      400
    );
  }
  if (mimeType && !ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())) {
    throw new ResumeParseError(
      `Unsupported file MIME type "${mimeType}". Please upload a valid PDF or DOCX resume.`,
      400
    );
  }
  if (sizeBytes <= 0) {
    throw new ResumeParseError("The uploaded file is empty.", 400);
  }
  if (sizeBytes > MAX_RESUME_SIZE_BYTES) {
    throw new ResumeParseError(
      `Resume exceeds the 5 MB limit (${(sizeBytes / (1024 * 1024)).toFixed(2)} MB).`,
      400
    );
  }
  return ext as ".pdf" | ".docx";
}

export async function extractTextFromResumeBuffer(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<{ text: string; ext: ".pdf" | ".docx" }> {
  const ext = validateResumeFileMeta(fileName, mimeType, buffer.byteLength);

  if (ext === ".pdf") {
    const header = buffer.subarray(0, 5).toString("ascii");
    if (!header.startsWith("%PDF")) {
      throw new ResumeParseError(
        "The uploaded .pdf file appears malformed or is not a valid PDF document."
      );
    }
    try {
      // Import internal parser module directly to avoid pdf-parse's index.js sample-file quirk,
      // and copy into an un-pooled Uint8Array so byteOffset === 0 for pdfjs v1.10.100.
      const pdfParseModule = await import("pdf-parse/lib/pdf-parse.js");
      const pdfParse = (pdfParseModule.default ?? pdfParseModule) as (
        dataBuffer: Uint8Array
      ) => Promise<{ text: string }>;
      const data = await pdfParse(Uint8Array.from(buffer));
      const text = (data?.text ?? "").trim();
      if (!text) {
        throw new ResumeParseError(
          "No readable text was found in the PDF. If it is a scanned image PDF, please paste or enter details manually."
        );
      }
      return { text, ext };
    } catch (error) {
      if (error instanceof ResumeParseError) throw error;
      throw new ResumeParseError(
        "Could not parse the PDF document. It may be corrupted or password-protected."
      );
    }
  }

  // .docx is a ZIP container starting with PK
  if (buffer.byteLength < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    throw new ResumeParseError(
      "The uploaded .docx file appears malformed or is not a valid Word OpenXML document."
    );
  }

  try {
    const result = await mammoth.extractRawText({ buffer });
    const text = (result?.value ?? "").trim();
    if (!text) {
      throw new ResumeParseError(
        "No readable text was found in the DOCX file. Please verify the document content."
      );
    }
    return { text, ext };
  } catch (error) {
    if (error instanceof ResumeParseError) throw error;
    throw new ResumeParseError("Could not parse the DOCX document. The file may be corrupted.");
  }
}

export async function parseResumeFile(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<ResumeParseResult> {
  const { text } = await extractTextFromResumeBuffer(buffer, fileName, mimeType);
  return parseResumeText(text, fileName);
}

export function parseResumeText(rawText: string, fileName?: string): ResumeParseResult {
  const warnings: string[] = [];
  const normalized = rawText.replace(/\r\n/g, "\n").replace(/\t/g, " ").trim();
  const lines = normalized
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  if (lines.length === 0) {
    throw new ResumeParseError("Resume contains no extractable text lines.");
  }

  // Extract email & phone
  const emailMatch = normalized.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = normalized.match(/(?:\+91[\s-]?)?[6-9]\d{9}|\+\d{1,3}[\s-]?\d{7,12}/);

  // Heuristic for full name: first short non-contact line without URL/email
  const candidateNameLine = lines.slice(0, 6).find((line) => {
    if (line.includes("@") || line.includes("http") || /\d{5,}/.test(line)) return false;
    const words = line.split(" ").filter(Boolean);
    return words.length >= 2 && words.length <= 5 && line.length <= 60;
  });

  const fullName = candidateNameLine ?? "";
  if (!fullName) {
    warnings.push("Could not confidently detect your full name. Please fill it in manually.");
  }

  // Extract location
  const lower = normalized.toLowerCase();
  const matchedLocations = KNOWN_LOCATIONS.filter((loc) =>
    new RegExp(`\\b${escapeRegex(loc.toLowerCase())}\\b`, "i").test(lower)
  );
  const location = matchedLocations[0] ?? "";

  // Extract skills using dictionary + Skills section
  const skillsSet = new Set<string>();
  for (const skill of KNOWN_SKILLS) {
    const pattern =
      skill === "C++"
        ? /c\+\+/i
        : new RegExp(`(?:^|[^a-zA-Z0-9])${escapeRegex(skill)}(?:$|[^a-zA-Z0-9])`, "i");
    if (pattern.test(normalized)) {
      skillsSet.add(skill);
    }
  }

  const sections = splitIntoSections(lines);

  if (sections.skills.length > 0) {
    const rawSkillTokens = sections.skills
      .join(", ")
      .split(/[,|•·/]/)
      .map((s) => s.replace(/^[\w\s]+:\s*/, "").trim())
      .filter((s) => s.length >= 2 && s.length <= 36);
    for (const token of rawSkillTokens) {
      if (!/^(skills|technical|languages|frameworks|tools)$/i.test(token)) {
        skillsSet.add(token);
      }
    }
  }

  if (skillsSet.size === 0) {
    warnings.push("No technical skills were clearly detected. Add skills manually for accurate matching.");
  }

  // Educations
  const educations = extractEducations(sections.education);
  if (educations.length === 0) {
    warnings.push("No education entries detected. Review and add your degree/institution.");
  }

  // Experiences (Employment & Internship)
  const experiences = extractExperiences(sections.experience, sections.internship);

  // Projects
  const projects = extractProjects(sections.projects);

  // Achievements
  const achievements = sections.achievements
    .map((l) => l.replace(/^[•\-*]\s*/, "").trim())
    .filter((l) => l.length > 6)
    .slice(0, 8);

  // Technical interests & preferred roles inferred conservatively from resume text
  const technicalInterests = KNOWN_INTERESTS.filter((interest) =>
    lower.includes(interest.toLowerCase()) ||
    (interest === "AI & ML" && (skillsSet.has("PyTorch") || skillsSet.has("LLM") || skillsSet.has("Machine Learning"))) ||
    (interest === "Full-Stack Engineering" && (skillsSet.has("React") || skillsSet.has("Next.js") || skillsSet.has("Node.js")))
  );

  const preferredRoles = KNOWN_ROLES.filter((role) =>
    lower.includes(role.toLowerCase())
  );

  const summary =
    sections.summary.join(" ").slice(0, 500) ||
    lines.slice(1, 4).filter((l) => !l.includes("@")).join(" ").slice(0, 400);

  return {
    extracted: {
      fullName: fullName || "Candidate Profile",
      headline: preferredRoles[0] ?? (skillsSet.size > 0 ? `${Array.from(skillsSet).slice(0, 3).join(" · ")} Builder` : ""),
      email: emailMatch?.[0] ?? "",
      phone: phoneMatch?.[0] ?? "",
      location,
      summary,
      technicalInterests,
      preferredRoles,
      preferredLocations: matchedLocations.map((l) => (l === "Bangalore" ? "Bengaluru" : l)),
      achievements,
      resumeFileName: fileName ?? null,
      educations,
      experiences,
      projects,
      skills: Array.from(skillsSet).slice(0, 40).map((name) => ({
        name,
        category: inferSkillCategory(name),
        proficiency: "Intermediate",
      })),
    },
    warnings,
    extractedCharacterCount: normalized.length,
  };
}

function splitIntoSections(lines: string[]) {
  const buckets = {
    summary: [] as string[],
    education: [] as string[],
    experience: [] as string[],
    internship: [] as string[],
    projects: [] as string[],
    skills: [] as string[],
    achievements: [] as string[],
  };

  let current: keyof typeof buckets = "summary";

  for (const line of lines) {
    const clean = line.replace(/[:\-_]+$/, "").trim().toLowerCase();
    if (/^(education|academic background|academics)$/.test(clean)) {
      current = "education";
      continue;
    }
    if (/^(internships?|internship experience)$/.test(clean)) {
      current = "internship";
      continue;
    }
    if (/^(experience|work experience|employment|professional experience)$/.test(clean)) {
      current = "experience";
      continue;
    }
    if (/^(projects?|key projects|personal projects)$/.test(clean)) {
      current = "projects";
      continue;
    }
    if (/^(skills|technical skills|core competencies|tech stack)$/.test(clean)) {
      current = "skills";
      continue;
    }
    if (/^(achievements|awards|honors|honours|accomplishments)$/.test(clean)) {
      current = "achievements";
      continue;
    }
    if (/^(summary|profile|objective|about)$/.test(clean)) {
      current = "summary";
      continue;
    }

    buckets[current].push(line);
  }

  return buckets;
}

function extractEducations(lines: string[]) {
  if (lines.length === 0) return [];
  const results: UserProfileInput["educations"] = [];
  for (let i = 0; i < lines.length && results.length < 4; i++) {
    const line = lines[i];
    if (/(university|institute|college|school|iit|nit|iiit|bits|b\.tech|btech|b\.e|m\.tech|bsc|msc|bachelor|master)/i.test(line)) {
      const years = line.match(/(20\d{2}|19\d{2})/g) ?? [];
      results.push({
        institution: line.slice(0, 120),
        degree: /b\.?tech|bachelor|b\.e|m\.?tech|master|bsc|msc/i.test(line)
          ? line.match(/(B\.?Tech|M\.?Tech|B\.?E\.?|B\.?Sc\.?|M\.?Sc\.?|Bachelor[^,|]*|Master[^,|]*)/i)?.[0] ?? "Degree"
          : lines[i + 1]?.slice(0, 100) ?? "Degree",
        fieldOfStudy: "",
        startYear: years[0] ?? "",
        endYear: years[1] ?? years[0] ?? "",
        gpa: line.match(/(?:cgpa|gpa)[:\s]*(\d+(?:\.\d+)?(?:\/\d+)?)/i)?.[1] ?? "",
        highlights: "",
      });
    }
  }
  return results;
}

function extractExperiences(expLines: string[], internLines: string[]) {
  const results: UserProfileInput["experiences"] = [];

  const parseBlock = (lines: string[], defaultType: "EMPLOYMENT" | "INTERNSHIP") => {
    for (let i = 0; i < lines.length && results.length < 8; i++) {
      const line = lines[i];
      if (line.startsWith("•") || line.startsWith("-") || line.startsWith("*")) continue;
      if (line.length < 4 || line.length > 130) continue;

      const isIntern = defaultType === "INTERNSHIP" || /intern/i.test(line);
      const parts = line.split(/\s*(?:@|\||—|–|-|,)\s*/).filter(Boolean);
      if (parts.length >= 2 || /(engineer|developer|intern|analyst|lead|manager|fellow)/i.test(line)) {
        const nextBullet =
          lines[i + 1] && /^[•\-*]/.test(lines[i + 1])
            ? lines[i + 1].replace(/^[•\-*]\s*/, "")
            : "";
        results.push({
          type: isIntern ? "INTERNSHIP" : "EMPLOYMENT",
          role: parts[0]?.slice(0, 120) || line.slice(0, 120),
          company: parts[1]?.slice(0, 120) || "Organization (review & edit)",
          location: "",
          startDate: "",
          endDate: "",
          description: nextBullet,
        });
      }
    }
  };

  parseBlock(internLines, "INTERNSHIP");
  parseBlock(expLines, "EMPLOYMENT");
  return results;
}

function extractProjects(lines: string[]) {
  if (lines.length === 0) return [];
  const results: UserProfileInput["projects"] = [];

  for (let i = 0; i < lines.length && results.length < 6; i++) {
    const line = lines[i];
    if (line.startsWith("•") || line.startsWith("-") || line.startsWith("*")) continue;
    if (line.length < 3 || line.length > 120) continue;

    const cleanTitle = line.split(/\s*[|—–]\s*/)[0].trim();
    const descParts: string[] = [];
    if (lines[i + 1] && (/^[•\-*]/.test(lines[i + 1]) || lines[i + 1].length > 30)) {
      descParts.push(lines[i + 1].replace(/^[•\-*]\s*/, ""));
    }

    const techFound = KNOWN_SKILLS.filter((skill) =>
      new RegExp(`\\b${escapeRegex(skill)}\\b`, "i").test(`${line} ${descParts.join(" ")}`)
    );

    results.push({
      title: cleanTitle.slice(0, 120),
      description: descParts.join(" ").slice(0, 600),
      technologies: techFound.slice(0, 10),
      url: "",
      highlights: "",
    });
  }

  return results;
}

function inferSkillCategory(name: string): string {
  const lower = name.toLowerCase();
  if (["pytorch", "tensorflow", "llm", "llms", "rag", "nlp", "machine learning", "deep learning", "langchain"].includes(lower)) {
    return "AI / ML";
  }
  if (["docker", "kubernetes", "aws", "gcp", "azure", "linux", "ci/cd"].includes(lower)) {
    return "Infrastructure";
  }
  if (["postgresql", "mysql", "mongodb", "sqlite", "redis", "prisma", "sql"].includes(lower)) {
    return "Database";
  }
  return "Technical";
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
