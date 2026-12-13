"use client";

import { FormEvent, useState } from "react";
import { RefreshCw, Save, Download, Upload, CheckCircle2, CircleAlert } from "lucide-react";
import { api, API_BASE, formatApiError, jsonBody } from "@/app/lib/api";
import { useApiResource } from "@/app/lib/useApiResource";
import type { EvaluationConfig, Problem } from "@/app/lib/domain";
import { EvaluationConfigEditor } from "./EvaluationConfigEditor";
import { FieldError, PageError, PageLoading } from "./ui";
import { useToast } from "./ToastProvider";
import "./problem-setup.css";
import { JudgePoolEditor, type JudgePoolStatus } from "./JudgePoolEditor";
import { ComputeProviders } from "@/app/api-platform/compute-panels";
import { useSession } from "./SessionProvider";

type Scene = { id: string; label: string; task_id: string; world_seed: number | string; max_steps: number; goals: string[] };
type RobotScene = { id: string; label: string; task: "lift" | "place" | "stack"; seed: number; max_steps: number; hold_steps: number; target?: number[] };
type LiberoScene = { id: string; label: string; suite: string; task_id: number; task_name: string; init_state_id: number; seed: number; max_steps: number };
type Runtime = { image: string; agent_image: string; scenarios: unknown[]; execution?: "docker" | "autodl-native" };
type RuntimeOption = { problem_id: string; name: string; adapter: string; image: string; agent_image: string; execution?: "docker" | "autodl-native" };
type Config = { evaluation_config: EvaluationConfig; runtime: Runtime | null };
type Check = { key: string; label: string; state: "ready" | "blocked" | "warning" | "unused"; detail: string };
type Setup = { config: Config; checks: Check[]; ready: boolean; automatic_ready: boolean; import_ready: boolean; manual_ready: boolean; judge?: JudgePoolStatus | null };

export function ProblemSetupEditor({ problemId, saved }: { problemId: string; saved: () => Promise<void> }) {
  const resource = useApiResource<Setup>(`/manage/problems/${problemId}/setup`);
  if (!resource.data && resource.loading) return <PageLoading />;
  if (resource.error) return <PageError message={resource.error} retry={resource.reload} />;
  if (!resource.data) return null;
  return <SetupForm key={JSON.stringify(resource.data.config)} problemId={problemId} initial={resource.data} refresh={resource.reload} saved={saved} />;
}

