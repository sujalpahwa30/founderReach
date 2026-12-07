import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Mail, MapPin, ShieldAlert } from "lucide-react";
import { getStartupDetail } from "@/lib/services/startup-service";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateShort } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StartupDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const startup = await getStartupDetail(id);
  if (!startup) notFound();

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/startups"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Startups
        </Link>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                {startup.name}
              </h1>
              <Badge variant="info">{startup.industry}</Badge>
              {startup.stage && <Badge variant="outline">{startup.stage}</Badge>}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {startup.headquarters}
              </span>
              <a
                href={startup.website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
              >
                {startup.website}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Company Overview</CardTitle>
              <CardDescription>
                Verified summary and publicly evidenced technical footprint.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-foreground/80 leading-relaxed">{startup.description}</p>

              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Source-Evidenced Technologies
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {startup.technologies.map((tech) => (
                    <Badge key={tech} variant="secondary">
                      {tech}
                    </Badge>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Domain Tags
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {startup.domainTags.map((tag) => (
                    <Badge key={tag} variant="outline">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Founders ({startup.founders.length})</CardTitle>
              <CardDescription>
                Click any founder to view background, email provenance, and generate a tailored email.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {startup.founders.map((f) => (
                <div
                  key={f.id}
                  className="rounded-lg border border-border p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/founders/${f.id}`}
                          className="text-base font-semibold text-foreground hover:text-blue-600 dark:text-blue-400"
                        >
                          {f.name}
                        </Link>
                        {f.latestMatch && (
                          <Badge
                            variant={f.latestMatch.overallScore >= 65 ? "success" : "info"}
                          >
                            {f.latestMatch.overallScore.toFixed(1)} / 100 Match
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">{f.designation}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/campaigns?founderId=${f.id}`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Generate Email
                      </Link>
                      <Link
                        href={`/founders/${f.id}`}
                        className="inline-flex h-8 items-center rounded-md border border-border px-3 text-xs font-medium text-foreground/80 hover:bg-muted/40"
                      >
                        Profile
                      </Link>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{f.bio}</p>
                  {f.latestMatch && (
                    <div className="rounded-md bg-muted/40 p-2.5 text-xs text-foreground/80 border border-border/60">
                      <strong>Why relevant:</strong> {f.latestMatch.explanation}
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Source & Provenance</CardTitle>
              <CardDescription>Audit trail for startup metadata.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-muted-foreground">
              <div>
                <div className="font-medium text-foreground">Primary Source</div>
                <div>{startup.sourceName}</div>
                <a
                  href={startup.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline break-all mt-0.5"
                >
                  {startup.sourceUrl}
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </div>
              <div>
                <div className="font-medium text-foreground">Research Date</div>
                <div>{formatDateShort(startup.researchDate)}</div>
              </div>
              <div className="rounded-lg border border-border bg-muted/40 p-3 flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 text-muted-foreground mt-0.5" />
                <span>
                  FounderReach only records technologies and founder roles backed by official
                  websites, public accelerator profiles, or company announcements.
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
