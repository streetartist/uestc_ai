"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookOpen, Cable, FileText, FolderArchive, Home, ListChecks, Newspaper,
  PenLine, Scale, Swords, Trophy, UserRound, Users,
} from "lucide-react";
import { useSession } from "@/app/components/SessionProvider";
import { useToast } from "@/app/components/ToastProvider";
import { formatApiError } from "@/app/lib/api";
import type { User } from "@/app/lib/domain";

export const baseNavigation = [
  { href: "/", label: "首页", icon: Home },
  { href: "/competitions", label: "比赛", icon: Trophy },
  { href: "/problems", label: "题库", icon: BookOpen },
  { href: "/arena", label: "竞技场", icon: Swords },
  { href: "/works", label: "作品", icon: FolderArchive },
  { href: "/leaderboard", label: "榜单", icon: Scale },
  { href: "/news", label: "资讯", icon: Newspaper },
  { href: "/about", label: "关于我们", icon: Users },
  { href: "/dashboard", label: "工作台", icon: FileText },
  { href: "/api-platform", label: "API 平台", icon: Cable },
];

export function workspaceLinks(user: User | null) {
  return [
    ...(user && ["organizer", "admin"].includes(user.role)
      ? [{ href: "/manage/competitions", label: "赛事管理", icon: Trophy },
         { href: "/manage/checkpoints", label: "进度反馈", icon: ListChecks }]
      : []),
    ...(user && ["editor", "organizer", "admin"].includes(user.role)
      ? [{ href: "/manage/content", label: "内容发布", icon: PenLine }]
      : []),
    ...(user && ["reviewer", "admin"].includes(user.role)
      ? [{ href: "/review", label: "评审工作台", icon: Users }]
      : []),
    ...(user && ["organizer", "admin"].includes(user.role)
      ? [{ href: "/manage/works", label: "作品展示", icon: FolderArchive }]
      : []),
    ...(user?.role === "admin"
      ? [{ href: "/admin/users", label: "系统管理", icon: UserRound }]
      : []),
  ];
}

export function useSiteNavigation() {
  const router = useRouter();
  const { user, loading, signOut } = useSession();
  const toast = useToast();
  const [openMenu, setOpenMenu] = useState<"mobile" | "account" | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const message = window.sessionStorage.getItem("uestc-ai-flash");
    if (!message) return;
    window.sessionStorage.removeItem("uestc-ai-flash");
    toast.success(message);
  }, [toast]);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      setOpenMenu(null);
      window.sessionStorage.setItem("uestc-ai-flash", "已退出登录，已返回首页");
      router.push("/");
    } catch (error) {
      toast.error(`退出失败：${formatApiError(error)}`);
    } finally {
      setSigningOut(false);
    }
  }

  return { user, loading, openMenu, setOpenMenu, signingOut, handleSignOut, workspaceNavigation: workspaceLinks(user) };
}
