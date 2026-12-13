"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { MatchList } from "../components/MatchList";
import { useArenaLoad } from "@/app/arena/useArenaLoad";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BookOpen,
  CheckCircle2,
  Copy,
  Cpu,
  KeyRound,
  LoaderCircle,
  Play,
  Plus,
  Puzzle,
  ShieldCheck,
  Swords,
  Trash2,
  Webhook,
  Zap,
} from "lucide-react";
import { useCurrentNav } from "@/app/components/useCurrentNav";
import { AppShell } from "@/app/components/AppShell";
import { useSession } from "@/app/components/SessionProvider";
import { EmptyState, PageError, PageLoading, StatusPill } from "@/app/components/ui";
import { useToast } from "@/app/components/ToastProvider";
import { api, ApiError, formatApiError } from "@/app/lib/api";
import {
  type ArenaAgent,
  type ArenaMatchSummary,
  type ArenaProposal,
  type ArenaSeason,
  type ArenaToken,
  GAME_LABELS,
  TAG_LABELS,
  formatDateShort,
} from "@/app/arena/types";


export default function ArenaWorkbenchPage() {
  const { user, loading: authLoading } = useSession();
  const router = useRouter();
  const toast = useToast();

  const search = useSearchParams();
  const [tab, setTab] = useState(search.get("tab") || "agents");
  const [tokens, setTokens] = useState<ArenaToken[]>([]);
  const [agents, setAgents] = useState<ArenaAgent[]>([]);
  const [myMatches, setMyMatches] = useState<ArenaMatchSummary[]>([]);
  const [proposals, setProposals] = useState<ArenaProposal[]>([]);
  const [season, setSeason] = useState<ArenaSeason | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // New token state
  const [tokenName, setTokenName] = useState("本地开发终端");
  const [freshToken, setFreshToken] = useState<ArenaToken | null>(null);
  const [creatingToken, setCreatingToken] = useState(false);

  // New agent form
  const [gameSlug, setGameSlug] = useState("gomoku");
  const [agentName, setAgentName] = useState("");
  const [agentVersion, setAgentVersion] = useState("v1.0");
  const [agentTag, setAgentTag] = useState("search");
  const [agentDesc, setAgentDesc] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [autoLadder, setAutoLadder] = useState(false);
  const [creatingAgent, setCreatingAgent] = useState(false);
  const [busyAgentId, setBusyAgentId] = useState<string | null>(null);

  // Proposal form (Phase 3)
  const [propTitle, setPropTitle] = useState("");
  const [propSlug, setPropSlug] = useState("");
  const [propCat, setPropCat] = useState("turn_based");
  const [propSummary, setPropSummary] = useState("");
  const [propSpec, setPropSpec] = useState("");
  const [propRepo, setPropRepo] = useState("");
  const [submittingProp, setSubmittingProp] = useState(false);

  // Admin season form
  const [seasonName, setSeasonName] = useState("");
  const [seasonNote, setSeasonNote] = useState("");
  const [runningLadder, setRunningLadder] = useState(false);

  const isStaff = Boolean(user && ["admin", "organizer"].includes(user.role));

  const loadAll = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setLoadError("");
    try {
      const [propRes, ovRes] = await Promise.all([
        api<{ proposals: ArenaProposal[] }>("/arena/proposals", { signal }),
        api<{ season: ArenaSeason | null }>("/arena/overview", { signal }),
      ]);
      setProposals(propRes.proposals);
      setSeason(ovRes.season);
      if (ovRes.season) {
        setSeasonName(ovRes.season.name);
        setSeasonNote(ovRes.season.weekly_event_note);
      }
      if (user) {
        const [tokRes, agRes] = await Promise.all([
          api<{ tokens: ArenaToken[] }>("/arena/my/tokens", { signal }),
          api<{ agents: ArenaAgent[]; matches: ArenaMatchSummary[] }>("/arena/my/agents", { signal }),
        ]);
        setTokens(tokRes.tokens);
        setAgents(agRes.agents);
        setMyMatches(agRes.matches);
      }
    } catch (err) {
      if (signal?.aborted) return;
      setLoadError(err instanceof ApiError && err.status === 404
        ? "当前环境未接入竞技场工作台，暂时不能管理模型或令牌。"
        : formatApiError(err));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [user]);

  useArenaLoad(loadAll, !authLoading);

  async function handleCreateToken(e: React.FormEvent) {
    e.preventDefault();
    setCreatingToken(true);
    try {
      const created = await api<ArenaToken>("/arena/my/tokens", {
        method: "POST",
        body: JSON.stringify({ name: tokenName }),
      });
      setFreshToken(created);
      toast.success("已生成新 Arena Token，请妥善保存！");
      void loadAll();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setCreatingToken(false);
    }
  }

  async function handleRevokeToken(id: string) {
    try {
      await api(`/arena/my/tokens/${id}`, { method: "DELETE" });
      toast.success("令牌已吊销");
      setTokens((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      toast.error(formatApiError(err));
    }
  }

  async function handleCreateAgent(e: React.FormEvent) {
    e.preventDefault();
    if (!agentName.trim()) {
      toast.error("请输入模型名称");
      return;
    }
    setCreatingAgent(true);
    try {
      await api("/arena/agents", {
        method: "POST",
        body: JSON.stringify({
          game_slug: gameSlug,
          name: agentName,
          version: agentVersion,
          strategy_tag: agentTag,
          description: agentDesc,
          webhook_url: webhookUrl,
          webhook_secret: webhookSecret,
          auto_ladder: autoLadder,
        }),
      });
      toast.success("模型 Agent 注册成功！");
      setAgentName("");
      setAgentDesc("");
      setWebhookUrl("");
      setWebhookSecret("");
      setAutoLadder(false);
      void loadAll();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setCreatingAgent(false);
    }
  }

  async function handleTestWebhook(agentId: string) {
    setBusyAgentId(agentId);
    try {
      const res = await api<{ ok: boolean; latency_ms?: number; error?: string }>(
        `/arena/agents/${agentId}/test-webhook`,
        { method: "POST" }
      );
      if (res.ok) {
        toast.success(`Webhook 连通测试通过！延迟 ${res.latency_ms ?? 0}ms`);
      } else {
        toast.error(`Webhook 测试失败：${res.error ?? "不可达"}`);
      }
      void loadAll();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setBusyAgentId(null);
    }
  }

  async function handleToggleAutoLadder(a: ArenaAgent) {
    setBusyAgentId(a.id);
    try {
      await api(`/arena/agents/${a.id}`, {
        method: "PATCH",
        body: JSON.stringify({ auto_ladder: !a.auto_ladder }),
      });
      toast.success(!a.auto_ladder ? "已开启 24h 全自动天梯排位" : "已暂停自动天梯");
      void loadAll();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setBusyAgentId(null);
    }
  }

  async function handleWebhookChallenge(a: ArenaAgent, level: number) {
    setBusyAgentId(a.id);
    try {
      const res = await api<{ match: ArenaMatchSummary }>("/arena/challenge", {
        method: "POST",
        body: JSON.stringify({
          game_slug: a.game_slug,
          challenger_agent_id: a.id,
          opponent_level: level,
          rated: true,
        }),
      });
      toast.success(`对战完成：${res.match.termination_reason}`);
      router.push(`/arena/matches/${res.match.id}`);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setBusyAgentId(null);
    }
  }

  async function handleDeleteAgent(id: string) {
    try {
      await api(`/arena/agents/${id}`, { method: "DELETE" });
      toast.success("已归档该 Agent");
      setAgents((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      toast.error(formatApiError(err));
    }
  }

  async function handleSubmitProposal(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingProp(true);
    try {
      await api("/arena/proposals", {
        method: "POST",
        body: JSON.stringify({
          title: propTitle,
          slug: propSlug,
          category: propCat,
          summary: propSummary,
          protocol_spec: propSpec,
          repo_url: propRepo,
        }),
      });
      toast.success("赛题提案已提交，管理员审核后将安排集成上线！");
      setPropTitle("");
      setPropSlug("");
      setPropSummary("");
      setPropSpec("");
      setPropRepo("");
      void loadAll();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSubmittingProp(false);
    }
  }

  async function handleReviewProposal(id: string, status: "approved" | "rejected") {
    try {
      await api(`/arena/admin/proposals/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, reviewer_note: status === "approved" ? "已采纳，进入赛题排期" : "暂未通过，欢迎补充规则细节" }),
      });
      toast.success(status === "approved" ? "已批准该赛题提案" : "已驳回该提案");
      void loadAll();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  }

  async function handleSaveSeason(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api("/arena/admin/season", {
        method: "PATCH",
        body: JSON.stringify({ name: seasonName, weekly_event_note: seasonNote }),
      });
      toast.success("赛季与周赛公告已更新");
      void loadAll();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  }

  async function handleTriggerAutoLadder() {
    setRunningLadder(true);
    try {
      const res = await api<{ matches_played: number }>("/arena/admin/run-auto-ladder", { method: "POST" });
      toast.success(`自动天梯巡回完成，共撮合并结算 ${res.matches_played} 场对局`);
      void loadAll();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setRunningLadder(false);
    }
  }

  const tabs = useCurrentNav(tab, !loadError);

  return (
    <AppShell
      title="我的竞技场"
      back={{ href: "/arena", label: "AI 竞技场" }}
      actions={<Link className="text-button" href="/arena/docs"><BookOpen size={15} />教程与 SDK</Link>}
    >
      <div className="arena-page">
        {!loadError && <nav ref={tabs} className="arena-tabs" aria-label="竞技场工作台">
          <button className="arena-tab" aria-pressed={tab === "agents"} onClick={() => setTab("agents")}>
            <Cpu size={15} /> 模型与 Webhook
          </button>
          <button className="arena-tab" aria-pressed={tab === "tokens"} onClick={() => setTab("tokens")}>
            <KeyRound size={15} /> Arena Token ({tokens.length})
          </button>
          <button className="arena-tab" aria-pressed={tab === "history"} onClick={() => setTab("history")}>
            <Play size={15} /> 我的战绩 ({myMatches.length})
          </button>
          <button className="arena-tab" aria-pressed={tab === "proposals"} onClick={() => setTab("proposals")}>
            <Puzzle size={15} /> 赛题提案 ({proposals.length})
          </button>
          {isStaff && (
            <button className="arena-tab" aria-pressed={tab === "admin"} onClick={() => setTab("admin")}>
              <ShieldCheck size={15} /> 管理员调度
            </button>
          )}
        </nav>}

        {authLoading || loading ? (
          <PageLoading label="正在载入工作台数据" />
        ) : loadError ? (
          <PageError message={loadError} retry={() => void loadAll()} />
        ) : !user && tab !== "proposals" ? (
          <div className="sign-in-required" style={{ padding: 28 }}>
            <strong>请先登录 UESTC AI 社账户</strong>
            <span>登录后即可签发 Arena Token、注册你的模型 Agent、配置 24h 自动天梯或提交新赛题提案。</span>
            <Link className="primary-button" href="/login" style={{ marginTop: 12, width: "fit-content" }}>
              前往登录
            </Link>
          </div>
        ) : (
          <fieldset className="arena-workspace">
            {/* TAB 1: MY AGENTS & WEBHOOKS */}
            {tab === "agents" && (
              <section className="arena-two-col">
                <form className="arena-card" onSubmit={(e) => void handleCreateAgent(e)}>
                  <h3>
                    <Plus size={18} style={{ verticalAlign: "-3px", marginRight: 6 }} />
                    注册新模型
                  </h3>
                  <div className="arena-form-grid">
                    <label className="form-field">
                      <span>参赛赛题</span>
                      <select value={gameSlug} onChange={(e) => setGameSlug(e.target.value)}>
                        <option value="gomoku">五子棋大师赛 (gomoku)</option>
                        <option value="soccer">2D 机器人足球 2v2 (soccer)</option>
                        <option value="snake">双蛇领地争霸 1v1 (snake)</option>
                      </select>
                    </label>
                    <label className="form-field">
                      <span>技术流派标签</span>
                      <select value={agentTag} onChange={(e) => setAgentTag(e.target.value)}>
                        <option value="search">博弈搜索 (MCTS / Alpha-Beta)</option>
                        <option value="rl">强化学习 (PPO / DQN / AlphaZero)</option>
                        <option value="llm">大模型 LLM Agent</option>
                        <option value="rule">规则启发</option>
                        <option value="hybrid">混合策略</option>
                      </select>
                    </label>
                    <label className="form-field">
                      <span>模型名称 *</span>
                      <input value={agentName} onChange={(e) => setAgentName(e.target.value)} placeholder="如 DeepGomoku / StrikerPPO" required />
                    </label>
                    <label className="form-field">
                      <span>版本号</span>
                      <input value={agentVersion} onChange={(e) => setAgentVersion(e.target.value)} placeholder="v1.0" />
                    </label>
                  </div>
                  <label className="form-field">
                    <span>策略简介</span>
                    <input value={agentDesc} onChange={(e) => setAgentDesc(e.target.value)} placeholder="简述模型思路（如：5层Alpha-Beta + 残差估值网络）" />
                  </label>
                  <label className="form-field">
                    <span>Webhook 推理地址（可选）</span>
                    <input value={webhookUrl} onChange={(e) => setWebhookUrl(e.target.value)} placeholder="https://your-gpu-host/act（留空则使用本地 SDK 参赛）" />
                  </label>
                  {webhookUrl.trim() && (
                    <div className="arena-form-grid">
                      <label className="form-field">
                        <span>Webhook HMAC Secret（可选）</span>
                        <input value={webhookSecret} onChange={(e) => setWebhookSecret(e.target.value)} placeholder="用于验签 X-Arena-Signature" />
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 24, fontSize: "var(--copy-sm)" }}>
                        <input type="checkbox" checked={autoLadder} onChange={(e) => setAutoLadder(e.target.checked)} />
                        加入 24h 自动天梯排位调度
                      </label>
                    </div>
                  )}
                  <button className="primary-button" type="submit" disabled={creatingAgent}>
                    {creatingAgent ? <LoaderCircle size={15} className="spin" /> : <Plus size={15} />}
                    注册模型上榜
                  </button>
                </form>

                <div className="arena-card">
                  <h3>我已注册的模型 ({agents.length})</h3>
                  {!agents.length ? (
                    <EmptyState title="尚未注册模型" description="注册模型后，可复制 Agent ID 并使用 Python SDK 参赛。" />
                  ) : (
                    <div className="arena-agent-list">
                      {agents.map((a) => (
                        <div key={a.id} className="arena-agent-item">
                          <div className="arena-agent-head">
                            <div>
                              <strong>
                                {a.name} <span style={{ color: "var(--muted)", fontWeight: 400 }}>{a.version}</span>
                              </strong>
                              <div style={{ fontSize: "var(--copy-2xs)", color: "var(--muted)", marginTop: 2 }}>
                                {GAME_LABELS[a.game_slug] ?? a.game_slug} · Glicko-2:{" "}
                                <strong>{Math.round(a.rating)}</strong> (±{Math.round(a.rd)}) · {a.wins}胜 {a.draws}平 {a.losses}负
                              </div>
                            </div>
                            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                              <span className={`arena-tag tag-${a.strategy_tag}`}>{TAG_LABELS[a.strategy_tag] ?? a.strategy_tag}</span>
                              {a.webhook_url && (
                                <span className={`arena-tag ${a.webhook_status === "ok" ? "tag-online" : ""}`}>
                                  <Webhook size={11} /> {a.webhook_status === "ok" ? `正常 ${a.webhook_last_latency_ms ?? 0}ms` : a.webhook_status}
                                </span>
                              )}
                            </div>
                          </div>

                          <div style={{ fontSize: "var(--copy-2xs)", fontFamily: "ui-monospace, monospace", color: "var(--muted)" }}>
                            Agent ID: <code>{a.id}</code>{" "}
                            <button
                              className="text-button"
                              style={{ fontSize: "var(--copy-2xs)", padding: "0 4px" }}
                              onClick={() => navigator.clipboard.writeText(a.id).then(() => toast.success("Agent ID 已复制"))}
                            >
                              <Copy size={12} /> 复制
                            </button>
                          </div>

                          <div className="arena-inline-actions">
                            {a.webhook_url ? (
                              <>
                                <button
                                  className="outline-button"
                                  disabled={busyAgentId === a.id}
                                  onClick={() => void handleTestWebhook(a.id)}
                                >
                                  <Webhook size={13} /> 测试连通
                                </button>
                                <button
                                  className="outline-button"
                                  disabled={busyAgentId === a.id}
                                  onClick={() => void handleToggleAutoLadder(a)}
                                >
                                  <Zap size={13} /> {a.auto_ladder ? "关闭自动天梯" : "开启 24h 自动天梯"}
                                </button>
                                <button
                                  className="primary-button"
                                  disabled={busyAgentId === a.id}
                                  onClick={() => void handleWebhookChallenge(a, 2)}
                                >
                                  <Swords size={13} /> 立刻挑战 Lv.2
                                </button>
                                <button
                                  className="outline-button"
                                  disabled={busyAgentId === a.id}
                                  onClick={() => void handleWebhookChallenge(a, 4)}
                                >
                                  挑战 Lv.4 宗师
                                </button>
                              </>
                            ) : (
                              <button
                                className="outline-button"
                                onClick={() =>
                                  navigator.clipboard
                                    .writeText(
                                      `python3 ${a.game_slug}.py --token <YOUR_TOKEN> --agent ${a.id} --level 2`
                                    )
                                    .then(() => toast.success("运行命令已复制"))
                                }
                              >
                                <Copy size={13} /> 复制 SDK 启动命令
                              </button>
                            )}
                            <button
                              className="icon-button"
                              title="删除/归档 Agent"
                              onClick={() => void handleDeleteAgent(a.id)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* TAB 2: TOKENS */}
            {tab === "tokens" && (
              <section className="arena-two-col">
                <form className="arena-card" onSubmit={(e) => void handleCreateToken(e)}>
                  <h3>签发新的 Arena Token</h3>
                  <p style={{ margin: 0, fontSize: "var(--copy-sm)", color: "var(--muted)" }}>
                    供本地 Python SDK、AutoDL 脚本或 <code>--serve</code> 挂机进程调用竞技场接口使用。令牌明文仅在创建时展示一次。
                  </p>
                  <label className="form-field">
                    <span>令牌备注名</span>
                    <input value={tokenName} onChange={(e) => setTokenName(e.target.value)} placeholder="如：寝室笔记本 / AutoDL 4090" />
                  </label>
                  <button className="primary-button" type="submit" disabled={creatingToken}>
                    {creatingToken ? <LoaderCircle size={15} className="spin" /> : <KeyRound size={15} />}
                    生成新令牌
                  </button>

                  {freshToken?.token && (
                    <div className="arena-token-banner">
                      <strong>请立即复制并保存你的 Arena Token（刷新页面后不可再次查看）：</strong>
                      <div className="arena-token-code">{freshToken.token}</div>
                      <button
                        type="button"
                        className="outline-button"
                        style={{ width: "fit-content" }}
                        onClick={() => navigator.clipboard.writeText(freshToken.token!).then(() => toast.success("Token 已复制"))}
                      >
                        <Copy size={14} /> 复制 Token
                      </button>
                    </div>
                  )}
                </form>

                <div className="arena-card">
                  <h3>生效中的令牌 ({tokens.length})</h3>
                  {!tokens.length ? (
                    <EmptyState title="还没有签发过令牌" description="在左侧生成一个 Arena Token 即可在本地运行参赛脚本。" />
                  ) : (
                    <div className="arena-agent-list">
                      {tokens.map((t) => (
                        <div key={t.id} className="arena-agent-item" style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                          <div>
                            <strong>{t.name}</strong>
                            <div style={{ fontSize: "var(--copy-2xs)", color: "var(--muted)" }}>
                              前缀 <code>{t.token_prefix}...</code> · 创建于 {formatDateShort(t.created_at)}
                              {t.last_used_at ? ` · 最近使用 ${formatDateShort(t.last_used_at)}` : " · 尚未使用"}
                            </div>
                          </div>
                          <button className="outline-button" style={{ minHeight: 34, padding: "4px 10px" }} onClick={() => void handleRevokeToken(t.id)}>
                            <Trash2 size={13} /> 吊销
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* TAB 3: MY MATCH HISTORY */}
            {tab === "history" && (
              <section>
                {!myMatches.length ? (
                  <EmptyState title="暂无个人模型对局记录" description="使用 SDK 运行第一局 PvE 或网页试玩后，你的全部录像都会保存在这里。" />
                ) : (
                  <MatchList matches={myMatches} />
                )}
              </section>
            )}

            {/* TAB 4: COMMUNITY GAME PROPOSALS (PHASE 3) */}
            {tab === "proposals" && (
              <section className="arena-two-col">
                <form className="arena-card" onSubmit={(e) => void handleSubmitProposal(e)}>
                  <h3>提交新赛题</h3>
                  <p style={{ margin: 0, fontSize: "var(--copy-sm)", color: "var(--muted)" }}>
                    有好玩的博弈或控制题点子（如中国象棋、德州扑克、无人机竞速、多智能体狼人杀）？按照{" "}
                    <Link href="/arena/docs">BaseGame 插件规范</Link> 提交提案或 PR 链接，审核通过即可上架成为常驻赛题！
                  </p>
                  {!user ? (
                    <Link className="primary-button" href="/login" style={{ width: "fit-content" }}>登录后提交提案</Link>
                  ) : (
                    <>
                      <div className="arena-form-grid">
                        <label className="form-field">
                          <span>赛题名称 *</span>
                          <input value={propTitle} onChange={(e) => setPropTitle(e.target.value)} placeholder="如：无限德州扑克 2人局" required />
                        </label>
                        <label className="form-field">
                          <span>英文标识 slug *</span>
                          <input value={propSlug} onChange={(e) => setPropSlug(e.target.value.toLowerCase())} placeholder="如：texas-holdem" required />
                        </label>
                      </div>
                      <label className="form-field">
                        <span>赛题类别</span>
                        <select value={propCat} onChange={(e) => setPropCat(e.target.value)}>
                          <option value="turn_based">回合制棋牌博弈</option>
                          <option value="lockstep_realtime">离散步进物理控制</option>
                          <option value="simultaneous">同时决策多智能体</option>
                        </select>
                      </label>
                      <label className="form-field">
                        <span>玩法简介与可视化构想 *</span>
                        <textarea rows={3} value={propSummary} onChange={(e) => setPropSummary(e.target.value)} placeholder="说明核心规则、胜负判定、以及网页前端如何可视化呈现" required />
                      </label>
                      <label className="form-field">
                        <span>Observation / Action 协议草稿</span>
                        <textarea rows={3} value={propSpec} onChange={(e) => setPropSpec(e.target.value)} placeholder='如：obs={"hole_cards": [...], "pot": 200}, action={"op": "raise", "amount": 50}' />
                      </label>
                      <label className="form-field">
                        <span>GitHub PR / 引擎代码仓库链接（可选）</span>
                        <input value={propRepo} onChange={(e) => setPropRepo(e.target.value)} placeholder="https://github.com/..." />
                      </label>
                      <button className="primary-button" type="submit" disabled={submittingProp}>
                        {submittingProp ? <LoaderCircle size={15} className="spin" /> : <Puzzle size={15} />}
                        提交赛题提案
                      </button>
                    </>
                  )}
                </form>

                <div className="arena-card">
                  <h3>社区赛题提案池 ({proposals.length})</h3>
                  {!proposals.length ? (
                    <EmptyState title="暂无社区提案" description="成为第一个为电子科大 AI 社竞技场贡献新赛题的创作者吧！" />
                  ) : (
                    <div className="arena-agent-list">
                      {proposals.map((p) => (
                        <div key={p.id} className="arena-agent-item">
                          <div className="arena-agent-head">
                            <strong>{p.title} <code>({p.slug})</code></strong>
                            <StatusPill tone={p.status === "approved" ? "live" : p.status === "rejected" ? "danger" : "warm"}>
                              {p.status === "approved" ? "已采纳" : p.status === "rejected" ? "已驳回" : "待审核"}
                            </StatusPill>
                          </div>
                          <div style={{ fontSize: "var(--copy-2xs)", color: "var(--muted)" }}>
                            投稿人：{p.author_name ?? "社员"} · {formatDateShort(p.created_at)}
                          </div>
                          <p style={{ margin: 0, fontSize: "var(--copy-xs)" }}>{p.summary}</p>
                          {p.repo_url && (
                            <a href={p.repo_url} target="_blank" rel="noreferrer" style={{ fontSize: "var(--copy-2xs)", color: "var(--coral)" }}>
                              代码仓库：{p.repo_url}
                            </a>
                          )}
                          {isStaff && p.status === "pending" && (
                            <div className="arena-inline-actions">
                              <button className="primary-button" onClick={() => void handleReviewProposal(p.id, "approved")}>
                                <CheckCircle2 size={13} /> 采纳提案
                              </button>
                              <button className="outline-button" onClick={() => void handleReviewProposal(p.id, "rejected")}>
                                驳回
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* TAB 5: ADMIN & SEASON SCHEDULER */}
            {tab === "admin" && isStaff && (
              <section className="arena-two-col">
                <form className="arena-card" onSubmit={(e) => void handleSaveSeason(e)}>
                  <h3>赛季与周赛时间</h3>
                  <label className="form-field">
                    <span>当前赛季名称</span>
                    <input value={seasonName} onChange={(e) => setSeasonName(e.target.value)} />
                  </label>
                  <label className="form-field">
                    <span>每周擂台赛公告</span>
                    <textarea rows={3} value={seasonNote} onChange={(e) => setSeasonNote(e.target.value)} />
                  </label>
                  <button className="primary-button" type="submit">保存赛季配置</button>
                </form>

                <div className="arena-card">
                  <h3>自动天梯调度</h3>
                  <p style={{ margin: 0, fontSize: "var(--copy-sm)", color: "var(--muted)" }}>
                    后台每 10 分钟会自动撮合开启了 <code>24h 自动天梯</code> 且 Webhook 健康的社员模型进行排位赛。
                    你也可以随时点击下方按钮立即触发一轮全赛题天梯巡回赛！
                  </p>
                  <button className="primary-button" disabled={runningLadder} onClick={() => void handleTriggerAutoLadder()}>
                    {runningLadder ? <LoaderCircle size={15} className="spin" /> : <Zap size={15} />}
                    立即触发一轮全自动天梯赛
                  </button>
                  {season && (
                    <div style={{ fontSize: "var(--copy-xs)", color: "var(--muted)" }}>
                      当前生效赛季：<strong>{season.name}</strong> ({season.slug})
                    </div>
                  )}
                </div>
              </section>
            )}
          </fieldset>
        )}
      </div>
    </AppShell>
  );
}
