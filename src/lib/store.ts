import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import {
  DEFAULT_WEDDING_SETTINGS,
  type GuestRecord,
  normalizePhone,
  slugifyGuestName,
  type WeddingSettings,
} from "./defaults";

export type StorageMode = "postgres" | "local";

function getDatabaseUrl(): string {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    ""
  ).trim();
}

export function getStorageMode(): StorageMode {
  return getDatabaseUrl() ? "postgres" : "local";
}

// ============================================================================
// 1. POSTGRESQL AUTO-BOOTSTRAPPING POOL (ZERO MANUAL MIGRATION NEEDED)
// ============================================================================
declare global {
  var __waWeddingPool: Pool | undefined;
  var __waWeddingDbReady: Promise<void> | undefined;
}

function getPool(): Pool {
  if (!global.__waWeddingPool) {
    const connectionString = getDatabaseUrl();
    const isLocal =
      connectionString.includes("localhost") || connectionString.includes("127.0.0.1");
    global.__waWeddingPool = new Pool({
      connectionString,
      max: 5,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
  }
  return global.__waWeddingPool;
}

async function ensurePostgresSchema(): Promise<void> {
  if (!global.__waWeddingDbReady) {
    global.__waWeddingDbReady = (async () => {
      const pool = getPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS public.wanti_ahmad_settings (
          id TEXT PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS public.wanti_ahmad_guests (
          id TEXT PRIMARY KEY,
          slug TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          phone TEXT NOT NULL DEFAULT '',
          sent BOOLEAN NOT NULL DEFAULT FALSE,
          sent_at TIMESTAMPTZ,
          opened_count INTEGER NOT NULL DEFAULT 0,
          last_opened_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
    })().catch((err) => {
      global.__waWeddingDbReady = undefined;
      throw err;
    });
  }
  await global.__waWeddingDbReady;
}

// ============================================================================
// 2. LOCAL FILE FALLBACK (FOR LOCAL DEV OR PRE-DB VERCEL PREVIEW)
// ============================================================================
interface LocalStoreFile {
  settings: WeddingSettings;
  guests: GuestRecord[];
}

function getLocalFilePath(): string {
  if (process.env.VERCEL) {
    return path.join("/tmp", "wanti-ahmad-cms-store.json");
  }
  return path.join(process.cwd(), "data", "cms-store.json");
}

function readLocalStore(): LocalStoreFile {
  const filePath = getLocalFilePath();
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, "utf8");
      const parsed = JSON.parse(raw) as Partial<LocalStoreFile>;
      return {
        settings: { ...DEFAULT_WEDDING_SETTINGS, ...(parsed.settings || {}) },
        guests: Array.isArray(parsed.guests) ? parsed.guests : [],
      };
    }
  } catch {
    // ignore corrupt local store and recreate cleanly
  }
  return {
    settings: { ...DEFAULT_WEDDING_SETTINGS },
    guests: [],
  };
}

function writeLocalStore(store: LocalStoreFile): void {
  const filePath = getLocalFilePath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(store, null, 2), "utf8");
}

// ============================================================================
// 3. UNIFIED REPOSITORY API
// ============================================================================
function mapPgGuest(row: Record<string, unknown>): GuestRecord {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    phone: String(row.phone || ""),
    sent: Boolean(row.sent),
    sentAt: row.sent_at ? new Date(String(row.sent_at)).toISOString() : null,
    openedCount: Number(row.opened_count || 0),
    lastOpenedAt: row.last_opened_at ? new Date(String(row.last_opened_at)).toISOString() : null,
    createdAt: row.created_at
      ? new Date(String(row.created_at)).toISOString()
      : new Date().toISOString(),
  };
}