function SetupForm({ problemId, initial, refresh, saved }: { problemId: string; initial: Setup; refresh: () => Promise<void>; saved: () => Promise<void> }) {
  const { user } = useSession();
  const [config, setConfig] = useState<Config>(initial.config);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sceneError, setSceneError] = useState("");
  const [advanced, setAdvanced] = useState(false);
  const runtimes = useApiResource<RuntimeOption[]>("/manage/problem-runtimes");
  const toast = useToast();
  const active = config.evaluation_config.adapter ? config.evaluation_config as Extract<EvaluationConfig, { adapter: string }> : null;
  const minecraft = active?.adapter === "minecraft-agent-v1" && active.task === "open-world";
  const robot = active?.adapter === "robot-arm-agent-v1";
  const libero = active?.adapter === "libero-agent-v1";
  function setRuntime(change: Partial<Runtime>) { setConfig(c => ({ ...c, runtime: { image: "", agent_image: "", scenarios: [], ...c.runtime, ...change } })); }
  function setScene(index: number, change: Partial<Scene>) {
    setRuntime({ scenarios: config.runtime!.scenarios.map((s, i) => i === index ? { ...s as Scene, ...change } : s) });
  }
  function setRobotScene(index: number, change: Partial<RobotScene>) {
    setRuntime({ scenarios: config.runtime!.scenarios.map((s, i) => i === index ? { ...s as RobotScene, ...change } : s) });
  }
  function setLiberoScene(index: number, change: Partial<LiberoScene>) {
    setRuntime({ scenarios: config.runtime!.scenarios.map((s, i) => i === index ? { ...s as LiberoScene, ...change } : s) });
  }
  function replaceRobotScenes(scenarios: RobotScene[]) {
    setConfig(c => ({ ...c, runtime: { image: "", agent_image: "", ...c.runtime, scenarios }, evaluation_config: active ? { ...active, resources: { ...active.resources, episodes: scenarios.length || 1 } } : c.evaluation_config }));
  }
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      await api(`/manage/problems/${problemId}/setup`, { method: "PUT", ...jsonBody({ evaluation_config: config.evaluation_config, runtime: config.runtime }) });
      await refresh(); await saved(); toast.success("本题测评方式、组织方环境与单次预算已保存");
    } catch (e) { setError(formatApiError(e)); } finally { setBusy(false); }
  }
  async function loadScenes(file?: File) {
    if (!file) return;
    setSceneError("");
    try {
      if (file.size > 1024 * 1024) throw new Error("场景文件不能超过 1 MB。");
      const data: unknown = JSON.parse(await file.text());
      if (!Array.isArray(data)) throw new Error("场景文件须为 JSON 列表。");
      setRuntime({ scenarios: data });
    } catch (e) { setSceneError(formatApiError(e)); }
  }
  return <div className="problem-setup">
    <section className="setup-check-panel"><div className="ai-section-title"><div><h2>环境与资源</h2><p>仅配置组织方测评环境、统一模型和单次预算；自动测评、结果导入及人工评分分别判断。</p></div><button type="button" className="outline-button" onClick={() => void refresh()} disabled={busy}><RefreshCw size={14} />检查状态</button></div>
      <div className="setup-checks">{initial.checks.map(check => <div key={check.key} className={`setup-check ${check.state}`}><span>{check.state === "ready" ? <CheckCircle2 size={16} /> : <CircleAlert size={16} />}{check.label}<small>{({ ready: "已就绪", blocked: "待配置", warning: "需确认", unused: "未启用" })[check.state]}</small></span><p>{check.detail}</p></div>)}</div>
      <p className="evaluation-note"><strong>{initial.automatic_ready ? "自动测评配置就绪。" : "自动测评尚未就绪或未启用。"}</strong> {initial.import_ready ? "可导入测评结果。" : ""} {initial.manual_ready ? "可填写或导入人工分。" : ""} 状态反映已保存配置；接口连通与真实数据基线仍需实际验收。自动测评仅由评委／管理员手动启动。</p>
    </section>
    {initial.config.runtime?.execution === "autodl-native" && <JudgePoolEditor key={JSON.stringify(initial.judge)} problemId={problemId} initial={initial.judge ?? null} refresh={refresh} />}
    <form className="manage-form setup-form" onSubmit={submit}>
      <EvaluationConfigEditor value={config.evaluation_config} onChange={evaluation_config => setConfig(c => ({ ...c, evaluation_config, runtime: evaluation_config.adapter === c.evaluation_config.adapter ? c.runtime : null }))} />
      {active && <fieldset className="evaluation-editor"><legend>组织方自动测评环境</legend><p className="evaluation-note">依赖与评测程序放在固定镜像中，私有场景只发给平台测评端。配置保存后供组织方核对。</p>
        {active.adapter === "classification-v1" && <label className="form-field"><span>运行方式</span><select value={config.runtime?.execution ?? "docker"} onChange={e => setRuntime({ execution: e.target.value as Runtime["execution"], image: "", agent_image: "", scenarios: [] })}><option value="docker">独立 Docker 测评节点</option><option value="autodl-native">组织方 AutoDL 专用测评实例</option></select><small>AutoDL 测评实例由组织方管理，选手不通过官网启动训练实例。</small></label>}
        <label className="form-field"><span>复用已配置环境</span><select value="" onChange={e => {
          const item = runtimes.data?.find(r => r.problem_id === e.target.value);
          if (item) setRuntime({ image: item.image, agent_image: item.agent_image, execution: item.execution ?? "docker" });
        }}><option value="">选择已有题目的可信镜像…</option>{runtimes.data?.filter(r => r.adapter === active.adapter).map(r => <option key={r.problem_id} value={r.problem_id}>{r.name}</option>)}</select><small>仅复用镜像，本题测试场景独立设置。</small></label>
        <button type="button" className="text-button" onClick={() => setAdvanced(!advanced)}>{advanced ? "收起镜像设置" : "设置镜像 / 查看当前镜像"}</button>
        {advanced && <div className="form-grid"><label className="form-field"><span>{config.runtime?.execution === "autodl-native" ? "AutoDL 私有测评镜像编号" : minecraft ? "可信 MC 控制器镜像" : robot || libero ? "可信机械臂仿真镜像" : "可信评测器镜像"}</span><input value={config.runtime?.image ?? ""} onChange={e => setRuntime({ image: e.target.value.trim() })} placeholder={config.runtime?.execution === "autodl-native" ? "image-…" : "镜像名@sha256:… 或 sha256:…"} /><small>管理员可登记新镜像，组织者可复用已登记镜像。</small></label>{(minecraft || robot || libero) && <label className="form-field"><span>独立智能体镜像</span><input value={config.runtime?.agent_image ?? ""} onChange={e => setRuntime({ agent_image: e.target.value.trim() })} placeholder="镜像名@sha256:…" /></label>}</div>}
        {config.runtime?.execution === "autodl-native" && <p className="evaluation-note">导入数据集配置 JSON，每项填写 dataset 与 manifest_sha256。正式深度数据和隐藏标签存放在测评实例的私有目录，网页不保存标签。</p>}
        <div className="setup-scene-heading"><strong>私有测评场景 · {config.runtime?.scenarios.length ?? 0} 个</strong><label className="outline-button setup-file"><Upload size={14} />导入场景 JSON<input type="file" accept=".json,application/json" onChange={e => void loadScenes(e.target.files?.[0])} /></label></div>
        {minecraft && <div className="setup-scenes">{config.runtime?.scenarios.map((raw, i) => {
          const scene = raw as Partial<Scene>;
          if (!raw || typeof raw !== "object" || !Array.isArray(scene.goals)) return <p key={i}>场景 {i + 1} 格式不正确，请重新导入。</p>;
          return <div className="setup-scene" key={i}><div className="form-grid"><label className="form-field"><span>场景名称</span><input value={scene.label ?? ""} onChange={e => setScene(i, { label: e.target.value })} /></label><label className="form-field"><span>世界种子</span><input value={scene.world_seed ?? ""} onChange={e => setScene(i, { world_seed: e.target.value })} /></label><label className="form-field"><span>最大行动步数</span><input type="number" min={1} max={3000} value={scene.max_steps ?? 600} onChange={e => setScene(i, { max_steps: Number(e.target.value) })} /></label></div><label className="form-field"><span>收集目标 · 用逗号分隔</span><input defaultValue={scene.goals.join(", ")} onBlur={e => setScene(i, { goals: e.target.value.split(/[,，]/).map(s => s.trim()).filter(Boolean) })} placeholder="log, crafting_table, wooden_pickaxe" /></label><button type="button" className="text-button" onClick={() => setRuntime({ scenarios: config.runtime!.scenarios.filter((_, n) => n !== i) })}>移除场景</button></div>;
        })}<button type="button" className="outline-button" disabled={(config.runtime?.scenarios.length ?? 0) >= 30} onClick={() => setRuntime({ scenarios: [...(config.runtime?.scenarios ?? []), { id: `scene-${crypto.randomUUID().slice(0, 8)}`, label: `场景 ${(config.runtime?.scenarios.length ?? 0) + 1}`, task_id: "open-ended", world_seed: 42, max_steps: 600, goals: ["log"] }] })}>添加场景</button><small>场景数量须与上面的“每次测试的场景数量”一致。</small></div>}
        <FieldError>{sceneError}</FieldError>
        {robot && <div className="setup-scenes"><p className="evaluation-note">Panda 机械臂 · 20 Hz 物理控制 · 相机观察。私有种子与物体状态只保留在仿真端；连续满足目标才计为成功。</p>{config.runtime?.scenarios.map((raw, i) => {
          const scene = raw as Partial<RobotScene>;
          if (!raw || typeof raw !== "object") return <p key={i}>场景格式不正确，请重新导入。</p>;
          return <div className="setup-scene" key={i}><div className="form-grid"><label className="form-field"><span>场景名称</span><input value={scene.label ?? ""} onChange={e => setRobotScene(i, { label: e.target.value })} /></label><label className="form-field"><span>任务</span><select value={scene.task ?? "lift"} onChange={e => {
            const task = e.target.value as RobotScene["task"];
            const next = { ...scene, task } as RobotScene;
            if (task === "place") next.target = [0.1, 0.1]; else delete next.target;
            setRuntime({ scenarios: config.runtime!.scenarios.map((s, n) => n === i ? next : s) });
          }}><option value="lift">抓取并抬升</option><option value="place">指定位置放置</option><option value="stack">红色积木堆叠到绿色积木</option></select></label><label className="form-field"><span>布局种子</span><input type="number" min={0} max={2147483647} value={scene.seed ?? 42} onChange={e => setRobotScene(i, { seed: Number(e.target.value) })} /></label><label className="form-field"><span>最大物理步数</span><input type="number" min={10} max={3000} value={scene.max_steps ?? 600} onChange={e => setRobotScene(i, { max_steps: Number(e.target.value) })} /></label><label className="form-field"><span>目标连续稳定步数</span><input type="number" min={5} max={100} value={scene.hold_steps ?? 10} onChange={e => setRobotScene(i, { hold_steps: Number(e.target.value) })} /></label>{scene.task === "place" && [0, 1].map(axis => <label className="form-field" key={axis}><span>放置目标 {axis ? "Y" : "X"} · 米</span><input type="number" min={-0.25} max={0.25} step="0.01" value={scene.target?.[axis] ?? 0.1} onChange={e => setRobotScene(i, { target: [0, 1].map(n => n === axis ? Number(e.target.value) : scene.target?.[n] ?? 0.1) })} /></label>)}</div><button type="button" className="text-button" onClick={() => replaceRobotScenes(config.runtime!.scenarios.filter((_, n) => n !== i) as RobotScene[])}>移除场景</button></div>;
        })}<button type="button" className="outline-button" disabled={(config.runtime?.scenarios.length ?? 0) >= 30} onClick={() => replaceRobotScenes([...(config.runtime?.scenarios ?? []) as RobotScene[], { id: `arm-${crypto.randomUUID().slice(0, 8)}`, label: `机械臂场景 ${(config.runtime?.scenarios.length ?? 0) + 1}`, task: "lift", seed: 42, max_steps: 600, hold_steps: 10 }])}>添加机械臂场景</button></div>}
        {libero && <div className="setup-scenes">{config.runtime?.scenarios.map((raw, i) => {
          const scene = raw as Partial<LiberoScene>;
          if (!raw || typeof raw !== "object" || !scene.suite || !scene.task_name) return <p key={i}>场景 {i + 1} 格式不正确，请导入 LIBERO 场景配置。</p>;
          return <div className="setup-scene" key={scene.id ?? i}><strong>{scene.label}</strong><p>{scene.suite} / {scene.task_id} · {scene.task_name.replaceAll("_", " ")}</p><div className="form-grid"><label className="form-field"><span>官方初始状态编号</span><input type="number" min={0} max={49} value={scene.init_state_id ?? 0} onChange={e => setLiberoScene(i, { init_state_id: Number(e.target.value) })} /></label><label className="form-field"><span>环境种子</span><input type="number" min={0} max={2147483647} value={scene.seed ?? 42} onChange={e => setLiberoScene(i, { seed: Number(e.target.value) })} /></label><label className="form-field"><span>最大控制步数</span><input type="number" min={1} max={2000} value={scene.max_steps ?? 600} onChange={e => setLiberoScene(i, { max_steps: Number(e.target.value) })} /></label></div></div>;
        })}<p className="evaluation-note">任务必须来自已登记的 LIBERO 范围，成功由原生判定器判断；任务、初始状态和种子只发给可信控制器。正式评测场景由组织方统一管理。</p></div>}
        {!minecraft && !robot && !libero && config.runtime?.scenarios.length ? <p className="evaluation-note">场景作为 /input/scenarios.json 交给可信评测器，评测器需自行隔离队伍程序。</p> : null}
        {!config.runtime && <p className="evaluation-note">尚未保存组织方测评环境，自动测评不可启动；线下结果导入与人工评分独立可用。</p>}
      </fieldset>}
      {runtimes.error && <PageError message={runtimes.error} retry={runtimes.reload} />}
      <FieldError>{error}</FieldError>
      <div className="setup-actions"><button className="primary-button" disabled={busy || runtimes.loading || Boolean(runtimes.error || sceneError)}><Save size={14} />{busy ? "正在保存…" : "保存全部环境与资源"}</button><a className="outline-button" href={`${API_BASE}/manage/problems/${problemId}/package`}><Download size={14} />导出赛题包</a></div>
      <p className="evaluation-note">赛题包包含题面、提交要求、评测规则、固定镜像与私有场景；不包含渠道上游密钥或节点凭据。导出的私有场景请仅供组织方使用。</p>
    </form>
    {user?.role === "admin" && <details><summary>组织方评测渠道与节点配置</summary><ComputeProviders editable /></details>}
  </div>;
}

