# Undangan Pernikahan Wanti & Ahmad + CMS Pengantin

Website undangan pernikahan digital mandiri (mobile-first modern arch + real-time scroll-spy) dilengkapi **Dashboard Login CMS Pengantin (`/login` & `/admin`)** untuk:
- **Wanti Sriwianti, S.Sos.** (*Putri dari Bapak Adjum Supriatna & Ibu Dedeh Kurniasih*)
- **Ahmad Sidik Permana, S.Pd.SD** (*Putra dari Bapak Maman Komara (Alm.) & Ibu Aan Karwati (Euis) (Alm.)*)
- **Kamis, 21 Januari 2027** — *Kp. Nenggeng RT 01 RW 05, Desa Tenjolaya, Kecamatan Pasirjambu, Kabupaten Bandung*

---

## Rute Utama
- `/` — Halaman undangan publik (mendukung `/?to=Nama+Tamu`)
- `/u/[slug]` — Link pendek khusus tiap tamu dari CMS (otomatis mencatat jumlah dibuka di CMS)
- `/login` — Halaman login CMS Pengantin
- `/admin` — Dashboard CMS Pengantin (kelola daftar tamu massal, 1-klik kirim WhatsApp, edit template WA, & edit detail acara)

## Akun Default CMS
- **Username:** `wanti-ahmad`
- **Password:** `WantiAhmad2027`
*(Dapat diubah lewat Environment Variable `CMS_USERNAME` / `CMS_PASSWORD` di Vercel atau langsung dari menu **Edit Acara & Akun** di dalam `/admin`)*

## Cara Deploy di Vercel + Subdomain `wanti-ahmad.muhammadilyassatriafauzan.web.id`
1. Buka **Vercel Dashboard** → **Add New Project** → Import repository GitHub **`IlyasKasep/undangan-wanti-ahmad`** → Klik **Deploy**.
2. Agar daftar tamu & status kirim tersimpan permanen di Cloud Database (sinkron antar-HP):
   - Di project Vercel tersebut, buka tab **Storage** → **Connect Database** (pilih **Neon Postgres** / **Supabase Postgres** gratis, atau masukkan `DATABASE_URL` Supabase yang sudah ada di menu **Settings → Environment Variables**).
   - Tabel `wanti_ahmad_settings` dan `wanti_ahmad_guests` akan **dibuat otomatis** saat pertama kali diakses tanpa perlu migrasi manual.
3. Menyambungkan Subdomain **`wanti-ahmad.muhammadilyassatriafauzan.web.id`**:
   - Di project Vercel → **Settings → Domains** → tambahkan `wanti-ahmad.muhammadilyassatriafauzan.web.id`.
   - Buka panel DNS domain `muhammadilyassatriafauzan.web.id` → tambahkan 1 record:
     - **Type:** `CNAME`
     - **Name / Host:** `wanti-ahmad`
     - **Target / Value:** `cname.vercel-dns.com` (atau nilai CNAME yang ditampilkan Vercel).
