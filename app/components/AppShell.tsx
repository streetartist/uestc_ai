"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useCurrentNav } from "./useCurrentNav";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { LabShell } from "@/app/home/LabShell";
import { useSession } from "./SessionProvider";
import { workspaceLinks } from "./siteNavigation";
import { StatusMascot } from "./StatusMascot";

type AppShellProps = {
  children: React.ReactNode;
  title: string;
  eyebrow?: string;
  heading?: React.ReactNode;
  back?: { href: string; label: string };
  actions?: React.ReactNode;
  variant?: "detail";
};

function WorkspaceNav({ pathname }: { pathname: string }) {
  const { user } = useSession();
  const links = workspaceLinks(user);
  const nav = useCurrentNav(pathname, links.length > 0);
  if (!links.length) return null;
  const current = pathname.startsWith("/admin/") ? "/admin/users"
    : pathname.startsWith("/manage/problems/") ? "/manage/competitions"
    : pathname === "/editor" ? "/manage/content" : pathname;
  return <nav ref={nav} className="workspace-nav" aria-label="工作区导航">
    {[{ href: "/dashboard", label: "我的工作台" }, ...links].map(({ href, label }) =>
      <Link href={href} key={href} aria-current={current === href || current.startsWith(href + "/") ? "location" : undefined}>{label}</Link>)}
  </nav>;
}

export function WorkspaceAccess({ message }: { message: string }) {
  const { user } = useSession();
  const path = usePathname();
  const params = useSearchParams().toString();
  const next = path + (params ? "?" + params : "");
  return <div className="site-prompt">
    <StatusMascot mood={user ? "thinking" : "waiting"} />
    <h2>{user ? "此工作区需要相应权限" : "登录后进入工作区"}</h2>
    <p>{user ? message : "请使用已获授权的社团账户登录。"}</p>
    <Link className="primary-button" href={user ? "/dashboard" : `/login?next=${encodeURIComponent(next)}`}>
      {user ? "返回我的工作台" : "登录账户"}<ArrowRight size={16} />
    </Link>
  </div>;
}

export function AppShell({ children, title, eyebrow, heading, actions, back, variant }: AppShellProps) {
  const pathname = usePathname();
  const area = pathname.split("/")[1];
  const workspace = ["manage", "admin", "editor", "review", "dashboard"].includes(area);
  const detail = variant === "detail";
  return <LabShell pageTitle={title}>
    <div className={`lab-wrap site-page${detail ? " public-detail-shell" : " workspace-page"}`} data-area={area}>
      {workspace && <WorkspaceNav pathname={pathname} />}
      {heading ?? <header className="site-heading">
        <div>
          {back && <Link className="site-back" href={back.href}><ArrowLeft size={16} />{back.label}</Link>}
          {eyebrow && <span className="site-context">{eyebrow}</span>}
          <h1>{title}</h1>
        </div>
        {actions && <div className="page-title-actions">{actions}</div>}
      </header>}
      {children}
    </div>
  </LabShell>;
}
