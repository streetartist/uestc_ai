import type { Metadata } from "next";
import { LabShell } from "@/app/home/LabShell";
import { Leaderboard } from "@/app/leaderboard/Leaderboard";
import "@/app/catalog/catalog.css";

export const metadata: Metadata = {
  title: "榜单 | UESTC AI 社",
  description: "查看电子科技大学 AI 社各场比赛的成绩、参赛队伍和作品，了解排名规则。",
};

export default function LeaderboardPage() {
  return <LabShell>
    <div className="lab-wrap catalog-page">
      <Leaderboard />
    </div>
  </LabShell>;
}
