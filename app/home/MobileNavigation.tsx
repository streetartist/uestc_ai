import { PrefetchLink as Link } from "@/app/components/PrefetchLink";
import { API_PLATFORM_URL, WIKI_LABEL, WIKI_URL } from "@/app/lib/links";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, Sparkle, X } from "lucide-react";
import { ClubWordmark } from "./ClubWordmark";
import "./mobile-navigation.css";

const groups = [
  { id: "events", label: "赛事", links: [
    { href: "/competitions", label: "全部比赛" },
    { href: "/problems", label: "题库" },
    { href: "/arena", label: "AI 竞技场" },
    { href: "/leaderboard", label: "榜单" },
  ] },
  { id: "works", label: "作品", links: [
    { href: "/works", label: "浏览作品" },
    { href: "/contribute?kind=work", label: "分享作品" },
  ] },
  { id: "news", label: "资讯", links: [
    { href: "/news", label: "最新资讯" },
    { href: "/contribute", label: "发表文章" },
  ] },
  { id: "about", label: "关于我们", links: [
    { href: "/about", label: "社团介绍" },
    { href: "/about/members", label: "认识成员" },
    { href: "/about/changelog", label: "更新日志" },
    { href: "/about/links", label: "友情链接" },
  ] },
];

type MobileNavigationProps = {
  children: ReactNode;
  close: () => void;
  currentLink: (href: string) => "page" | "location" | undefined;
};

export function MobileNavigation({ children, close, currentLink }: MobileNavigationProps) {
  const panel = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  useLayoutEffect(() => {
    const dialog = panel.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  function disclosure(id: string) {
    return {
      "aria-expanded": expanded === id,
      "aria-controls": `mobile-links-${id}`,
      onClick: () => setExpanded(expanded === id ? null : id),
    };
  }

  return <dialog ref={panel} id="lab-menu-panel" className="mobile-navigation" aria-label="网站导航" onCancel={close}>
    <div className="mobile-navigation-bar">
      <button type="button" className="mobile-close" aria-label="关闭导航" onClick={close}>
        <X strokeWidth={1.5} aria-hidden="true" />
      </button>
      <button type="button" className="lab-brand mobile-brand" aria-label="UESTC AI 首页与账户" {...disclosure("account")}>
        <ClubWordmark />
        <span><ChevronDown size={16} aria-hidden="true" /></span>
      </button>
    </div>
    <div className="mobile-submenu" id="mobile-links-account" inert={expanded !== "account"}>
      <div>
        <Link href="/" onClick={close} aria-current={currentLink("/")}>首页</Link>
        {children}
      </div>
    </div>
    <nav className="mobile-sections" aria-label="移动导航">
      {groups.map(({ id, label, links }) => (
        <div key={id}>
          <button type="button" className="mobile-section-toggle" {...disclosure(id)}>
            {label}<span><ChevronDown aria-hidden="true" /></span>
          </button>
          <div className="mobile-submenu" id={`mobile-links-${id}`} inert={expanded !== id}>
            <div>
              {links.map(({ href, label }) => (
                <Link key={href} href={href} onClick={close} aria-current={currentLink(href)}>{label}</Link>
              ))}
            </div>
          </div>
        </div>
      ))}
      <div className="mobile-shortcuts">
        <Link href="/dashboard" onClick={close} aria-current={currentLink("/dashboard")}>工作台</Link>
        <a href={WIKI_URL} target="_blank" rel="noopener noreferrer" onClick={close}>{WIKI_LABEL}</a>
        <a href={API_PLATFORM_URL} onClick={close}>
          API 平台<span><Sparkle fill="currentColor" strokeWidth={1} aria-hidden="true" /></span>
        </a>
      </div>
    </nav>
  </dialog>;
}
