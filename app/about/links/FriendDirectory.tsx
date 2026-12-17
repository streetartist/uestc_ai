"use client";

import { useRef, useState } from "react";
import { BookOpen, CodeXml, GitFork, GraduationCap, Link2, MessagesSquare, Search, Terminal } from "lucide-react";
import { RevealSection } from "@/app/components/RevealSection";
import { StatusMascot } from "@/app/components/StatusMascot";
import { categories, type Category, sites } from "./sites";
import { LinkExchange } from "./LinkExchange";

const paths = [
  { category: "校园社区", color: "var(--coral)", left: MessagesSquare, right: GraduationCap, x: 112, y: 52,
    d: "M112 52H145C213 52 175 126 260 126H300" },
  { category: "开源项目", color: "var(--sage)", left: GitFork, right: CodeXml, x: 48, y: 146,
    d: "M48 146H300" },
  { category: "社团站点", color: "var(--violet)", left: BookOpen, right: Terminal, x: 112, y: 240,
    d: "M112 240H145C213 240 175 166 260 166H300" },
] as const;

function LinkMap({ active }: { active: Category | "全部" }) {
  return <div className="friend-map" aria-hidden="true">
    <svg viewBox="0 0 600 292" fill="none">
      {paths.map(({ category, color, left: Left, right: Right, x, y, d }) =>
        <g key={category} color={color} opacity={active === "全部" || active === category ? 1 : .24}>
          <g stroke="currentColor" strokeWidth="1.6">
            {[false, true].map(mirror =>
              <g key={String(mirror)} transform={mirror ? "translate(600 0) scale(-1 1)" : undefined}>
                <path d={d} opacity=".5" />
                <path className="friend-pulse" d={d} pathLength="100" strokeLinecap="round" />
                <circle cx={x} cy={y} r="26" fill="var(--bg)" strokeOpacity=".38" />
                <circle cx={x} cy={y} r="25" fill="currentColor" fillOpacity=".08" stroke="none" />
              </g>
            )}
          </g>
          <Left x={x - 12} y={y - 12} strokeWidth={1.7} />
          <Right x={600 - x - 12} y={y - 12} strokeWidth={1.7} />
        </g>
      )}
    </svg>
    <StatusMascot mood="love" still />
  </div>;
}

export function FriendDirectory({ description }: { description: string }) {
  const [category, setCategory] = useState<Category | "全部">("全部");
  const [search, setSearch] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const term = search.trim().toLowerCase();
  const results = sites.filter(site => (category === "全部" || site.category === category)
    && [site.name, site.description, site.href].some(field => field.toLowerCase().includes(term)));

  return <div className="lab-wrap lab-about friend-page">
    <header className="friend-hero">
      <div className="about-intro">
        <span>UESTC AI</span>
        <h1>友情链接</h1>
        <p>{description}</p>
        <LinkExchange />
      </div>
      <LinkMap active={category} />
    </header>

    <section className="friend-directory" aria-label="友链目录">
      <div className="friend-tools">
        <div role="group" aria-label="按分类筛选">
          {(["全部", ...categories] as const).map(label =>
            <button type="button" key={label} aria-pressed={category === label} onClick={() => setCategory(label)}>
              {label}
            </button>
          )}
        </div>
        <label className="friend-search">
          <Search size={18} aria-hidden="true" />
          <input ref={input} type="search" value={search} onChange={event => setSearch(event.target.value)}
            aria-label="搜索友链" placeholder="搜索站点" />
        </label>
      </div>
      <span role="status" className="sr-only">找到 {results.length} 个站点</span>
      {results.length ? <RevealSection className="friend-results" aria-label="站点列表">
        {results.map(site =>
          <a key={site.href} data-reveal-item href={site.href} title={new URL(site.href).hostname}
            target="_blank" rel="noopener noreferrer">
            <span className="friend-mark" aria-hidden="true">{site.mark}</span>
            <h2>{site.name}</h2>
            <p>{site.description}</p>
            <span className="sr-only">（在新标签页打开）</span>
          </a>
        )}
      </RevealSection> : <div className="friend-empty">
        <StatusMascot mood="not-found" still />
        <p>没有找到匹配的站点</p>
        <button type="button" onClick={() => {
          setSearch("");
          setCategory("全部");
          input.current?.focus();
        }}><Link2 size={16} aria-hidden="true" />查看全部友链</button>
      </div>}
    </section>
  </div>;
}
