"use client";

import { useState } from "react";
import { AttachmentUploadStatus, type AttachmentStatus } from "@/app/components/AttachmentUploadStatus";
import { CommunityEmpty } from "@/app/components/CommunityContent";
import { EmptyState, PageLoading } from "@/app/components/ui";
import { HomeCover, MissingCover } from "@/app/home/HomeCover";

const examples: { label: string; statuses: AttachmentStatus[] }[] = [
  { label: "上传中", statuses: ["done", "uploading", "uploading"] },
  { label: "全部完成", statuses: ["done", "done", "done"] },
  { label: "部分失败", statuses: ["done", "error", "error"] },
  { label: "上传中有失败", statuses: ["done", "uploading", "error"] },
];

export function MascotPreview() {
  const [selected, setSelected] = useState(0);
  return <div className="mascot-preview">
    <p className="mascot-preview-intro">查看加载、空结果、封面缺失和附件上传时的角色反馈。下方按钮仅切换预览状态，不会上传文件。</p>
    <div className="mascot-preview-grid">
      <section className="mascot-preview-card"><h2>页面加载</h2><PageLoading label="正在读取赛事" /></section>
      <section className="mascot-preview-card"><h2>列表暂无内容</h2><EmptyState title="暂无公开赛事" description="赛事发布后会在这里显示。" /></section>
      <section className="mascot-preview-card"><h2>搜索无结果</h2><CommunityEmpty mood="not-found" title="没有找到匹配作品" description="试试其他关键词或赛道。" /></section>
      <section className="mascot-preview-card"><h2>附件上传</h2>
        <div className="mascot-preview-switches" role="group" aria-label="附件上传预览状态">{examples.map((example, index) => <button type="button" key={example.label} aria-pressed={selected === index} onClick={() => setSelected(index)}>{example.label}</button>)}</div>
        <AttachmentUploadStatus statuses={examples[selected].statuses} />
      </section>
    </div>
    <section id="covers" className="mascot-preview-covers">
      <h2>首页封面</h2>
      <div className="mascot-preview-grid">
        <div><HomeCover /></div>
        <div><MissingCover broken /></div>
      </div>
    </section>
    <p className="mascot-preview-note">系统开启“减少动态效果”时，角色会显示为静态图片。</p>
  </div>;
}
