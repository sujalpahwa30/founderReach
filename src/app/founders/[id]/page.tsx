import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  ExternalLink,
  KanbanSquare,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { getFounderDetail } from "@/lib/services/startup-service";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateShort } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function FounderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const founder = await getFounderDetail(id);
  if (!founder) notFound();

  const verificationBadgeVariant =
    founder.verificationStatus === "VERIFIED"
      ? "success"
      : founder.verificationStatus === "CATCH_ALL" || founder.verificationStatus === "UNVERIFIED"
        ? "warning"
        : founder.verificationStatus === "INVALID"
          ? "danger"
          : "secondary";

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/discover"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Discover
        </Link>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                {founder.name}
              </h1>
              {founder.latestMatch && (
                <Badge
                  variant={founder.latestMatch.overallScore >= 65 ? "success" : "info"}
                >
                  {founder.latestMatch.overallScore.toFixed(1)} / 100 Match
                </Badge>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>{founder.designation}</span>
              <span>at</span>
              <Link
                href={`/startups/${founder.startup.slug}`}
                className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                <Building2 className="h-3.5 w-3.5" />
                {founder.startup.name}
              </Link>
              <span className="text-muted-foreground/70">· {founder.startup.headquarters}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/campaigns?founderId=${founder.id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Mail className="h-4 w-4" />
              Generate Personalized Email
            </Link>
            <Link
              href="/outreach"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground/80 hover:bg-muted/40"
            >
              <KanbanSquare className="h-4 w-4" />
              Outreach Tracker
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Founder Background & Company Context</CardTitle>
              <CardDescription>
                Verified public profile details and startup overview.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-foreground/80 leading-relaxed">{founder.bio}</p>

              <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-foreground">
                    {founder.startup.name}
                  </span>
                  <div className="flex items-center gap-2">
                    <Badge variant="info">{founder.startup.industry}</Badge>
                    {founder.startup.stage && (
                      <Badge variant="outline">{founder.startup.stage}</Badge>
                    )}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {founder.startup.description}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {founder.startup.technologies.map((tech) => (
                    <Badge key={tech} variant="secondary">
                      {tech}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Why This Founder Matches You</CardTitle>
              <CardDescription>
                Deterministic, explainable relevance score breakdown.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {founder.latestMatch ? (
                <>
                  <p className="text-sm text-foreground/80 leading-relaxed">
                    {founder.latestMatch.explanation}
                  </p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    <div className="rounded-lg border border-border p-3">
                      <div className="text-[11px] text-muted-foreground">Skills (35%)</div>
                      <div className="mt-1 text-lg font-semibold text-foreground">
                        {founder.latestMatch.skillScore}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border p-3">
                      <div className="text-[11px] text-muted-foreground">Role (25%)</div>
                      <div className="mt-1 text-lg font-semibold text-foreground">
                        {founder.latestMatch.roleScore}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border p-3">
                      <div className="text-[11px] text-muted-foreground">Domain (20%)</div>
                      <div className="mt-1 text-lg font-semibold text-foreground">
                        {founder.latestMatch.industryScore}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border p-3">
                      <div className="text-[11px] text-muted-foreground">Exp/Proj (10%)</div>
                      <div className="mt-1 text-lg font-semibold text-foreground">
                        {founder.latestMatch.experienceScore}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border p-3">
                      <div className="text-[11px] text-muted-foreground">Location (10%)</div>
                      <div className="mt-1 text-lg font-semibold text-foreground">
                        {founder.latestMatch.locationScore}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {founder.latestMatch.matchedSkills.map((s) => (
                      <Badge key={s} variant="info">
                        Matched Skill: {s}
                      </Badge>
                    ))}
                    {founder.latestMatch.sharedInterests.map((i) => (
                      <Badge key={i} variant="success">
                        Shared Interest: {i}
                      </Badge>
                    ))}
                    {founder.latestMatch.relevantProjects.map((p) => (
                      <Badge key={p} variant="warning">
                        Relevant Project: {p}
                      </Badge>
                    ))}
                  </div>
                </>
              ) : (
                <div className="text-sm text-muted-foreground">
                  Save your candidate profile in{" "}
                  <Link href="/profile" className="text-blue-600 dark:text-blue-400 underline">
                    My Profile
                  </Link>{" "}
                  to generate a personalized match explanation.
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Contact Provenance & Links */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Contact & Email Provenance</CardTitle>
              <CardDescription>
                Strict honesty: unavailable personal emails are left empty.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div>
                <div className="font-medium text-foreground/80">Publicly Listed Email</div>
                <div className="mt-1 font-mono text-foreground">
                  {founder.email ?? "Not publicly published (left empty)"}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">Source: {founder.emailSource}</Badge>
                <Badge variant={verificationBadgeVariant}>
                  Status: {founder.verificationStatus}
                </Badge>
              </div>
              {founder.verificationDate && (
                <div className="text-muted-foreground">
                  Verified on: {formatDateShort(founder.verificationDate)}
                </div>
              )}
              <div className="border-t border-border/60 pt-3 space-y-2">
                <div className="font-medium text-foreground/80">Public Links</div>
                {founder.professionalProfileUrl && (
                  <a
                    href={founder.professionalProfileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 hover:underline break-all"
                  >
                    Professional / Company Profile
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                )}
                <a
                  href={founder.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 hover:underline break-all"
                >
                  Source Citation
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </div>
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Test emails generated for {founder.name} can only be sent to your allowlisted
                  personal test email address.
                </span>
              </div>
            </CardContent>
          </Card>

          {founder.outreach && (
            <Card>
              <CardHeader>
                <CardTitle>Outreach Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <Badge variant="info">{founder.outreach.status.replace(/_/g, " ")}</Badge>
                {founder.outreach.notes && (
                  <p className="text-muted-foreground">{founder.outreach.notes}</p>
                )}
                <Link href="/outreach" className="block text-blue-600 dark:text-blue-400 hover:underline pt-1">
                  Manage in Outreach Tracker →
                </Link>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
