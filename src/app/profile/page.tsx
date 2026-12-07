import { getActiveProfile } from "@/lib/services/profile-service";
import { ProfileEditor } from "@/components/profile/profile-editor";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const profile = await getActiveProfile();
  return <ProfileEditor initialProfile={profile} />;
}
