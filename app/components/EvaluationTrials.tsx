"use client";

import { useEffect, useState } from "react";
import { Check, ChevronDown, Play, RefreshCw } from "lucide-react";
import { EvaluationMetrics } from "@/app/components/EvaluationMetrics";
import { EvaluationTiming } from "@/app/components/EvaluationTiming";
import { EvaluationLogs } from "@/app/components/EvaluationLogs";
import type { EvaluationBudget, EvaluationConfig, EvaluationRun } from "@/app/lib/domain";
import { evaluationStatus, formatEvaluationLimit } from "@/app/lib/evaluation-timing";
import { useApiResource } from "@/app/lib/useApiResource";

export function EvaluationTrials({ problemId, teamId, config, budget, busy, disabled, selectedId, onSelect, onStart, onBudgetRefresh, refreshKey, finalEvaluationRequired = false }: {
  problemId: string; teamId: string; config: EvaluationConfig; budget: EvaluationBudget | null;
  busy: boolean; disabled: boolean; selectedId: string; onSelect: (id: string) => void;
  onStart: () => void; onBudgetRefresh: () => Promise<void>; refreshKey: number; finalEvaluationRequired?: boolean;
}) {
  const path = `/problems/${problemId}/evaluation-runs?team_id=${encodeURIComponent(teamId)}`;
  const { data, loading, error, reload } = useApiResource<EvaluationRun[]>(path);
  const [expandedId, setExpandedId] = useState("");
  const active = data?.some((run) => run.status === "queued" || run.status === "running");
  useEffect(() => { if (refreshKey) void reload(); }, [refreshKey, reload]);
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => { void reload(); }, 5000);
    return () => window.clearInterval(timer);
  }, [active, reload]);
  useEffect(() => {
    if (data) void onBudgetRefresh();
  }, [data, onBudgetRefresh]);
  const displayBudget = budget;
  return <section className="trial-panel" aria-label="官网自测">
    <header><div><span className="eyebrow">TEAM TESTING</span><h3>官网自测</h3></div><button type="button" className="primary-button" disabled={disabled || busy || active || !displayBudget || displayBudget.remaining_runs === 0 || loading || Boolean(error)} onClick={onStart}><Play size={16} />{busy ? "正在创建测试" : active ? "已有测试进行中" : "开始测试"}</button></header>
    <p>请按题目要求准备程序包、技术路线说明与复现材料。</p>
    <div className="trial-budget">{displayBudget ? <><span>新测试上限 <strong>{formatEvaluationLimit(displayBudget.time_seconds)}</strong></span><span>已用 <strong>{displayBudget.used_runs} 次</strong></span><span>{displayBudget.remaining_runs === null ? "次数不限" : <>剩余 <strong>{displayBudget.remaining_runs} 次</strong></>}</span></> : <span>正在读取额度</span>}</div>
    <small>正式提交材料以题目要求为准。{config.adapter === "classification-v1" ? "如需核对运行记录，请联系组织方。" : "如需核对运行记录，请联系组织方。"}</small>
    <div className="trial-history-heading"><h4>本队测试记录</h4><button type="button" className="text-button" onClick={() => void reload()} disabled={loading}><RefreshCw size={14} />刷新记录</button></div>
    {error ? <p role="alert">{error}</p> : loading && !data ? <p>正在读取记录…</p> : !data?.length ? <div className="trial-empty">还没有测试记录。选择上方附件，开始第一次测试。</div> : <div className="trial-history">{data.map((run, index) => <article className={selectedId === run.id ? "selected" : ""} key={run.id}>
      <div className="trial-record"><button type="button" className="trial-record-info" aria-expanded={expandedId === run.id} onClick={() => setExpandedId(expandedId === run.id ? "" : run.id)}><strong>测试 {data.length - index}<span className={`trial-status ${run.status}`}>{evaluationStatus(run)}</span></strong><span>{run.package_name || "程序包"} · {expandedId === run.id ? "收起运行指标" : "查看运行指标"}</span><ChevronDown size={16} /></button>{run.purpose === "trial" && run.status === "completed" && <button type="button" className="outline-button" disabled={disabled || busy} aria-pressed={selectedId === run.id} onClick={() => onSelect(run.id)}>{selectedId === run.id && <Check size={14} />}{finalEvaluationRequired ? selectedId === run.id ? "已关联开发记录" : "关联开发记录" : selectedId === run.id ? "已选为正式结果" : "用于正式提交"}</button>}</div>
      <EvaluationTiming run={run} />
      {run.dispatch && <p role="status"><strong>{run.dispatch.label}</strong>{run.dispatch.detail ? ` · ${run.dispatch.detail}` : ""}</p>}
      {run.quota_refunded && <p>本次未执行。</p>}
      {expandedId === run.id && <EvaluationMetrics config={config} run={run} showTiming={false} showLogs={false} />}
      <EvaluationLogs run={run} />
    </article>)}</div>}
    <p className="trial-selection-note">{finalEvaluationRequired ? selectedId ? "已关联开发记录，请确认提交材料完整。" : "请确认代码、配置与复现说明齐全，正式成绩由组织方统一评测产生。" : selectedId ? "已选择记录，请确认提交材料完整。" : "请确认程序包、报告与复现说明齐全。"}</p>
  </section>;
}
