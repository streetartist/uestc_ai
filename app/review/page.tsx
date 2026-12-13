"use client";
import { UserLinks } from "@/app/components/UserLink";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Check, ClipboardList, Download, ExternalLink, FileText, LockKeyhole, Maximize2, Save, X } from "lucide-react";
import { AppShell, WorkspaceAccess } from "@/app/components/AppShell";
import { EvaluationMetrics } from "@/app/components/EvaluationMetrics";
import { useSession } from "@/app/components/SessionProvider";
import { useToast } from "@/app/components/ToastProvider";
import { Markdown } from "@/app/components/Markdown";
import { EmptyState, FieldError, PageError, PageLoading, StatusPill } from "@/app/components/ui";
import { api, assetUrl, formatApiError, jsonBody } from "@/app/lib/api";
import type { ReviewQueueItem } from "@/app/lib/domain";
import { BatchReviewImport, ReviewEvaluationActions } from "@/app/components/ReviewEvaluationActions";
import "./review.css";
import { useApiResource } from "@/app/lib/useApiResource";

const fieldLabels: Record<string, string> = {
  repository: "代码仓库",
  prediction_file: "预测结果",
  report: "技术报告",
  model_link: "模型地址",
  agent_package: "Agent 包",
  policy_package: "策略包",
  demo_url: "在线演示",
  demo_video: "演示视频",
  readme: "补充 README",
  automatic: "程序表现", idea: "创新性", interview: "面试答辩", engineering: "工程实现", completeness: "完成度",
};

type SavedReview = NonNullable<ReviewQueueItem["my_review"]>;

function formatBytes(value: number) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

function isUrl(value: string) {
  return /^https?:\/\//i.test(value);
}

