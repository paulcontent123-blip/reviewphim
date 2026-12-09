import { SettingsForm } from "@/components/admin/SettingsForm";
import { adminSettings, requireAdmin } from "@/lib/data/admin";

export default async function AdminSettingsPage() {
  await requireAdmin("/admin/cai-dat");
  return (
    <>
      <h1 className="mb-4 font-display text-2xl font-bold">Cài đặt</h1>
      <SettingsForm initial={await adminSettings()} />
    </>
  );
}
