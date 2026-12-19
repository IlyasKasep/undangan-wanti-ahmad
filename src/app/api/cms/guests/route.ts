import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/auth";
import { addGuestsBulk, clearAllGuests, getStorageMode, listGuests } from "@/lib/store";

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const guests = await listGuests();
  return NextResponse.json({ guests, storageMode: getStorageMode() });
}

export async function POST(req: Request) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await req.json()) as {
      entries?: Array<{ name: string; phone?: string }>;
      rawLines?: string;
    };

    let entries = Array.isArray(body.entries) ? body.entries : [];
    if (typeof body.rawLines === "string" && body.rawLines.trim()) {
      const parsed = body.rawLines
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const parts = line.split(/[|;]/);
          return {
            name: (parts[0] || "").trim(),
            phone: (parts[1] || "").trim(),
          };
        });
      entries = [...entries, ...parsed];
    }

    const result = await addGuestsBulk(entries);
    return NextResponse.json({
      ok: true,
      added: result.added,
      guests: result.guests,
      storageMode: getStorageMode(),
    });
  } catch {
    return NextResponse.json({ error: "Gagal menambahkan daftar tamu." }, { status: 400 });
  }
}

export async function DELETE() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await clearAllGuests();
  return NextResponse.json({ ok: true, guests: [] });
}
