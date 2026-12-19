import { NextResponse } from "next/server";
import {
  createSessionToken,
  getDefaultPassword,
  getExpectedUsername,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { getWeddingSettings } from "@/lib/store";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { username?: string; password?: string };
    const username = (body.username || "").trim();
    const password = (body.password || "").trim();

    const expectedUser = getExpectedUsername();
    const settings = await getWeddingSettings();
    const activePassword = (settings.customAdminPassword || getDefaultPassword()).trim();

    if (
      username.toLowerCase() !== expectedUser.toLowerCase() ||
      password !== activePassword
    ) {
      return NextResponse.json(
        { error: "Username atau password CMS tidak sesuai." },
        { status: 401 },
      );
    }

    const token = createSessionToken(expectedUser);
    const res = NextResponse.json({ ok: true, username: expectedUser });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Gagal memproses login." }, { status: 400 });
  }
}
