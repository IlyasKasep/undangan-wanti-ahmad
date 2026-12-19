import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoginFormClient from "@/components/LoginFormClient";
import { getAuthenticatedSession } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Login CMS • Undangan Wanti & Ahmad",
  robots: { index: false, follow: false },
};

export default async function LoginPage() {
  const session = await getAuthenticatedSession();
  if (session) {
    redirect("/admin");
  }
  return <LoginFormClient />;
}
