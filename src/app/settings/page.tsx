import { Cpu, Database, MailCheck, ShieldCheck } from "lucide-react";
import { getPublicRuntimeDiagnostics, getRuntimeConfig } from "@/lib/env";
import { prisma } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

async function checkOllama(baseUrl: string) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(`${baseUrl}/api/tags`, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return { reachable: false, models: [] as string[] };
    const data = (await res.json()) as { models?: Array<{ name: string }> };
    return { reachable: true, models: (data.models ?? []).map((m) => m.name) };
  } catch {
    return { reachable: false, models: [] as string[] };
  }
}

export default async function SettingsPage() {
  const diagnostics = getPublicRuntimeDiagnostics();
  const cfg = getRuntimeConfig();
  const [ollama, startupCount, founderCount] = await Promise.all([
    checkOllama(cfg.ollamaBaseUrl),
    prisma.startup.count(),
    prisma.founder.count(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Settings & Runtime Diagnostics
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Environment-driven configuration for local AI, email allowlists, and SQLite storage.
          API keys are never exposed to the browser.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-muted-foreground" />
              AI Provider Abstraction
            </CardTitle>
            <CardDescription>
              Zero-cost deterministic template engine is always available as fallback.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Active Configured Provider</span>
              <Badge variant="info">{diagnostics.aiProvider}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Ollama Local Endpoint</span>
              <Badge variant={ollama.reachable ? "success" : "secondary"}>
                {ollama.reachable ? "Reachable" : "Not Running (Fallback Active)"}
              </Badge>
            </div>
            <div className="text-xs text-muted-foreground">
              Configured URL: <span className="font-mono">{diagnostics.ollamaBaseUrl}</span> ·
              Model: <span className="font-mono">{diagnostics.ollamaModel}</span>
            </div>
            {ollama.models.length > 0 && (
              <div className="text-xs text-muted-foreground">
                Installed local models: {ollama.models.join(", ")}
              </div>
            )}
            <div className="flex items-center justify-between pt-2 border-t border-border/60">
              <span className="text-muted-foreground">OpenAI-Compatible Provider</span>
              <Badge variant={diagnostics.openAiCompatibleConfigured ? "success" : "secondary"}>
                {diagnostics.openAiCompatibleConfigured ? "Configured" : "Not Configured"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
              Test-Only Email Safety
            </CardTitle>
            <CardDescription>
              Strict server-side recipient allowlist prevents sending to real founders.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Delivery Mode</span>
              <Badge variant={diagnostics.emailMode === "RESEND_TEST" ? "success" : "warning"}>
                {diagnostics.emailMode === "RESEND_TEST"
                  ? "Real Resend Test"
                  : "Simulated Preview"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Test recipient (masked)</span>
              <span className="font-mono text-xs text-foreground">
                {diagnostics.testRecipientMasked ?? "Not configured"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Resend Credentials</span>
              <Badge variant={diagnostics.resendConfigured ? "success" : "secondary"}>
                {diagnostics.resendConfigured ? "Configured" : "Simulated Preview Mode"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground pt-2 border-t border-border/60">
              Configure <span className="font-mono">TEST_RECIPIENT_EMAIL</span> and optionally{" "}
              <span className="font-mono">RESEND_API_KEY</span> in your local{" "}
              <span className="font-mono">.env</span> file, then restart the server.
            </p>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-muted-foreground" />
              Database & Local Privacy Posture
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-sm">
            <div className="rounded-lg border border-border p-3.5">
              <div className="text-xs text-muted-foreground">SQLite Records</div>
              <div className="mt-1 font-semibold text-foreground">
                {startupCount} Startups · {founderCount} Founders
              </div>
            </div>
            <div className="rounded-lg border border-border p-3.5">
              <div className="text-xs text-muted-foreground">Resume Parsing</div>
              <div className="mt-1 font-semibold text-foreground">
                100% Local (pdf-parse & mammoth)
              </div>
            </div>
            <div className="rounded-lg border border-border p-3.5 flex items-start gap-2">
              <MailCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs text-muted-foreground">
                Raw resumes are never transmitted to external LLM providers.
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
