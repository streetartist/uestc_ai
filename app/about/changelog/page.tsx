import type { Metadata } from "next";
import { AboutShell } from "../AboutShell";
import { Release } from "./Release";

const description = "回顾社团网站的新功能、体验改进和问题修复。";

export const metadata: Metadata = {
  title: "更新日志 | UESTC AI 社",
  description,
};

export default function ChangelogPage() {
  return <AboutShell title="更新日志" introduction={[description]}>
    <Release />
  </AboutShell>;
}
