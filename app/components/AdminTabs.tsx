"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCurrentNav } from "./useCurrentNav";
import { KeyRound, Mail, ScrollText, Users } from "lucide-react";

const items = [
  { href: "/admin/users", label: "用户与角色", icon: Users },
  { href: "/admin/autodl", label: "AutoDL 子账号", icon: Users },
  { href: "/admin/invites", label: "注册邀请码", icon: KeyRound },
  { href: "/admin/mail", label: "邮件服务", icon: Mail },
  { href: "/admin/audit", label: "审计记录", icon: ScrollText },
];

export function AdminTabs() {
  const pathname = usePathname();
  const nav = useCurrentNav(pathname);
  return <nav ref={nav} className="admin-tabs" aria-label="系统管理">
    {items.map(({ href, label, icon: Icon }) => <Link key={href} href={href}
      aria-current={pathname === href ? "page" : undefined} className={pathname === href ? "active" : ""}>
      <Icon size={15} />{label}
    </Link>)}
  </nav>;
}