type Preview = { problem: Problem; setup: Config; scene_count: number; message: string };
export function ProblemPackageImport({ trackId, onCreated }: { trackId: string; onCreated: (id: string) => Promise<void> }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();
  async function run(importing: boolean) {
    if (!file || busy) return;
    setBusy(true); setError("");
    const data = new FormData(); data.set("file", file);
    try {
      if (importing) {
        const created = await api<Problem>(`/manage/tracks/${trackId}/problem-packages`, { method: "POST", body: data });
        toast.success("赛题包已导入为草稿"); await onCreated(created.id);
      } else setPreview(await api<Preview>("/manage/problem-packages/preview", { method: "POST", body: data }));
    } catch (e) { setError(formatApiError(e)); } finally { setBusy(false); }
  }
  return <section className="evaluation-editor setup-import"><h2>从完整赛题包导入</h2><p>将题面、Docker 环境、私有场景和评测预算一次带入。先检查预览，再创建草稿。</p><label className="form-field"><span>选择赛题 ZIP 包</span><input type="file" accept=".zip,application/zip" disabled={busy} onChange={e => { setFile(e.target.files?.[0] ?? null); setPreview(null); setError(""); }} /></label>
    {preview && <div className="ai-notice"><strong>{preview.problem.code} · {preview.problem.title}</strong><p>{preview.problem.summary}</p><p>{preview.scene_count} 个私有场景 · {preview.setup.evaluation_config.adapter ? "测评结果导入 / 自动测评" : "材料评审"}</p><p>{preview.message}</p></div>}
    <FieldError>{error}</FieldError><div className="setup-actions"><button type="button" className="outline-button" disabled={!file || busy} onClick={() => void run(false)}>{busy ? "正在处理…" : "检查并预览"}</button>{preview && <button type="button" className="primary-button" disabled={busy} onClick={() => void run(true)}>导入为赛题草稿</button>}</div>
  </section>;
}
