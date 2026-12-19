import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/auth";
import { deleteGuest, updateGuest } from "@/lib/store";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { id } = await context.params;
    const body = (await req.json()) as {
      name?: string;
      phone?: string;
      sent?: boolean;
    };
    const updated = await updateGuest(id, body);
    if (!updated) {
      return NextResponse.json({ error: "Tamu tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, guest: updated });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui tamu." }, { status: 400 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const deleted = await deleteGuest(id);
  return NextResponse.json({ ok: deleted });
}
