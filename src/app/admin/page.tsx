import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AdminDashboardClient from "@/components/AdminDashboardClient";
import { getAuthenticatedSession } from "@/lib/auth";
import { getStorageMode, getWeddingSettings, listGuests } from "@/lib/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard CMS • Undangan Wanti & Ahmad",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const session = await getAuthenticatedSession();
  if (!session) {
    redirect("/login");
  }

  const [guests, settings] = await Promise.all([listGuests(), getWeddingSettings()]);
  const { customAdminPassword: _ignored, ...safeSettings } = settings;

  return (
    <AdminDashboardClient
      username={session.username}
      initialGuests={guests}
      initialSettings={safeSettings}
      initialStorageMode={getStorageMode()}
    />
  );
}
