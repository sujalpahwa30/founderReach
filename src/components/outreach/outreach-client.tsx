"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Mail,
  Plus,
  Search,
  ShieldCheck,
} from "lucide-react";
import type { OutreachStatusValue } from "@/lib/validation";
import { OUTREACH_STATUS_VALUES, statusLabel } from "@/lib/status";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
import { formatDateShort } from "@/lib/utils";

const ALL_STATUSES: OutreachStatusValue[] = [...OUTREACH_STATUS_VALUES];

function outreachStatusBadgeVariant(
  status: OutreachStatusValue
): "success" | "info" | "warning" | "secondary" | "outline" {
  if (status === "TEST_SENT") return "success";
  if (status === "PREVIEW_RECORDED") return "info";
  if (status === "CONTACTED_MANUALLY" || status === "REPLIED" || status === "INTERESTED") {
    return "success";
  }
  if (status === "NOT_INTERESTED" || status === "ARCHIVED") return "secondary";
  if (status === "PLANNED_OUTREACH") return "warning";
  return "outline";
}

export interface OutreachItem {
  id: string;
  status: OutreachStatusValue;
  notes: string;
  followUpDate: string | null;
  lastTestSentAt: string | null;
  lastTestRecipientMasked: string | null;
  lastDeliveryMode: "NONE" | "SIMULATED_PREVIEW" | "RESEND_TEST";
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
    industry: string;
    headquarters: string;
  };
  emailDraft: {
    id: string;
    subject: string;
    status: string;
  } | null;
  activities: Array<{
    id: string;
    type: string;
    summary: string;
    createdAt: string;
  }>;
}

export interface FounderOption {
  id: string;
  name: string;
  startupName: string;
}

export function OutreachClient({
  initialRecords,
  founders,
  hasProfile,
}: {
  initialRecords: OutreachItem[];
  founders: FounderOption[];
  hasProfile: boolean;
}) {
  const [records, setRecords] = useState<OutreachItem[]>(initialRecords);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [addFounderId, setAddFounderId] = useState(founders[0]?.id ?? "");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.founder.name} ${r.founder.designation} ${r.startup.name} ${r.notes} ${r.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, statusFilter, query]);

  async function reloadRecords() {
    const res = await fetch("/api/outreach");
    const json = await res.json();
    if (res.ok && json.records) {
      setRecords(json.records);
    }
  }

  async function handleUpdate(
    founderId: string,
    patch: {
      status?: OutreachStatusValue;
      notes?: string;
      followUpDate?: string | null;
    }
  ) {
    setSavingId(founderId);
    setToast(null);
    setErrorToast(null);
    try {
      const res = await fetch("/api/outreach", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ founderId, ...patch }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Could not update outreach record.");
      }
      await reloadRecords();
      setToast("Outreach record updated.");
    } catch (err) {
      setErrorToast(
        err instanceof Error ? err.message : "Could not update outreach record."
      );
    } finally {
      setSavingId(null);
    }
  }

  async function handleAddFounder() {
    if (!addFounderId) return;
    await handleUpdate(addFounderId, { status: "PLANNED_OUTREACH" });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Outreach Tracker
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track statuses, notes, follow-up dates, and activity history. Test sends are clearly
            separated from manual founder outreach.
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

      {/* Quick Add & Filter Bar */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground/70" />
              <Input
                placeholder="Search tracked founders, startups, or notes..."
                className="pl-9"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">All Statuses</option>
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {statusLabel(st)}
                </option>
              ))}
            </Select>
            <div className="flex gap-2">
              <Select
                value={addFounderId}
                onChange={(e) => setAddFounderId(e.target.value)}
                disabled={!hasProfile}
              >
                {founders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.startupName})
                  </option>
                ))}
              </Select>
              <Button
                type="button"
                variant="outline"
                onClick={handleAddFounder}
                disabled={!hasProfile || !addFounderId}
                title="Add founder to tracker"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {toast && (
            <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{toast}</span>
            </div>
          )}

          {errorToast && (
            <div className="flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>{errorToast}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-sm font-medium text-foreground/80">No outreach threads yet.</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Generate an email draft in Email Campaigns or add a founder above to start tracking.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((rec) => (
            <OutreachRowCard
              key={rec.id}
              record={rec}
              saving={savingId === rec.founder.id}
              onUpdate={(patch) => handleUpdate(rec.founder.id, patch)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function OutreachRowCard({
  record,
  saving,
  onUpdate,
}: {
  record: OutreachItem;
  saving: boolean;
  onUpdate: (patch: {
    status?: OutreachStatusValue;
    notes?: string;
    followUpDate?: string | null;
  }) => Promise<void>;
}) {
  const [notes, setNotes] = useState(record.notes);
  const [followUp, setFollowUp] = useState(
    record.followUpDate ? record.followUpDate.slice(0, 10) : ""
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-base">
                <Link href={`/founders/${record.founder.id}`} className="hover:text-blue-600 dark:text-blue-400">
                  {record.founder.name}
                </Link>
              </CardTitle>
              <span className="text-xs text-muted-foreground">
                {record.founder.designation} ·{" "}
                <Link
                  href={`/startups/${record.startup.slug}`}
                  className="font-medium text-foreground/80 hover:underline"
                >
                  {record.startup.name}
                </Link>
              </span>
              <Badge variant={outreachStatusBadgeVariant(record.status)}>
                {statusLabel(record.status)}
              </Badge>
              {record.lastDeliveryMode !== "NONE" && (
                <Badge
                  variant={record.lastDeliveryMode === "RESEND_TEST" ? "success" : "info"}
                  className="gap-1"
                >
                  <ShieldCheck className="h-3 w-3" />
                  {record.lastDeliveryMode === "RESEND_TEST"
                    ? "Real Resend Test (Self Only)"
                    : "Simulated Preview (No Email Sent)"}
                </Badge>
              )}
            </div>
            <CardDescription className="mt-1">
              {record.emailDraft
                ? `Latest draft: "${record.emailDraft.subject}"`
                : "No email draft linked yet."}
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label={`Status for ${record.founder.name}`}
              value={record.status}
              disabled={saving}
              onChange={(e) =>
                onUpdate({ status: e.target.value as OutreachStatusValue })
              }
              className="w-48"
            >
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {statusLabel(st)}
                </option>
              ))}
            </Select>
            <Link
              href={`/campaigns?founderId=${record.founder.id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-foreground/80 hover:bg-muted/40"
            >
              <Mail className="h-3.5 w-3.5" />
              Email
            </Link>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="space-y-2 lg:col-span-2">
            <Textarea
              placeholder="Add personal research notes, manual outreach links, or reply context..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground/70" />
                <Input
                  type="date"
                  value={followUp}
                  onChange={(e) => setFollowUp(e.target.value)}
                  className="w-40 h-8 text-xs"
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={saving}
                onClick={() =>
                  onUpdate({
                    notes,
                    followUpDate: followUp ? followUp : null,
                  })
                }
              >
                {saving ? "Saving..." : "Save Notes & Follow-Up"}
              </Button>
            </div>
          </div>

          <div className="rounded-lg border border-border/60 bg-muted/40 p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground/80">
              <Clock className="h-3.5 w-3.5 text-muted-foreground/70" />
              <span>Activity History</span>
            </div>
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {record.activities.map((act) => (
                <div key={act.id} className="text-[11px] text-muted-foreground">
                  <div className="font-medium text-foreground">{act.summary}</div>
                  <div className="text-muted-foreground/70">{formatDateShort(act.createdAt)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
