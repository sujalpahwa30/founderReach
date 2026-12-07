import { NextRequest, NextResponse } from "next/server";
import { handleApiError, ResumeParseError } from "@/lib/errors";
import { MAX_RESUME_SIZE_BYTES, parseResumeFile } from "@/lib/resume-parser";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new ResumeParseError("Please attach a PDF or DOCX resume file.", 400);
    }

    if (file.size > MAX_RESUME_SIZE_BYTES) {
      throw new ResumeParseError("Resume file exceeds the 5 MB maximum size.", 400);
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const parsed = await parseResumeFile(buffer, file.name, file.type);

    return NextResponse.json({
      extracted: parsed.extracted,
      warnings: parsed.warnings,
      extractedCharacterCount: parsed.extractedCharacterCount,
      requiresReview: true,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
