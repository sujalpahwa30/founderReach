import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors";
import { sendTestEmailSchema } from "@/lib/validation";
import { sendTestEmailForDraft } from "@/lib/services/email-service";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = sendTestEmailSchema.parse(body);
    const result = await sendTestEmailForDraft(parsed);
    return NextResponse.json({ result });
  } catch (error) {
    return handleApiError(error);
  }
}
