import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors";
import { prisma } from "@/lib/db";
import { recomputeMatchesForProfile } from "@/lib/services/profile-service";
import { listDiscoverMatches } from "@/lib/services/startup-service";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const sortRaw = searchParams.get("sort");
    const sortBy =
      sortRaw === "score_asc" || sortRaw === "startup_asc" ? sortRaw : "score_desc";

    const data = await listDiscoverMatches({
      query: searchParams.get("q") ?? undefined,
      industry: searchParams.get("industry") ?? undefined,
      location: searchParams.get("location") ?? undefined,
      stage: searchParams.get("stage") ?? undefined,
      sortBy,
    });

    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST() {
  try {
    const profile = await prisma.userProfile.findFirst({
      orderBy: { updatedAt: "desc" },
      select: { id: true },
    });
    if (!profile) {
      return NextResponse.json({ recomputed: 0, hasProfile: false });
    }
    const recomputed = await recomputeMatchesForProfile(profile.id);
    const data = await listDiscoverMatches({});
    return NextResponse.json({ ...data, recomputed });
  } catch (error) {
    return handleApiError(error);
  }
}
