import { listStartupsWithFounders } from "@/lib/services/startup-service";
import { StartupsClient } from "@/components/startups/startups-client";

export const dynamic = "force-dynamic";

export default async function StartupsPage() {
  const startups = await listStartupsWithFounders();
  return <StartupsClient initialStartups={startups} />;
}
