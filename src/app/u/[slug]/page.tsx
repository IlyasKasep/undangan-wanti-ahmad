import type { Metadata } from "next";
import WeddingInvitationClient from "@/components/WeddingInvitationClient";
import { getGuestBySlug, getWeddingSettings, recordGuestOpen } from "@/lib/store";

export const dynamic = "force-dynamic";

function humanizeSlug(slug: string): string {
  return decodeURIComponent(slug)
    .replace(/-/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [guest, settings] = await Promise.all([
    getGuestBySlug(slug),
    getWeddingSettings(),
  ]);
  const guestName = guest?.name || humanizeSlug(slug);
  const title = `Undangan Pernikahan ${settings.coupleShort} • Yth. ${guestName}`;

  return {
    title,
    openGraph: {
      title,
      description: `Kepada Yth. ${guestName} — Undangan Pernikahan ${settings.brideFull} & ${settings.groomFull} (${settings.dateDisplay}).`,
      images: ["/images/preview.png"],
    },
  };
}

export default async function PersonalizedGuestPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [openedGuest, settings] = await Promise.all([
    recordGuestOpen(slug),
    getWeddingSettings(),
  ]);

  const guestName = openedGuest?.name || humanizeSlug(slug);
  return <WeddingInvitationClient settings={settings} guestName={guestName} />;
}
