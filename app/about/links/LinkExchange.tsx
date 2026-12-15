"use client";

import { useRef, useState } from "react";
import { ArrowUpRight, Check, Copy, Link2, X } from "lucide-react";
import { copyText } from "@/app/lib/clipboard";
import { repository } from "./sites";

const details = [
  ["名称", "电子科技大学 AI 社"],
  ["网址", "https://uestcai.top/"],
  ["图标", "https://uestcai.top/visuals/ai-club-logo.png"],
  ["简介", "从成电出发，用 AI 拓展人类认知与创造的边界。"],
];
const requestUrl = repository + "/issues/new?" + new URLSearchParams({
  title: "友链申请 · ",
  body: "站点名称\n\n站点网址\n\n一句话简介\n\n图标网址（可选）\n",
});

export function LinkExchange() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [copy, setCopy] = useState<"ready" | "copied" | "error">("ready");

  async function copySite() {
    try {
      await copyText(details.map(row => row.join("　")).join("\n"));
      setCopy("copied");
    } catch {
      setCopy("error");
    }
  }

  return <>
    <button className="friend-exchange" type="button" aria-haspopup="dialog"
      onClick={() => { setCopy("ready"); dialog.current?.showModal(); }}>
      <Link2 size={18} aria-hidden="true" />交换友链
    </button>
    <dialog className="friend-dialog" ref={dialog} aria-labelledby="exchange-title" aria-describedby="exchange-help">
      <button type="button" aria-label="关闭" onClick={() => dialog.current?.close()}><X size={20} /></button>
      <h2 id="exchange-title">交换友链</h2>
      <p id="exchange-help">欢迎分享你的社团、开源项目或个人网站。申请会在 GitHub 公开，请只填写可公开的站点信息。</p>
      <dl>{details.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
      <div className="friend-choices">
        <button className="friend-copy" type="button" onClick={copySite} aria-live="polite">
          {copy === "copied" ? <><Check size={17} />已复制</> : <><Copy size={16} />复制本站信息</>}
        </button>
        <a className="friend-exchange" href={requestUrl} target="_blank" rel="noopener noreferrer">
          在 GitHub 申请<ArrowUpRight size={17} aria-hidden="true" /><span className="sr-only">（在新标签页打开）</span>
        </a>
      </div>
      {copy === "error" && <p role="alert">无法访问剪贴板，请选中上方信息手动复制。</p>}
    </dialog>
  </>;
}
