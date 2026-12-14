import { PrefetchLink as Link } from "@/app/components/PrefetchLink";
import { API_PLATFORM_URL, WIKI_LABEL, WIKI_URL } from "@/app/lib/links";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { ArrowUpRight, ChevronDown, LogOut, Menu, UserRound } from "lucide-react";
import { baseNavigation, useSiteNavigation } from "@/app/components/siteNavigation";
import { ThemeSwitch } from "@/app/components/ThemeSwitch";
import { ClubWordmark } from "./ClubWordmark";
import { MobileNavigation } from "@/app/home/MobileNavigation";

const mainLinks = baseNavigation.filter(({ href }) => href !== "/dashboard" && href !== "/api-platform");
const mobileQuery = "(max-width: 980px)";

export function HomeHeader() {
  const pathname = usePathname();
  function currentLink(href: string): "page" | "location" | undefined {
    if (pathname === href) return "page";
    if (href !== "/" && pathname.startsWith(href + "/")) return "location";
  }

  const { user, loading, openMenu, setOpenMenu, signingOut, handleSignOut, workspaceNavigation } = useSiteNavigation();
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setOpenMenu(null), [setOpenMenu]);

  function toggleMenu() {
    if (openMenu) return closeMenu();
    setOpenMenu(window.matchMedia(mobileQuery).matches ? "mobile" : "account");
  }

  useEffect(() => {
    if (!openMenu) return;
    const viewport = window.matchMedia(mobileQuery);
    viewport.addEventListener("change", closeMenu);
    return () => viewport.removeEventListener("change", closeMenu);
  }, [openMenu, closeMenu]);

  useEffect(() => {
    if (openMenu !== "account") return;
    function dismiss(event: Event) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) closeMenu();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeMenu();
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [openMenu, closeMenu]);

  const accountLinks = user && <nav className="lab-account-links" aria-label="账户与工作区" onClick={closeMenu}>
    <Link href={`/people/${user.id}`}><UserRound size={17} />个人主页</Link>
    {workspaceNavigation.map(({ href, label, icon: Icon }) => (
      <Link key={href} href={href}><Icon size={17} />{label}</Link>
    ))}
    <button type="button" disabled={signingOut} onClick={handleSignOut}>
      <LogOut size={17} />{signingOut ? "正在退出" : "退出登录"}
    </button>
  </nav>;

  return <header className="lab-header">
    <div className="lab-wrap lab-bar">
      <button className="lab-burger" type="button" onClick={toggleMenu}
        aria-label="打开导航" aria-haspopup="dialog" aria-expanded={openMenu === "mobile"}
        aria-controls={openMenu === "mobile" ? "lab-menu-panel" : undefined}>
        <Menu size={22} strokeWidth={1.6} aria-hidden="true" />
      </button>
      <Link className="lab-brand" href="/" aria-label="UESTC AI 社首页">
        <ClubWordmark priority />
      </Link>
      <nav className="lab-nav" aria-label="主导航">
        {mainLinks.map(({ href, label }) => (
          <Link key={href} href={href} aria-current={currentLink(href)}>
            {label}{currentLink(href) && <span className="lab-nav-indicator" aria-hidden="true" />}
          </Link>
        ))}
      </nav>
      <div className="lab-account">
        <a className="lab-platform" href={API_PLATFORM_URL}>API 平台<ArrowUpRight size={15} /></a>
        <a className="lab-platform lab-wiki" href={WIKI_URL} target="_blank" rel="noopener noreferrer">{WIKI_LABEL}<ArrowUpRight size={15} /></a>
        <Link className="lab-workspace" href="/dashboard">工作台</Link>
        <ThemeSwitch />
        {loading ? <span className="lab-account-placeholder" aria-label="正在确认账户" /> : !user &&
          <Link className="lab-login" href="/login">登录</Link>}
        {user && <div className="lab-menu" ref={menu}>
          <button className="lab-user" type="button" ref={trigger} onClick={toggleMenu}
            aria-expanded={Boolean(openMenu)} aria-controls={openMenu ? "lab-menu-panel" : undefined}
            aria-label={openMenu === "account" ? "关闭导航" : "账户与导航"}>
            <span>{user.name.slice(0, 1)}</span><ChevronDown size={16} />
          </button>
          {openMenu === "account" && <div className="lab-panel" id="lab-menu-panel">{accountLinks}</div>}
        </div>}
      </div>
    </div>
    {openMenu === "mobile" && <MobileNavigation close={closeMenu} currentLink={currentLink}>
      {accountLinks ?? (!loading && <Link href="/login" onClick={closeMenu}>登录</Link>)}
    </MobileNavigation>}
  </header>;
}
