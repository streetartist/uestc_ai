import { PrefetchLink as Link } from "@/app/components/PrefetchLink";
import { API_PLATFORM_URL, WIKI_LABEL, WIKI_URL } from "@/app/lib/links";
import {
  BookMarked, BookOpen, Cable, FileText, FolderArchive, LogIn, MapPin, Newspaper,
  PenLine, Scale, Swords, Trophy, UserRound, Users,
} from "lucide-react";
import { ThemeSwitch } from "@/app/components/ThemeSwitch";
import { FooterCodeDivider } from "@/app/components/FooterCodeDivider";
import { EasterEggEntrance } from "@/app/components/EasterEggEntrance";
import { useSession } from "@/app/components/SessionProvider";
import { frontendContributor, siteAuthor } from "@/app/lib/siteCredits";
import { ClubWordmark } from "./ClubWordmark";
import "./footer.css";

const groups = [
  { title: "探索", links: [
    { href: "/competitions", label: "比赛", icon: Trophy },
    { href: "/problems", label: "题库", icon: BookOpen },
    { href: "/arena", label: "AI 竞技场", icon: Swords },
    { href: "/works", label: "作品", icon: FolderArchive },
    { href: "/leaderboard", label: "榜单", icon: Scale },
  ] },
  { title: "社区", links: [
    { href: "/news", label: "最新动态", icon: Newspaper },
    { href: "/about", label: "关于我们", icon: Users },
    { href: "/about/members", label: "认识成员", icon: UserRound },
    { href: "/about/changelog", label: "更新日志", icon: FileText },
  ] },
  { title: "参与", links: [
    { href: "/competitions", label: "加入赛事", icon: Trophy },
    { href: "/works", label: "浏览作品", icon: FolderArchive },
    { href: "/contribute", label: "分享文章与作品", icon: PenLine },
  ] },
  { title: "工具", links: [
    { href: API_PLATFORM_URL, label: "API 平台", icon: Cable },
    { href: WIKI_URL, label: WIKI_LABEL, icon: BookMarked },
  ] },
];

export function HomeFooter() {
  const { user } = useSession();
  const account = { title: "账户", links: [
    { href: "/dashboard", label: "个人工作台", icon: FileText },
    user ? { href: `/people/${user.id}`, label: "个人主页", icon: UserRound }
      : { href: "/login", label: "登录账户", icon: LogIn },
  ] };

  return <footer className="lab-footer" id="footer">
    <div className="lab-footer-inner">
      <div className="lab-footer-main">
        <div className="lab-footer-brand">
          <Link className="lab-footer-lockup" href="/about" aria-label="了解 UESTC AI 社">
            <ClubWordmark />
          </Link>
          <strong>共同塑造<br />AI 的未来<span>。</span></strong>
          <p><span>从科学发现到艺术创作，</span>我们<span>在成电</span>一起<span>探索 AI</span> 能为人们做什么。</p>
          <span className="lab-footer-location"><MapPin size={15} strokeWidth={1.6} aria-hidden="true" />成都 · 电子科技大学</span>
        </div>
        <nav aria-label="页脚导航">
          {[...groups, account].map(({ title, links }) => (
            <section key={title}>
              <h2>{title}</h2>
              {links.map(({ href, label, icon: Icon }) => {
                const content = <><Icon aria-hidden="true" size={24} strokeWidth={1.45} />{label}</>;
                return href.startsWith("https://")
                  ? <a key={href} href={href} target="_blank" rel="noopener noreferrer">{content}<span className="sr-only">（在新标签页打开）</span></a>
                  : <Link key={href} href={href}>{content}</Link>;
              })}
            </section>
          ))}
        </nav>
      </div>
      <div className="lab-footer-bottom">
        <FooterCodeDivider />
        <Link href="/" className="lab-footer-name">UESTC AI 社</Link>
        <p>
          <span>© 2026 UESTC AI 社</span>
          <span>作者：{siteAuthor}</span>
          <span>前端协助 <a href={frontendContributor.href} target="_blank" rel="noopener noreferrer">{frontendContributor.name}</a></span>
        </p>
        <ThemeSwitch />
      </div>
    </div>
    <EasterEggEntrance />
  </footer>;
}
