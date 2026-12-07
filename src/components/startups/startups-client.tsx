"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, MapPin, Search, Users } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { formatDateShort } from "@/lib/utils";

export interface StartupDirectoryItem {
  id: string;
  slug: string;
  name: string;
  website: string;
  description: string;
  industry: string;
  headquarters: string;
  stage: string | null;
  technologies: string[];
  domainTags: string[];
  sourceUrl: string;
  sourceName: string;
  researchDate: string;
  founders: Array<{
    id: string;
    name: string;
    designation: string;
  }>;
}

export function StartupsClient({
  initialStartups,
}: {
  initialStartups: StartupDirectoryItem[];
}) {
  const [query, setQuery] = useState("");
  const [industry, setIndustry] = useState("all");
  const [stage, setStage] = useState("all");

  const industries = useMemo(
    () => Array.from(new Set(initialStartups.map((s) => s.industry))).sort(),
    [initialStartups]
  );
  const stages = useMemo(
    () =>
      Array.from(
        new Set(initialStartups.map((s) => s.stage).filter((v): v is string => Boolean(v)))
      ).sort(),
    [initialStartups]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialStartups.filter((s) => {
      if (industry !== "all" && s.industry !== industry) return false;
      if (stage !== "all" && (s.stage ?? "") !== stage) return false;
      if (q) {
        const hay = `${s.name} ${s.description} ${s.industry} ${s.headquarters} ${s.technologies.join(" ")} ${s.founders.map((f) => f.name).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialStartups, query, industry, stage]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Indian Startup Directory
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Curated sample of {initialStartups.length} real Indian AI, SaaS, Developer Tools, and
          Automation startups with documented public sources.
        </p>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground/70" />
              <Input
                placeholder="Filter by name, tech, or founder..."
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
            <Select value={stage} onChange={(e) => setStage(e.target.value)}>
              <option value="all">All Stages</option>
              {stages.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {filtered.map((s) => (
          <Card key={s.id} className="flex flex-col justify-between">
            <div>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">
                      <Link href={`/startups/${s.slug}`} className="hover:text-blue-600 dark:text-blue-400">
                        {s.name}
                      </Link>
                    </CardTitle>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {s.headquarters}
                      </span>
                      {s.stage && <Badge variant="outline">{s.stage}</Badge>}
                    </div>
                  </div>
                  <Badge variant="info">{s.industry}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground leading-relaxed">{s.description}</p>
                <div className="flex flex-wrap gap-1.5">
                  {s.technologies.slice(0, 6).map((t) => (
                    <Badge key={t} variant="secondary">
                      {t}
                    </Badge>
                  ))}
                </div>
                <div className="border-t border-border/60 pt-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-foreground/80">
                    <Users className="h-3.5 w-3.5 text-muted-foreground/70" />
                    <span>Founders ({s.founders.length})</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {s.founders.map((f) => (
                      <Link
                        key={f.id}
                        href={`/founders/${f.id}`}
                        className="rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs text-foreground/80 hover:bg-muted"
                      >
                        {f.name}
                      </Link>
                    ))}
                  </div>
                </div>
              </CardContent>
            </div>
            <CardFooter className="justify-between text-xs text-muted-foreground">
              <span>Researched {formatDateShort(s.researchDate)}</span>
              <div className="flex items-center gap-3">
                <a
                  href={s.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                >
                  Website <ExternalLink className="h-3 w-3" />
                </a>
                <Link
                  href={`/startups/${s.slug}`}
                  className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Details →
                </Link>
              </div>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
