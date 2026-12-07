import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors";
import { listStartupsWithFounders } from "@/lib/services/startup-service";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const startups = await listStartupsWithFounders({
      query: searchParams.get("q") ?? undefined,
      industry: searchParams.get("industry") ?? undefined,
      location: searchParams.get("location") ?? undefined,
      stage: searchParams.get("stage") ?? undefined,
    });
    return NextResponse.json({ startups });
  } catch (error) {
    return handleApiError(error);
  }
}
