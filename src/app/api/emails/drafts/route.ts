import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors";
import { saveEmailDraftSchema } from "@/lib/validation";
import { listEmailDrafts, saveEmailDraftForFounder } from "@/lib/services/email-service";

export async function GET() {
  try {
    const drafts = await listEmailDrafts();
    return NextResponse.json({ drafts });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = saveEmailDraftSchema.parse(body);
    const draft = await saveEmailDraftForFounder(parsed);
    return NextResponse.json({ draft });
  } catch (error) {
    return handleApiError(error);
  }
}
