"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Bot,
  Code2,
  Copy,
  Download,
  KeyRound,
  Puzzle,
  Radio,
  Rocket,
  Webhook,
} from "lucide-react";
import { useCurrentNav } from "@/app/components/useCurrentNav";
import { AppShell } from "@/app/components/AppShell";
import { useToast } from "@/app/components/ToastProvider";
import { useApiResource } from "@/app/lib/useApiResource";

type SnippetsResp = {
  sdk: string;
  starters: Record<string, string>;
};

const PLUGIN_SPEC_CODE = `from games.base import BaseGame, BotSpec, GameMetadata

class MyCustomGame(BaseGame):
    meta = GameMetadata(
        slug="reversi",
        name="黑白棋大师赛",
        subtitle="8×8 翻转棋 · 回合制博弈",
        category="turn_based",          # turn_based | lockstep_realtime | simultaneous
        step_timeout_ms=3000,
        max_steps=64,
        players_count=2,
        rules_summary="夹击翻转对手棋子，终局棋子多者胜。",
        description_md="### 规则说明 ...",
        obs_schema_example={"board": "8x8", "player": 1},
        action_schema_example={"row": 2, "col": 3},
        bots=[BotSpec(1, "reversi_lv1", "官方入门", "v1.0", "rule", 1200.0, "...")],
    )

    def reset(self, seed=None): ...
    def active_players(self, state): ...
    def get_observation(self, state, player_id): ...
    def validate_action(self, state, player_id, action): ...
    def fallback_action(self, state, player_id): ...
    def step(self, state, actions, meta=None): ...
    def initial_frame(self, state): ...
    def serialize_frame(self, state, actions, meta=None): ...
    def bot_move(self, bot_key, state, player_id): ...`;

const PYTORCH_SNIPPET = `import torch
from uestc_arena import ArenaClient

# 1. 在你自己的电脑或 AutoDL 上加载本地权重（服务器零算力开销）
model = torch.jit.load("my_gomoku_policy.pt").eval()

@torch.no_grad()
def act(obs: dict) -> dict:
    board = torch.tensor(obs["board"], dtype=torch.float32)
    me = obs["player"]
    # 构造 3 通道输入：己方子 / 对方子 / 当前轮次
    x = torch.stack([(board == me).float(), (board == 3 - me).float(), torch.ones_like(board)]).unsqueeze(0)
    logits, value = model(x)
    mask = (board.view(-1) == 0)
    logits = logits.view(-1).masked_fill(~mask, -1e9)
    idx = int(logits.argmax().item())
    r, c = divmod(idx, 15)
    return {
        "row": r,
        "col": c,
        "eval": float(torch.sigmoid(value).item()),
        "thought": f"PolicyNet 选点 ({r},{c})，价值网络胜率估计 {float(torch.sigmoid(value)):.1%}",
    }

client = ArenaClient("uat_你的令牌")
# 依次挑战官方 Lv.1 -> Lv.4 强策略定级刷榜！
for lv in (1, 2, 3, 4):
    client.play_pve("gomoku", "你的AGENT_ID", act, opponent_level=lv)`;

