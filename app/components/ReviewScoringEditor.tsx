"use client";
import type { EvaluationConfig, Problem } from "@/app/lib/domain";

type Scoring = Problem["scoring_config"];
const presets: Record<string, Array<[string, string]>> = {
  "classification-v1": [["wujie-depth-v1", "分类 v1"], ["wujie-depth-baseline-v2", "A 题：基准、提升、类别表现与效率"]],
  "libero-agent-v1": [["wujie-libero-v1", "LIBERO v1"], ["wujie-libero-v2", "C 题：五题完成分与效率分"]],
  "minecraft-agent-v1": [["wujie-world-v1", "Minecraft 探索与任务表现"]],
  "robot-arm-agent-v1": [["wujie-arm-v1", "机械臂表现"]],
};

export function ReviewScoringEditor({ value, onChange, evaluation, criteria }: {
  value: Scoring; onChange: (value: Scoring) => void; evaluation: EvaluationConfig; criteria: string[];
}) {
  const automatic = value.performance_scoring ?? value.pending_performance_scoring;
  function updateAutomatic(scoring: Scoring["performance_scoring"]) {
    const next = { ...value, performance_scoring: scoring };
    delete next.pending_performance_scoring; delete next.evaluation_pending_reason;
    onChange(next);
  }
  const choices = presets[evaluation.adapter ?? ""] ?? [];
  return <fieldset className="evaluation-config"><legend>统一评审计分</legend>
    {value.pending_performance_scoring && <p role="status" className="evaluation-note">{value.evaluation_pending_reason || "自动计分待配置，请补齐实测参考值。"}</p>}
    <p>自动项按下方规则计算并换算为本项得分；报告、答辩等人工项填写已加权的实际分数，各项直接相加。</p>
    <label className="form-field"><span>自动计分规则</span><select value={automatic?.preset ?? ""} onChange={event => {
      const next = { ...value, external_weight_percent: 0 };
      delete next.pending_performance_scoring; delete next.evaluation_pending_reason;
      if (!event.target.value) { delete next.performance_scoring; onChange(next); return; }
      next.review_score_mode = "weighted";
      next.performance_scoring = { preset: event.target.value, criterion: automatic?.criterion ?? criteria[0] ?? "自动表现",
        ...(event.target.value === "wujie-depth-baseline-v2" ? { reference: automatic?.reference ?? { baseline_accuracy: 0, gain_span_pp: 0, latency_ms: 0 } } : {}) };
      onChange(next);
    }}><option value="">仅人工录分</option>{choices.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
    {automatic && <label className="form-field"><span>自动分对应评分项</span><select value={automatic.criterion} onChange={event => updateAutomatic({ ...automatic, criterion: event.target.value })}>{Array.from(new Set([automatic.criterion, ...criteria])).map(key => <option key={key} value={key}>{key}</option>)}</select><small>该项名称须包含在评分项列表中，其比例决定自动成绩占总分的份额。</small></label>}
    {automatic?.preset === "wujie-depth-baseline-v2" && <div className="form-grid">{([
      ["baseline_accuracy", "基准准确率 B（%）"], ["gain_span_pp", "提升区间 G（百分点）"], ["latency_ms", "基准推理延迟 T（ms）"],
    ] as const).map(([key, label]) => <label className="form-field" key={key}><span>{label}</span><input type="number" step="any" min="0" required={!value.pending_performance_scoring} value={automatic.reference?.[key] ?? ""} onChange={event => updateAutomatic({ ...automatic, reference: { baseline_accuracy: 0, gain_span_pp: 0, latency_ms: 0, ...automatic.reference, [key]: Number(event.target.value) } })} /><small>填写同一冻结环境中的实测参考值，首次测评后不允许更改。</small></label>)}</div>}
    {evaluation.adapter === "libero-agent-v1" && <label className="checkbox-field"><input type="checkbox" checked={value.final_evaluation_required ?? false} onChange={event => onChange({ ...value, final_evaluation_required: event.target.checked })} />启用五题终评：启动时冻结作品，确认评审后由评委或管理员发布结果。</label>}
    {automatic && <label className="checkbox-field"><input type="checkbox" checked={value.code_review_mode === "pass_fail"} onChange={event => { const next = { ...value }; if (event.target.checked) next.code_review_mode = "pass_fail"; else delete next.code_review_mode; onChange(next); }} />需要代码审阅通过；不通过时记录原因，暂不发布成绩。</label>}
    {value.final_evaluation_required && <p className="evaluation-note">在测评配置中设置五个场景和整轮预算，并在私有运行配置中提供三道公开题与两道独立组合题。选手直接提交，不需要官网自测。</p>}
  </fieldset>;
}
