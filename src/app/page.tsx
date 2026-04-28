import { InboxView } from "@/components/inbox-view";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = await getSettings();
  return <InboxView initialAutoRefresh={settings.autoRefreshSeconds} />;
}
