export interface WeddingSettings {
  coupleShort: string;
  monogram: string;
  brideFull: string;
  brideParents: string;
  brideOrigin: string;
  familyBrideBox: string;
  groomFull: string;
  groomParents: string;
  groomOrigin: string;
  familyGroomBox: string;
  dateDisplay: string;
  dateShort: string;
  eventDateISO: string;
  calendarStartUTC: string;
  calendarEndUTC: string;
  akadTitle: string;
  akadTime: string;
  akadDesc: string;
  resepsiTitle: string;
  resepsiTime: string;
  resepsiDesc: string;
  venueTitle: string;
  addressPlain: string;
  coords: string;
  mapsUrl: string;
  story1Tag: string;
  story1Title: string;
  story1Text: string;
  story2Tag: string;
  story2Title: string;
  story2Text: string;
  story3Tag: string;
  story3Title: string;
  story3Text: string;
  waTemplate: string;
  customAdminPassword?: string;
}

export interface GuestRecord {
  id: string;
  slug: string;
  name: string;
  phone: string;
  sent: boolean;
  sentAt: string | null;
  openedCount: number;
  lastOpenedAt: string | null;
  createdAt: string;
}

export const PRESET_WA_FORMAL = `Assalamu’alaikum Warahmatullahi Wabarakatuh

Bismillahirrahmanirrahim.
Kepada Yth. Bapak/Ibu/Saudara/i:
*[NAMA]*

Tanpa mengurangi rasa hormat, perkenankan kami mengundang Bapak/Ibu/Saudara/i untuk hadir serta memberikan doa restu pada acara pernikahan kami:

*Wanti Sriwianti, S.Sos.*
&
*Ahmad Sidik Permana, S.Pd.SD*

InsyaAllah akan diselenggarakan pada:
🗓️ Kamis, 21 Januari 2027
📍 Kp. Nenggeng RT 01 RW 05, Desa Tenjolaya, Kec. Pasirjambu, Kab. Bandung

Informasi lengkap undangan dan titik lokasi acara dapat diakses melalui tautan berikut:
[LINK]

Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir. Terima kasih.

Wassalamu’alaikum Warahmatullahi Wabarakatuh
Kami yang berbahagia,
*Wanti & Ahmad*`;

export const PRESET_WA_CASUAL = `Assalamu’alaikum *[NAMA]* 🙏✨

Dengan penuh rasa syukur, kami mengundangmu untuk hadir di acara pernikahan kami:

*Wanti Sriwianti, S.Sos. & Ahmad Sidik Permana, S.Pd.SD*
🗓️ Kamis, 21 Januari 2027
📍 Desa Tenjolaya, Kec. Pasirjambu, Kab. Bandung

Detail acara & peta lokasi lengkapnya bisa dibuka di undangan digital berikut ya:
[LINK]

Kehadiran dan doa terbaikmu sangat berarti bagi kami. Sampai jumpa di hari bahagia kami! 🤍
*Wanti & Ahmad*`;

export const DEFAULT_WEDDING_SETTINGS: WeddingSettings = {
  coupleShort: "Wanti & Ahmad",
  monogram: "W & A",
  brideFull: "Wanti Sriwianti, S.Sos.",
  brideParents: "Putri dari Bapak Adjum Supriatna & Ibu Dedeh Kurniasih",
  brideOrigin: "Pasirjambu, Kab. Bandung",
  familyBrideBox: "Kel. Bapak Adjum Supriatna & Ibu Dedeh Kurniasih",
  groomFull: "Ahmad Sidik Permana, S.Pd.SD",
  groomParents: "Putra dari Bapak Maman Komara (Alm.) & Ibu Aan Karwati (Euis) (Alm.)",
  groomOrigin: "Kabupaten Bandung",
  familyGroomBox: "Kel. Bapak Maman Komara (Alm.) & Ibu Aan Karwati (Euis) (Alm.)",
  dateDisplay: "Kamis, 21 Januari 2027",
  dateShort: "21 · 01 · 2027",
  eventDateISO: "2027-01-21T08:00:00+07:00",
  calendarStartUTC: "20270121T010000Z",
  calendarEndUTC: "20270121T080000Z",
  akadTitle: "Akad Nikah",
  akadTime: "Kamis, 21 Januari 2027 • 08.00 – 10.00 WIB",
  akadDesc: "Prosesi ijab qabul penuh khidmat bersama keluarga & kerabat.",
  resepsiTitle: "Resepsi Pernikahan",
  resepsiTime: "Kamis, 21 Januari 2027 • 10.00 WIB – Selesai",
  resepsiDesc: "Silaturahmi dan ramah tamah bersama para tamu undangan.",
  venueTitle: "Lokasi Kediaman Acara",
  addressPlain: "Kp. Nenggeng RT 01 RW 05, Desa Tenjolaya, Kecamatan Pasirjambu, Kabupaten Bandung",
  coords: "-7.101233, 107.472192",
  mapsUrl: "https://maps.app.goo.gl/Nbr6sefd3Z993QjA7",
  story1Tag: "Awal Pertemuan",
  story1Title: "Perkenalan & Doa",
  story1Text:
    "Berawal dari perkenalan yang penuh kesederhanaan, saling mengenal visi hidup dan memohon petunjuk terbaik dari Allah SWT.",
  story2Tag: "Komitmen Keluarga",
  story2Title: "Khithbah / Lamaran",
  story2Text:
    "Kedua keluarga bersilaturahmi mempererat ukhuwah dan memantapkan niat menuju jenjang pernikahan.",
  story3Tag: "21 Januari 2027",
  story3Title: "Akad & Walimatul ’Ursy",
  story3Text:
    "InsyaAllah ikrar suci pernikahan dilangsungkan di Desa Tenjolaya, Pasirjambu, Kabupaten Bandung.",
  waTemplate: PRESET_WA_FORMAL,
};

export function slugifyGuestName(value: string): string {
  const base = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " dan ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
  return base || "tamu-kehormatan";
}

export function normalizePhone(raw?: string | null): string {
  if (!raw) return "";
  let digits = String(raw).replace(/[^0-9]/g, "");
  if (digits.startsWith("08")) {
    digits = "62" + digits.slice(1);
  } else if (digits.startsWith("8")) {
    digits = "62" + digits;
  }
  return digits.length >= 9 ? digits : "";
}