function ReviewForm({ item, onSaved }: { item: ReviewQueueItem; onSaved: (review: SavedReview) => void }) {
  const toast = useToast();
  const rubric = item.problem.judging_schema.rubric ?? {};
  const automatic = (item.problem.scoring_config.performance_scoring ?? item.problem.scoring_config.pending_performance_scoring)?.criterion;
  const performance = item.evaluation?.status === "completed" ? item.evaluation.performance : null;
  const autoPoints = performance ? performance.score * (rubric[performance.criterion] ?? 1) : null;
  const [scores, setScores] = useState<Record<string, string>>(() => Object.fromEntries(Object.keys(rubric).filter(key => key !== automatic).map(key => [key, item.my_review?.scores[key] == null ? "" : String(item.my_review.scores[key])])));
  const [codeReview, setCodeReview] = useState(item.my_review?.code_review_passed == null ? "" : String(item.my_review.code_review_passed));
  const [feedback, setFeedback] = useState(item.my_review?.feedback_md ?? "");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const progress = item.weighted_review;
  const canEdit = !item.review_locked && (!progress || item.reviewer_weight_percent != null);
  const total = Object.values(scores).reduce((sum, value) => sum + Number(value || 0), autoPoints ?? 0);
  const missing = Object.keys(rubric).filter(key => key === automatic ? autoPoints == null : !scores[key]?.trim());
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setFormError(""); setSaving(true);
    const status = ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value ?? "draft";
    try {
      const values = Object.fromEntries(Object.entries(scores).filter(([, value]) => value.trim()).map(([key, value]) => [key, Number(value)]));
      const review = await api<SavedReview>("/reviews", { method: "POST", ...jsonBody({ submission_version_id: item.id, scores: values, feedback_md: feedback, status, revision: item.my_review?.revision ?? null, ...(item.problem.scoring_config.code_review_mode === "pass_fail" ? { code_review_passed: codeReview ? codeReview === "true" : null } : {}) }) });
      onSaved(review); toast.success(status === "draft" ? "评分草稿已保存" : "评审已确认");
    } catch (e) { setFormError(formatApiError(e)); } finally { setSaving(false); }
  }
  return <form id="review-scoring" className="review-form" onSubmit={submit} tabIndex={-1} aria-label="评分表">
    <header><span>{progress ? "我的评分" : "统一评分表"}</span><strong>{total.toFixed(2)}</strong></header>
    <div className="review-save-actions">
      <button className="outline-button" value="draft" disabled={saving || !canEdit}><Save size={15} />保存已填分数</button>
      <button className="primary-button" value="submitted" disabled={saving || !canEdit || missing.length > 0 || (item.problem.scoring_config.code_review_mode === "pass_fail" && (!codeReview || (codeReview === "false" && !feedback.trim())))}><Check size={15} />确认评审</button>
    </div>
    {formError && <FieldError>{formError}</FieldError>}
    {item.problem.scoring_config.pending_performance_scoring && <p role="status" className="evaluation-note">{item.problem.scoring_config.evaluation_pending_reason || "自动测评与计分待配置；可先录入人工分。"}</p>}
    {progress && <p className="review-points-note">
      {item.reviewer_weight_percent == null ? "当前账号未被分配评分。" : `我的权重 ${Number(item.reviewer_weight_percent.toFixed(4))}% · `}
      已确认 {progress.reviewed_count}/{progress.reviewer_count} 位
      {progress.total_score != null && <> · 最终得分 {progress.total_score.toFixed(2)}</>}
    </p>}
    <p className="review-points-note">人工项填写本项的实际得分。可随时保存已填分数，全部完成后再确认。</p>
    {item.review_locked && <p role="status"><LockKeyhole size={14} />评审已锁定，仅供查看。</p>}
    {Object.entries(rubric).map(([key, weight]) => <label className="score-field" key={key}><span><strong>{fieldLabels[key] ?? key}</strong><small>{key === automatic ? "测评自动计算" : "人工实际得分"} · 参考满分 {Number((weight * 100).toFixed(2))}</small></span>
      {key === automatic ? <output>{autoPoints == null ? "待测评" : autoPoints.toFixed(2)}</output> : <input type="number" min="0" max="100" step="any" placeholder="待填写" disabled={saving || !canEdit} value={scores[key] ?? ""} onChange={e => setScores(current => ({ ...current, [key]: e.target.value }))} />}
    </label>)}
    {missing.length > 0 && <p className="evaluation-note">待完成：{missing.map(key => fieldLabels[key] ?? key).join("、")}。可以先保存已填的分数。</p>}
    {item.problem.scoring_config.code_review_mode === "pass_fail" && <label className="form-field"><span>代码审阅</span><select aria-label="代码审阅" value={codeReview} disabled={saving || !canEdit} onChange={event => setCodeReview(event.target.value)}><option value="">待审阅</option><option value="true">通过</option><option value="false">不通过</option></select><small>不通过时填写原因；通过后才可发布终评结果。</small></label>}
    <label className="form-field"><span>评审意见</span><textarea rows={5} value={feedback} disabled={saving || !canEdit} onChange={e => setFeedback(e.target.value)} /></label>
  </form>;
}

