import type { EvaluationConfig, EvaluationRun } from "@/app/lib/domain";
import { resolveMarkdownUrl } from "@/app/lib/api";
import { Check, Circle } from "lucide-react";
import { EvaluationTiming } from "@/app/components/EvaluationTiming";
import { evaluationStatus } from "@/app/lib/evaluation-timing";
import { EvaluationLogs } from "@/app/components/EvaluationLogs";

const difficultyLabels = { beginner: "入门", intermediate: "进阶", challenge: "挑战" } as const;

type ScenarioEpisode = Extract<EvaluationRun["episodes"][number], { scenario: object }>;

function isScenarioEpisode(episode: EvaluationRun["episodes"][number]): episode is ScenarioEpisode {
  return "scenario" in episode && typeof episode.scenario === "object" && episode.scenario !== null
    && "metrics" in episode && typeof episode.metrics === "object" && episode.metrics !== null;
}

function metricValue(value: number | undefined, unit?: string) {
  return <>{value?.toLocaleString("zh-CN", { maximumFractionDigits: 2 }) ?? "-"}{unit ? <small> {unit}</small> : null}</>;
}

export function EvaluationMetrics({ config, run, showTiming = true, showLogs = true }: { config?: EvaluationConfig; run?: EvaluationRun | null; showTiming?: boolean; showLogs?: boolean }) {
  if (!config?.adapter) return null;
  const development = run?.result_scope === "development";
  const final = run?.purpose === "final" || run?.result_scope === "final";
  const libero = config.adapter === "libero-agent-v1";
  const weightedLibero = libero && run?.performance?.preset === "wujie-libero-v2";
  const visibleMetrics = config.metrics.filter((key) => !weightedLibero ||
    !["completion_score", "efficiency_score", "automatic_score"].includes(key));
  const completedScenes = run?.episodes?.filter((episode) =>
    (isScenarioEpisode(episode) ? episode.metrics : episode).task_success === 100).length ?? 0;
  const hasSuccessMetric = run?.episodes?.every((episode) =>
    typeof (isScenarioEpisode(episode) ? episode.metrics : episode).task_success === "number");
  const partial = libero && run?.status === "failed" ? run.partial_results : null;
  const definitions = Object.fromEntries((run?.metric_definitions ?? []).map((metric) => [metric.key, metric]));
  const publicPoints = weightedLibero && development && run?.episodes
    ? run.episodes.reduce((sum, episode) => sum + (isScenarioEpisode(episode) ? episode.metrics.automatic_score ?? 0 : 0) / 6, 0)
    : undefined;
  return <section className="evaluation-results" aria-label="运行指标">
    <header><strong>{final ? "最终评测" : development ? "历史开发自测" : "运行指标"}</strong><span>{run ? evaluationStatus(run) : "等待测评"}</span></header>
    {run && showTiming && <EvaluationTiming run={run} />}
    {run?.status === "completed" ? <>
      {run.budget_termination_reason && <p>本轮预算已用尽，按最后可信状态结算，未运行题目计零。</p>}
      {run.performance && <p><strong>{publicPoints !== undefined ? `公开题得分：${publicPoints.toFixed(2)} / 50` : `${run.performance.preset === "wujie-depth-baseline-v2" ? "项目成果分" : "自动表现分"}：${run.performance.score.toFixed(2)} / 100`}</strong> · {development ? "供开发与分析使用。正式成绩由独立最终评测产生。" : "按题面公式计算，换算后进入统一评分表。"}</p>}
      {run.performance && config.adapter === "classification-v1" && <p>计分版本：{run.performance.preset === "wujie-depth-baseline-v2" ? "v2 基准与提升" : run.performance.preset === "wujie-depth-v1" ? "v1 准确率加权" : run.performance.preset}</p>}
      {run.performance?.preset === "wujie-depth-baseline-v2" && run.performance.reference && <p>本次计分参考：B = {metricValue(run.performance.reference.baseline_accuracy)}%；G = {metricValue(run.performance.reference.gain_span_pp)} 个百分点；T = {metricValue(run.performance.reference.latency_ms)} ms／片段。</p>}
      {run.performance?.components && <dl aria-label="项目成果计分明细">
        <div><dt>基准分</dt><dd>{metricValue(run.performance.components.baseline)} / 60</dd></div>
        <div><dt>提升分</dt><dd>{metricValue(run.performance.components.improvement)} / 20</dd></div>
        <div><dt>类别表现</dt><dd>{metricValue(run.performance.components.macro_f1)} / 10</dd></div>
        <div><dt>推理效率</dt><dd>{metricValue(run.performance.components.efficiency)} / 10</dd></div>
      </dl>}
      {libero && <p>{hasSuccessMetric ? `已完成场景：${completedScenes}` : `已评测场景：${run.episodes.length}`} / {run.episodes.length}</p>}
      <h4>{config.adapter === "classification-v1" ? "评测集整体结果" : "跨场景平均"}</h4>
      <dl>{visibleMetrics.map((key) => <div key={key}><dt>{definitions[key]?.label ?? key}</dt><dd>{metricValue(run.metrics[key], definitions[key]?.unit)}</dd></div>)}</dl>
      {run.episodes?.length ? <div className="evaluation-episodes">
        {run.episodes.map((episode, index) => {
          const wrapped = isScenarioEpisode(episode);
          const scenario = wrapped ? episode.scenario : { id: "episode-" + (index + 1), label: "运行 " + (index + 1) };
          const metrics = wrapped ? episode.metrics : episode;
          const weight = libero && run.performance?.preset === "wujie-libero-v2"
            ? final && run.episodes.length === 5 ? [10, 10, 10, 15, 15][index]
              : ["libero-1", "libero-2", "libero-3"].includes(scenario.id) ? 10 : undefined
            : undefined;
          return <article key={scenario.id}>
            <header>
              <strong>{scenario.label}</strong>
              {!libero && wrapped && episode.scenario.difficulty && <span>{difficultyLabels[episode.scenario.difficulty]}</span>}
            </header>
            {weight !== undefined && <p>本题得分：{((metrics.automatic_score ?? 0) * weight / 60).toFixed(2)} / {(weight * 5 / 3).toFixed(2)}
              （完成 {((metrics.completion_score ?? 0) * weight / 60).toFixed(2)} ＋效率 {((metrics.efficiency_score ?? 0) * weight / 60).toFixed(2)}）</p>}
            {wrapped && episode.objectives?.length ? <ul className="evaluation-objectives">
              {episode.objectives.map((objective) => <li className={objective.completed ? "completed" : ""} key={objective.id}>
                {objective.completed ? <Check aria-hidden="true" size={15} /> : <Circle aria-hidden="true" size={15} />}
                <span>{objective.label}</span><code>{objective.id}</code>
              </li>)}
            </ul> : null}
            <dl>{visibleMetrics.map((key) => <div key={key}><dt>{definitions[key]?.label ?? key}</dt><dd>{metricValue(metrics[key], definitions[key]?.unit)}</dd></div>)}</dl>
          </article>;
        })}
      </div> : null}
    </> : partial ? <>
      <p><strong>本轮评测中断，未生成整轮成绩。</strong> {partial.reason === "evaluation_time_limit" ? "运行时间已用尽。" : "执行出现异常。"}</p>
      <p>已结束场景：{partial.episodes.length} / {partial.planned_episodes} · 成功：{partial.episodes.filter((episode) => episode.metrics.task_success === 100).length}</p>
      {partial.interrupted_scene && <p>中断场景：{partial.interrupted_scene.label}</p>}
      {partial.reason === "execution_error" && run?.error && <p>运行记录：{run.error}</p>}
      {partial.episodes.length > 0 && <div className="evaluation-episodes"><h4>已结束场景记录</h4>{partial.episodes.map((episode) => <article key={episode.scenario.id}>
        <header><strong>{episode.scenario.label}</strong></header>
        <dl>{config.metrics.map((key) => <div key={key}><dt>{definitions[key]?.label ?? key}</dt><dd>{metricValue(episode.metrics[key], definitions[key]?.unit)}</dd></div>)}</dl>
      </article>)}</div>}
      <small>已保存的结果、回放和轨迹用于分析中断前的运行情况。</small>
    </> :
      <p>{run?.status === "failed" ? run.error === "evaluation time limit exceeded" ? "本次测试已超时，程序已终止，未能生成完整指标。" : "本次运行未能生成指标。" : run?.status === "partial" ? "已导入部分结果，尚缺场景，暂不生成正式自动分。" : "评委启动测评或导入结果后，这里展示指标。"}</p>}
    {config.api?.enabled && run && <p>本次运行 API 调用：{run.api_calls_used ?? 0} / {run.api_calls_limit ?? config.api.max_calls}</p>}
    {final && run?.scene_set_version && <p>场景版本：{run.scene_set_version}</p>}
    {libero && run?.artifacts?.some(artifact => artifact.name.endsWith("replay.mp4")) && <div className="evaluation-evidence"><h4>双视角回放</h4><p>视频按仿真时间播放；模型等待时长见动作轨迹。</p>{run.artifacts.filter(artifact => artifact.name.endsWith("replay.mp4")).map(artifact => <figure key={artifact.id}><video controls preload="metadata" playsInline src={resolveMarkdownUrl(artifact.url)} style={{ width: "100%", maxWidth: 768 }} aria-label={artifact.name} /><figcaption>{artifact.name} · 外部相机与腕部相机</figcaption></figure>)}</div>}
    {run?.artifacts?.length ? <div className="evaluation-evidence"><h4>运行记录</h4>{run.artifacts.map((artifact) => <a key={artifact.id} href={resolveMarkdownUrl(artifact.url)} target="_blank" rel="noreferrer">{artifact.name.endsWith("replay.mp4") ? "查看完整视频" : artifact.name.endsWith("replay.gif") ? "下载 GIF 回放" : artifact.name.endsWith("classification.json") ? "下载各类表现与混淆矩阵" : artifact.name.endsWith("trajectory.json") ? `下载动作轨迹 · ${artifact.name}` : artifact.name}</a>)}</div> : null}
    {run && showLogs && <EvaluationLogs run={run} />}
    <small>{partial ? "中断诊断不计入成绩。" : development ? "历史开发记录仅供分析，不计入当前正式评分。" : run?.performance ? "技术说明和答辩由评委录入实际得分，与自动项在统一评分表相加。" : "指标供评委参考；如本题配置自动表现分，将按题面规则计分。"}</small>
  </section>;
}
