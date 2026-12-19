import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/auth";
import type { WeddingSettings } from "@/lib/defaults";
import { getStorageMode, getWeddingSettings, updateWeddingSettings } from "@/lib/store";

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const settings = await getWeddingSettings();
  const { customAdminPassword, ...publicSettings } = settings;
  return NextResponse.json({
    settings: publicSettings,
    hasCustomPassword: Boolean(customAdminPassword),
    storageMode: getStorageMode(),
  });
}

export async function PUT(req: Request) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await req.json()) as Partial<WeddingSettings> & {
      newPassword?: string;
    };
    const { newPassword, customAdminPassword: _ignored, ...rest } = body;

    const patch: Partial<WeddingSettings> = { ...rest };
    if (typeof newPassword === "string" && newPassword.trim().length >= 4) {
      patch.customAdminPassword = newPassword.trim();
    }

    const updated = await updateWeddingSettings(patch);
    const { customAdminPassword, ...safeSettings } = updated;
    return NextResponse.json({
      ok: true,
      settings: safeSettings,
      hasCustomPassword: Boolean(customAdminPassword),
      storageMode: getStorageMode(),
    });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan pengaturan." }, { status: 400 });
  }
}
