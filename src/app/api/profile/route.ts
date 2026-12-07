import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors";
import { userProfileInputSchema } from "@/lib/validation";
import {
  getActiveProfile,
  SAMPLE_CANDIDATE_PROFILE,
  upsertActiveProfile,
} from "@/lib/services/profile-service";

export async function GET() {
  try {
    const profile = await getActiveProfile();
    return NextResponse.json({ profile });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = userProfileInputSchema.parse(body);
    const profile = await upsertActiveProfile(parsed);
    return NextResponse.json({ profile });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { loadSample?: boolean };
    if (body.loadSample) {
      const profile = await upsertActiveProfile(SAMPLE_CANDIDATE_PROFILE);
      return NextResponse.json({ profile });
    }
    const parsed = userProfileInputSchema.parse(body);
    const profile = await upsertActiveProfile(parsed);
    return NextResponse.json({ profile });
  } catch (error) {
    return handleApiError(error);
  }
}
