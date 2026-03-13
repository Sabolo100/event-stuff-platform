import { loadEmailIntakeConfig } from "@/lib/email-intake-config";
import { SettingsEditor } from "@/components/settings/SettingsEditor";

export default async function SettingsPage() {
  const config = await loadEmailIntakeConfig();
  return <SettingsEditor initialConfig={config} />;
}
