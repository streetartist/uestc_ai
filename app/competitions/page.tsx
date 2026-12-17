import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { LabShell } from "@/app/home/LabShell";
import { CompetitionList } from "./CompetitionList";
import "@/app/catalog/catalog.css";

export const metadata: Metadata = {
  title: "比赛 | UESTC AI 社",
  description: "浏览电子科技大学 AI 社的比赛、赛道与题目，了解报名时间和参赛规则。",
};

export default function CompetitionsPage() {
  return <LabShell>
    <div className="lab-wrap catalog-page">
      <header className="catalog-title">
        <h1>比赛</h1>
        <Link href="/dashboard">组队与报名<ArrowUpRight size={16} aria-hidden="true" /></Link>
      </header>
      <CompetitionList />
    </div>
  </LabShell>;
}
