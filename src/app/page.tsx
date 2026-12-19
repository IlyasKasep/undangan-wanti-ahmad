import type { Metadata } from "next";
import WeddingInvitationClient from "@/components/WeddingInvitationClient";
import { getWeddingSettings } from "@/lib/store";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ to?: string | string[]; kepada?: string | string[] }>;

function extractGuest(params: { to?: string | string[]; kepada?: string | string[] }) {
  const raw = params.to ?? params.kepada ?? "";
  const val = Array.isArray(raw) ? raw[0] : raw;
  return (val || "").trim();
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const sp = await searchParams;
  const guest = extractGuest(sp);
  const settings = await getWeddingSettings();

  const title = guest
    ? `Undangan Pernikahan ${settings.coupleShort} • Yth. ${guest}`
    : `Undangan Pernikahan ${settings.coupleShort} • ${settings.dateDisplay}`;

  return {
    title,
    openGraph: {
      title,
      description: `Tanpa mengurangi rasa hormat, kami mengundang ${guest || "Bapak/Ibu/Saudara/i"} hadir pada pernikahan ${settings.brideFull} & ${settings.groomFull} (${settings.dateDisplay}).`,
      images: ["/images/preview.png"],
    },
  };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const guestName = extractGuest(sp);
  const settings = await getWeddingSettings();

  return <WeddingInvitationClient settings={settings} guestName={guestName} />;
}