export async function getWeddingSettings(): Promise<WeddingSettings> {
  if (getStorageMode() === "postgres") {
    try {
      await ensurePostgresSchema();
      const pool = getPool();
      const res = await pool.query(
        `SELECT data FROM public.wanti_ahmad_settings WHERE id = 'primary' LIMIT 1`,
      );
      if (res.rows.length > 0 && res.rows[0].data) {
        return {
          ...DEFAULT_WEDDING_SETTINGS,
          ...(res.rows[0].data as Partial<WeddingSettings>),
        };
      }
      await pool.query(
        `INSERT INTO public.wanti_ahmad_settings (id, data) VALUES ('primary', $1::jsonb)
         ON CONFLICT (id) DO NOTHING`,
        [JSON.stringify(DEFAULT_WEDDING_SETTINGS)],
      );
      return { ...DEFAULT_WEDDING_SETTINGS };
    } catch (err) {
      console.error("Postgres getWeddingSettings error, falling back to defaults:", err);
      return { ...DEFAULT_WEDDING_SETTINGS };
    }
  }

  return readLocalStore().settings;
}

export async function updateWeddingSettings(
  patch: Partial<WeddingSettings>,
): Promise<WeddingSettings> {
  const current = await getWeddingSettings();
  const merged: WeddingSettings = {
    ...current,
    ...patch,
  };

  if (getStorageMode() === "postgres") {
    await ensurePostgresSchema();
    const pool = getPool();
    await pool.query(
      `INSERT INTO public.wanti_ahmad_settings (id, data, updated_at)
       VALUES ('primary', $1::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [JSON.stringify(merged)],
    );
    return merged;
  }

  const store = readLocalStore();
  store.settings = merged;
  writeLocalStore(store);
  return merged;
}

export async function listGuests(): Promise<GuestRecord[]> {
  if (getStorageMode() === "postgres") {
    await ensurePostgresSchema();
    const pool = getPool();
    const res = await pool.query(
      `SELECT * FROM public.wanti_ahmad_guests ORDER BY created_at ASC`,
    );
    return res.rows.map(mapPgGuest);
  }

  return readLocalStore().guests;
}

export async function getGuestBySlug(slug: string): Promise<GuestRecord | null> {
  const clean = slug.trim().toLowerCase();
  if (!clean) return null;

  if (getStorageMode() === "postgres") {
    try {
      await ensurePostgresSchema();
      const pool = getPool();
      const res = await pool.query(
        `SELECT * FROM public.wanti_ahmad_guests WHERE slug = $1 LIMIT 1`,
        [clean],
      );
      return res.rows[0] ? mapPgGuest(res.rows[0]) : null;
    } catch {
      return null;
    }
  }

  const store = readLocalStore();
  return store.guests.find((g) => g.slug === clean) || null;
}

export async function recordGuestOpen(slug: string): Promise<GuestRecord | null> {
  const clean = slug.trim().toLowerCase();
  if (!clean) return null;

  if (getStorageMode() === "postgres") {
    try {
      await ensurePostgresSchema();
      const pool = getPool();
      const res = await pool.query(
        `UPDATE public.wanti_ahmad_guests
         SET opened_count = opened_count + 1, last_opened_at = NOW()
         WHERE slug = $1
         RETURNING *`,
        [clean],
      );
      return res.rows[0] ? mapPgGuest(res.rows[0]) : null;
    } catch {
      return null;
    }
  }

  const store = readLocalStore();
  const found = store.guests.find((g) => g.slug === clean);
  if (!found) return null;
  found.openedCount = (found.openedCount || 0) + 1;
  found.lastOpenedAt = new Date().toISOString();
  writeLocalStore(store);
  return found;
}

export async function addGuestsBulk(
  entries: Array<{ name: string; phone?: string }>,
): Promise<{ added: number; guests: GuestRecord[] }> {
  const existing = await listGuests();
  const existingNames = new Set(existing.map((g) => g.name.trim().toLowerCase()));
  const usedSlugs = new Set(existing.map((g) => g.slug));

  const toInsert: GuestRecord[] = [];
  for (const item of entries) {
    const cleanName = (item.name || "").trim();
    if (!cleanName) continue;
    const lower = cleanName.toLowerCase();
    if (existingNames.has(lower)) continue;

    const baseSlug = slugifyGuestName(cleanName);
    let candidate = baseSlug;
    let suffix = 2;
    while (usedSlugs.has(candidate)) {
      candidate = `${baseSlug}-${suffix}`;
      suffix++;
    }

    existingNames.add(lower);
    usedSlugs.add(candidate);

    toInsert.push({
      id: crypto.randomUUID(),
      slug: candidate,
      name: cleanName,
      phone: normalizePhone(item.phone),
      sent: false,
      sentAt: null,
      openedCount: 0,
      lastOpenedAt: null,
      createdAt: new Date().toISOString(),
    });
  }

  if (toInsert.length === 0) {
    return { added: 0, guests: existing };
  }

  if (getStorageMode() === "postgres") {
    await ensurePostgresSchema();
    const pool = getPool();
    for (const g of toInsert) {
      await pool.query(
        `INSERT INTO public.wanti_ahmad_guests (id, slug, name, phone, sent, sent_at, opened_count, last_opened_at, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (slug) DO NOTHING`,
        [
          g.id,
          g.slug,
          g.name,
          g.phone,
          g.sent,
          g.sentAt,
          g.openedCount,
          g.lastOpenedAt,
          g.createdAt,
        ],
      );
    }
    return { added: toInsert.length, guests: await listGuests() };
  }

  const store = readLocalStore();
  store.guests.push(...toInsert);
  writeLocalStore(store);
  return { added: toInsert.length, guests: store.guests };
}

export async function updateGuest(
  id: string,
  patch: { name?: string; phone?: string; sent?: boolean },
): Promise<GuestRecord | null> {
  if (getStorageMode() === "postgres") {
    await ensurePostgresSchema();
    const pool = getPool();
    const curRes = await pool.query(
      `SELECT * FROM public.wanti_ahmad_guests WHERE id = $1 LIMIT 1`,
      [id],
    );
    if (curRes.rows.length === 0) return null;
    const cur = mapPgGuest(curRes.rows[0]);

    const nextName = patch.name !== undefined ? patch.name.trim() || cur.name : cur.name;
    const nextPhone = patch.phone !== undefined ? normalizePhone(patch.phone) : cur.phone;
    const nextSent = patch.sent !== undefined ? Boolean(patch.sent) : cur.sent;
    const nextSentAt =
      patch.sent !== undefined ? (nextSent ? new Date().toISOString() : null) : cur.sentAt;

    const upd = await pool.query(
      `UPDATE public.wanti_ahmad_guests
       SET name = $2, phone = $3, sent = $4, sent_at = $5
       WHERE id = $1
       RETURNING *`,
      [id, nextName, nextPhone, nextSent, nextSentAt],
    );
    return upd.rows[0] ? mapPgGuest(upd.rows[0]) : null;
  }

  const store = readLocalStore();
  const target = store.guests.find((g) => g.id === id);
  if (!target) return null;
  if (patch.name !== undefined && patch.name.trim()) {
    target.name = patch.name.trim();
  }
  if (patch.phone !== undefined) {
    target.phone = normalizePhone(patch.phone);
  }
  if (patch.sent !== undefined) {
    target.sent = Boolean(patch.sent);
    target.sentAt = target.sent ? new Date().toISOString() : null;
  }
  writeLocalStore(store);
  return target;
}

export async function deleteGuest(id: string): Promise<boolean> {
  if (getStorageMode() === "postgres") {
    await ensurePostgresSchema();
    const pool = getPool();
    const res = await pool.query(`DELETE FROM public.wanti_ahmad_guests WHERE id = $1`, [id]);
    return (res.rowCount || 0) > 0;
  }

  const store = readLocalStore();
  const before = store.guests.length;
  store.guests = store.guests.filter((g) => g.id !== id);
  writeLocalStore(store);
  return store.guests.length < before;
}

export async function clearAllGuests(): Promise<void> {
  if (getStorageMode() === "postgres") {
    await ensurePostgresSchema();
    const pool = getPool();
    await pool.query(`DELETE FROM public.wanti_ahmad_guests`);
    return;
  }

  const store = readLocalStore();
  store.guests = [];
  writeLocalStore(store);
}
