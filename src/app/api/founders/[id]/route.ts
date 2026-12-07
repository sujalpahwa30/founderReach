import { NextRequest, NextResponse } from "next/server";
import { handleApiError, NotFoundError } from "@/lib/errors";
import { getFounderDetail } from "@/lib/services/startup-service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const founder = await getFounderDetail(id);
    if (!founder) {
      throw new NotFoundError("Founder not found.");
    }
    return NextResponse.json({ founder });
  } catch (error) {
    return handleApiError(error);
  }
}
