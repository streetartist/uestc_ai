import Link from "next/link";
import { StatusMascot } from "@/app/components/StatusMascot";
import { LabShell } from "@/app/home/LabShell";

export default function NotFound() {
  return <LabShell>
    <title>404 · 找不到这个页面 | UESTC AI 社</title>
    <meta name="robots" content="noindex" />
    <div className="lab-wrap site-page site-prompt sign-in-prompt">
      <StatusMascot mood="not-found" />
      <h1>找不到这个页面</h1>
      <p>链接可能有误，或者页面已被移走。</p>
      <Link className="primary-button" href="/">返回首页</Link>
    </div>
  </LabShell>;
}
