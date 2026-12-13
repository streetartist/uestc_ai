"use client";

import { useState, type FormEvent } from "react";
import { Save } from "lucide-react";
import { api, formatApiError, jsonBody } from "@/app/lib/api";
import type { ReviewerWeightConfiguration } from "@/app/lib/domain";
import { useApiResource } from "@/app/lib/useApiResource";
import { useToast } from "./ToastProvider";
import { FieldError, PageError, PageLoading } from "./ui";

export function CompetitionReviewerSettings({ competitionId }: { competitionId: string }) {
  const endpoint = `/manage/competitions/${competitionId}/reviewers`;
  const { data, error, loading, reload, setData } = useApiResource<ReviewerWeightConfiguration>(endpoint);
  return <section className="dashboard-section" aria-labelledby="competition-reviewers">
    <header className="section-header"><h2 id="competition-reviewers">评委与权重</h2></header>
    {loading ? <PageLoading /> : error ? <PageError message={error} retry={reload} /> : data &&
      <ReviewerForm key={JSON.stringify(data)} config={data} endpoint={endpoint} onSaved={setData} />}
  </section>;
}

function ReviewerForm({ config, endpoint, onSaved }: {
  config: ReviewerWeightConfiguration;
  endpoint: string;
  onSaved: (value: ReviewerWeightConfiguration) => void;
}) {
  const toast = useToast();
  const [weighted, setWeighted] = useState(config.weighted);
  const [reviewers, setReviewers] = useState(() => config.reviewers.map(reviewer => ({
    ...reviewer, weight: reviewer.weight_percent == null ? "" : String(reviewer.weight_percent),
  })));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const selected = reviewers.filter(reviewer => reviewer.selected);
  const explicit = selected.reduce((sum, reviewer) => sum + Number(reviewer.weight || 0), 0);
  const automatic = selected.filter(reviewer => !reviewer.weight).length;
  const share = automatic && explicit < 100 ? (100 - explicit) / automatic : null;
  const disabled = config.locked || saving;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const saved = await api<ReviewerWeightConfiguration>(endpoint, { method: "PUT", ...jsonBody({
        weighted,
        reviewers: selected.map(reviewer => ({
          user_id: reviewer.id,
          weight_percent: weighted && reviewer.weight ? Number(reviewer.weight) : null,
        })),
      }) });
      onSaved(saved);
      toast.success("评委设置已保存");
    } catch (requestError) {
      setError(formatApiError(requestError));
    } finally {
      setSaving(false);
    }
  }

  return <form className="evaluation-config reviewer-settings" onSubmit={save}>
    <label className="form-field"><span>评分方式</span>
      <select value={weighted ? "weighted" : "shared"} onChange={event => setWeighted(event.target.value === "weighted")} disabled={disabled}>
        <option value="shared">共用一张评分表</option>
        <option value="weighted">评委独立评分，按权重汇总</option>
      </select>
    </label>
    {weighted && <>
      <div className="reviewer-controls">
        <p>留空的评委平分剩余权重。全部手动填写时，合计须为 100%。</p>
        <button type="button" className="outline-button compact-button" disabled={disabled || !selected.length}
          onClick={() => setReviewers(current => current.map(reviewer => ({ ...reviewer, weight: "" })))}>均分权重</button>
      </div>
      {!config.weighted && <p role="status">启用后，本赛事按各评委的新评分出成绩。已有共用评分会保留，切回共用方式即可查看。</p>}
    </>}
    {config.locked && <p role="status">赛事评审已锁定，当前设置仅供查看。</p>}
    {!reviewers.length && <p>暂无可选评委。请先在系统管理中分配评委角色。</p>}
    <div className="form-grid">
      {reviewers.map(reviewer => <div key={reviewer.id}>
        <label className="checkbox-field">
          <input type="checkbox" checked={reviewer.selected} disabled={disabled} onChange={event => setReviewers(current =>
            current.map(item => item.id === reviewer.id ? { ...item, selected: event.target.checked } : item))} />
          <span><strong>{reviewer.name}</strong><small>{reviewer.email}</small></span>
        </label>
        {weighted && reviewer.selected && <label className="form-field">
          <span>{reviewer.name}的权重（%）</span>
          <input type="number" min="0" max="100" step="any" value={reviewer.weight} disabled={disabled}
            placeholder={share == null ? "自动分配" : `自动分配 ${Number(share.toFixed(4))}%`}
            onChange={event => setReviewers(current => current.map(item =>
              item.id === reviewer.id ? { ...item, weight: event.target.value } : item))} />
        </label>}
      </div>)}
    </div>
    <FieldError>{error}</FieldError>
    <button className="primary-button" disabled={disabled || (weighted && !selected.length)}><Save size={15} />保存评委设置</button>
  </form>;
}
