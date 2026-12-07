import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const startupCount = await prisma.startup.count();
    return NextResponse.json({
      status: "ok",
      database: "connected",
      startups: startupCount,
    });
  } catch {
    return NextResponse.json(
      { status: "error", database: "disconnected" },
      { status: 500 }
    );
  }
}