function EnlargedPdf({ name, url, onClose }: { name: string; url: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return <dialog ref={dialog} className="review-pdf-dialog" onClose={onClose} aria-labelledby="review-pdf-dialog-title">
    <header>
      <h2 id="review-pdf-dialog-title">{name}</h2>
      <button type="button" className="outline-button compact-button" onClick={() => dialog.current?.close()} autoFocus>
        <X size={16} />关闭放大预览
      </button>
    </header>
    <iframe src={url} title={`放大 PDF · ${name}`} />
  </dialog>;
}

function ReviewMaterials({ item }: { item: ReviewQueueItem }) {
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [enlarged, setEnlarged] = useState(false);
  const fields = Object.entries(item.fields ?? {}).filter(([, value]) => String(value).trim());
  const assets = item.assets ?? [];
  return <>
    {item.development_evaluation && <EvaluationMetrics config={item.problem.evaluation_config} run={item.development_evaluation} />}
    <EvaluationMetrics config={item.problem.evaluation_config} run={item.evaluation} />
    {(fields.length > 0 || assets.length > 0) && <section className="review-materials">
      <header><strong>作品材料</strong></header>
      {fields.length > 0 && <dl>{fields.map(([key, rawValue]) => {
        const value = String(rawValue);
        return <div key={key}><dt>{fieldLabels[key] ?? key}</dt><dd>{isUrl(value) ? <a href={value} target="_blank" rel="noreferrer">
          <span>{value}</span><ExternalLink size={14} />
        </a> : value}</dd></div>;
      })}</dl>}
      {assets.length > 0 && <div className="review-assets">{assets.map(asset => {
        if (!/\.pdf$/i.test(asset.original_name)) {
          return <a href={assetUrl(asset.id)} key={asset.id}><FileText size={15} />
            <span><strong>{asset.original_name}</strong><small>{formatBytes(asset.size)}</small></span><Download size={14} />
          </a>;
        }
        const open = previewId === asset.id;
        const inlineUrl = assetUrl(asset.id, true);
        return <div className="review-pdf" key={asset.id}>
          <div className="review-pdf-header">
            <FileText size={15} />
            <span><strong>{asset.original_name}</strong><small>{formatBytes(asset.size)}</small></span>
            <button type="button" className="outline-button compact-button" aria-expanded={open} onClick={() => setPreviewId(open ? null : asset.id)}>
              {open ? "收起预览" : "预览 PDF"}
            </button>
          </div>
          {open && <div className="review-pdf-viewer">
            <div className="review-pdf-actions">
              <button type="button" className="outline-button compact-button" onClick={() => setEnlarged(true)}>
                <Maximize2 size={14} />放大观看
              </button>
              <a href={inlineUrl} target="_blank" rel="noreferrer">新标签页打开 <ExternalLink size={14} /></a>
              <a href={assetUrl(asset.id)}>下载 <Download size={14} /></a>
              <a className="review-score-link" href="#review-scoring">去评分</a>
            </div>
            <iframe src={inlineUrl} title={`PDF 预览 · ${asset.original_name}`} />
            {enlarged && <EnlargedPdf name={asset.original_name} url={inlineUrl} onClose={() => setEnlarged(false)} />}
          </div>}
        </div>;
      })}</div>}
    </section>}
  </>;
}

type ReviewPageData = { items: ReviewQueueItem[]; total: number; page: number; limit: number };
type ReviewFilters = { competitions: Array<{ id: string; name: string }>; problems: Array<{ id: string; code: string; title: string; competition_id: string }> };

export default function ReviewPage() {
  const { user, loading: sessionLoading } = useSession();
  const allowed = user && ["reviewer", "admin"].includes(user.role);
  const [selectedId, setSelectedId] = useState("");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [competition, setCompetition] = useState("");
  const [problem, setProblem] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ q: search, competition_id: competition, problem_id: problem, status, page: String(page) });
  const { data, loading, error, reload, setData } = useApiResource<ReviewPageData>(allowed ? `/review/submissions?${params}` : null);
  const filters = useApiResource<ReviewFilters>(allowed ? "/review/filters" : null);
  const selected = data?.items.find(item => item.id === selectedId) ?? data?.items[0];
  async function refresh() { await reload(); }
  function updateSavedReview(versionId: string, review: SavedReview) {
    setData(current => current ? { ...current, items: current.items.map(item => item.id === versionId ? { ...item, my_review: review } : item) } : current);
    if (selected?.weighted_review) void reload();
  }
  if (sessionLoading) return <AppShell title="评审" eyebrow="REVIEW"><PageLoading /></AppShell>;
  if (!allowed) return <AppShell title="评审" eyebrow="REVIEW"><WorkspaceAccess message="当前账户没有评审权限。" /></AppShell>;
  return <AppShell title="评审" eyebrow="REVIEW" actions={<button className="outline-button" disabled={loading} onClick={() => void refresh()}>刷新列表</button>}>
    <form className="review-search" role="search" onSubmit={event => { event.preventDefault(); setSearch(query.trim()); setPage(1); }}>
      <label className="form-field"><span>搜索提交</span><input aria-label="搜索作品、队伍、赛题或提交编号" placeholder="作品、队伍、赛题或提交编号" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <button className="primary-button">搜索</button>
      <label className="form-field"><span>赛事</span><select value={competition} onChange={e => { setCompetition(e.target.value); setProblem(""); setPage(1); }}><option value="">全部赛事</option>{filters.data?.competitions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className="form-field"><span>赛题</span><select value={problem} onChange={e => { setProblem(e.target.value); setPage(1); }}><option value="">全部赛题</option>{filters.data?.problems.filter(item => !competition || item.competition_id === competition).map(item => <option key={item.id} value={item.id}>{item.code} · {item.title}</option>)}</select></label>
      <label className="form-field"><span>评审状态</span><select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="">全部状态</option><option value="pending">未评分</option><option value="draft">评分草稿</option><option value="submitted">已确认</option></select></label>
      <button className="text-button" type="button" onClick={() => { setQuery(""); setSearch(""); setCompetition(""); setProblem(""); setStatus(""); setPage(1); }}>清空</button>
    </form>
    {filters.error && <FieldError>{filters.error}</FieldError>}
    <BatchReviewImport items={data?.items ?? []} onChanged={refresh} />
    <div className="review-pagination"><span>已提交作品 · {data?.total ?? 0} 条</span><div><button className="text-button" disabled={loading || page <= 1} onClick={() => setPage(value => value - 1)}>上一页</button><span>第 {page} 页</span><button className="text-button" disabled={loading || page * (data?.limit ?? 20) >= (data?.total ?? 0)} onClick={() => setPage(value => value + 1)}>下一页</button></div></div>
    {loading ? <PageLoading /> : error ? <PageError message={error} retry={reload} /> : !data?.items.length ? <EmptyState title="没有匹配的提交" description="调整搜索或筛选条件；正式提交的作品会逐条显示在这里。" /> : <div className="review-layout">
      <aside className="review-queue" aria-label="已提交作品">{data.items.map(item => <button className={selected?.id === item.id ? "selected" : ""} onClick={() => setSelectedId(item.id)} key={item.id}><ClipboardList size={16} /><div><strong>{item.submission.title}</strong><span>{item.team.name} · {item.problem.code} · {item.my_review?.status === "submitted" ? "已确认" : item.my_review ? "草稿" : "未评分"}</span></div>{item.my_review?.status === "submitted" ? <Check size={15} /> : <i />}</button>)}</aside>
      {selected && <div className="review-work"><header><div><div className="review-status-line"><StatusPill tone={selected.my_review?.status === "submitted" ? "live" : "warm"}>{selected.my_review?.status === "submitted" ? "已确认" : "待评审"}</StatusPill>{selected.review_locked && <StatusPill tone="muted">已锁定</StatusPill>}</div><h2>{selected.submission.title}</h2><p>{selected.team.name} · {selected.track.name}</p><small>提交编号：{selected.id}</small></div></header>
        <a className="outline-button compact-button review-score-link" href="#review-scoring">去评分</a>
        <ReviewEvaluationActions key={selected.id} item={selected} onChanged={refresh} />
        <p>队伍成员：<UserLinks users={selected.team.members ?? []} /></p><ReviewMaterials key={selected.id} item={selected} /><div className="review-readme-label"><span>README</span><strong>作品说明</strong></div><Markdown>{selected.readme_md}</Markdown>
      </div>}
      {selected && <ReviewForm key={`${selected.id}:${selected.my_review?.revision ?? "new"}:${selected.evaluation?.id ?? "none"}:${selected.evaluation?.status ?? "none"}`} item={selected} onSaved={review => updateSavedReview(selected.id, review)} />}
    </div>}
  </AppShell>;
}
