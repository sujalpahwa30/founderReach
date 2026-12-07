import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors";
import { generateEmailSchema } from "@/lib/validation";
import { generateEmailForFounder } from "@/lib/services/email-service";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = generateEmailSchema.parse(body);
    const generated = await generateEmailForFounder(parsed);
    return NextResponse.json({ generated });
  } catch (error) {
    return handleApiError(error);
  }
}
