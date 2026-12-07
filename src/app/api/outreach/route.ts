import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors";
import { upsertOutreachSchema } from "@/lib/validation";
import { listOutreachRecords, upsertOutreachRecord } from "@/lib/services/outreach-service";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const records = await listOutreachRecords({
      status: searchParams.get("status") ?? undefined,
      query: searchParams.get("q") ?? undefined,
    });
    return NextResponse.json({ records });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = upsertOutreachSchema.parse(body);
    const record = await upsertOutreachRecord(parsed);
    return NextResponse.json({ record });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = upsertOutreachSchema.parse(body);
    const record = await upsertOutreachRecord(parsed);
    return NextResponse.json({ record });
  } catch (error) {
    return handleApiError(error);
  }
}
