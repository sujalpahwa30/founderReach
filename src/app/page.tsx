import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Compass,
  FileText,
  Mail,
  Send,
  Sparkles,
  Users,
} from "lucide-react";
import { getDashboardData } from "@/lib/services/dashboard-service";
import { statusLabel } from "@/lib/status";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateShort } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const data = await getDashboardData();

  const kpis = [
    {
      label: "Curated Startups",
      value: data.metrics.totalStartups,
      sub: "Verified Indian tech companies",
      icon: Building2,
      href: "/startups",
    },
    {
      label: "Founders Discovered",
      value: data.metrics.totalFounders,
      sub: "With public source provenance",
      icon: Users,
      href: "/discover",
    },
    {
      label: "Matching Founders",
      value: data.metrics.matchingFounders,
      sub: data.hasProfile ? "Score ≥ 50 relevance" : "Create profile to score",
      icon: Sparkles,
      href: "/discover",
    },
    {
      label: "Emails Drafted",
      value: data.metrics.emailsDrafted,
      sub: "Saved personalized drafts",
      icon: FileText,
      href: "/campaigns",
    },
    {
      label: "Test Emails Sent",
      value: data.metrics.testEmailsSent,
      sub:
        data.metrics.previewsRecorded > 0
          ? `${data.metrics.previewsRecorded} simulated preview${data.metrics.previewsRecorded === 1 ? "" : "s"} recorded`
          : "Real Resend test deliveries",
      icon: Send,
      href: "/outreach",
    },
  ];

  const outreachEntries = Object.entries(data.statusCounts);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Overview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.hasProfile && data.profileSummary
              ? `Active candidate: ${data.profileSummary.fullName} · ${data.profileSummary.skillsCount} skills · ${data.profileSummary.projectsCount} projects`
              : "Upload your resume or build a profile to unlock explainable founder matching."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/profile"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground/80 hover:bg-muted/40"
          >
            {data.hasProfile ? "Edit Profile" : "Upload Resume / Create Profile"}
          </Link>
          <Link
            href="/discover"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Compass className="h-4 w-4" />
            <span>Discover Founders</span>
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link key={kpi.label} href={kpi.href} className="group">
              <Card className="h-full transition-colors group-hover:border-muted-foreground/40">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">{kpi.label}</span>
                    <Icon className="h-4 w-4 text-muted-foreground/70 group-hover:text-foreground/80" />
                  </div>
                  <div className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
                    {kpi.value}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{kpi.sub}</p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recommended Next Actions & Top Matches */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Recommended Next Actions</CardTitle>
              <CardDescription>
                Live workflow steps computed from your current profile and outreach state.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.nextActions.map((action) => (
                <Link
                  key={action.title}
                  href={action.href}
                  className="flex items-start justify-between gap-4 rounded-lg border border-border p-3.5 transition-colors hover:bg-muted/40"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {action.title}
                      </span>
                      <Badge
                        variant={
                          action.priority === "high"
                            ? "info"
                            : action.priority === "medium"
                              ? "warning"
                              : "secondary"
                        }
                      >
                        {action.priority}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{action.description}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground/70 mt-0.5" />
                </Link>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Top Matching Founders</CardTitle>
                <CardDescription>
                  Ranked deterministically across skills, role, domain, experience, and location.
                </CardDescription>
              </div>
              <Link
                href="/discover"
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                View all
              </Link>
            </CardHeader>
            <CardContent>
              {data.topMatches.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-6 text-center">
                  <p className="text-sm font-medium text-foreground/80">
                    No personalized match scores yet
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Save your candidate profile in My Profile to score all {data.metrics.totalFounders} founders.
                  </p>
                  <Link
                    href="/profile"
                    className="mt-3 inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    Go to My Profile
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {data.topMatches.map((m) => (
                    <div
                      key={m.founderId}
                      className="rounded-lg border border-border p-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/founders/${m.founderId}`}
                              className="text-sm font-semibold text-foreground hover:text-blue-600 dark:text-blue-400"
                            >
                              {m.founderName}
                            </Link>
                            <span className="text-xs text-muted-foreground">· {m.designation}</span>
                          </div>
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            <Link
                              href={`/startups/${m.startupSlug}`}
                              className="font-medium text-foreground/80 hover:underline"
                            >
                              {m.startupName}
                            </Link>{" "}
                            · {m.industry} · {m.headquarters}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={m.overallScore >= 65 ? "success" : "info"}>
                            {m.overallScore.toFixed(1)} / 100
                          </Badge>
                          <Link
                            href={`/campaigns?founderId=${m.founderId}`}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium text-foreground/80 hover:bg-muted/40"
                          >
                            <Mail className="h-3 w-3" />
                            Draft
                          </Link>
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                        {m.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right column: Outreach overview & Recently discovered founders */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Outreach Activity Overview</CardTitle>
              <CardDescription>
                Pipeline statuses & recent workflow events.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {outreachEntries.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No outreach threads recorded yet. Draft an email or add a founder from Discover.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {outreachEntries.map(([status, count]) => (
                    <Badge key={status} variant="outline" className="gap-1.5 py-1">
                      <span>{statusLabel(status)}</span>
                      <span className="font-semibold text-foreground">{count}</span>
                    </Badge>
                  ))}
                </div>
              )}

              {data.recentActivities.length > 0 && (
                <div className="space-y-2.5 border-t border-border/60 pt-3">
                  <div className="text-xs font-medium text-foreground/80">Recent Events</div>
                  {data.recentActivities.slice(0, 5).map((act) => (
                    <div key={act.id} className="text-xs">
                      <div className="font-medium text-foreground">
                        {act.founderName} · {act.startupName}
                      </div>
                      <div className="text-muted-foreground">{act.summary}</div>
                      <div className="text-[11px] text-muted-foreground/70">
                        {formatDateShort(act.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Recently Discovered Founders</CardTitle>
                <CardDescription>Curated Indian startup database</CardDescription>
              </div>
              <Link
                href="/startups"
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                Directory
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {data.recentFounders.map((f) => (
                <Link
                  key={f.id}
                  href={`/founders/${f.id}`}
                  className="flex items-center justify-between rounded-lg border border-border/60 p-2.5 hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">
                      {f.name}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {f.designation} · {f.startupName}
                    </div>
                  </div>
                  <Badge variant="secondary" className="shrink-0 ml-2">
                    {f.industry}
                  </Badge>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
