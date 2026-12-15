import type { Metadata } from "next";
import { LabShell } from "@/app/home/LabShell";
import { FriendDirectory } from "./FriendDirectory";
import "../about.css";
import "./links.css";

const description = "从成电出发，遇见志同道合的朋友。";

export const metadata: Metadata = {
  title: "友情链接 | UESTC AI 社",
  description,
};

export default function LinksPage() {
  return <LabShell>
    <FriendDirectory description={description} />
  </LabShell>;
}
