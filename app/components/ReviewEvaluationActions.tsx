"use client";

import { useState } from "react";
import { Play, Upload, Download, RefreshCw } from "lucide-react";
import { api, formatApiError, jsonBody } from "@/app/lib/api";
import type { EvaluationRun, ReviewQueueItem } from "@/app/lib/domain";
import { useApiResource } from "@/app/lib/useApiResource";
import { FieldError } from "@/app/components/ui";

type ImportFile = { name: string; size: number; sha256: string; offset: number };
type ImportJob = { id: string; submission_version_id: string };

export function downloadReviewFile(name: string, text: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = name; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function uploadJob(job: ImportJob, files: File[], progress: (message: string) => void) {
  const state = await api<{ files: ImportFile[] }>(`/review/result-imports/${job.id}`);
  for (const [index, item] of state.files.entries()) {
    if (item.offset === item.size) continue;
    // Batch attachments live under a version-ID directory. Single-work imports
    // may instead select individual files without a directory.
    const file = files.find(file => file.webkitRelativePath.endsWith(`/${job.submission_version_id}/${item.name}`))
      ?? files.find(file => !file.webkitRelativePath && file.name === item.name);
    if (!file || file.size !== item.size) throw new Error(`缺少或大小不匹配：${job.submission_version_id}/${item.name}。已上传分片保留，可重新选择附件后续传。`);
    for (let offset = item.offset; offset < item.size;) {
      progress(`${item.name} · ${Math.round(offset / item.size * 100)}%`);
      const result = await api<{ offset: number }>(`/review/result-imports/${job.id}/files/${index}`, {
        method: "PUT", headers: { "Content-Type": "application/octet-stream", "X-Upload-Offset": String(offset) },
        body: file.slice(offset, offset + 8 * 1024 * 1024),
      });
      offset = result.offset;
    }
  }
  progress("正在校验文件摘要…");
  return api<EvaluationRun>(`/review/result-imports/${job.id}/complete`, { method: "POST" });
}

export function ReviewEvaluationActions({ item, onChanged }: { item: ReviewQueueItem; onChanged: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [manifest, setManifest] = useState<File | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [prepared, setPrepared] = useState<string | null>(null);
  const history = useApiResource<EvaluationRun[]>(`/review/versions/${item.id}/evaluations`);
  const pending = history.data?.find(run => run.status === "importing");
  const methods = item.problem.evaluation_config.methods ?? ["automatic", "import"];
  const locked = item.review_locked;

  async function refresh() { await history.reload(); await onChanged(); }
  async function start() {
    setBusy(true); setError(""); setMessage("");
    try {
      await api(`/review/versions/${item.id}/evaluate`, { method: "POST" });
      setMessage("测评已加入队列，可刷新查看进度。"); await refresh();
    } catch (e) { setError(formatApiError(e)); } finally { setBusy(false); }
  }
  async function template(base?: EvaluationRun) {
    try {
      const data = await api<Record<string, unknown>>(`/review/versions/${item.id}/result-template`);
      downloadReviewFile(`${item.id}-result.json`, JSON.stringify({ ...data, ...(base ? { base_run_id: base.id, episodes: [] } : {}) }, null, 2));
    } catch (e) { setError(formatApiError(e)); }
  }
  async function importResult() {
    setBusy(true); setError(""); setMessage("");
    try {
      let id = prepared ?? pending?.id;
      if (!id) {
        if (!manifest) throw new Error("请选择测评结果清单 JSON。");
        if (manifest.size > 1024 * 1024) throw new Error("清单不能超过 1 MiB，原始大数据请放在附件中。");
        const result = await api<{ id: string }>(`/review/versions/${item.id}/result-import`, { method: "POST", ...jsonBody(JSON.parse(await manifest.text())) });
        id = result.id; setPrepared(id);
      }
      const result = await uploadJob({ id, submission_version_id: item.id }, files, setMessage);
      setPrepared(null); setManifest(null);
      setMessage(result.status === "partial" ? `部分结果已保存（${result.episodes.length}/${item.problem.evaluation_config.resources?.episodes} 个场景，可能仍缺少指标），可下载补充清单继续导入。` : result.performance ? "测评结果已导入，自动评分项已更新。" : "测评结果已导入，自动计分仍待配置，暂不生成客观分。");
      await refresh();
    } catch (e) { setError(formatApiError(e)); await history.reload(); } finally { setBusy(false); }
  }
  async function publish(id: string) {
    setBusy(true); setError("");
    try {
      await api(`/evaluation-runs/${id}/publish`, { method: "POST" });
      setMessage("终评结果已发布，队伍现在可以查看指标与回放。"); await refresh();
    } catch (e) { setError(formatApiError(e)); } finally { setBusy(false); }
  }
  async function cancel(id: string) {
    setBusy(true); setError("");
    try { await api(`/review/result-imports/${id}`, { method: "DELETE" }); setPrepared(null); await refresh(); }
    catch (e) { setError(formatApiError(e)); } finally { setBusy(false); }
  }
  if (!item.problem.evaluation_config.adapter) return <p className="evaluation-note">本题未配置程序测评，可直接填写主观评分。</p>;
  return <section className="review-evaluation-actions" aria-label="测评操作">
    {item.problem.scoring_config.evaluation_pending_reason && <p role="status">{item.problem.scoring_config.evaluation_pending_reason}</p>}
    <div className="review-action-row">
      {methods.includes("automatic") && <button className="primary-button" disabled={busy || locked || Boolean(item.problem.scoring_config.pending_performance_scoring)} onClick={() => void start()}><Play size={15} />自动测评</button>}
      {methods.includes("import") && <button className="outline-button" disabled={busy || locked} onClick={() => setOpen(!open)}><Upload size={15} />导入测评结果</button>}
      {item.evaluation?.purpose === "final" && item.evaluation.status === "completed" && <button className="outline-button" disabled={busy || locked || Boolean(item.evaluation.results_published_at) || (item.weighted_review ? item.weighted_review.total_score == null : item.my_review?.status !== "submitted")} onClick={() => void publish(item.evaluation!.id)}>{item.evaluation.results_published_at ? "终评已发布" : "发布终评结果"}</button>}
      <button className="text-button" disabled={busy} onClick={() => void refresh()}><RefreshCw size={14} />刷新</button>
    </div>
    {open && <div className="review-import-panel">
      <p>清单记录场景指标及附件 SHA256；日志、逐样本数据、轨迹、视频作为独立附件上传。允许只导入部分场景，场景或指标缺失时不能生成正式自动分。</p>
      <button className="text-button" onClick={() => void template()}><Download size={14} />下载本作品清单模板</button>
      <label className="form-field"><span>测评结果清单 JSON</span><input type="file" accept=".json" disabled={busy || Boolean(pending)} onChange={e => setManifest(e.target.files?.[0] ?? null)} /></label>
      <label className="form-field"><span>本次结果附件（可多选）</span><input type="file" multiple disabled={busy} onChange={e => setFiles(Array.from(e.target.files ?? []))} /></label>
      <button className="outline-button" disabled={busy || locked} onClick={() => void importResult()}>{pending || prepared ? "继续上传并导入" : "校验并导入"}</button>
    </div>}
    {message && <p role="status">{message}</p>}<FieldError>{error}</FieldError>
    {history.error && <FieldError>{history.error}</FieldError>}
    {history.data?.length ? <details className="review-run-history"><summary>测评记录 · {history.data.length} 次</summary>{history.data.map(run => <div key={run.id}>
      <span>{run.source === "import" ? "线下导入" : "平台执行"} · {({ queued: "排队中", running: "运行中", completed: "已完成", failed: "失败", superseded: "作品已更新", importing: "待上传", partial: "待补充" })[run.status]}</span>
      <small>{run.episodes.length}/{item.problem.evaluation_config.resources?.episodes} 个场景 · {run.id}</small>
      {run.status === "partial" && <button className="text-button" onClick={() => { setOpen(true); void template(run); }}>下载补充清单</button>}
      {run.status === "importing" && <><button className="text-button" onClick={() => setOpen(true)}>续传</button><button className="text-button" disabled={busy || locked} onClick={() => void cancel(run.id)}>取消导入</button></>}
    </div>)}</details> : null}
  </section>;
}

export function BatchReviewImport({ items, onChanged }: { items: ReviewQueueItem[]; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [jobs, setJobs] = useState<ImportJob[]>([]);
  const [manifest, setManifest] = useState<File | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [issues, setIssues] = useState<Array<{ row?: number; error: string }>>([]);

  function scoreTemplate() {
    const criteria = [...new Set(items.flatMap(item => Object.keys(item.problem.judging_schema.rubric ?? {}).filter(key => key !== (item.problem.scoring_config.performance_scoring ?? item.problem.scoring_config.pending_performance_scoring)?.criterion)))];
    const codeReview = items.some(item => item.problem.scoring_config.code_review_mode === "pass_fail");
    const header = ["submission_version_id", "revision", ...criteria, ...(codeReview ? ["code_review_passed"] : []), "feedback_md"];
    const lines = [header, ...items.map(item => [item.id, item.my_review?.revision ?? "", ...criteria.map(key => item.my_review?.scores[key] ?? ""), ...(codeReview ? [item.my_review?.code_review_passed ?? ""] : []), item.my_review?.feedback_md ?? ""])];
    downloadReviewFile("本页主观评分.csv", "\uFEFF" + lines.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\r\n"), "text/csv;charset=utf-8");
  }
  async function importScores(file?: File) {
    if (!file) return;
    setBusy(true); setError(""); setIssues([]);
    try {
      const body = new FormData(); body.set("file", file);
      const result = await api<{ accepted: number; errors: Array<{ row: number; error: string }> }>("/review/scores/import", { method: "POST", body });
      setMessage(`已录入 ${result.accepted} 条评分草稿；空白项保留原值，请逐条确认。`); setIssues(result.errors); await onChanged();
    } catch (e) { setError(formatApiError(e)); } finally { setBusy(false); }
  }
  async function resultTemplate() {
    setBusy(true); setError("");
    try {
      const results = await Promise.all(items.filter(item => item.problem.evaluation_config.adapter).map(item => api(`/review/versions/${item.id}/result-template`)));
      downloadReviewFile("本页测评结果清单.json", JSON.stringify({ results }, null, 2));
    } catch (e) { setError(formatApiError(e)); } finally { setBusy(false); }
  }
  async function importResults() {
    setBusy(true); setError(""); setIssues([]);
    try {
      let pending = jobs;
      if (!pending.length) {
        if (!manifest || manifest.size > 8 * 1024 * 1024) throw new Error("请选择不超过 8 MiB 的批次清单 JSON。");
        const result = await api<{ items: ImportJob[]; errors: Array<{ row: number; error: string }> }>("/review/result-imports/batch", { method: "POST", ...jsonBody(JSON.parse(await manifest.text())) });
        pending = result.items; setJobs(pending); setIssues(result.errors);
      }
      const failed: ImportJob[] = [];
      let completed = 0;
      for (const job of pending) {
        try {
          await uploadJob(job, files, text => setMessage(`${job.submission_version_id} · ${text}`)); completed++;
          setJobs(current => current.filter(item => item.id !== job.id));
        } catch (e) { failed.push(job); setIssues(current => [...current, { error: `${job.submission_version_id}：${formatApiError(e)}` }]); }
      }
      setJobs(failed); setMessage(`本次保存 ${completed} 条测评结果，${failed.length} 条待续传。部分场景结果会标记为待补充。`);
      await onChanged();
    } catch (e) { setError(formatApiError(e)); } finally { setBusy(false); }
  }
  return <details className="review-batch-import"><summary>批量导入测评结果／主观分</summary>
    <div className="review-batch-columns"><section><h3>主观分</h3><p>一行一个作品，评分项可只填一部分。空白保留原值，0 为零分；不再按评委加权。若有代码审阅列，true 表示通过，false 表示不通过。</p>
      <button className="outline-button" disabled={busy || !items.length} onClick={scoreTemplate}>下载本页录分模板</button>
      <label className="form-field"><span>导入评分 CSV</span><input type="file" accept=".csv" disabled={busy} onChange={e => { void importScores(e.target.files?.[0]); e.target.value = ""; }} /></label></section>
      <section><h3>测评结果</h3><p>允许只包含部分作品或场景。附件目录按“作品版本 ID／文件名”组织，每条结果独立校验并记录进度。</p>
        <button className="outline-button" disabled={busy || !items.length} onClick={() => void resultTemplate()}>下载本页测评清单模板</button>
        <p>附件较多时，将每个作品的清单保存为该作品目录中的 result.json，再用 <a href="/downloads/prepare-evaluation-results.py" download>清单生成工具（Python）</a> 自动整理附件信息。命令：<code>python prepare-evaluation-results.py 结果根目录 --output batch.json</code></p>
        <label className="form-field"><span>批次清单 JSON</span><input type="file" accept=".json" disabled={busy || jobs.length > 0} onChange={e => setManifest(e.target.files?.[0] ?? null)} /></label>
        <label className="form-field"><span>附件根目录（不含附件可跳过）</span><input type="file" multiple ref={element => { element?.setAttribute("webkitdirectory", ""); }} disabled={busy} onChange={e => setFiles(Array.from(e.target.files ?? []))} /></label>
        <button className="outline-button" disabled={busy} onClick={() => void importResults()}>{jobs.length ? "继续上传待完成项" : "导入批次"}</button>
      </section></div>
    {message && <p role="status">{message}</p>}<FieldError>{error}</FieldError>
    {issues.length > 0 && <div role="status"><strong>需处理的记录</strong><ul>{issues.map((item, index) => <li key={index}>{item.row ? `第 ${item.row} 行：` : ""}{item.error}</li>)}</ul><button className="text-button" onClick={() => downloadReviewFile("导入错误报告.json", JSON.stringify(issues, null, 2))}>下载错误报告</button></div>}
  </details>;
}
