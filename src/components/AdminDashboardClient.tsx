"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  type GuestRecord,
  PRESET_WA_CASUAL,
  PRESET_WA_FORMAL,
  type WeddingSettings,
} from "@/lib/defaults";
import type { StorageMode } from "@/lib/store";

interface Props {
  username: string;
  initialGuests: GuestRecord[];
  initialSettings: Omit<WeddingSettings, "customAdminPassword">;
  initialStorageMode: StorageMode;
}

type TabKey = "guests" | "template" | "settings";
type FilterKey = "all" | "pending" | "sent" | "opened";
type LinkStyle = "slug" | "query";

export default function AdminDashboardClient({
  username,
  initialGuests,
  initialSettings,
  initialStorageMode,
}: Props) {
  const router = useRouter();

  const [tab, setTab] = useState<TabKey>("guests");
  const [guests, setGuests] = useState<GuestRecord[]>(initialGuests);
  const [settings, setSettings] =
    useState<Omit<WeddingSettings, "customAdminPassword">>(initialSettings);
  const [storageMode, setStorageMode] = useState<StorageMode>(initialStorageMode);

  const [bulkText, setBulkText] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [linkStyle, setLinkStyle] = useState<LinkStyle>("slug");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");

  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const PRIMARY_DOMAIN = "https://wanti-ahmad.bye-do.web.id";
  const [origin, setOrigin] = useState(PRIMARY_DOMAIN);
  const [currentHostOrigin, setCurrentHostOrigin] = useState(PRIMARY_DOMAIN);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setCurrentHostOrigin(window.location.origin);
      const host = window.location.hostname;
      if (host === "localhost" || host === "127.0.0.1" || host.endsWith("bye-do.web.id")) {
        setOrigin(window.location.origin);
      } else {
        setOrigin(PRIMARY_DOMAIN);
      }
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const buildGuestUrl = useCallback(
    (guest: Pick<GuestRecord, "name" | "slug">) => {
      if (linkStyle === "slug") {
        return `${origin}/u/${guest.slug}`;
      }
      return `${origin}/?to=${encodeURIComponent(guest.name)}`;
    },
    [origin, linkStyle],
  );

  const buildGuestMessage = useCallback(
    (guest: Pick<GuestRecord, "name" | "slug">) => {
      const link = buildGuestUrl(guest);
      const tpl = settings.waTemplate || PRESET_WA_FORMAL;
      return tpl.replace(/\[NAMA\]/g, guest.name).replace(/\[LINK\]/g, link);
    },
    [buildGuestUrl, settings.waTemplate],
  );

  const refreshGuests = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/cms/guests");
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = (await res.json()) as {
        guests?: GuestRecord[];
        storageMode?: StorageMode;
      };
      if (Array.isArray(data.guests)) setGuests(data.guests);
      if (data.storageMode) setStorageMode(data.storageMode);
      showToast("Data tamu disinkronkan dari server");
    } catch {
      showToast("Gagal memuat ulang data");
    } finally {
      setBusy(false);
    }
  };

  const handleAddBulk = async () => {
    if (!bulkText.trim()) {
      showToast("Tempel minimal 1 nama tamu terlebih dahulu");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/cms/guests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawLines: bulkText }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        added?: number;
        guests?: GuestRecord[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        showToast(data.error || "Gagal menambah tamu");
        return;
      }
      if (Array.isArray(data.guests)) setGuests(data.guests);
      setBulkText("");
      showToast(`${data.added ?? 0} nama tamu tersimpan ke database`);
    } catch {
      showToast("Gagal menyimpan daftar tamu");
    } finally {
      setBusy(false);
    }
  };

  const handlePatchGuest = async (
    id: string,
    patch: { name?: string; phone?: string; sent?: boolean },
  ) => {
    try {
      const res = await fetch(`/api/cms/guests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as { ok?: boolean; guest?: GuestRecord };
      if (res.ok && data.guest) {
        setGuests((prev) => prev.map((g) => (g.id === id ? data.guest! : g)));
      }
    } catch {
      showToast("Gagal memperbarui data tamu");
    }
  };

  const handleDeleteGuest = async (id: string, name: string) => {
    try {
      const res = await fetch(`/api/cms/guests/${id}`, { method: "DELETE" });
      if (res.ok) {
        setGuests((prev) => prev.filter((g) => g.id !== id));
        showToast(`Tamu "${name}" dihapus`);
      }
    } catch {
      showToast("Gagal menghapus tamu");
    }
  };

  const handleClearAll = async () => {
    if (guests.length === 0) return;
    if (!window.confirm("Hapus seluruh daftar tamu dari database CMS?")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/cms/guests", { method: "DELETE" });
      if (res.ok) {
        setGuests([]);
        showToast("Seluruh daftar tamu dikosongkan");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSendWhatsApp = (guest: GuestRecord) => {
    const msg = buildGuestMessage(guest);
    const endpoint = guest.phone
      ? `https://wa.me/${guest.phone}?text=${encodeURIComponent(msg)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;

    if (!guest.sent) {
      void handlePatchGuest(guest.id, { sent: true });
    }
    window.open(endpoint, "_blank", "noopener,noreferrer");
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(label);
    } catch {
      showToast(label);
    }
  };

  const handleSaveSettings = async (withPassword = false) => {
    setBusy(true);
    try {
      const payload = withPassword && newPassword.trim()
        ? { ...settings, newPassword: newPassword.trim() }
        : settings;

      const res = await fetch("/api/cms/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        settings?: Omit<WeddingSettings, "customAdminPassword">;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        showToast(data.error || "Gagal menyimpan pengaturan");
        return;
      }
      if (data.settings) setSettings(data.settings);
      if (withPassword && newPassword.trim()) {
        setNewPassword("");
        showToast("Pengaturan & password baru berhasil disimpan");
      } else {
        showToast("Perubahan berhasil disimpan & tayang di undangan");
      }
    } catch {
      showToast("Gagal menyimpan perubahan");
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = () => {
    if (guests.length === 0) {
      showToast("Daftar tamu masih kosong");
      return;
    }
    const rows = [
      [
        "No",
        "Nama Tamu",
        "Nomor WA",
        "Status Kirim",
        "Dibuka (Kali)",
        "Link Undangan",
      ],
      ...guests.map((g, idx) => [
        String(idx + 1),
        g.name,
        g.phone || "",
        g.sent ? "Sudah Dikirim" : "Belum Dikirim",
        String(g.openedCount || 0),
        buildGuestUrl(g),
      ]),
    ];
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "daftar-tamu-wanti-ahmad.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast("Backup CSV berhasil diunduh");
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const stats = useMemo(() => {
    const total = guests.length;
    const sent = guests.filter((g) => g.sent).length;
    const opened = guests.filter((g) => (g.openedCount || 0) > 0).length;
    return { total, sent, pending: total - sent, opened };
  }, [guests]);

  const filteredGuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter((g) => {
      if (filter === "sent" && !g.sent) return false;
      if (filter === "pending" && g.sent) return false;
      if (filter === "opened" && (g.openedCount || 0) === 0) return false;
      if (q && !g.name.toLowerCase().includes(q) && !g.phone.includes(q)) {
        return false;
      }
      return true;
    });
  }, [guests, filter, search]);

  const updateField = <K extends keyof Omit<WeddingSettings, "customAdminPassword">>(
    key: K,
    val: string,
  ) => {
    setSettings((prev) => ({ ...prev, [key]: val }));
  };

  return (
    <div className="cms-shell">
      <div className="cms-container">
        {/* TOP HERO BAR */}
        <header className="cms-hero">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: "0.18em",
                  textTransform: "uppercase",
                  color: "#DFC5A7",
                }}
              >
                Dashboard CMS Pengantin • @{username}
              </span>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  padding: "2px 9px",
                  borderRadius: 999,
                  background:
                    storageMode === "postgres"
                      ? "rgba(34, 197, 94, 0.22)"
                      : "rgba(251, 191, 36, 0.22)",
                  color: storageMode === "postgres" ? "#BBF7D0" : "#FDE68A",
                }}
              >
                {storageMode === "postgres"
                  ? "● Cloud Database Aktif"
                  : "● Penyimpanan Lokal"}
              </span>
            </div>

            <h1
              style={{
                fontFamily: "var(--font-serif)",
                fontSize: "clamp(24px, 5vw, 31px)",
                fontWeight: 700,
                color: "#FFFFFF",
                lineHeight: 1.18,
                marginTop: 4,
              }}
            >
              Undangan {settings.coupleShort}
            </h1>
            <p style={{ fontSize: 12.5, color: "rgba(250, 244, 236, 0.82)" }}>
              {settings.dateDisplay} • {settings.brideOrigin}
            </p>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="cms-btn cms-btn-sm"
              style={{
                background: "rgba(223, 197, 167, 0.18)",
                borderColor: "rgba(223, 197, 167, 0.45)",
                color: "#FFF7EE",
              }}
            >
              Lihat Web Undangan ↗
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="cms-btn cms-btn-sm"
              style={{
                background: "rgba(255, 255, 255, 0.10)",
                borderColor: "rgba(255, 255, 255, 0.25)",
                color: "#FFF7EE",
              }}
            >
              Keluar
            </button>
          </div>
        </header>

        {/* TABS */}
        <nav className="cms-tabs" aria-label="Menu CMS">
          <button
            type="button"
            className={`cms-tab-btn${tab === "guests" ? " active" : ""}`}
            onClick={() => setTab("guests")}
          >
            1. Daftar Tamu &amp; Kirim WA ({stats.total})
          </button>
          <button
            type="button"
            className={`cms-tab-btn${tab === "template" ? " active" : ""}`}
            onClick={() => setTab("template")}
          >
            2. Template Pesan WA
          </button>
          <button
            type="button"
            className={`cms-tab-btn${tab === "settings" ? " active" : ""}`}
            onClick={() => setTab("settings")}
          >
            3. Edit Acara &amp; Akun
          </button>
        </nav>

        {/* =======================================================
            TAB 1: DAFTAR TAMU & SEBAR WHATSAPP
            ======================================================= */}
        {tab === "guests" ? (
          <>
            <section className="cms-panel">
              <h2
                style={{
                  fontFamily: "var(--font-serif)",
                  fontSize: 23,
                  fontWeight: 700,
                  color: "var(--espresso)",
                }}
              >
                Tambah / Paste Daftar Tamu Sekaligus
              </h2>
              <p style={{ fontSize: 12.5, color: "var(--text-body)", margin: "4px 0 10px" }}>
                Ketik atau tempel banyak nama sekaligus (<strong>1 baris = 1 tamu</strong>).
                Opsional: tambahkan nomor WA dengan tanda <code>|</code> (contoh:{" "}
                <code>Bapak H. Dadang Sekeluarga | 081234567890</code>).
              </p>

              <textarea
                id="cms-bulk-input"
                className="cms-textarea"
                rows={4}
                placeholder={
                  "Bapak H. Dadang Sekeluarga\nIbu Hj. Siti Aminah\nRekan Guru SDN Pasirjambu | 081234567890"
                }
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
              />

              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                <button
                  type="button"
                  id="btn-cms-save-guests"
                  className="cms-btn cms-btn-espresso"
                  disabled={busy}
                  onClick={handleAddBulk}
                >
                  + Simpan ke Daftar Tamu
                </button>
                <button
                  type="button"
                  id="btn-cms-sample-guests"
                  className="cms-btn cms-btn-outline"
                  onClick={() =>
                    setBulkText(
                      "Bapak H. Dadang Sekeluarga\nIbu Hj. Siti Aminah\nKeluarga Besar SDN Pasirjambu",
                    )
                  }
                >
                  Isi Contoh Nama
                </button>
              </div>
            </section>

            <section className="cms-panel">
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  marginBottom: 14,
                }}
              >
                <h2
                  style={{
                    fontFamily: "var(--font-serif)",
                    fontSize: 23,
                    fontWeight: 700,
                    color: "var(--espresso)",
                  }}
                >
                  Daftar Link Undangan Tamu
                </h2>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                  <button
                    type="button"
                    className="cms-btn cms-btn-outline cms-btn-sm"
                    disabled={busy}
                    onClick={refreshGuests}
                  >
                    Sinkron Ulang
                  </button>
                  <button
                    type="button"
                    className="cms-btn cms-btn-outline cms-btn-sm"
                    onClick={handleExportCsv}
                  >
                    Unduh CSV
                  </button>
                  <button
                    type="button"
                    className="cms-btn cms-btn-danger cms-btn-sm"
                    disabled={busy || guests.length === 0}
                    onClick={handleClearAll}
                  >
                    Kosongkan
                  </button>
                </div>
              </div>

              {/* STATS */}
              <div className="cms-stats-grid">
                <div className="cms-stat-box">
                  <strong id="cms-stat-total">{stats.total}</strong>
                  <span>Total Tamu</span>
                </div>
                <div className="cms-stat-box">
                  <strong id="cms-stat-sent" style={{ color: "var(--wa-green)" }}>
                    {stats.sent}
                  </strong>
                  <span>Sudah Dikirim WA</span>
                </div>
                <div className="cms-stat-box">
                  <strong id="cms-stat-pending" style={{ color: "var(--mocha)" }}>
                    {stats.pending}
                  </strong>
                  <span>Belum Dikirim</span>
                </div>
                <div className="cms-stat-box">
                  <strong id="cms-stat-opened" style={{ color: "#1D4ED8" }}>
                    {stats.opened}
                  </strong>
                  <span>Sudah Buka Link</span>
                </div>
              </div>

              {/* LINK FORMAT SWITCH */}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  padding: "10px 12px",
                  borderRadius: 14,
                  background: "var(--surface)",
                  border: "1px solid var(--border-soft)",
                  marginBottom: 12,
                  fontSize: 12,
                }}
              >
                <span style={{ fontWeight: 600, color: "var(--espresso-soft)" }}>
                  Format Link ({origin.replace(/^https?:\/\//, "")}):
                </span>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {currentHostOrigin !== PRIMARY_DOMAIN ? (
                    <button
                      type="button"
                      className="cms-btn cms-btn-sm cms-btn-outline"
                      onClick={() =>
                        setOrigin((prev) =>
                          prev === PRIMARY_DOMAIN ? currentHostOrigin : PRIMARY_DOMAIN,
                        )
                      }
                    >
                      Ganti ke{" "}
                      {origin === PRIMARY_DOMAIN
                        ? currentHostOrigin.replace(/^https?:\/\//, "")
                        : "wanti-ahmad.bye-do.web.id"}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={`cms-btn cms-btn-sm ${
                      linkStyle === "slug" ? "cms-btn-espresso" : "cms-btn-outline"
                    }`}
                    onClick={() => setLinkStyle("slug")}
                  >
                    Pendek &amp; Lacak Buka (/u/nama-tamu)
                  </button>
                  <button
                    type="button"
                    className={`cms-btn cms-btn-sm ${
                      linkStyle === "query" ? "cms-btn-espresso" : "cms-btn-outline"
                    }`}
                    onClick={() => setLinkStyle("query")}
                  >
                    Parameter (?to=Nama)
                  </button>
                </div>
              </div>

              {/* SEARCH & FILTER */}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                  marginBottom: 14,
                  alignItems: "center",
                }}
              >
                <input
                  type="search"
                  className="cms-input"
                  style={{ flex: 1, minWidth: 190 }}
                  placeholder="Cari nama atau nomor WA tamu..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {(
                    [
                      ["all", "Semua"],
                      ["pending", "Belum"],
                      ["sent", "Terkirim"],
                      ["opened", "Dibuka"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={`cms-btn cms-btn-sm ${
                        filter === key ? "cms-btn-espresso" : "cms-btn-outline"
                      }`}
                      onClick={() => setFilter(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* LIST */}
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {filteredGuests.length === 0 ? (
                  <div
                    style={{
                      textAlign: "center",
                      padding: "30px 16px",
                      borderRadius: 18,
                      border: "1px dashed var(--border-gold)",
                      background: "var(--surface)",
                      fontSize: 13.5,
                      color: "var(--text-body)",
                    }}
                  >
                    {guests.length === 0
                      ? "Daftar tamu masih kosong. Silakan tempel daftar nama tamu di panel atas."
                      : "Tidak ada tamu yang sesuai pencarian / filter."}
                  </div>
                ) : (
                  filteredGuests.map((guest, index) => {
                    const url = buildGuestUrl(guest);
                    const isEditing = editingId === guest.id;

                    return (
                      <div
                        key={guest.id}
                        className={`cms-guest-row${guest.sent ? " sent" : ""}`}
                      >
                        {isEditing ? (
                          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                            <div className="cms-field-grid">
                              <div>
                                <label className="cms-label">Nama Tamu</label>
                                <input
                                  className="cms-input"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                />
                              </div>
                              <div>
                                <label className="cms-label">Nomor WA (Opsional)</label>
                                <input
                                  className="cms-input"
                                  placeholder="0812xxxx"
                                  value={editPhone}
                                  onChange={(e) => setEditPhone(e.target.value)}
                                />
                              </div>
                            </div>
                            <div style={{ display: "flex", gap: 8 }}>
                              <button
                                type="button"
                                className="cms-btn cms-btn-espresso cms-btn-sm"
                                onClick={async () => {
                                  await handlePatchGuest(guest.id, {
                                    name: editName,
                                    phone: editPhone,
                                  });
                                  setEditingId(null);
                                  showToast("Data tamu diperbarui");
                                }}
                              >
                                Simpan
                              </button>
                              <button
                                type="button"
                                className="cms-btn cms-btn-outline cms-btn-sm"
                                onClick={() => setEditingId(null)}
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div>
                              <div
                                style={{
                                  display: "flex",
                                  flexWrap: "wrap",
                                  alignItems: "center",
                                  gap: 7,
                                }}
                              >
                                <span className="cms-badge cms-badge-gold">
                                  #{index + 1}
                                </span>
                                <strong
                                  style={{ fontSize: 15, color: "var(--espresso)" }}
                                >
                                  {guest.name}
                                </strong>
                                {guest.phone ? (
                                  <span className="cms-badge cms-badge-gold">
                                    +{guest.phone}
                                  </span>
                                ) : null}
                                {guest.sent ? (
                                  <span className="cms-badge cms-badge-green">
                                    Sudah Dikirim ✓
                                  </span>
                                ) : null}
                                {guest.openedCount > 0 ? (
                                  <span className="cms-badge cms-badge-blue">
                                    Dibuka {guest.openedCount}x
                                  </span>
                                ) : null}
                              </div>
                              <p
                                style={{
                                  fontSize: 11.5,
                                  color: "var(--text-muted)",
                                  wordBreak: "break-all",
                                  marginTop: 4,
                                }}
                              >
                                {url}
                              </p>
                            </div>

                            <div
                              className="cms-guest-actions"
                              style={{ display: "flex", flexWrap: "wrap", gap: 7 }}
                            >
                              <button
                                type="button"
                                className="cms-btn cms-btn-wa cms-btn-sm"
                                onClick={() => handleSendWhatsApp(guest)}
                              >
                                Kirim WhatsApp
                              </button>
                              <button
                                type="button"
                                className="cms-btn cms-btn-espresso cms-btn-sm"
                                onClick={() =>
                                  handleCopy(
                                    buildGuestMessage(guest),
                                    `Pesan WA untuk ${guest.name} disalin`,
                                  )
                                }
                              >
                                Salin Pesan WA
                              </button>
                              <button
                                type="button"
                                className="cms-btn cms-btn-outline cms-btn-sm"
                                onClick={() =>
                                  handleCopy(url, `Link ${guest.name} disalin`)
                                }
                              >
                                Salin Link
                              </button>
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="cms-btn cms-btn-outline cms-btn-sm"
                              >
                                Buka
                              </a>
                              <button
                                type="button"
                                className="cms-btn cms-btn-outline cms-btn-sm"
                                onClick={() => {
                                  setEditingId(guest.id);
                                  setEditName(guest.name);
                                  setEditPhone(guest.phone);
                                }}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="cms-btn cms-btn-outline cms-btn-sm"
                                onClick={() =>
                                  handlePatchGuest(guest.id, { sent: !guest.sent })
                                }
                              >
                                {guest.sent ? "Batal Tandai" : "Tandai Terkirim"}
                              </button>
                              <button
                                type="button"
                                className="cms-btn cms-btn-danger cms-btn-sm"
                                onClick={() => handleDeleteGuest(guest.id, guest.name)}
                              >
                                Hapus
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </>
        ) : null}

        {/* =======================================================
            TAB 2: TEMPLATE PESAN WHATSAPP
            ======================================================= */}
        {tab === "template" ? (
          <section className="cms-panel">
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                marginBottom: 10,
              }}
            >
              <h2
                style={{
                  fontFamily: "var(--font-serif)",
                  fontSize: 24,
                  fontWeight: 700,
                  color: "var(--espresso)",
                }}
              >
                Template Kata Pengantar WhatsApp
              </h2>

              <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="cms-btn cms-btn-outline cms-btn-sm"
                  onClick={() => updateField("waTemplate", PRESET_WA_FORMAL)}
                >
                  Preset Formal Islami
                </button>
                <button
                  type="button"
                  className="cms-btn cms-btn-outline cms-btn-sm"
                  onClick={() => updateField("waTemplate", PRESET_WA_CASUAL)}
                >
                  Preset Sahabat
                </button>
              </div>
            </div>

            <p style={{ fontSize: 12.5, color: "var(--text-body)", marginBottom: 10 }}>
              Gunakan <code>[NAMA]</code> untuk nama tamu otomatis dan{" "}
              <code>[LINK]</code> untuk tautan undangan unik tamu tersebut.
            </p>

            <textarea
              className="cms-textarea"
              rows={13}
              value={settings.waTemplate}
              onChange={(e) => updateField("waTemplate", e.target.value)}
            />

            <div style={{ marginTop: 14 }}>
              <button
                type="button"
                className="cms-btn cms-btn-espresso"
                disabled={busy}
                onClick={() => handleSaveSettings(false)}
              >
                Simpan Template Pesan WA
              </button>
            </div>
          </section>
        ) : null}

        {/* =======================================================
            TAB 3: EDIT DETAIL ACARA & AKUN CMS
            ======================================================= */}
        {tab === "settings" ? (
          <>
            <section className="cms-panel">
              <h2
                style={{
                  fontFamily: "var(--font-serif)",
                  fontSize: 24,
                  fontWeight: 700,
                  color: "var(--espresso)",
                  marginBottom: 14,
                }}
              >
                Edit Detail Mempelai &amp; Rangkaian Acara
              </h2>

              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div className="cms-field-grid">
                  <div>
                    <label className="cms-label">Nama Sapaan Pasangan</label>
                    <input
                      className="cms-input"
                      value={settings.coupleShort}
                      onChange={(e) => updateField("coupleShort", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="cms-label">Monogram Sampul</label>
                    <input
                      className="cms-input"
                      value={settings.monogram}
                      onChange={(e) => updateField("monogram", e.target.value)}
                    />
                  </div>
                </div>

                <div className="cms-field-grid">
                  <div>
                    <label className="cms-label">Nama Lengkap Mempelai Wanita</label>
                    <input
                      className="cms-input"
                      value={settings.brideFull}
                      onChange={(e) => updateField("brideFull", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="cms-label">Orang Tua Mempelai Wanita</label>
                    <input
                      className="cms-input"
                      value={settings.brideParents}
                      onChange={(e) => updateField("brideParents", e.target.value)}
                    />
                  </div>
                </div>

                <div className="cms-field-grid">
                  <div>
                    <label className="cms-label">Nama Lengkap Mempelai Pria</label>
                    <input
                      className="cms-input"
                      value={settings.groomFull}
                      onChange={(e) => updateField("groomFull", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="cms-label">Orang Tua Mempelai Pria</label>
                    <input
                      className="cms-input"
                      value={settings.groomParents}
                      onChange={(e) => updateField("groomParents", e.target.value)}
                    />
                  </div>
                </div>

                <div className="cms-field-grid">
                  <div>
                    <label className="cms-label">Keluarga Wanita (Bagian Penutup)</label>
                    <input
                      className="cms-input"
                      value={settings.familyBrideBox}
                      onChange={(e) => updateField("familyBrideBox", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="cms-label">Keluarga Pria (Bagian Penutup)</label>
                    <input
                      className="cms-input"
                      value={settings.familyGroomBox}
                      onChange={(e) => updateField("familyGroomBox", e.target.value)}
                    />
                  </div>
                </div>

                <div className="cms-field-grid">
                  <div>
                    <label className="cms-label">Hari &amp; Tanggal Acara</label>
                    <input
                      className="cms-input"
                      value={settings.dateDisplay}
                      onChange={(e) => updateField("dateDisplay", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="cms-label">Waktu Countdown (Format ISO)</label>
                    <input
                      className="cms-input"
                      value={settings.eventDateISO}
                      onChange={(e) => updateField("eventDateISO", e.target.value)}
                    />
                  </div>
                </div>

                <div className="cms-field-grid">
                  <div>
                    <label className="cms-label">Jadwal Akad Nikah</label>
                    <input
                      className="cms-input"
                      value={settings.akadTime}
                      onChange={(e) => updateField("akadTime", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="cms-label">Jadwal Resepsi Pernikahan</label>
                    <input
                      className="cms-input"
                      value={settings.resepsiTime}
                      onChange={(e) => updateField("resepsiTime", e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="cms-label">Alamat Lengkap Lokasi Acara</label>
                  <textarea
                    className="cms-textarea"
                    rows={2}
                    value={settings.addressPlain}
                    onChange={(e) => updateField("addressPlain", e.target.value)}
                  />
                </div>

                <div className="cms-field-grid">
                  <div>
                    <label className="cms-label">Titik Koordinat Maps (Lat, Lng)</label>
                    <input
                      className="cms-input"
                      value={settings.coords}
                      onChange={(e) => updateField("coords", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="cms-label">Link Pin Google Maps</label>
                    <input
                      className="cms-input"
                      value={settings.mapsUrl}
                      onChange={(e) => updateField("mapsUrl", e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    id="btn-cms-save-settings"
                    className="cms-btn cms-btn-espresso"
                    disabled={busy}
                    onClick={() => handleSaveSettings(false)}
                  >
                    Simpan Perubahan Detail Acara
                  </button>
                </div>
              </div>
            </section>

            <section className="cms-panel">
              <h2
                style={{
                  fontFamily: "var(--font-serif)",
                  fontSize: 22,
                  fontWeight: 700,
                  color: "var(--espresso)",
                  marginBottom: 8,
                }}
              >
                Ganti Password Login CMS
              </h2>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 10,
                  alignItems: "flex-end",
                }}
              >
                <div style={{ flex: 1, minWidth: 220 }}>
                  <label className="cms-label">Password Baru (Min. 4 karakter)</label>
                  <input
                    type="password"
                    className="cms-input"
                    placeholder="Tulis password baru..."
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="cms-btn cms-btn-espresso"
                  disabled={busy || newPassword.trim().length < 4}
                  onClick={() => handleSaveSettings(true)}
                >
                  Simpan Password Baru
                </button>
              </div>
            </section>
          </>
        ) : null}
      </div>

      {toast ? (
        <div className="toast-pill" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
