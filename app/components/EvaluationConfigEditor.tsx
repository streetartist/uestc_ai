"use client";

import type { EvaluationAdapter, EvaluationConfig } from "@/app/lib/domain";
import { useApiResource } from "@/app/lib/useApiResource";

function initialConfig(adapter: EvaluationAdapter): EvaluationConfig {
  const minecraft = adapter.id === "minecraft-agent-v1";
  const isolatedAgent = minecraft || ["libero-agent-v1", "robot-arm-agent-v1"].includes(adapter.id);
  return {
    adapter: adapter.id, task: minecraft ? "open-world" : adapter.tasks[0],
    resources: { cpus: minecraft ? 4 : 2, memory_mb: isolatedAgent ? 2048 : 4096, gpu: false, time_seconds: 900, episodes: 1 },
    api: { enabled: false, max_calls: 0 }, methods: ["automatic", "import"], metrics: adapter.metrics.filter(metric => !minecraft || !["api_calls", "api_cost", "survival_seconds"].includes(metric.key)).map((metric) => metric.key),
  };
}

export function EvaluationConfigEditor({ value, onChange }: { value: EvaluationConfig; onChange: (config: EvaluationConfig) => void }) {
  const { data: adapters, error } = useApiResource<EvaluationAdapter[]>("/evaluation-adapters");
  const chosen = adapters?.find((adapter) => adapter.id === value.adapter);
  const active = value.adapter ? value as Extract<EvaluationConfig, { adapter: string }> : null;
  return <fieldset className="evaluation-editor">
    <legend>测评方式与单次运行配置</legend>
    <p className="evaluation-note">评委／管理员手动启动后运行提交程序，或导入线下测评结果。提交作品不会自动启动任务。</p>
    <label className="form-field"><span>评测器</span><select value={value.adapter ?? ""} onChange={(event) => {
      const adapter = adapters?.find((item) => item.id === event.target.value);
      onChange(adapter ? initialConfig(adapter) : {});
    }}><option value="">不运行提交程序</option>{adapters?.map((adapter) => <option key={adapter.id} value={adapter.id}>{adapter.name}{adapter.available ? "" : " · 尚未接入运行端"}</option>)}</select></label>
    {error && <p role="alert">评测器列表暂时不可用：{error}</p>}
    {chosen && active && <>
      {!chosen.available && <p className="evaluation-note">运行端尚未接入，不影响作品提交与线下结果导入。</p>}
      <div className="form-grid"><label className="form-field"><span>任务类型</span><select value={active.task} onChange={(event) => onChange({ ...active, task: event.target.value, metrics: event.target.value === "open-world" && active.adapter === "minecraft-agent-v1" ? active.metrics.filter((key) => !["api_calls", "api_cost", "survival_seconds"].includes(key)) : active.metrics })}>{chosen.tasks.map((task) => <option key={task} value={task}>{task}</option>)}</select></label>
      <div className="form-field"><span>提交格式</span><p>{chosen.submission.label}</p></div></div>
      <div className="evaluation-resource-grid">
        <label className="form-field"><span>整轮测评最长时长（秒）</span><input type="number" min={30} max={14400} required value={active.resources.time_seconds} onChange={(event) => onChange({ ...active, resources: { ...active.resources, time_seconds: Number(event.target.value) } })} /><small>30—14400 秒；本次全部场景共用，到时终止运行。</small></label>
        {([ ["cpus", "CPU 核数", 1, 16], ["memory_mb", "程序内存（MiB）", 512, 65536], ["episodes", "整轮测评场景数量", 1, 30] ] as const).map(([key, label, min, max]) => <label className="form-field" key={key}><span>{label}</span><input type="number" min={min} max={max} required value={active.resources[key]} onChange={(event) => onChange({ ...active, resources: { ...active.resources, [key]: Number(event.target.value) } })} /></label>)}
      </div>
      {(active.adapter === "minecraft-agent-v1" && active.task === "open-world" || ["libero-agent-v1", "robot-arm-agent-v1"].includes(active.adapter)) && <p className="evaluation-note">程序内存为选手代码的硬上限，超限终止运行。独立仿真环境另计{active.adapter === "minecraft-agent-v1" ? "4" : "3"} GiB；节点按程序与环境的合计内存匹配任务。</p>}
      <div className="evaluation-metric-picker"><strong>允许的评测方式</strong>{([ ["automatic", "评委手动启动自动测评"], ["import", "导入线下测评结果"] ] as const).map(([method, label]) => <label key={method}><input type="checkbox" checked={(active.methods ?? ["automatic", "import"]).includes(method)} onChange={event => onChange({ ...active, methods: event.target.checked ? [...(active.methods ?? ["automatic", "import"]), method] : (active.methods ?? ["automatic", "import"]).filter(item => item !== method) })} />{label}</label>)}</div>
      <label className="evaluation-toggle"><input type="checkbox" disabled={["robot-arm-agent-v1", "libero-agent-v1"].includes(active.adapter)} checked={active.resources.gpu} onChange={(event) => onChange({ ...active, resources: { ...active.resources, gpu: event.target.checked } })} />{["robot-arm-agent-v1", "libero-agent-v1"].includes(active.adapter) ? "当前机械臂适配器使用 CPU 仿真与渲染" : "分配 GPU"}</label>
      <label className="evaluation-toggle"><input type="checkbox" checked={active.api.enabled} onChange={(event) => onChange({ ...active, api: { ...active.api, enabled: event.target.checked, max_calls: event.target.checked ? 100 : 0 } })} />允许受控 API 调用</label>
      {active.api.enabled && <label className="form-field"><span>每轮 API 调用上限</span><input type="number" min="0" max="100000" value={active.api.max_calls} onChange={(event) => onChange({ ...active, api: { ...active.api, max_calls: Number(event.target.value) } })} /></label>}
      {active.api.enabled && (active.adapter === "libero-agent-v1" || active.adapter === "minecraft-agent-v1" && active.task === "open-world") && <label className="form-field"><span>统一测评模型</span><input required maxLength={160} value={active.api.model ?? ""} placeholder="填写本题已授权的完整模型名称" onChange={(event) => {
        const api = { ...active.api };
        const model = event.target.value.trim();
        if (model) api.model = model;
        else delete api.model;
        onChange({ ...active, api });
      }} /><small>正式测评覆盖选手配置中的模型、代理地址和临时令牌，保留其策略参数。模型须属于本题允许模型；未设置时不允许启动自动测评。修改仅影响之后创建的测评任务，已有任务保留模型快照。</small></label>}
      <div className="evaluation-metric-picker"><strong>展示指标</strong><div>{chosen.metrics.filter((metric) => !(active.adapter === "minecraft-agent-v1" && active.task === "open-world" && ["api_calls", "api_cost", "survival_seconds"].includes(metric.key))).map((metric) => <label key={metric.key}><input type="checkbox" checked={active.metrics.includes(metric.key)} onChange={(event) => onChange({ ...active, metrics: event.target.checked ? [...active.metrics, metric.key] : active.metrics.filter((key) => key !== metric.key) })} /><span>{metric.label} <small>{metric.unit}</small></span></label>)}</div></div>
      <p className="evaluation-note">指标与原始附件保存在测评记录中；配置的自动评分项计算后进入统一评分表。</p>
    </>}
  </fieldset>;
}
