import { listOutreachRecords } from "@/lib/services/outreach-service";
import { listFounderOptions } from "@/lib/services/startup-service";
import { OutreachClient } from "@/components/outreach/outreach-client";

export const dynamic = "force-dynamic";

export default async function OutreachPage() {
  const [records, options] = await Promise.all([
    listOutreachRecords(),
    listFounderOptions({ sortBy: "startup_asc" }),
  ]);

  const founders = options.founders.map((f) => ({
    id: f.id,
    name: f.name,
    startupName: f.startupName,
  }));

  return (
    <OutreachClient
      initialRecords={records}
      founders={founders}
      hasProfile={options.hasProfile}
    />
  );
}
