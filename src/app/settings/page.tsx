import { headers } from "next/headers";
import { SettingsView } from "@/components/settings-view";
import { PinGate } from "@/components/pin-gate";
import { getSettings, toPublic } from "@/lib/settings";
import { isSettingsAuthorized } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await getSettings();

  if (!settings.settingsPinHash) {
    return <PinGate mode="setup" />;
  }

  const authorized = await isSettingsAuthorized();
  if (!authorized) {
    return <PinGate mode="unlock" />;
  }

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const baseUrl = `${proto}://${host}`;

  return <SettingsView initial={toPublic(settings)} baseUrl={baseUrl} />;
}
