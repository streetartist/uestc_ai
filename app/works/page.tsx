import type { Metadata } from "next";
import { LabShell } from "@/app/home/LabShell";
import { WorkGallery } from "@/app/works/WorkGallery";
import "@/app/catalog/catalog.css";

export const metadata: Metadata = {
  title: "作品 | UESTC AI 社",
  description: "浏览成电 AI 社的参赛成果与社区创作，从一段代码到一场展览，分享你的 AI 作品。",
};

export default function WorksPage() {
  return <LabShell>
    <div className="lab-wrap catalog-page">
      <WorkGallery />
    </div>
  </LabShell>;
}
