"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginFormClient() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Login gagal, periksa kembali username & password.");
        setLoading(false);
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server. Silakan coba lagi.");
      setLoading(false);
    }
  };

  return (
    <div className="cms-login-wrap">
      <div className="cms-login-card">
        <div className="text-center" style={{ marginBottom: 22 }}>
          <span className="eyebrow-tag">CMS Pengantin</span>
          <h1
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: 30,
              fontWeight: 700,
              color: "var(--espresso)",
              lineHeight: 1.18,
            }}
          >
            Undangan Wanti &amp; Ahmad
          </h1>
          <p style={{ fontSize: 13, color: "var(--text-body)", marginTop: 6 }}>
            Masuk untuk mengelola daftar tamu, kirim WhatsApp otomatis, dan edit detail
            acara.
          </p>
        </div>

        {error ? (
          <div
            role="alert"
            style={{
              marginBottom: 14,
              padding: "10px 14px",
              borderRadius: 12,
              background: "#FFF5F5",
              border: "1px solid rgba(155, 44, 44, 0.25)",
              color: "#9B2C2C",
              fontSize: 12.5,
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label className="cms-label" htmlFor="cms-username">
              Username
            </label>
            <input
              id="cms-username"
              className="cms-input"
              type="text"
              autoComplete="username"
              placeholder="wanti-ahmad"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="cms-label" htmlFor="cms-password">
              Password
            </label>
            <div style={{ position: "relative" }}>
              <input
                id="cms-password"
                className="cms-input"
                type={showPwd ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Masukkan password CMS..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ paddingRight: 72 }}
                required
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                style={{
                  position: "absolute",
                  right: 10,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  color: "var(--mocha)",
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {showPwd ? "Sembunyi" : "Lihat"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="cms-btn cms-btn-espresso"
            disabled={loading}
            style={{ width: "100%", padding: "13px 18px", marginTop: 4 }}
          >
            {loading ? "Memverifikasi..." : "Masuk ke Dashboard CMS"}
          </button>
        </form>

        <div className="text-center" style={{ marginTop: 18 }}>
          <a
            href="/"
            style={{
              fontSize: 12,
              color: "var(--mocha)",
              textDecoration: "underline",
              textUnderlineOffset: 3,
              fontWeight: 600,
            }}
          >
            &larr; Kembali ke Halaman Undangan Publik
          </a>
        </div>
      </div>
    </div>
  );
}
