import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { LabShell } from "@/app/home/LabShell";
import { MascotCollection } from "@/app/preview/mascot/MascotCollection";
import { MascotPreview } from "./MascotPreview";
import "@/app/catalog/catalog.css";
import "./preview.css";

export const metadata: Metadata = {
  title: "AI娘表情集 | UESTC AI 社",
  robots: { index: false, follow: false },
};

function qqPackUrl(id: number) {
  const detail = `https://zb.vip.qq.com/hybrid/emoticonmall/detail?id=${id}&to=recommend&traceDetail=base64-eyJhcHBpZCI6Im91dHNpZGUiLCJwYWdlX2lkIjoiNDciLCJpdGVtX2lkIjoiIiwiaXRlbV90eXBlIjoiIn0=`;
  return `https://gxh.vip.qq.com/club/themes/pc/qrcode/html/index.html?qrcode_url=${encodeURIComponent(detail)}`;
}

const stickerPacks = [
  { label: "QQ 表情包 1", href: qqPackUrl(249463) },
  { label: "QQ 表情包 2", href: qqPackUrl(249459) },
  { label: "微信表情包", href: "https://sticker.weixin.qq.com/cgi-bin/mmemoticon-bin/emoticonview?oper=single&t=shop/detail&productid=aL2PCfwK/89qO7sF6/+I+UDhfwEjhec2ZNvdnLLJRd/PNeTb4UZhZ+LYuN7nAsL98FlcymfueKDUUCQDRSCvlaNhRGn2FmrFMCg0VbYo2DCA=" },
];

export default function MascotPreviewPage() {
  return <LabShell>
    <div className="lab-wrap catalog-page emote-page">
      <header className="catalog-title">
        <h1>AI娘表情集</h1>
        <a href="#examples">使用场景 ↓</a>
        <nav className="emote-packs" aria-label="添加表情包">
          {stickerPacks.map(({ label, href }) => (
            <a key={href} className="lab-button" href={href} target="_blank" rel="noopener noreferrer">
              {label}<ArrowUpRight size={14} aria-hidden="true" />
            </a>
          ))}
        </nav>
      </header>
      <MascotCollection />
      <section id="examples" className="emote-examples">
        <h2>使用场景</h2>
        <MascotPreview />
      </section>
    </div>
  </LabShell>;
}
