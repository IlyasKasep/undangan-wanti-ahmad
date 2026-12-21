"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { WeddingSettings } from "@/lib/defaults";

interface Props {
  settings: WeddingSettings;
  guestName?: string;
}

const SECTION_IDS = [
  "sec-pembuka",
  "sec-mempelai",
  "sec-acara",
  "sec-momen",
  "sec-penutup",
] as const;

const SECTION_LABELS = ["Pembuka", "Mempelai", "Acara", "Momen", "Penutup"] as const;

const CHORD_PROGRESSION = [
  [261.63, 329.63, 392.0, 523.25], // Cmaj
  [220.0, 261.63, 329.63, 440.0], // Amin
  [174.61, 220.0, 261.63, 349.23], // Fmaj
  [196.0, 246.94, 293.66, 392.0], // Gmaj
];

export default function WeddingInvitationClient({ settings, guestName }: Props) {
  const [opened, setOpened] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [scrollPct, setScrollPct] = useState(0);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [countdown, setCountdown] = useState({
    days: "00",
    hours: "00",
    mins: "00",
    secs: "00",
  });
  const [lightbox, setLightbox] = useState<{ src: string; caption: string } | null>(
    null,
  );
  const [toast, setToast] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const musicTimerRef = useRef<number | null>(null);
  const chordIdxRef = useRef(0);
  const playingRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Lock body scroll while cover gate is closed
  useEffect(() => {
    if (!opened) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [opened]);

  // Countdown timer
  useEffect(() => {
    const targetMs = new Date(settings.eventDateISO).getTime();
    const tick = () => {
      const diff = Math.max(0, targetMs - Date.now());
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      const secs = Math.floor((diff / 1000) % 60);
      setCountdown({
        days: String(days).padStart(2, "0"),
        hours: String(hours).padStart(2, "0"),
        mins: String(mins).padStart(2, "0"),
        secs: String(secs).padStart(2, "0"),
      });
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [settings.eventDateISO]);

  // Real-time Scroll-Spy
  const updateScrollSpy = useCallback(() => {
    const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
    const docHeight = Math.max(
      document.documentElement.scrollHeight - window.innerHeight,
      1,
    );
    const pct = Math.min(100, Math.max(0, (scrollTop / docHeight) * 100));
    setScrollPct(pct);

    if (scrollTop + window.innerHeight >= document.documentElement.scrollHeight - 36) {
      setActiveIndex(SECTION_IDS.length - 1);
      return;
    }

    const probeY = scrollTop + window.innerHeight * 0.38;
    let found = 0;
    for (let i = 0; i < SECTION_IDS.length; i++) {
      const el = document.getElementById(SECTION_IDS[i]);
      if (!el) continue;
      const top = el.getBoundingClientRect().top + scrollTop;
      if (probeY >= top) {
        found = i;
      }
    }
    setActiveIndex(found);
  }, []);

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          updateScrollSpy();
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", updateScrollSpy);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", updateScrollSpy);
    };
  }, [updateScrollSpy]);

  // Gentle Web Audio Ambient Music
  const playGentleArpeggio = useCallback(() => {
    const ctx = audioCtxRef.current;
    if (!playingRef.current || !ctx) return;
    const notes = CHORD_PROGRESSION[chordIdxRef.current % CHORD_PROGRESSION.length];
    chordIdxRef.current += 1;
    const now = ctx.currentTime;

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.42);

      gain.gain.setValueAtTime(0.0001, now + i * 0.42);
      gain.gain.exponentialRampToValueAtTime(0.032, now + i * 0.42 + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.42 + 2.4);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.42);
      osc.stop(now + i * 0.42 + 2.5);
    });
  }, []);

  const startMusic = useCallback(() => {
    try {
      if (!audioCtxRef.current) {
        const AudioContextCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioContextCtor) return;
        audioCtxRef.current = new AudioContextCtor();
      }
      if (audioCtxRef.current.state === "suspended") {
        audioCtxRef.current.resume();
      }
      playingRef.current = true;
      setMusicPlaying(true);
      playGentleArpeggio();
      if (musicTimerRef.current) window.clearInterval(musicTimerRef.current);
      musicTimerRef.current = window.setInterval(playGentleArpeggio, 3000);
    } catch {
      // ignore autoplay block
    }
  }, [playGentleArpeggio]);

  const stopMusic = useCallback(() => {
    playingRef.current = false;
    setMusicPlaying(false);
    if (musicTimerRef.current) window.clearInterval(musicTimerRef.current);
  }, []);

  useEffect(() => {
    return () => {
      if (musicTimerRef.current) window.clearInterval(musicTimerRef.current);
    };
  }, []);

  const handleOpenInvitation = () => {
    setOpened(true);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    updateScrollSpy();
    startMusic();
  };

  const handleToggleMusic = () => {
    if (musicPlaying) {
      stopMusic();
      showToast("Musik dijeda");
    } else {
      startMusic();
      showToast("Musik diputar");
    }
  };

  const handleNavClick = (index: number, targetId: string) => {
    setActiveIndex(index);
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(settings.addressPlain);
      showToast("Alamat lokasi acara berhasil disalin");
    } catch {
      showToast("Alamat disalin");
    }
  };

  const gcalUrl = useMemo(() => {
    return (
      "https://calendar.google.com/calendar/render?action=TEMPLATE" +
      "&text=" +
      encodeURIComponent(`Pernikahan ${settings.coupleShort}`) +
      "&dates=" +
      `${settings.calendarStartUTC}/${settings.calendarEndUTC}` +
      "&details=" +
      encodeURIComponent(
        `Akad & Resepsi Pernikahan ${settings.brideFull} & ${settings.groomFull}\nTitik Lokasi Google Maps: ${settings.mapsUrl}`,
      ) +
      "&location=" +
      encodeURIComponent(`${settings.addressPlain} (${settings.coords})`)
    );
  }, [settings]);

  const mapEmbedUrl = useMemo(() => {
    const q = encodeURIComponent((settings.coords || settings.addressPlain).trim());
    return `https://maps.google.com/maps?q=${q}&hl=id&z=17&output=embed`;
  }, [settings.coords, settings.addressPlain]);

  const displayGuest = (guestName || "").trim() || "Tamu Kehormatan";

  return (
    <div className={opened ? "inv-wrapper" : "inv-wrapper locked"}>
      {/* =========================================================
          1. COVER GATE (FULL-SCREEN MOBILE OPENING)
          ========================================================= */}
      <section
        id="cover-gate"
        className={`cover-gate${opened ? " opened" : ""}`}
        aria-label="Sampul Undangan Pernikahan"
      >
        <div className="cover-ornament-top">The Wedding Celebration</div>

        <div>
          <div className="cover-arch-wrap">
            <div className="cover-arch-outer">
              <div className="cover-arch-inner">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/couple-duo.jpg"
                  alt={`Potret ${settings.brideFull} dan ${settings.groomFull}`}
                />
              </div>
            </div>
            <div className="cover-monogram-pill">{settings.monogram}</div>
          </div>

          <div className="cover-title-block">
            <h1 className="cover-script">{settings.coupleShort}</h1>
            <div className="cover-date-chip">{settings.dateDisplay}</div>
          </div>
        </div>

        <div className="guest-card">
          <p className="guest-eyebrow">Kepada Yth. Bapak/Ibu/Saudara/i</p>
          <p className="guest-name" id="guest-name-display">
            {displayGuest}
          </p>

          <button
            type="button"
            className="btn-open-invite"
            id="btn-open-invitation"
            onClick={handleOpenInvitation}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="2" y="4" width="20" height="16" rx="3" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </svg>
            <span>Buka Undangan</span>
          </button>
        </div>
      </section>

      {/* =========================================================
          2. TOP STICKY SCROLL-SPY HEADER + PROGRESS BAR
          ========================================================= */}
      <header
        className={`top-spy-header${opened ? " visible" : ""}`}
        id="top-spy-header"
      >
        <div className="top-spy-inner">
          <div className="top-brand">
            <span className="top-brand-badge">WA</span>
            <span className="top-brand-text">{settings.coupleShort}</span>
          </div>
          <div className="top-right-controls">
            <div className="top-section-pill" aria-live="polite">
              <span className="top-section-dot" />
              <span id="top-active-section-label">{SECTION_LABELS[activeIndex]}</span>
            </div>
            <button
              type="button"
              className={`music-btn${musicPlaying ? " playing" : ""}`}
              id="btn-music-toggle"
              onClick={handleToggleMusic}
              aria-label="Putar atau jeda musik latar"
              title="Musik Latar"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 18V5l12-2v13" />
                <circle cx="6" cy="18" r="3" />
                <circle cx="18" cy="16" r="3" />
              </svg>
            </button>
          </div>
        </div>
        <div className="scroll-progress-track">
          <div
            className="scroll-progress-fill"
            id="scroll-progress-fill"
            style={{ width: `${scrollPct.toFixed(2)}%` }}
          />
        </div>
      </header>

      {/* =========================================================
          3. MAIN MOBILE INVITATION SHELL
          ========================================================= */}
      <div className="mobile-shell">
        <main className="inv-main">
          {/* SECTION 1: PEMBUKA */}
          <section
            id="sec-pembuka"
            className="section-block hero-section"
            data-section-label="Pembuka"
          >
            <div className="text-center" style={{ marginBottom: 16 }}>
              <span className="eyebrow-tag">Walimatul ’Ursy</span>
            </div>

            <div className="hero-arch-card">
              <div className="hero-arch-photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/couple-duo.jpg"
                  alt={`${settings.brideFull} & ${settings.groomFull}`}
                />
                <div className="hero-arch-overlay">
                  <span>{settings.dateShort}</span>
                  <h2>{settings.coupleShort}</h2>
                </div>
              </div>
            </div>

            <div className="verse-card">
              <p className="bismillah" lang="ar">
                بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
              </p>
              <p className="verse-quote">
                “Dan di antara tanda-tanda (kebesaran)-Nya ialah Dia menciptakan
                pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan
                merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan
                sayang.”
              </p>
              <p className="verse-ref">QS. Ar-Rum : 21</p>
            </div>
          </section>

          {/* SECTION 2: MEMPELAI */}
          <section
            id="sec-mempelai"
            className="section-block section-alt"
            data-section-label="Mempelai"
          >
            <div className="text-center">
              <span className="eyebrow-tag">Mempelai Berbahagia</span>
              <h2 className="section-title">Assalamu’alaikum Wr. Wb.</h2>
              <p className="section-desc">
                Dengan memohon rahmat dan ridho Allah SWT, kami bermaksud
                menyelenggarakan acara pernikahan putra-putri kami:
              </p>
            </div>

            <div className="couple-stack">
              <article className="person-card">
                <span className="person-role-pill">Mempelai Wanita</span>
                <div className="person-portrait-arch">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/images/wanti.jpg" alt={settings.brideFull} />
                </div>
                <h3 className="person-fullname">{settings.brideFull}</h3>
                <p className="person-parents">{settings.brideParents}</p>
                <div className="person-origin">
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  <span>{settings.brideOrigin}</span>
                </div>
              </article>

              <div className="couple-and-badge" aria-hidden="true">
                &amp;
              </div>

              <article className="person-card">
                <span className="person-role-pill">Mempelai Pria</span>
                <div className="person-portrait-arch">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/images/ahmad.jpg" alt={settings.groomFull} />
                </div>
                <h3 className="person-fullname">{settings.groomFull}</h3>
                <p className="person-parents">{settings.groomParents}</p>
                <div className="person-origin">
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  <span>{settings.groomOrigin}</span>
                </div>
              </article>
            </div>
          </section>

          {/* SECTION 3: ACARA & LOKASI */}
          <section
            id="sec-acara"
            className="section-block"
            data-section-label="Acara"
          >
            <div className="text-center">
              <span className="eyebrow-tag">Rangkaian Acara</span>
              <h2 className="section-title">Hari Bahagia Kami</h2>
              <p className="section-desc">
                Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila
                Bapak/Ibu/Saudara/i berkenan hadir memberikan doa restu.
              </p>
            </div>

            <div className="countdown-banner">
              <p
                style={{
                  fontSize: "10.5px",
                  letterSpacing: "0.2em",
                  textTransform: "uppercase",
                  color: "#DFC5A7",
                  marginBottom: 4,
                }}
              >
                Save The Date
              </p>
              <p className="countdown-date-big">{settings.dateDisplay}</p>

              <div
                className="countdown-grid"
                aria-label="Hitung mundur menuju hari pernikahan"
              >
                <div className="cd-box">
                  <div className="cd-num">{countdown.days}</div>
                  <div className="cd-lbl">Hari</div>
                </div>
                <div className="cd-box">
                  <div className="cd-num">{countdown.hours}</div>
                  <div className="cd-lbl">Jam</div>
                </div>
                <div className="cd-box">
                  <div className="cd-num">{countdown.mins}</div>
                  <div className="cd-lbl">Menit</div>
                </div>
                <div className="cd-box">
                  <div className="cd-num">{countdown.secs}</div>
                  <div className="cd-lbl">Detik</div>
                </div>
              </div>

              <a
                className="btn-calendar"
                href={gcalUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
                  <line x1="16" x2="16" y1="2" y2="6" />
                  <line x1="8" x2="8" y1="2" y2="6" />
                  <line x1="3" x2="21" y1="10" y2="10" />
                </svg>
                <span>Simpan ke Google Calendar</span>
              </a>
            </div>

            <div className="event-cards">
              <div className="event-card">
                <div className="event-icon-box">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                </div>
                <div className="event-info">
                  <h3>{settings.akadTitle}</h3>
                  <p className="event-meta">{settings.akadTime}</p>
                  <p className="event-sub">{settings.akadDesc}</p>
                </div>
              </div>

              <div className="event-card">
                <div className="event-icon-box">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                  </svg>
                </div>
                <div className="event-info">
                  <h3>{settings.resepsiTitle}</h3>
                  <p className="event-meta">{settings.resepsiTime}</p>
                  <p className="event-sub">{settings.resepsiDesc}</p>
                </div>
              </div>
            </div>

            <div className="venue-card">
              <div className="venue-pin-ring">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </div>
              <h3 className="venue-title">{settings.venueTitle}</h3>
              <p className="venue-address">{settings.addressPlain}</p>
              {settings.coords ? (
                <span className="venue-coords">{settings.coords}</span>
              ) : null}

              <div className="venue-map-frame">
                <iframe
                  title={`Peta Lokasi Pernikahan ${settings.coupleShort}`}
                  src={mapEmbedUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>

              <div className="venue-actions">
                <a
                  className="btn-primary-pill"
                  href={settings.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polygon points="3 11 22 2 13 21 11 13 3 11" />
                  </svg>
                  <span>Buka Maps</span>
                </a>
                <button
                  type="button"
                  className="btn-outline-pill"
                  onClick={handleCopyAddress}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                  </svg>
                  <span>Salin Alamat</span>
                </button>
              </div>
            </div>
          </section>

          {/* SECTION 4: MOMEN & GALERI */}
          <section
            id="sec-momen"
            className="section-block section-alt"
            data-section-label="Momen"
          >
            <div className="text-center">
              <span className="eyebrow-tag">Kisah &amp; Potret</span>
              <h2 className="section-title">Menuju Ikatan Suci</h2>
              <p className="section-desc">
                Setiap langkah yang dipertemukan atas izin-Nya bermuara pada satu janji
                suci sehidup semati.
              </p>
            </div>

            <div className="story-timeline">
              <div className="story-step">
                <span className="story-tag">{settings.story1Tag}</span>
                <h4>{settings.story1Title}</h4>
                <p>{settings.story1Text}</p>
              </div>
              <div className="story-step">
                <span className="story-tag">{settings.story2Tag}</span>
                <h4>{settings.story2Title}</h4>
                <p>{settings.story2Text}</p>
              </div>
              <div className="story-step">
                <span className="story-tag">{settings.story3Tag}</span>
                <h4>{settings.story3Title}</h4>
                <p>{settings.story3Text}</p>
              </div>
            </div>

            <div className="portrait-grid">
              <figure
                className="portrait-tile featured"
                onClick={() =>
                  setLightbox({
                    src: "/images/couple-duo.jpg",
                    caption: `${settings.brideFull} & ${settings.groomFull}`,
                  })
                }
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/couple-duo.jpg"
                  alt={`Potret Kebersamaan ${settings.coupleShort}`}
                />
                <figcaption className="portrait-caption">
                  {settings.coupleShort} • {settings.dateShort}
                </figcaption>
              </figure>

              <figure
                className="portrait-tile"
                onClick={() =>
                  setLightbox({
                    src: "/images/wanti.jpg",
                    caption: settings.brideFull,
                  })
                }
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/wanti.jpg" alt={`Potret ${settings.brideFull}`} />
                <figcaption className="portrait-caption">{settings.brideFull}</figcaption>
              </figure>

              <figure
                className="portrait-tile"
                onClick={() =>
                  setLightbox({
                    src: "/images/ahmad.jpg",
                    caption: settings.groomFull,
                  })
                }
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/ahmad.jpg" alt={`Potret ${settings.groomFull}`} />
                <figcaption className="portrait-caption">{settings.groomFull}</figcaption>
              </figure>
            </div>

            <div className="dresscode-box">
              <h3 className="dresscode-title">Nuansa Warna Busana</h3>
              <p
                style={{
                  fontSize: "12.5px",
                  color: "var(--text-body)",
                  marginTop: 4,
                }}
              >
                Kehadiran Anda adalah yang utama. Bila berkenan selaras, berikut palet
                warna hangat pilihan kami:
              </p>
              <div className="swatches-row">
                <div className="swatch-item">
                  <span className="swatch-circle" style={{ background: "#F7F1E8" }} />
                  <span>Ivory</span>
                </div>
                <div className="swatch-item">
                  <span className="swatch-circle" style={{ background: "#DFC7AD" }} />
                  <span>Champagne</span>
                </div>
                <div className="swatch-item">
                  <span className="swatch-circle" style={{ background: "#A58B7B" }} />
                  <span>Mocha</span>
                </div>
                <div className="swatch-item">
                  <span className="swatch-circle" style={{ background: "#4A3A32" }} />
                  <span>Espresso</span>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 5: DOA PENGANTIN & PENUTUP */}
          <section
            id="sec-penutup"
            className="section-block"
            data-section-label="Penutup"
          >
            <div className="text-center">
              <span className="eyebrow-tag">Doa &amp; Ungkapan Syukur</span>
              <h2 className="section-title">Doa Untuk Kedua Mempelai</h2>
              <p className="section-desc">
                Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila
                Bapak/Ibu/Saudara/i berkenan hadir untuk memberikan doa restu kepada
                kedua mempelai.
              </p>
            </div>

            <div className="prayer-card">
              <p className="prayer-arabic" lang="ar">
                بَارَكَ اللَّهُ لَكَ وَبَارَكَ عَلَيْكَ وَجَمَعَ بَيْنَكُمَا فِي خَيْرٍ
              </p>
              <p className="prayer-translation">
                “Semoga Allah memberkahimu di waktu bahagia dan memberkahimu di waktu
                susah, serta mengumpulkan kalian berdua dalam kebaikan.”
              </p>
              <p className="prayer-source">HR. Abu Dawud &amp; Tirmidzi</p>
            </div>

            <div className="family-honors-card">
              <p className="family-honors-title">Kami Yang Berbahagia</p>

              <div className="family-grid">
                <div className="family-box">
                  <p className="family-side-label">Keluarga Mempelai Wanita</p>
                  <p className="family-names">{settings.familyBrideBox}</p>
                </div>

                <div className="family-box">
                  <p className="family-side-label">Keluarga Mempelai Pria</p>
                  <p className="family-names">{settings.familyGroomBox}</p>
                </div>
              </div>

              <div className="closing-signature">
                <p style={{ fontSize: "12.5px", color: "var(--text-body)" }}>
                  Wassalamu’alaikum Warahmatullahi Wabarakatuh
                </p>
                <p className="closing-script">{settings.coupleShort}</p>
                <p
                  style={{
                    fontSize: "11px",
                    letterSpacing: "0.16em",
                    textTransform: "uppercase",
                    color: "var(--mocha)",
                    fontWeight: 600,
                  }}
                >
                  {settings.dateDisplay} • {settings.brideOrigin}
                </p>
                <p style={{ marginTop: 14, fontSize: "10.5px", color: "var(--text-muted)" }}>
                  Digital Invitation by{" "}
                  <a
                    href="https://bye-do.web.id"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      color: "var(--mocha)",
                      fontWeight: 700,
                      textDecoration: "none",
                      letterSpacing: "0.06em",
                    }}
                  >
                    Bye-Do
                  </a>
                </p>
              </div>
            </div>
          </section>
        </main>
      </div>

      {/* =========================================================
          4. FLOATING BOTTOM SCROLL-SPY NAVIGATION DOCK
          ========================================================= */}
      <nav
        className={`bottom-spy-nav${opened ? " visible" : ""}`}
        id="bottom-spy-nav"
        aria-label="Navigasi bagian undangan"
        style={{ ["--active-index" as string]: String(activeIndex) }}
      >
        <div className="spy-track">
          <div className="spy-glider" aria-hidden="true" />

          <button
            type="button"
            className={`spy-item${activeIndex === 0 ? " active" : ""}`}
            data-target="sec-pembuka"
            aria-current={activeIndex === 0 ? "true" : undefined}
            onClick={() => handleNavClick(0, "sec-pembuka")}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
            <span>Pembuka</span>
          </button>

          <button
            type="button"
            className={`spy-item${activeIndex === 1 ? " active" : ""}`}
            data-target="sec-mempelai"
            aria-current={activeIndex === 1 ? "true" : undefined}
            onClick={() => handleNavClick(1, "sec-mempelai")}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
            </svg>
            <span>Mempelai</span>
          </button>

          <button
            type="button"
            className={`spy-item${activeIndex === 2 ? " active" : ""}`}
            data-target="sec-acara"
            aria-current={activeIndex === 2 ? "true" : undefined}
            onClick={() => handleNavClick(2, "sec-acara")}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
              <line x1="16" x2="16" y1="2" y2="6" />
              <line x1="8" x2="8" y1="2" y2="6" />
              <line x1="3" x2="21" y1="10" y2="10" />
            </svg>
            <span>Acara</span>
          </button>

          <button
            type="button"
            className={`spy-item${activeIndex === 3 ? " active" : ""}`}
            data-target="sec-momen"
            aria-current={activeIndex === 3 ? "true" : undefined}
            onClick={() => handleNavClick(3, "sec-momen")}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
              <circle cx="9" cy="9" r="2" />
              <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
            </svg>
            <span>Momen</span>
          </button>

          <button
            type="button"
            className={`spy-item${activeIndex === 4 ? " active" : ""}`}
            data-target="sec-penutup"
            aria-current={activeIndex === 4 ? "true" : undefined}
            onClick={() => handleNavClick(4, "sec-penutup")}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z" />
            </svg>
            <span>Penutup</span>
          </button>
        </div>
      </nav>

      {/* LIGHTBOX */}
      {lightbox ? (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            className="lightbox-close"
            onClick={() => setLightbox(null)}
            aria-label="Tutup foto"
          >
            &times;
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightbox.src}
            alt={lightbox.caption}
            onClick={(e) => e.stopPropagation()}
          />
          <p className="lightbox-caption">{lightbox.caption}</p>
        </div>
      ) : null}

      {/* TOAST */}
      {toast ? (
        <div className="toast-pill" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
