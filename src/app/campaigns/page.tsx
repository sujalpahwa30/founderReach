import { getPublicRuntimeDiagnostics } from "@/lib/env";
import { listEmailDrafts } from "@/lib/services/email-service";
import { listFounderOptions } from "@/lib/services/startup-service";
import { CampaignsClient } from "@/components/campaigns/campaigns-client";

export const dynamic = "force-dynamic";

export default async function CampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ founderId?: string }>;
}) {
  const [{ founderId }, options, drafts] = await Promise.all([
    searchParams,
    listFounderOptions({ sortBy: "score_desc" }),
    listEmailDrafts(),
  ]);

  const diagnostics = getPublicRuntimeDiagnostics();

  return (
    <CampaignsClient
      founders={options.founders}
      initialDrafts={drafts}
      initialFounderId={founderId}
      hasProfile={options.hasProfile}
      testRecipientMasked={diagnostics.testRecipientMasked}
      testRecipientConfigured={diagnostics.testRecipientConfigured}
      emailMode={diagnostics.emailMode}
    />
  );
}
