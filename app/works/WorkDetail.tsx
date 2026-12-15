import Link from "next/link";
import type { Components } from "react-markdown";
import { ArrowDown, Clock3, Download, ExternalLink, FileArchive, FileSpreadsheet, FileText, Paperclip, Users } from "lucide-react";
import { Markdown, ReaderCode } from "@/app/components/Markdown";
import { UserLinks } from "@/app/components/UserLink";
import { StatusPill } from "@/app/components/ui";
import { assetUrl } from "@/app/lib/api";
import type { PublicWork } from "@/app/lib/domain";
import { formatBeijing } from "@/app/lib/time";
import "./work-detail.css";

function formatBytes(value: number) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

const fieldLabels: Record<string, string> = {
  repository: "代码仓库", prediction_file: "预测结果", report: "技术报告", model_link: "模型地址",
  agent_package: "Agent 包", policy_package: "策略包", demo_url: "在线演示", demo_video: "演示视频", readme: "补充 README",
};

// Some READMEs put consecutive command lines in a plain Markdown paragraph.
// Only format entire plain-text command paragraphs, never rewrite the source.
const workComponents: Components = {
  pre: ReaderCode,
  p({ children }) {
    if (typeof children === "string" && children.split("\n").every(line =>
      /^python(?:3(?:\.\d+)?)?[ \t]+(?:-\w+[ \t]+)*\S+\.py(?:\s|$)/i.test(line)
    )) {
      return <ReaderCode><code className="language-shell work-command">{children}</code></ReaderCode>;
    }
    return <p>{children}</p>;
  },
};

function FileIcon({ name }: { name: string }) {
  const extension = name.split(".").pop()?.toLowerCase();
  if (extension === "zip" || extension === "gz" || extension === "7z") {
    return <FileArchive className="work-file-archive" size={19} aria-hidden="true" />;
  }
  if (extension === "csv" || extension === "xlsx") {
    return <FileSpreadsheet className="work-file-sheet" size={19} aria-hidden="true" />;
  }
  return <FileText className={extension === "pdf" ? "work-file-pdf" : undefined} size={19} aria-hidden="true" />;
}

export function WorkDetail({ work }: { work: PublicWork }) {
  const publicView = work.view === "public";
  const { competition, track, problem, version, assets } = work;
  const trackPath = `/competitions/${competition.slug}/tracks/${track.slug}`;
  const fields = publicView ? [] : Object.entries(version.fields ?? {})
    .filter(([, value]) => value != null && String(value).trim());

  return <>
    <div className="work-meta">
      <StatusPill tone="live">{publicView ? "赛后展示" : "正式提交"}</StatusPill>
      <span className="work-team"><Users size={16} aria-hidden="true" />{work.team_name}</span>
      <time dateTime={version.created_at}>
        <Clock3 size={15} aria-hidden="true" />
        {formatBeijing(version.created_at, { dateStyle: "long", timeStyle: "short" })}
      </time>
      {Boolean(assets?.length) && <a href="#work-attachments" className="work-jump">
        <Paperclip size={15} aria-hidden="true" />{assets?.length} 个附件<ArrowDown size={14} aria-hidden="true" />
      </a>}
    </div>
    <div className="work-layout">
      <div className="work-document">
        <Markdown components={workComponents}>{version.readme_md}</Markdown>
      </div>
      <aside className="work-resources" aria-label="作品资料">
        <section>
          <h2>作品信息</h2>
          <dl>
            <div><dt>赛事</dt><dd>{competition.name}</dd></div>
            <div><dt>赛道</dt><dd>{track.name}</dd></div>
            <div><dt>赛题</dt><dd>
              <Link href={`${trackPath}/problems/${problem.slug}`}>{problem.code} · {problem.title}</Link>
            </dd></div>
            <div><dt>成员</dt><dd><UserLinks users={work.team_members} /></dd></div>
          </dl>
        </section>
        {fields.length > 0 && <section>
          <h2>提交字段</h2>
          <dl>{fields.map(([key, rawValue]) => {
            const value = String(rawValue);
            return <div key={key}>
              <dt>{fieldLabels[key] ?? key}</dt>
              <dd>{/^https?:\/\//i.test(value)
                ? <a href={value} target="_blank" rel="noreferrer">{value}<ExternalLink size={13} /></a>
                : value}</dd>
            </div>;
          })}</dl>
        </section>}
        <section id="work-attachments" tabIndex={-1} aria-labelledby="work-files-title">
          <h2 id="work-files-title">作品附件{Boolean(assets?.length) && <span>{assets?.length}</span>}</h2>
          {assets?.length ? <div className="work-files">
            {assets.map(asset => <a href={assetUrl(asset.id)} key={asset.id}>
              <FileIcon name={asset.original_name} />
              <span><strong>{asset.original_name}</strong><small>{formatBytes(asset.size)}</small></span>
              <Download size={16} aria-hidden="true" />
            </a>)}
          </div> : <p>{publicView ? "管理员未公开附件。" : "没有提交附件。"}</p>}
        </section>
      </aside>
    </div>
  </>;
}
