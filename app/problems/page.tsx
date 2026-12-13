import type { Metadata } from "next";
import { LabShell } from "@/app/home/LabShell";
import { ProblemLibrary } from "./ProblemLibrary";
import "@/app/catalog/catalog.css";

export const metadata: Metadata = {
  title: "题库 | UESTC AI 社",
  description: "跨赛事浏览公开赛题，按赛道、题目状态与难度寻找感兴趣的问题。",
};

export default function ProblemsPage() {
  return <LabShell>
    <div className="lab-wrap catalog-page">
      <ProblemLibrary />
    </div>
  </LabShell>;
}