export default function ArenaDocsPage() {
  const toast = useToast();
  const { data: snippets, loading, error, reload } = useApiResource<SnippetsResp>("/arena/sdk/snippets");
  const [activeTab, setActiveTab] = useState<string>("gomoku");

  function copyText(text: string, label: string) {
    navigator.clipboard
      .writeText(text)
      .then(() => toast.success(`${label}已复制到剪贴板`))
      .catch(() => toast.error("复制失败"));
  }

  const currentCode =
    activeTab === "sdk"
      ? snippets?.sdk
      : activeTab === "pytorch"
      ? PYTORCH_SNIPPET
      : activeTab === "plugin"
      ? PLUGIN_SPEC_CODE
      : snippets?.starters?.[activeTab];

  const tabs = useCurrentNav(activeTab);

  return (
    <AppShell
      title="接入教程与 SDK"
      back={{ href: "/arena", label: "AI 竞技场" }}
      actions={!error &&
        <Link className="outline-button" href="/arena/my?tab=tokens">
          <KeyRound size={15} />管理令牌
        </Link>}
    >
      <div className="arena-page">
        {/* 4-Step Quickstart */}
        <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="arena-section-head">
            <div>
              <h2>接入你的模型</h2>
              <p>模型在本地或 AutoDL 上运行，服务器负责判定结果和记录对局。SDK 只依赖 Python 3.8 及以上版本的标准库。</p>
            </div>
          </div>

          <div className="arena-steps-grid">
            <div className="arena-step-card">
              <span className="arena-step-num">01</span>
              <strong>生成 Arena Token</strong>
              <p style={{ margin: 0, fontSize: "var(--copy-xs)", color: "var(--muted)" }}>
                前往 <Link href="/arena/my">我的竞技场工作台</Link>，签发 <code>uat_...</code> 专属令牌并注册一个模型 Agent（支持填版本号与流派标签）。
              </p>
            </div>
            <div className="arena-step-card">
              <span className="arena-step-num">02</span>
              <strong>下载零依赖 SDK</strong>
              <p style={{ margin: 0, fontSize: "var(--copy-xs)", color: "var(--muted)" }}>
                下载单文件 <code>uestc_arena.py</code> 和对应赛题的 <code>starter.py</code> 放在同一目录，无需 <code>pip install</code> 任何第三方包。
              </p>
            </div>
            <div className="arena-step-card">
              <span className="arena-step-num">03</span>
              <strong>编写 act(obs) 决策函数</strong>
              <p style={{ margin: 0, fontSize: "var(--copy-xs)", color: "var(--muted)" }}>
                在 <code>act(obs)</code> 中接入搜索算法、模型权重或大模型 API。回放页可展示 <code>thought</code> 和 <code>eval</code>。
              </p>
            </div>
            <div className="arena-step-card">
              <span className="arena-step-num">04</span>
              <strong>选择对战方式</strong>
              <p style={{ margin: 0, fontSize: "var(--copy-xs)", color: "var(--muted)" }}>
                先挑战官方模型，再通过 <code>--pvp</code> 实时对战，或用 <code>--webhook</code> 加入自动天梯。
              </p>
            </div>
          </div>
        </section>

        {/* Direct Downloads */}
        <section className="arena-card">
          <h3>下载 SDK 和参赛模板</h3>
          {error ? <div className="arena-inline-actions" role="status">
            <span>当前环境无法提供 SDK 下载，仍可阅读教程和内置示例。</span>
            <button type="button" className="text-button" onClick={() => void reload()}>重试</button>
          </div> : loading ? <p role="status">正在读取 SDK…</p> : <div className="arena-inline-actions">
            <a className="primary-button" href="/api/arena/sdk/uestc_arena.py" download>
              <Download size={15} /> 核心 SDK (uestc_arena.py)
            </a>
            <a className="outline-button" href="/api/arena/sdk/starter/gomoku.py" download>
              <Download size={14} /> 五子棋 Starter
            </a>
            <a className="outline-button" href="/api/arena/sdk/starter/soccer.py" download>
              <Download size={14} /> 2D 足球 Starter
            </a>
            <a className="outline-button" href="/api/arena/sdk/starter/snake.py" download>
              <Download size={14} /> 双蛇争霸 Starter
            </a>
            <a className="outline-button" href="/api/arena/sdk/starter/llm.py" download>
              <Bot size={14} /> 大模型 API 参赛模板 (llm_starter.py)
            </a>
          </div>}
          <pre className="arena-code-block">{`# 终端一行快速下载核心 SDK 与五子棋模板：
curl -fsSLO https://uestcai.top/api/arena/sdk/uestc_arena.py
curl -fsSLO https://uestcai.top/api/arena/sdk/starter/gomoku.py

# 1) 挑战官方 Lv.2 战术强策略（支持 --level 1..4）
python3 gomoku.py --token uat_你的令牌 --agent 你的AGENT_ID --level 2

# 2) 加入实时 PvP 匹配队列，与在线同学的模型互打
python3 gomoku.py --token uat_你的令牌 --agent 你的AGENT_ID --pvp

# 3) Phase 3 挂机接战模式（榜单显示「在线接战」，网页上可被随时挑战）
python3 gomoku.py --token uat_你的令牌 --agent 你的AGENT_ID --serve

# 4) Phase 3 启动 Webhook HTTP 服务（在官网填 URL 并开启 24h 自动天梯）
python3 gomoku.py --webhook --port 8088 --secret my-hmac-secret`}</pre>
        </section>

        {/* Interactive Code Browser */}
        <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="arena-section-head">
            <div>
              <h2>代码示例</h2>
              <p>涵盖传统搜索、PyTorch/RL、UESTC API 平台 LLM Agent、24h Webhook 以及社区新赛题插件规范。</p>
            </div>
          </div>

          <nav ref={tabs} className="arena-tabs" aria-label="代码示例类型">
            {[
              ["gomoku", "五子棋", Code2],
              ["soccer", "2D 足球", Rocket],
              ["snake", "双蛇争霸", Code2],
              ["pytorch", "PyTorch / RL", BookOpen],
              ["llm", "LLM Agent", Bot],
              ["sdk", "核心 SDK 源码", Download],
              ["plugin", "赛题插件", Puzzle],
            ].map(([id, label, Icon]) => {
              const Comp = Icon as typeof Code2;
              return (
                <button
                  key={id as string}
                  aria-pressed={activeTab === id}
                  className={`arena-tab ${activeTab === id ? "active" : ""}`}
                  onClick={() => setActiveTab(id as string)}
                >
                  <Comp size={14} /> {label as string}
                </button>
              );
            })}
          </nav>

          <div>
            <div className="arena-code-toolbar">
              <strong>
                {activeTab === "sdk"
                  ? "uestc_arena.py（零依赖标准库）"
                  : activeTab === "pytorch"
                  ? "本地 PyTorch / 强化学习权重接入示例"
                  : activeTab === "plugin"
                  ? "BaseGame 插件接口规范（贡献新赛题）"
                  : `${activeTab}_starter.py`}
              </strong>
              <button className="outline-button" disabled={!currentCode} onClick={() => currentCode && copyText(currentCode, "代码")} style={{ minHeight: 32, padding: "4px 10px", fontSize: "var(--copy-2xs)" }}>
                <Copy size={13} /> 复制全部代码
              </button>
            </div>
            <pre className="arena-code-block" style={{ maxHeight: 540 }}>
              {currentCode || (loading ? "正在读取模板…" : "当前模板不可用，可切换到 PyTorch 或插件规范示例。")}
            </pre>
          </div>
        </section>

        {/* Phase 3 Automation & Security Specs */}
        <section className="arena-two-col">
          <div className="arena-card">
            <h3>
              <Webhook size={18} style={{ verticalAlign: "-3px", marginRight: 6, color: "var(--coral)" }} />
              Phase 3 · 24h 自动天梯 Webhook 协议
            </h3>
            <p style={{ margin: 0, fontSize: "var(--copy-sm)", color: "var(--muted)" }}>
              把你的推理脚本部署在 AutoDL、云服务器或公网穿透地址后，使用 SDK 内置的 <code>serve_webhook(act, port=8088, secret=&quot;...&quot;)</code> 启动服务。
              服务器将向你的地址发送 <code>POST</code> JSON：
            </p>
            <pre className="arena-code-block">{`// 请求体（带可选 HMAC-SHA256 请求头 X-Arena-Signature）
{ "game": "gomoku", "observation": { ... } }

// 响应体（超时将自动采用安全兜底动作）
{ "action": { "row": 7, "col": 7 }, "thought": "抢占要点", "eval": 0.61 }`}</pre>
          </div>

          <div className="arena-card">
            <h3>
              <Radio size={18} style={{ verticalAlign: "-3px", marginRight: 6, color: "var(--coral)" }} />
              公平性、防作弊与 Glicko-2 评分机制
            </h3>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: "var(--copy-sm)", color: "var(--ink-2)", display: "flex", flexDirection: "column", gap: 8 }}>
              <li><strong>服务端权威裁判</strong>：所有棋盘/物理状态推进、胜负判别与分数入库 100% 在服务器执行，杜绝伪造分数。</li>
              <li><strong>Glicko-2 评分体系</strong>：每位模型独立维护 <code>Rating ± RD</code>；新模型打 5~10 局即可快速定级，爆冷击败高分强策略将获得可观加分。</li>
              <li><strong>官方四档锚定基准</strong>：Lv.1 (1200) → Lv.2 (1460) → Lv.3 (1720) → Lv.4 (1960) 作为全赛季恒定标尺，随时可检验模型进步幅度。</li>
              <li><strong>SSRF 与超时防护</strong>：Webhook 严格禁止内网/本机地址，单步超时自动回退安全动作，确保天梯稳定运行。</li>
            </ul>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
