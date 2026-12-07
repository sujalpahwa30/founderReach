"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  Mail,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";

export interface DiscoverMatchItem {
  founderId: string;
  founderName: string;
  designation: string;
  professionalProfileUrl: string;
  email: string | null;
  emailSource: string;
  verificationStatus: string;
  startupId: string;
  startupSlug: string;
  startupName: string;
  website: string;
  industry: string;
  headquarters: string;
  stage: string | null;
  technologies: string[];
  domainTags: string[];
  overallScore: number;
  skillScore: number;
  roleScore: number;
  industryScore: number;
  experienceScore: number;
  locationScore: number;
  matchedSkills: string[];
  sharedInterests: string[];
  relevantProjects: string[];
  explanation: string;
  outreachStatus: string | null;
}

export function DiscoverClient({
  initialMatches,
  hasProfile,
  profileName,
}: {
  initialMatches: DiscoverMatchItem[];
  hasProfile: boolean;
  profileName: string | null;
}) {
  const [matches, setMatches] = useState(initialMatches);
  const [query, setQuery] = useState("");
  const [industry, setIndustry] = useState("all");
  const [location, setLocation] = useState("all");
  const [stage, setStage] = useState("all");
  const [sortBy, setSortBy] = useState<"score_desc" | "score_asc" | "startup_asc">(
    "score_desc"
  );
  const [recomputing, setRecomputing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const industries = useMemo(
    () => Array.from(new Set(matches.map((m) => m.industry))).sort(),
    [matches]
  );
  const stages = useMemo(
    () =>
      Array.from(
        new Set(matches.map((m) => m.stage).filter((s): s is string => Boolean(s)))
      ).sort(),
    [matches]
  );
  const locations = ["Bengaluru", "Mumbai", "Chennai", "Hyderabad", "Kochi"];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = matches.filter((m) => {
      if (industry !== "all" && m.industry !== industry) return false;
      if (stage !== "all" && (m.stage ?? "") !== stage) return false;
      if (location !== "all" && !m.headquarters.toLowerCase().includes(location.toLowerCase())) {
        return false;
      }
      if (q) {
        const hay = `${m.founderName} ${m.designation} ${m.startupName} ${m.industry} ${m.headquarters} ${m.technologies.join(" ")} ${m.explanation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "score_asc") return a.overallScore - b.overallScore;
      if (sortBy === "startup_asc") return a.startupName.localeCompare(b.startupName);
      return b.overallScore - a.overallScore || a.startupName.localeCompare(b.startupName);
    });

    return list;
  }, [matches, query, industry, location, stage, sortBy]);

  async function handleRecompute() {
    setRecomputing(true);
    setErrorMsg(null);
    try {
      const recomputeRes = await fetch("/api/matches", { method: "POST" });
      const json = await recomputeRes.json();
      if (!recomputeRes.ok) {
        throw new Error(json?.error?.message ?? "Could not recompute match scores.");
      }
      if (json.matches) {
        setMatches(json.matches);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not recalculate match scores. Please try again."
      );
    } finally {
      setRecomputing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Discover Founders
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {hasProfile
              ? `Explainable deterministic matches for ${profileName} (Skills 35% · Role 25% · Domain 20% · Experience 10% · Location 10%).`
              : "Create or upload your profile to calculate personalized relevance scores across Indian startups."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {hasProfile ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleRecompute}
              disabled={recomputing}
            >
              <RefreshCw className={`h-4 w-4 ${recomputing ? "animate-spin" : ""}`} />
              {recomputing ? "Recalculating..." : "Recalculate Scores"}
            </Button>
          ) : (
            <Link
              href="/profile"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-3.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 dark:bg-blue-500 dark:text-primary-foreground dark:hover:bg-blue-400"
            >
              <Sparkles className="h-4 w-4" />
              Create Profile to Score
            </Link>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-sm text-rose-800 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground/70" />
              <Input
                placeholder="Search founder, startup, tech..."
                className="pl-9"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <Select value={industry} onChange={(e) => setIndustry(e.target.value)}>
              <option value="all">All Industries</option>
              {industries.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </Select>
            <Select value={location} onChange={(e) => setLocation(e.target.value)}>
              <option value="all">All Locations</option>
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </Select>
            <Select value={stage} onChange={(e) => setStage(e.target.value)}>
              <option value="all">All Stages</option>
              {stages.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
            <Select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "score_desc" | "score_asc" | "startup_asc")
              }
            >
              <option value="score_desc">Sort: Highest Match Score</option>
              <option value="score_asc">Sort: Lowest Match Score</option>
              <option value="startup_asc">Sort: Startup Name (A–Z)</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="text-xs font-medium text-muted-foreground">
        Showing {filtered.length} of {matches.length} founder matches
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-sm font-medium text-foreground/80">
              No founders matched your current filters.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Try clearing search keywords or widening industry/location filters.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((m) => (
            <Card key={m.founderId} className="overflow-hidden">
              <CardContent className="p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/founders/${m.founderId}`}
                        className="text-base font-semibold text-foreground hover:text-blue-600 dark:text-blue-400"
                      >
                        {m.founderName}
                      </Link>
                      <span className="text-sm text-muted-foreground">· {m.designation}</span>
                      {hasProfile && (
                        <Badge
                          variant={
                            m.overallScore >= 70
                              ? "success"
                              : m.overallScore >= 45
                                ? "info"
                                : "secondary"
                          }
                        >
                          {m.overallScore.toFixed(1)} / 100 Match
                        </Badge>
                      )}
                      {m.outreachStatus && (
                        <Badge variant="outline">
                          {m.outreachStatus.replace(/_/g, " ")}
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <Link
                        href={`/startups/${m.startupSlug}`}
                        className="inline-flex items-center gap-1 font-medium text-foreground hover:text-blue-600 dark:text-blue-400"
                      >
                        <Building2 className="h-3.5 w-3.5 text-muted-foreground/70" />
                        {m.startupName}
                      </Link>
                      <span>{m.industry}</span>
                      <span>· {m.headquarters}</span>
                      {m.stage && <span>· {m.stage}</span>}
                    </div>

                    <p className="text-sm text-foreground/80 leading-relaxed">{m.explanation}</p>

                    {/* Evidence Chips */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {m.matchedSkills.map((skill) => (
                        <Badge key={skill} variant="info">
                          Skill: {skill}
                        </Badge>
                      ))}
                      {m.sharedInterests.map((interest) => (
                        <Badge key={interest} variant="success">
                          Domain: {interest}
                        </Badge>
                      ))}
                      {m.relevantProjects.map((proj) => (
                        <Badge key={proj} variant="warning">
                          Relevant: {proj}
                        </Badge>
                      ))}
                    </div>

                    {/* Deterministic Sub-Scores */}
                    {hasProfile && (
                      <div className="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-5 text-[11px] text-muted-foreground">
                        <div className="rounded-md bg-muted/40 px-2.5 py-1.5 border border-border/60">
                          Skills (35%): <strong className="text-foreground">{m.skillScore}</strong>
                        </div>
                        <div className="rounded-md bg-muted/40 px-2.5 py-1.5 border border-border/60">
                          Role (25%): <strong className="text-foreground">{m.roleScore}</strong>
                        </div>
                        <div className="rounded-md bg-muted/40 px-2.5 py-1.5 border border-border/60">
                          Domain (20%): <strong className="text-foreground">{m.industryScore}</strong>
                        </div>
                        <div className="rounded-md bg-muted/40 px-2.5 py-1.5 border border-border/60">
                          Exp/Proj (10%): <strong className="text-foreground">{m.experienceScore}</strong>
                        </div>
                        <div className="rounded-md bg-muted/40 px-2.5 py-1.5 border border-border/60">
                          Location (10%): <strong className="text-foreground">{m.locationScore}</strong>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-row flex-wrap gap-2 lg:flex-col lg:w-44 shrink-0">
                    <Link
                      href={`/campaigns?founderId=${m.founderId}`}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Generate Email
                    </Link>
                    <Link
                      href={`/founders/${m.founderId}`}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground/80 hover:bg-muted/40"
                    >
                      Founder Profile
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
