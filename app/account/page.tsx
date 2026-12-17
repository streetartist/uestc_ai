"use client";
import { useEffect } from "react";
import { SignInPrompt } from "@/app/components/SignInPrompt";
import { AppShell } from "@/app/components/AppShell";
import { useSession } from "@/app/components/SessionProvider";
import { PageLoading } from "@/app/components/ui";
export default function AccountPage() {
  const { user, loading } = useSession();
  useEffect(() => { if (user) window.location.replace(`/people/${user.id}?tab=settings`); }, [user]);
  if (loading || user) return <AppShell title="个人主页"><PageLoading /></AppShell>;
  return <SignInPrompt title="个人主页" next="/account" sticker="insight">登录后查看你的创作、参赛经历和账户设置。</SignInPrompt>;
}
