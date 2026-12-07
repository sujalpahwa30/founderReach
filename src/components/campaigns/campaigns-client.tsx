"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { EmailToneValue } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { formatDateShort } from "@/lib/utils";
import {
  statusLabel,
  type EmailDraftStatusValue,
} from "@/lib/status";

function draftStatusBadgeVariant(
  status: EmailDraftStatusValue
): "success" | "info" | "outline" {
  if (status === "TEST_SENT") return "success";
  if (status === "PREVIEW_RECORDED") return "info";
  if (status === "READY_FOR_REVIEW") return "outline";
  return "outline";
}

export interface CampaignFounderOption {
  id: string;
  name: string;
  designation: string;
  startupName: string;
  industry: string;
  overallScore: number;
}

export interface CampaignDraftItem {
  id: string;
  subject: string;
  body: string;
  tone: EmailToneValue;
  providerUsed: string;
  modelUsed: string | null;
  status: EmailDraftStatusValue;
  evidenceUsed: string[];
  updatedAt: string;
  founder: {
    id: string;
    name: string;
    designation: string;
  };
  startup: {
    id: string;
    slug: string;
    name: string;
  };
}

export function CampaignsClient({
  founders,
  initialDrafts,
  initialFounderId,
  hasProfile,
  testRecipientMasked,
  testRecipientConfigured,
  emailMode,
}: {
  founders: CampaignFounderOption[];
  initialDrafts: CampaignDraftItem[];
  initialFounderId?: string;
  hasProfile: boolean;
  testRecipientMasked: string | null;
  testRecipientConfigured: boolean;
  emailMode: "RESEND_TEST" | "SIMULATED_PREVIEW";
}) {
  const [selectedFounderId, setSelectedFounderId] = useState(
    initialFounderId && founders.some((f) => f.id === initialFounderId)
      ? initialFounderId
      : founders[0]?.id ?? ""
  );
  const [tone, setTone] = useState<EmailToneValue>("DIRECT");
  const [customAngle, setCustomAngle] = useState("");
  const [draftId, setDraftId] = useState<string | undefined>(undefined);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [providerUsed, setProviderUsed] = useState("template");
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  const [evidenceUsed, setEvidenceUsed] = useState<string[]>([]);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<EmailDraftStatusValue>("DRAFT");
  const [drafts, setDrafts] = useState<CampaignDraftItem[]>(initialDrafts);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [deliveryNotice, setDeliveryNotice] = useState<{
    mode: "RESEND_TEST" | "SIMULATED_PREVIEW";
    status: "PREVIEW_RECORDED" | "TEST_SENT";
    notice: string;
    recipientMasked: string;
  } | null>(null);

  const selectedFounder = useMemo(
    () => founders.find((f) => f.id === selectedFounderId),
    [founders, selectedFounderId]
  );

  async function refreshDrafts() {
    const res = await fetch("/api/emails/drafts");
    const json = await res.json();
    if (res.ok && json.drafts) {
      setDrafts(json.drafts);
    }
  }

  async function handleGenerate() {
    if (!selectedFounderId) return;
    setGenerating(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setFallbackReason(null);
    setDeliveryNotice(null);

    try {
      const res = await fetch("/api/emails/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          founderId: selectedFounderId,
          tone,
          customAngle,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to generate email.");
      }

      const gen = json.generated;
      setDraftId(undefined);
      setSubject(gen.subject);
      setBody(gen.body);
      setProviderUsed(gen.providerUsed);
      setModelUsed(gen.modelUsed);
      setEvidenceUsed(gen.evidenceUsed ?? []);
      setFallbackReason(gen.fallbackReason ?? null);
      setDraftStatus("DRAFT");
      setSuccessMsg("Personalized draft generated from verified profile and startup facts.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to generate email.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleSave(targetStatus: "DRAFT" | "READY_FOR_REVIEW") {
    if (!selectedFounderId || !subject.trim() || !body.trim()) {
      setErrorMsg("Generate or enter a subject and email body before saving.");
      return null;
    }

    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/emails/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: draftId,
          founderId: selectedFounderId,
          subject,
          body,
          tone,
          status: targetStatus,
          providerUsed,
          modelUsed,
          evidenceUsed,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Could not save draft.");
      }

      setDraftId(json.draft.id);
      setDraftStatus(json.draft.status);
      setSuccessMsg(
        targetStatus === "READY_FOR_REVIEW"
          ? "Draft marked Ready for Review and synced to Outreach Tracker."
          : "Draft saved and synced to Outreach Tracker."
      );
      await refreshDrafts();
      return json.draft.id as string;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save draft.");
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function handleSendTest() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setDeliveryNotice(null);

    if (!testRecipientConfigured) {
      setErrorMsg(
        "No test recipient configured. Set TEST_RECIPIENT_EMAIL in your server-side .env file."
      );
      return;
    }

    if (!subject.trim() || !body.trim()) {
      setErrorMsg("Generate or enter a subject and email body before requesting test delivery.");
      return;
    }

    // Persist the current editor content first so test delivery always uses the
    // latest subject/body the user sees, not a stale previously-saved draft.
    const savedId = await handleSave("READY_FOR_REVIEW");
    if (!savedId) return;
    const activeDraftId = savedId;
    setSuccessMsg(null);

    setSending(true);
    try {
      // Only the draft ID is sent. The backend reads TEST_RECIPIENT_EMAIL from
      // its own environment and enforces the allowlist there.
      const res = await fetch("/api/emails/send-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draftId: activeDraftId }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Test email rejected.");
      }

      const result = json.result as {
        deliveryMode: "RESEND_TEST" | "SIMULATED_PREVIEW";
        status: "PREVIEW_RECORDED" | "TEST_SENT";
        recipientMasked: string;
        notice: string;
      };

      setDraftStatus(result.status);
      setDeliveryNotice({
        mode: result.deliveryMode,
        status: result.status,
        notice: result.notice,
        recipientMasked: result.recipientMasked,
      });
      await refreshDrafts();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Test delivery failed.");
    } finally {
      setSending(false);
    }
  }

  async function handleCopy() {
    if (!subject && !body) return;
    await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function loadDraftIntoEditor(d: CampaignDraftItem) {
    setDraftId(d.id);
    setSelectedFounderId(d.founder.id);
    setSubject(d.subject);
    setBody(d.body);
    setTone(d.tone);
    setProviderUsed(d.providerUsed);
    setModelUsed(d.modelUsed);
    setEvidenceUsed(d.evidenceUsed);
    setDraftStatus(d.status);
    setErrorMsg(null);
    setSuccessMsg(`Loaded saved draft for ${d.founder.name}.`);
    setDeliveryNotice(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Email Campaigns & Studio
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Generate grounded, concise founder emails, edit them manually, and verify via
            test-only delivery.
          </p>
        </div>
        {!hasProfile && (
          <Link
            href="/profile"
            className="inline-flex h-9 items-center rounded-lg bg-blue-600 px-3.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 dark:bg-blue-500 dark:text-primary-foreground dark:hover:bg-blue-400"
          >
            Create Profile First
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Generator & Editor */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>1. Select Founder & Personalize</CardTitle>
              <CardDescription>
                Uses only verified profile facts, startup documentation, and computed overlap.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="founderSelect">Founder & Startup</Label>
                  <Select
                    id="founderSelect"
                    value={selectedFounderId}
                    onChange={(e) => {
                      setSelectedFounderId(e.target.value);
                      // Detach from any previously saved draft so saving writes a
                      // fresh draft for the newly selected founder. The editor is
                      // now an unsaved draft for this founder, so any previous
                      // preview/send badge or notice would be misleading.
                      setDraftId(undefined);
                      setDraftStatus("DRAFT");
                      setDeliveryNotice(null);
                      setSuccessMsg(null);
                    }}
                  >
                    {founders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.startupName})
                        {hasProfile ? ` — ${f.overallScore.toFixed(0)}%` : ""}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="toneSelect">Tone</Label>
                  <Select
                    id="toneSelect"
                    value={tone}
                    onChange={(e) => setTone(e.target.value as EmailToneValue)}
                  >
                    <option value="DIRECT">Direct & Grounded</option>
                    <option value="WARM">Warm & Conversational</option>
                    <option value="CONCISE">Ultra-Concise</option>
                    <option value="TECHNICAL">Technical Builder</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="customAngle">Optional Verified Note / Angle</Label>
                <Input
                  id="customAngle"
                  placeholder="e.g. Happy to share a 2-minute walkthrough of my evaluation repo."
                  value={customAngle}
                  onChange={(e) => setCustomAngle(e.target.value)}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="primary"
                  onClick={handleGenerate}
                  disabled={generating || !hasProfile}
                >
                  {subject ? (
                    <RefreshCw className={`h-4 w-4 ${generating ? "animate-spin" : ""}`} />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  {generating
                    ? "Generating..."
                    : subject
                      ? "Regenerate Draft"
                      : "Generate Personalized Email"}
                </Button>

                {selectedFounder && (
                  <Link
                    href={`/founders/${selectedFounder.id}`}
                    className="text-xs font-medium text-muted-foreground hover:text-foreground underline ml-2"
                  >
                    Inspect {selectedFounder.name}&apos;s profile
                  </Link>
                )}
              </div>

              {fallbackReason && (
                <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200">
                  <strong>Graceful AI Fallback:</strong> {fallbackReason}
                </div>
              )}

              {errorMsg && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-sm text-rose-800 dark:text-rose-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-sm text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Review & Edit Card */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>2. Review & Edit Email</CardTitle>
                <CardDescription>
                  Provider: <span className="font-medium text-foreground/80">{providerUsed}</span>
                  {modelUsed ? ` (${modelUsed})` : ""}
                </CardDescription>
              </div>
              <Badge variant={draftStatusBadgeVariant(draftStatus)}>
                {statusLabel(draftStatus)}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="emailSubject">Subject Line</Label>
                <Input
                  id="emailSubject"
                  placeholder="Subject line will appear here..."
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emailBody">Email Body</Label>
                <Textarea
                  id="emailBody"
                  className="min-h-[220px] leading-relaxed"
                  placeholder="Generated email body..."
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                />
              </div>

              {evidenceUsed.length > 0 && (
                <div className="rounded-lg border border-border bg-muted/40 p-3">
                  <div className="text-xs font-semibold text-foreground/80">
                    Verified Evidence Used (No Fabricated Claims)
                  </div>
                  <ul className="mt-1.5 space-y-0.5 text-xs text-muted-foreground list-disc pl-4">
                    {evidenceUsed.map((ev) => (
                      <li key={ev}>{ev}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  type="button"
                  variant="default"
                  onClick={() => handleSave("DRAFT")}
                  disabled={saving}
                >
                  <Save className="h-4 w-4" />
                  Save Draft
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleSave("READY_FOR_REVIEW")}
                  disabled={saving}
                >
                  Mark Ready for Review
                </Button>
                <Button type="button" variant="outline" onClick={handleCopy}>
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Copied" : "Copy Email"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right: Test-Only Delivery & Saved Drafts */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
                Test-Only Email Delivery
              </CardTitle>
              <CardDescription>
                Strictly restricted to your configured personal test address.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs space-y-1.5">
                <div>
                  <strong>Delivery Mode:</strong>{" "}
                  {emailMode === "RESEND_TEST"
                    ? "Real Test Delivery via Resend"
                    : "Simulated Preview (Resend not configured)"}
                </div>
                <div>
                  <strong>Configured test recipient:</strong>{" "}
                  <span className="font-mono">
                    {testRecipientConfigured
                      ? testRecipientMasked
                      : "No test recipient configured"}
                  </span>
                </div>
                {!testRecipientConfigured && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">
                    No test recipient configured. Set TEST_RECIPIENT_EMAIL in your server-side
                    .env file.
                  </p>
                )}
                <p className="text-[11px] text-muted-foreground">
                  The full address is never sent to the browser. Only the server-side allowlist
                  can receive a test delivery.
                </p>
              </div>

              {!testRecipientConfigured && (
                <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200">
                  <strong>Test delivery disabled.</strong> Add TEST_RECIPIENT_EMAIL to your
                  server-side .env file and restart the app.
                </div>
              )}

              <Button
                type="button"
                variant="primary"
                className="w-full"
                onClick={handleSendTest}
                disabled={
                  sending ||
                  !subject.trim() ||
                  !body.trim() ||
                  !testRecipientConfigured
                }
              >
                <Send className="h-4 w-4" />
                {sending
                  ? "Processing..."
                  : !testRecipientConfigured
                    ? "Configure Test Recipient First"
                    : emailMode === "RESEND_TEST"
                      ? "Send Test Email to My Address"
                      : "Record Simulated Preview"}
              </Button>

              {deliveryNotice && (
                <div
                  className={
                    deliveryNotice.status === "TEST_SENT"
                      ? "rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-800 dark:text-emerald-200 space-y-1"
                      : "rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50 dark:bg-blue-950/40 p-3 text-xs text-blue-800 dark:text-blue-200 space-y-1"
                  }
                >
                  <div className="font-semibold">
                    {deliveryNotice.status === "TEST_SENT"
                      ? "TEST EMAIL SENT"
                      : "PREVIEW RECORDED"}
                  </div>
                  <p>
                    {deliveryNotice.status === "TEST_SENT"
                      ? "Your test email was successfully submitted to your configured test recipient through Resend. This confirms provider acceptance, not guaranteed inbox delivery."
                      : "This was a simulated email preview. No external email was transmitted, and you will not receive an email."}
                  </p>
                  <div className="text-[11px] opacity-80 space-y-0.5">
                    <div>
                      Recipient: <span className="font-mono">{deliveryNotice.recipientMasked}</span>{" "}
                      · Mode:{" "}
                      {deliveryNotice.mode === "RESEND_TEST"
                        ? "Resend test"
                        : "Simulated preview"}
                    </div>
                    <p>{deliveryNotice.notice}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Saved Drafts ({drafts.length})</CardTitle>
              <CardDescription>Click a draft to load into the editor.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {drafts.length === 0 ? (
                <p className="text-xs text-muted-foreground">No drafts saved yet.</p>
              ) : (
                drafts.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => loadDraftIntoEditor(d)}
                    className="w-full text-left rounded-lg border border-border p-3 hover:bg-muted/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground truncate">
                        {d.founder.name} · {d.startup.name}
                      </span>
                      <Badge variant={draftStatusBadgeVariant(d.status)}>
                        {statusLabel(d.status)}
                      </Badge>
                    </div>
                    <div className="mt-1 text-xs text-foreground/80 truncate">{d.subject}</div>
                    <div className="mt-1 text-[11px] text-muted-foreground/70">
                      Updated {formatDateShort(d.updatedAt)}
                    </div>
                  </button>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
