import { NextResponse } from "next/server";
import { getPublicRuntimeDiagnostics, getRuntimeConfig } from "@/lib/env";

export async function GET() {
  const diagnostics = getPublicRuntimeDiagnostics();
  const cfg = getRuntimeConfig();

  let ollamaReachable = false;
  let ollamaModels: string[] = [];

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${cfg.ollamaBaseUrl}/api/tags`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (res.ok) {
      ollamaReachable = true;
      const data = (await res.json()) as { models?: Array<{ name: string }> };
      ollamaModels = (data.models ?? []).map((m) => m.name);
    }
  } catch {
    ollamaReachable = false;
  }

  return NextResponse.json({
    diagnostics,
    ollamaStatus: {
      reachable: ollamaReachable,
      models: ollamaModels,
    },
  });
}
