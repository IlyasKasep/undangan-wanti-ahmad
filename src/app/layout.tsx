import type { Metadata, Viewport } from "next";
import "./globals.css";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://wanti-ahmad.muhammadilyassatriafauzan.web.id";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#2A211D",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Undangan Pernikahan Wanti & Ahmad • Kamis, 21 Januari 2027",
  description:
    "Undangan Pernikahan Digital Wanti Sriwianti, S.Sos. & Ahmad Sidik Permana, S.Pd.SD — Kamis, 21 Januari 2027 di Desa Tenjolaya, Kec. Pasirjambu, Kab. Bandung.",
  openGraph: {
    title: "Undangan Pernikahan Wanti & Ahmad • 21 Januari 2027",
    description:
      "Tanpa mengurangi rasa hormat, kami mengundang Bapak/Ibu/Saudara/i hadir di acara pernikahan Wanti Sriwianti, S.Sos. & Ahmad Sidik Permana, S.Pd.SD.",
    type: "website",
    locale: "id_ID",
    images: [
      {
        url: "/images/preview.png",
        width: 1280,
        height: 800,
        alt: "Undangan Pernikahan Wanti & Ahmad",
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400&family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,400;1,600&family=Great+Vibes&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
