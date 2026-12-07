import { NextRequest, NextResponse } from "next/server";
import { handleApiError, NotFoundError } from "@/lib/errors";
import { getStartupDetail } from "@/lib/services/startup-service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const startup = await getStartupDetail(id);
    if (!startup) {
      throw new NotFoundError("Startup not found.");
    }
    return NextResponse.json({ startup });
  } catch (error) {
    return handleApiError(error);
  }
}
