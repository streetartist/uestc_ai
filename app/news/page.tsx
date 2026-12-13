import type { Metadata } from "next";
import { LabShell } from "@/app/home/LabShell";
import { Journal } from "./Journal";
import "@/app/catalog/catalog.css";

export const metadata: Metadata = {
  title: "资讯 | UESTC AI 社",
  description: "了解成电 AI 社的最新活动、比赛公告，阅读社团成员分享的技术文章和题目调研。",
};

export default function NewsPage() {
  return <LabShell>
    <div className="lab-wrap catalog-page"><Journal /></div>
  </LabShell>;
}
