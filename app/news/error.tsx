"use client";

import { PageError } from "@/app/components/ui";

export default function NewsError() {
  return <main className="lab" id="main-content">
    <PageError message="资讯加载失败，请检查网络后重试。" retry={() => window.location.reload()} />
  </main>;
}
