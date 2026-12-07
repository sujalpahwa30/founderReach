import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors";
import { getDashboardData } from "@/lib/services/dashboard-service";

export async function GET() {
  try {
    const data = await getDashboardData();
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}
