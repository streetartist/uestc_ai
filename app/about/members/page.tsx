import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { RevealSection } from "@/app/components/RevealSection";
import { frontendContributor, siteAuthor } from "@/app/lib/siteCredits";
import { StatusMascot } from "@/app/components/StatusMascot";
import { mascotMoods } from "@/app/lib/mascot";
import { AboutShell } from "../AboutShell";
import { ArticleCredits } from "./ArticleCredits";

const stickers = ["morning", "thinking", "idea", "go", "love", "roger", "tea", "yay", "off-work"] as const;
const introduction = ["从编辑每一期专题到搭建这个网站，", "我们一起记录成电的研究与创作。"];

export const metadata: Metadata = {
  title: "认识成员 | UESTC AI 社",
  description: introduction.join(""),
};

export default function MembersPage() {
  return <AboutShell title="认识成员" introduction={introduction}>
    <RevealSection className="about-feature about-team" aria-label="内容与网站团队">
      <div className="about-feature-text" data-reveal-item>
        <ArticleCredits />
        <h2 id="team-title">网站制作团队</h2>
        <dl>
          <div>
            <dt>作者</dt>
            <dd>{siteAuthor}</dd>
          </div>
          <div>
            <dt>前端协助</dt>
            <dd>
              <a href={frontendContributor.href} target="_blank" rel="noopener noreferrer">
                {frontendContributor.name}
                <span className="about-github">GitHub <ArrowUpRight size={16} aria-hidden="true" /></span>
                <span className="sr-only">（在新标签页打开）</span>
              </a>
            </dd>
          </div>
        </dl>
        <div className="lab-event-actions">
          <Link className="lab-event-action" href="/about">关于我们</Link>
          <Link href="/about/changelog">更新日志<ChevronRight size={15} aria-hidden="true" /></Link>
        </div>
      </div>
      <figure data-reveal-item>
        <div className="team-stickers">
          {stickers.map(mood => <Link key={mood} href={`/preview/mascot?mood=${mood}`}
            aria-label={`查看 AI 娘表情 · ${mascotMoods[mood]}`}>
            <StatusMascot mood={mood} still={mood !== "love"} />
          </Link>)}
        </div>
        <figcaption><Link href="/preview/mascot">AI 娘表情集 <ArrowUpRight size={14} aria-hidden="true" /></Link></figcaption>
      </figure>
    </RevealSection>
  </AboutShell>;
}
