import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { RevealSection } from "@/app/components/RevealSection";
import { StatusMascot, type MascotMood } from "@/app/components/StatusMascot";
import { LabMark } from "@/app/home/LabMark";
import { AboutShell } from "./AboutShell";

const introduction = [
  "我们是电子科技大学 AI 社，",
  "一个由学生共建的人工智能社区。",
  "从成电出发，我们探索 AI 如何拓展人类认知与创造的边界。",
];

export const metadata: Metadata = {
  title: "关于我们 | UESTC AI 社",
  description: introduction.join(""),
};

function NetworkMark() {
  const layers = [
    { x: 6, nodes: [12, 28, 44], active: 28 },
    { x: 28, nodes: [6, 21, 35, 50], active: 21 },
    { x: 50, nodes: [16, 40], active: 16 },
  ];

  return <>
    <g opacity=".48" strokeWidth="1.2">
      {layers.slice(1).map(({ x, nodes }, i) => (
        <path key={x} d={nodes.map(y => layers[i].nodes.map(from =>
          `M${layers[i].x} ${from}L${x} ${y}`).join("")).join("")} />
      ))}
    </g>
    <polyline points={layers.map(({ x, active }) => `${x},${active}`).join(" ")} />
    {layers.map(({ x, nodes, active }) => (
      <g key={x} fill="var(--bg)">
        {nodes.map(y => <circle key={y} cx={x} cy={y} r="4" />)}
        <circle cx={x} cy={active} r="1.6" fill="currentColor" stroke="none" />
      </g>
    ))}
  </>;
}

const directions = [
  {
    title: "模型研究",
    description: "给同一道题换几种问法，用对照实验找出影响模型判断的细节。",
    mark: <NetworkMark />,
  },
  {
    title: "应用开发",
    description: "用课程讲义搭建问答助手，让同学们从每条回答一键跳转到讲义原文。",
    mark: <>
      <rect x="2.5" y="5" width="45" height="37" rx="4.5" />
      <path d="M2.5 14h45" opacity=".65" />
      <path d="M8 9.5h.1m4.4 0h.1m4.4 0h.1" strokeWidth="2.4" />
      <path d="m12 24-4 4 4 4m10-8 4 4-4 4m-3-10-4 12" />
      <path d="M35 25h13a5.5 5.5 0 0 1 5.5 5.5v9A5.5 5.5 0 0 1 48 45h-6l-7 6v-6a5.5 5.5 0 0 1-5.5-5.5v-9A5.5 5.5 0 0 1 35 25Z" fill="var(--bg)" />
      <path d="M36 35h.1m5.4 0h.1m5.4 0h.1" strokeWidth="2.8" />
    </>,
  },
  {
    title: "互动创作",
    description: "让故事里的角色记住读者的选择，在下次相遇时兑现最初的承诺。",
    mark: <>
      <path d="M28 52Q17 45 3 46V26Q17 25 28 32Q39 25 53 26V46Q39 45 28 52V32" />
      <path d="M9 32q7 0 13 3M9 38q7 0 13 3m25-9q-7 0-13 3m13 3q-7 0-13 3" opacity=".65" />
      <path d="M28 26V14M28 26c0-10-17-3-17-13m17 13c0-10 17-3 17-13" />
      <circle cx="11" cy="10" r="3" />
      <circle cx="45" cy="10" r="3" />
      <path d="M28 2Q29 7 34 8Q29 9 28 14Q27 9 22 8Q27 7 28 2Z" fill="currentColor" />
    </>,
  },
];

const resources: { href: string; title: string; category: string; mood: MascotMood }[] = [
  { href: "https://wiki.uestcai.top", title: "科研入门指南", category: "社团 Wiki", mood: "found" },
  { href: "/api-platform", title: "探索模型与工具", category: "API 平台", mood: "charging" },
  { href: "/competitions", title: "和伙伴组队参赛", category: "社团赛事", mood: "go" },
  { href: "/contribute", title: "分享文章与作品", category: "社区投稿", mood: "yay" },
];

export default function AboutPage() {
  return <AboutShell title="关于我们" introduction={introduction}>
    <RevealSection className="about-feature" aria-labelledby="vision-title">
      <div className="about-feature-text" data-reveal-item>
        <h2 id="vision-title">我们对 AI 的愿景</h2>
        <p>我们希望 AI 能帮助人们发现难以察觉的规律，也让更多人把想象变成作品。</p>
        <div className="lab-event-actions">
          <Link className="lab-event-action" href="/works">浏览作品</Link>
          <Link href="/news">阅读动态<ChevronRight size={15} aria-hidden="true" /></Link>
        </div>
      </div>
      <figure data-reveal-item>
        <Link className="about-vision" href="/preview/mascot?mood=thinking" aria-label="查看 AI 娘表情集，正在思考">
          <LabMark />
          <StatusMascot mood="thinking" />
        </Link>
      </figure>
    </RevealSection>

    <section className="about-directions" id="directions" aria-label="社团探索方向">
      {directions.map(({ title, description, mark }) => (
        <div key={title}>
          <svg viewBox="0 0 56 56" fill="none" stroke="currentColor" strokeWidth="1.55"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{mark}</svg>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      ))}
    </section>

    <RevealSection className="about-community" aria-labelledby="community-title">
      <header data-reveal-item>
        <h2 id="community-title">和我们一起探索</h2>
        <p>
          <span>无论你来自哪个专业，</span><span>都欢迎你带着自己的问题来。</span><br />
          <span>我们一起做实验，把发现写下来，</span><span>留给下一个好奇的人。</span>
        </p>
        <div className="lab-event-actions">
          <Link href="/about/links">友情链接<ChevronRight size={15} aria-hidden="true" /></Link>
        </div>
      </header>
      <div className="about-resources">
        {resources.map(({ href, title, category, mood }) => {
          const external = href.startsWith("https://");
          return <Link key={href} href={href} className="lab-article" data-reveal-item
            target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>
            <span className="lab-cover">
              <span className="lab-cover-image"><StatusMascot mood={mood} still /></span>
            </span>
            <h3>{title}{external && <><ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only">（在新标签页打开）</span></>}</h3>
            <p>{category}</p>
          </Link>;
        })}
      </div>
    </RevealSection>
  </AboutShell>;
}
