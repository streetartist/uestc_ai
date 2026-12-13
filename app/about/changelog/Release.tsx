"use client";

import { useState } from "react";
import { PaperCover } from "@/app/home/PaperCover";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { StatusMascot } from "@/app/components/StatusMascot";
import { LabMark } from "@/app/home/LabMark";
import "./release.css";

const changes = [
  {
    category: "赛事",
    title: "在首页浏览赛道和题目",
    description: ["查看报名和比赛时间，", "切换赛道浏览题目详情。"],
    href: "/#competitions",
    preview: <PaperCover poster="festival" />,
  },
  {
    category: "图片",
    title: "AI 娘提示封面状态",
    description: ["封面未上传或加载失败时，", "AI 娘会显示不同的表情。"],
    href: "/preview/mascot#covers",
    preview: <span className="release-covers">
      <span><StatusMascot mood="empty" /><span>图片未上传</span></span>
      <span><StatusMascot mood="fixing" /><span>图片未找到</span></span>
    </span>,
  },
  {
    category: "导航",
    title: "首页页脚重新分组",
    description: ["从页脚进入赛事、社区", "和个人工作台，", "或在「工具」里找到 ", "API 平台和 Wiki。"],
    href: "/#footer",
    preview: <>
      <PaperCover poster="notice" />
      <span className="release-brand"><LabMark />UESTC AI</span>
    </>,
  },
];

export function Release() {
  const [selected, setSelected] = useState(changes[0].href);

  return <section className="about-release" aria-labelledby="release-date">
    <h2 id="release-date"><time dateTime="2026-12-12">2026 年 12 月 12 日</time></h2>
    {changes.map(({ href, category, title, description, preview }) => (
      <Link key={href} href={href} className="release-entry" data-preview={selected === href}
        onMouseEnter={() => setSelected(href)} onFocus={() => setSelected(href)}>
        <span className="release-art" aria-hidden="true">{preview}</span>
        <div className="release-text">
          <span>{category}</span>
          <h3>{title}</h3>
          <p>{description.map(phrase => <span key={phrase}>{phrase}</span>)}</p>
          <ArrowUpRight size={19} aria-hidden="true" />
        </div>
      </Link>
    ))}
  </section>;
}
