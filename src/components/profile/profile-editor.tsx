"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  FileUp,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { HydratedProfile } from "@/lib/services/profile-service";
import type { UserProfileInput } from "@/lib/validation";
import { parseCommaList } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

function toEditableState(profile: HydratedProfile | null): UserProfileInput {
  if (!profile) {
    return {
      fullName: "",
      headline: "",
      email: "",
      phone: "",
      location: "",
      summary: "",
      technicalInterests: [],
      preferredRoles: [],
      preferredLocations: [],
      achievements: [],
      resumeFileName: null,
      educations: [],
      experiences: [],
      projects: [],
      skills: [],
    };
  }
  return {
    fullName: profile.fullName,
    headline: profile.headline,
    email: profile.email,
    phone: profile.phone,
    location: profile.location,
    summary: profile.summary,
    technicalInterests: profile.technicalInterests,
    preferredRoles: profile.preferredRoles,
    preferredLocations: profile.preferredLocations,
    achievements: profile.achievements,
    resumeFileName: profile.resumeFileName,
    educations: profile.educations,
    experiences: profile.experiences,
    projects: profile.projects,
    skills: profile.skills,
  };
}

export function ProfileEditor({ initialProfile }: { initialProfile: HydratedProfile | null }) {
  const [form, setForm] = useState<UserProfileInput>(() => toEditableState(initialProfile));
  const [interestsText, setInterestsText] = useState(
    () => initialProfile?.technicalInterests.join(", ") ?? ""
  );
  const [rolesText, setRolesText] = useState(
    () => initialProfile?.preferredRoles.join(", ") ?? ""
  );
  const [locationsText, setLocationsText] = useState(
    () => initialProfile?.preferredLocations.join(", ") ?? ""
  );
  const [achievementsText, setAchievementsText] = useState(
    () => initialProfile?.achievements.join("\n") ?? ""
  );
  const [newSkill, setNewSkill] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingReview, setPendingReview] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const completionScore = useMemo(() => {
    let score = 0;
    if (form.fullName.trim()) score += 15;
    if (form.summary.trim()) score += 10;
    if (form.skills.length >= 3) score += 20;
    if (form.educations.length > 0) score += 15;
    if (form.experiences.length > 0 || form.projects.length > 0) score += 20;
    if (parseCommaList(interestsText).length > 0) score += 10;
    if (parseCommaList(rolesText).length > 0 && parseCommaList(locationsText).length > 0) {
      score += 10;
    }
    return Math.min(100, score);
  }, [form, interestsText, rolesText, locationsText]);

  function applyExtractedProfile(extracted: UserProfileInput, parseWarnings: string[]) {
    setForm(extracted);
    setInterestsText(extracted.technicalInterests.join(", "));
    setRolesText(extracted.preferredRoles.join(", "));
    setLocationsText(extracted.preferredLocations.join(", "));
    setAchievementsText(extracted.achievements.join("\n"));
    setWarnings(parseWarnings);
    setPendingReview(true);
    setErrorMsg(null);
    setStatusMsg(
      "Resume parsed locally. Review and edit the extracted fields below, then click Save Profile."
    );
  }

  async function handleResumeUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    setWarnings([]);

    try {
      const data = new FormData();
      data.append("file", file);

      const res = await fetch("/api/profile/resume", {
        method: "POST",
        body: data,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to parse resume.");
      }

      applyExtractedProfile(json.extracted, json.warnings ?? []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to upload resume.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function handleLoadSample() {
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loadSample: true }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to load sample profile.");
      }
      const hydrated = json.profile as HydratedProfile;
      const next = toEditableState(hydrated);
      setForm(next);
      setInterestsText(next.technicalInterests.join(", "));
      setRolesText(next.preferredRoles.join(", "));
      setLocationsText(next.preferredLocations.join(", "));
      setAchievementsText(next.achievements.join("\n"));
      setPendingReview(false);
      setWarnings([]);
      setStatusMsg("Sample candidate profile loaded and matched against all founders.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error loading sample profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);

    const payload: UserProfileInput = {
      ...form,
      technicalInterests: parseCommaList(interestsText),
      preferredRoles: parseCommaList(rolesText),
      preferredLocations: parseCommaList(locationsText),
      achievements: achievementsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
    };

    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Could not save profile.");
      }
      const next = toEditableState(json.profile as HydratedProfile);
      setForm(next);
      setPendingReview(false);
      setStatusMsg(
        "Profile saved and deterministic match scores recomputed across all Indian startups."
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  }

  function addSkill() {
    const trimmed = newSkill.trim();
    if (!trimmed) return;
    if (form.skills.some((s) => s.name.toLowerCase() === trimmed.toLowerCase())) {
      setNewSkill("");
      return;
    }
    setForm((prev) => ({
      ...prev,
      skills: [...prev.skills, { name: trimmed, category: "Technical", proficiency: "Intermediate" }],
    }));
    setNewSkill("");
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Header & Completion Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            My Profile & Resume
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload a local PDF/DOCX resume or enter your background manually. Review extracted
            facts before saving.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={handleLoadSample} disabled={saving}>
            <Sparkles className="h-4 w-4" />
            Load Demo Profile
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? "Saving & Matching..." : "Save Profile"}
          </Button>
        </div>
      </div>

      {/* Completion Card & Resume Upload */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Local Resume Upload (PDF / DOCX)</CardTitle>
            <CardDescription>
              Parsed 100% locally on your machine (max 5 MB). Nothing is sent to external AI APIs.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-muted/30 px-6 py-7 text-center transition-colors hover:border-blue-400 hover:bg-blue-50/30 dark:hover:border-blue-700 dark:hover:bg-blue-950/20">
              <FileUp className="h-7 w-7 text-muted-foreground/70" />
              <span className="mt-2 text-sm font-medium text-foreground">
                {uploading ? "Parsing resume locally..." : "Click to upload PDF or DOCX resume"}
              </span>
              <span className="mt-1 text-xs text-muted-foreground">
                {form.resumeFileName
                  ? `Current file: ${form.resumeFileName}`
                  : "Supports .pdf and .docx up to 5 MB"}
              </span>
              <input
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleResumeUpload}
                disabled={uploading}
                className="sr-only"
              />
            </label>

            {errorMsg && (
              <div className="flex items-start gap-2.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-sm text-rose-800 dark:text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {statusMsg && (
              <div className="flex items-start justify-between gap-3 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-sm text-emerald-800 dark:text-emerald-200">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{statusMsg}</span>
                </div>
                {!pendingReview && (
                  <Link
                    href="/discover"
                    className="shrink-0 text-xs font-semibold text-emerald-900 dark:text-emerald-200 underline"
                  >
                    View Matches →
                  </Link>
                )}
              </div>
            )}

            {pendingReview && (
              <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200">
                <div className="font-semibold">
                  Review Required: Extraction is unconfirmed until you save
                </div>
                <p className="mt-1">
                  Verify your name, skills, dates, and project descriptions below, then click{" "}
                  <strong>Save Profile</strong>.
                </p>
                {warnings.length > 0 && (
                  <ul className="mt-2 list-disc pl-4 space-y-0.5">
                    {warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Profile Readiness</CardTitle>
            <CardDescription>Higher completeness yields better matching.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-sm font-medium">
                <span>Completion</span>
                <span>{completionScore}%</span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all dark:bg-blue-500"
                  style={{ width: `${completionScore}%` }}
                />
              </div>
            </div>
            <div className="space-y-1.5 text-xs text-muted-foreground">
              <div>• Skills added: {form.skills.length}</div>
              <div>• Education entries: {form.educations.length}</div>
              <div>• Work / Internship roles: {form.experiences.length}</div>
              <div>• Projects documented: {form.projects.length}</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Core Identity & Preferences */}
      <Card>
        <CardHeader>
          <CardTitle>Candidate Overview & Target Preferences</CardTitle>
          <CardDescription>
            Used for deterministic role/location matching and personalized email introductions.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="fullName">Full Name *</Label>
            <Input
              id="fullName"
              required
              placeholder="e.g. Aarav Mehta"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="headline">Headline</Label>
            <Input
              id="headline"
              placeholder="e.g. Full-Stack & AI Engineer"
              value={form.headline}
              onChange={(e) => setForm({ ...form, headline: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              type="tel"
              placeholder="+91 98765 43210"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="location">Current Location</Label>
            <Input
              id="location"
              placeholder="e.g. Bengaluru, India"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="summary">Professional Summary</Label>
            <Textarea
              id="summary"
              placeholder="Brief summary of what you build and what kind of startup teams you want to join..."
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="interests">Technical Interests (comma-separated)</Label>
            <Input
              id="interests"
              placeholder="AI & ML, Developer Tools, SaaS, Open Source"
              value={interestsText}
              onChange={(e) => setInterestsText(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="roles">Preferred Job Roles (comma-separated)</Label>
            <Input
              id="roles"
              placeholder="Founding Engineer, Full-Stack Engineer, AI Intern"
              value={rolesText}
              onChange={(e) => setRolesText(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prefLocations">Preferred Locations (comma-separated)</Label>
            <Input
              id="prefLocations"
              placeholder="Bengaluru, Remote, Mumbai, Chennai"
              value={locationsText}
              onChange={(e) => setLocationsText(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="achievements">Achievements (one per line)</Label>
            <Textarea
              id="achievements"
              placeholder="Hackathon finalist, open-source contributions, publications..."
              value={achievementsText}
              onChange={(e) => setAchievementsText(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Skills */}
      <Card>
        <CardHeader>
          <CardTitle>Skills</CardTitle>
          <CardDescription>Weighted at 35% in the founder matching engine.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Add skill (e.g. TypeScript, PyTorch, Kubernetes, Next.js)"
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSkill();
                }
              }}
            />
            <Button type="button" variant="outline" onClick={addSkill}>
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {form.skills.length === 0 ? (
              <span className="text-xs text-muted-foreground">No skills added yet.</span>
            ) : (
              form.skills.map((skill, idx) => (
                <Badge key={`${skill.name}-${idx}`} variant="info" className="gap-1.5 py-1 pr-1.5">
                  <span>{skill.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${skill.name}`}
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        skills: prev.skills.filter((_, i) => i !== idx),
                      }))
                    }
                    className="cursor-pointer rounded p-0.5 transition-colors hover:bg-blue-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-blue-900/70"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </Badge>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Experience & Internships */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Employment & Internship Experience</CardTitle>
            <CardDescription>Past roles and internships used for match grounding.</CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setForm((prev) => ({
                ...prev,
                experiences: [
                  ...prev.experiences,
                  {
                    type: "INTERNSHIP",
                    company: "",
                    role: "",
                    location: "",
                    startDate: "",
                    endDate: "",
                    description: "",
                  },
                ],
              }))
            }
          >
            <Plus className="h-3.5 w-3.5" />
            Add Experience
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {form.experiences.length === 0 ? (
            <p className="text-xs text-muted-foreground">No employment or internship entries added.</p>
          ) : (
            form.experiences.map((exp, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-border p-4 space-y-3 bg-muted/20"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <Select
                    value={exp.type}
                    onChange={(e) => {
                      const val = e.target.value as "EMPLOYMENT" | "INTERNSHIP";
                      setForm((prev) => ({
                        ...prev,
                        experiences: prev.experiences.map((item, i) =>
                          i === idx ? { ...item, type: val } : item
                        ),
                      }));
                    }}
                  >
                    <option value="INTERNSHIP">Internship</option>
                    <option value="EMPLOYMENT">Employment</option>
                  </Select>
                  <Input
                    placeholder="Role Title *"
                    required
                    value={exp.role}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        experiences: prev.experiences.map((item, i) =>
                          i === idx ? { ...item, role: e.target.value } : item
                        ),
                      }))
                    }
                  />
                  <Input
                    placeholder="Company *"
                    required
                    value={exp.company}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        experiences: prev.experiences.map((item, i) =>
                          i === idx ? { ...item, company: e.target.value } : item
                        ),
                      }))
                    }
                  />
                  <div className="flex gap-2">
                    <Input
                      placeholder="Duration (e.g. May–Aug 2025)"
                      value={exp.startDate}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          experiences: prev.experiences.map((item, i) =>
                            i === idx ? { ...item, startDate: e.target.value } : item
                          ),
                        }))
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove experience"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          experiences: prev.experiences.filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
                <Textarea
                  placeholder="Key engineering impact and technologies used..."
                  value={exp.description}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      experiences: prev.experiences.map((item, i) =>
                        i === idx ? { ...item, description: e.target.value } : item
                      ),
                    }))
                  }
                />
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Projects & Education */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Projects</CardTitle>
              <CardDescription>Referenced in email personalization.</CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  projects: [
                    ...prev.projects,
                    { title: "", description: "", technologies: [], url: "", highlights: "" },
                  ],
                }))
              }
            >
              <Plus className="h-3.5 w-3.5" />
              Add Project
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {form.projects.length === 0 ? (
              <p className="text-xs text-muted-foreground">No projects added yet.</p>
            ) : (
              form.projects.map((proj, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-border p-3.5 space-y-2.5 bg-muted/20"
                >
                  <div className="flex gap-2">
                    <Input
                      placeholder="Project Title *"
                      required
                      value={proj.title}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          projects: prev.projects.map((item, i) =>
                            i === idx ? { ...item, title: e.target.value } : item
                          ),
                        }))
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove project"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          projects: prev.projects.filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                  <Input
                    placeholder="Technologies (comma-separated)"
                    value={proj.technologies.join(", ")}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        projects: prev.projects.map((item, i) =>
                          i === idx
                            ? { ...item, technologies: parseCommaList(e.target.value) }
                            : item
                        ),
                      }))
                    }
                  />
                  <Textarea
                    placeholder="What you built and measurable outcome..."
                    value={proj.description}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        projects: prev.projects.map((item, i) =>
                          i === idx ? { ...item, description: e.target.value } : item
                        ),
                      }))
                    }
                  />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Education</CardTitle>
              <CardDescription>Academic institutions and degrees.</CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  educations: [
                    ...prev.educations,
                    {
                      institution: "",
                      degree: "",
                      fieldOfStudy: "",
                      startYear: "",
                      endYear: "",
                      gpa: "",
                      highlights: "",
                    },
                  ],
                }))
              }
            >
              <Plus className="h-3.5 w-3.5" />
              Add Education
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {form.educations.length === 0 ? (
              <p className="text-xs text-muted-foreground">No education entries added yet.</p>
            ) : (
              form.educations.map((edu, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-border p-3.5 space-y-2.5 bg-muted/20"
                >
                  <div className="flex gap-2">
                    <Input
                      placeholder="Institution *"
                      required
                      value={edu.institution}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          educations: prev.educations.map((item, i) =>
                            i === idx ? { ...item, institution: e.target.value } : item
                          ),
                        }))
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove education"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          educations: prev.educations.filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      placeholder="Degree *"
                      required
                      value={edu.degree}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          educations: prev.educations.map((item, i) =>
                            i === idx ? { ...item, degree: e.target.value } : item
                          ),
                        }))
                      }
                    />
                    <Input
                      placeholder="Field of Study"
                      value={edu.fieldOfStudy}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          educations: prev.educations.map((item, i) =>
                            i === idx ? { ...item, fieldOfStudy: e.target.value } : item
                          ),
                        }))
                      }
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      placeholder="Start Year"
                      value={edu.startYear}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          educations: prev.educations.map((item, i) =>
                            i === idx ? { ...item, startYear: e.target.value } : item
                          ),
                        }))
                      }
                    />
                    <Input
                      placeholder="End Year"
                      value={edu.endYear}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          educations: prev.educations.map((item, i) =>
                            i === idx ? { ...item, endYear: e.target.value } : item
                          ),
                        }))
                      }
                    />
                    <Input
                      placeholder="GPA / CGPA"
                      value={edu.gpa}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          educations: prev.educations.map((item, i) =>
                            i === idx ? { ...item, gpa: e.target.value } : item
                          ),
                        }))
                      }
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
