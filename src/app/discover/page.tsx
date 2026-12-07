import { listDiscoverMatches } from "@/lib/services/startup-service";
import { DiscoverClient } from "@/components/discover/discover-client";

export const dynamic = "force-dynamic";

export default async function DiscoverPage() {
  const data = await listDiscoverMatches({});
  return (
    <DiscoverClient
      initialMatches={data.matches}
      hasProfile={data.hasProfile}
      profileName={data.profileName}
    />
  );
}
