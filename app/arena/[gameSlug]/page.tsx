"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { MatchList } from "../components/MatchList";
import { useArenaLoad } from "@/app/arena/useArenaLoad";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  BookOpen,
  Bot,
  Copy,
  Download,
  Gamepad2,
  LoaderCircle,
  Play,
  Radio,
  RefreshCw,
  Swords,
  Trophy,
  Zap,
} from "lucide-react";
import { useCurrentNav } from "@/app/components/useCurrentNav";
import { AppShell } from "@/app/components/AppShell";
import { PageError, PageLoading, StatusPill } from "@/app/components/ui";
import { useToast } from "@/app/components/ToastProvider";
import { api, formatApiError } from "@/app/lib/api";
import {
  type ArenaAgent,
  type ArenaGame,
  type ArenaMatchSummary,
  CATEGORY_LABELS,
  TAG_LABELS,
} from "@/app/arena/types";
import { GomokuBoardCanvas, SnakeGridCanvas } from "@/app/arena/components/ArenaVisualizers";

type GameDetailResp = {
  game: ArenaGame;
  leaderboard: ArenaAgent[];
  official_bots: ArenaAgent[];
  recent_matches: ArenaMatchSummary[];
};

type HumanSessionResp = {
  session_id: string;
  match_id: string;
  game_slug: string;
  status: string;
  player_id: number;
  opponent_name: string;
  frames: Record<string, unknown>[];
  match?: ArenaMatchSummary;
};

export default function ArenaGamePage() {
  const params = useParams<{ gameSlug: string }>();
  const router = useRouter();
  const toast = useToast();
  const gameSlug = params?.gameSlug ?? "gomoku";

  const search = useSearchParams();
  const [tab, setTab] = useState(search.get("tab") || "leaderboard");
  const [data, setData] = useState<GameDetailResp | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [starter, setStarter] = useState<{ slug: string; code: string } | null>(null);
  const starterCode = starter?.slug === gameSlug ? starter.code : undefined;
  const [runningExhibition, setRunningExhibition] = useState(false);

  // Human vs AI interactive state
  const [botLevel, setBotLevel] = useState<number>(2);
  const [humanSide, setHumanSide] = useState<number>(1);
  const [humanSession, setHumanSession] = useState<HumanSessionResp | null>(null);
  const [humanBusy, setHumanBusy] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<GameDetailResp>(`/arena/games/${gameSlug}`, { signal });
      setData(res);
    } catch (err) {
      if (signal?.aborted) return;
      setError(formatApiError(err));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [gameSlug]);

  useArenaLoad(load);

  useEffect(() => {
    if (tab !== "docs" || starterCode !== undefined || !data) return;
    const controller = new AbortController();
    fetch(`/api/arena/sdk/starter/${gameSlug}.py`, { signal: controller.signal })
      .then(r => r.ok && !r.headers.get("content-type")?.includes("text/html") ? r.text() : "")
      .catch(() => "")
      .then(code => { if (!controller.signal.aborted) setStarter({ slug: gameSlug, code }); });
    return () => controller.abort();
  }, [gameSlug, starterCode, tab, data]);

  const filteredLeaderboard = useMemo(() => {
    if (!data) return [];
    if (tagFilter === "all") return data.leaderboard;
    if (tagFilter === "official") return data.leaderboard.filter((a) => a.is_official);
    if (tagFilter === "community") return data.leaderboard.filter((a) => !a.is_official);
    return data.leaderboard.filter((a) => a.strategy_tag === tagFilter);
  }, [data, tagFilter]);

  async function launchExhibition(oppLevel = 3) {
    setRunningExhibition(true);
    try {
      const res = await api<{ match: ArenaMatchSummary }>("/arena/challenge", {
        method: "POST",
        body: JSON.stringify({ game_slug: gameSlug, opponent_level: oppLevel, rated: false }),
      });
      toast.success("官方强策略表演赛已生成，正在打开可视化回放！");
      router.push(`/arena/matches/${res.match.id}`);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setRunningExhibition(false);
    }
  }

  async function startHumanGame(opponentAgentId?: string) {
    setHumanBusy(true);
    try {
      const res = await api<HumanSessionResp>("/arena/human/start", {
        method: "POST",
        body: JSON.stringify({
          game_slug: gameSlug,
          opponent_level: botLevel,
          opponent_agent_id: opponentAgentId || null,
          human_side: humanSide,
        }),
      });
      setHumanSession(res);
      setTab("play");
      toast.info(`已开局！对手：${res.opponent_name}`);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setHumanBusy(false);
    }
  }

  const sendHumanMove = useCallback(
    async (action: Record<string, unknown>) => {
      if (!humanSession || humanSession.status === "finished" || humanBusy) return;
      setHumanBusy(true);
      try {
        const res = await api<HumanSessionResp>(`/arena/human/${humanSession.session_id}/move`, {
          method: "POST",
          body: JSON.stringify({ action }),
        });
        setHumanSession(res);
        if (res.status === "finished" && res.match) {
          toast.success(`对局结束：${res.match.termination_reason}`);
          void load();
        }
      } catch (err) {
        toast.error(formatApiError(err));
      } finally {
        setHumanBusy(false);
      }
    },
    [humanBusy, humanSession, load, toast]
  );

  // Keyboard support for Snake interactive play!
  useEffect(() => {
    if (tab !== "play" || gameSlug !== "snake" || !humanSession || humanSession.status === "finished") return;
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, string> = {
        ArrowUp: "UP",
        w: "UP",
        W: "UP",
        ArrowDown: "DOWN",
        s: "DOWN",
        S: "DOWN",
        ArrowLeft: "LEFT",
        a: "LEFT",
        A: "LEFT",
        ArrowRight: "RIGHT",
        d: "RIGHT",
        D: "RIGHT",
      };
      const dir = map[e.key];
      if (dir) {
        e.preventDefault();
        void sendHumanMove({ dir });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [gameSlug, humanSession, sendHumanMove, tab]);

  const latestThought = useMemo(() => {
    if (!humanSession?.frames?.length) return null;
    const f = humanSession.frames[humanSession.frames.length - 1];
    const m = f?.meta as Record<string, unknown> | undefined;
    if (!m) return null;
    if (gameSlug === "gomoku" && typeof m.thought === "string") {
      return { text: m.thought, ms: m.ms as number | undefined, evalProb: m.eval as number | undefined };
    }
    const oppKey = String(humanSession.player_id === 1 ? 2 : 1);
    const om = m[oppKey] as { thought?: string; ms?: number; eval?: number } | undefined;
    if (om?.thought) return { text: om.thought, ms: om.ms, evalProb: om.eval };
    return null;
  }, [gameSlug, humanSession]);

  const tabs = useCurrentNav(tab, !loading && !error);

  return (
    <AppShell
      title={data?.game.name ?? "赛题竞技场"}
      back={{ href: "/arena", label: "AI 竞技场" }}
      eyebrow={data ? CATEGORY_LABELS[data.game.category] ?? data.game.category : undefined}
      actions={<>
          <Link className="text-button" href="/arena/docs"><BookOpen size={15} />教程与 SDK</Link>
          {data && !error && <button
            className="primary-button"
            style={{ minHeight: 38, padding: "8px 14px" }}
            disabled={loading || runningExhibition}
            onClick={() => void launchExhibition(3)}
          >
            {runningExhibition ? <LoaderCircle size={15} className="spin" /> : <Zap size={15} />}
            开始表演赛
          </button>}
      </>}
    >
      <div className="arena-page">
        {loading ? (
          <PageLoading label="正在加载赛题榜单与回放" />
        ) : error || !data ? (
          <PageError message={error ?? "加载失败"} retry={() => void load()} />
        ) : (
          <>
            <div className="arena-game-intro">
              <p>{data.game.rules_summary}</p>
              <div className="arena-stats-strip">
                <span>单步时限 <strong>{data.game.step_timeout_ms} ms</strong></span>
                <span>最大步数 <strong>{data.game.max_steps}</strong></span>
                <span>在榜模型 <strong>{data.leaderboard.length}</strong></span>
                <span>历史对局 <strong>{data.game.matches_count ?? data.recent_matches.length + "+"}</strong></span>
              </div>
            </div>
            <nav ref={tabs} className="arena-tabs" aria-label="赛题视图切换">
              <button className="arena-tab" aria-pressed={tab === "leaderboard"} onClick={() => setTab("leaderboard")}>
                <Trophy size={15} /> 天梯榜
              </button>
              <button className="arena-tab" aria-pressed={tab === "matches"} onClick={() => setTab("matches")}>
                <Play size={15} /> 对局录像 ({data.recent_matches.length})
              </button>
              <button className="arena-tab" aria-pressed={tab === "play"} onClick={() => setTab("play")}>
                <Gamepad2 size={15} /> {gameSlug === "soccer" ? "表演赛" : "人机对战"}
              </button>
              <button className="arena-tab" aria-pressed={tab === "docs"} onClick={() => setTab("docs")}>
                <BookOpen size={15} /> 协议与示例
              </button>
            </nav>

            {/* TAB 1: LEADERBOARD */}
            {tab === "leaderboard" && (
              <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                  <div className="arena-filters">
                    {[
                      ["all", "全部模型"],
                      ["community", "社员模型"],
                      ["official", "官方模型"],
                      ["search", "博弈搜索"],
                      ["rl", "强化学习"],
                      ["llm", "LLM Agent"],
                      ["rule", "规则启发"],
                      ["hybrid", "混合策略"],
                    ].map(([k, label]) => (
                      <button
                        key={k}
                        aria-pressed={tagFilter === k}
                        className={`arena-filter-btn ${tagFilter === k ? "active" : ""}`}
                        onClick={() => setTagFilter(k)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <button className="outline-button" onClick={() => void load()} style={{ minHeight: 34, padding: "5px 12px" }}>
                    <RefreshCw size={14} /> 刷新
                  </button>
                </div>

                <div className="arena-table-wrap">
                  <table className="arena-table">
                    <thead>
                      <tr>
                        <th>排名</th>
                        <th>模型 / 版本</th>
                        <th>流派与在线状态</th>
                        <th>Glicko-2 评分</th>
                        <th>胜 / 平 / 负</th>
                        <th>胜率</th>
                        <th>单步均耗</th>
                        <th>操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredLeaderboard.map((a) => {
                        const wr = a.games_played ? `${Math.round((a.wins / a.games_played) * 100)}%` : "—";
                        const rank = data.leaderboard.indexOf(a) + 1;
                        return (
                          <tr key={a.id}>
                            <td>
                              <span className={`arena-rank-num ${rank <= 3 ? `arena-rank-${rank}` : ""}`}>
                                #{rank}
                              </span>
                            </td>
                            <td>
                              <div style={{ fontWeight: 600 }}>
                                {a.name} <span style={{ color: "var(--muted)", fontWeight: 400 }}>{a.version}</span>
                              </div>
                              <div style={{ fontSize: "var(--copy-2xs)", color: "var(--muted)" }}>
                                {a.is_official ? (
                                  <span>官方基准 Lv.{a.bot_level} · {a.description}</span>
                                ) : (
                                  <span>
                                    作者：{a.owner_name ?? "社员"}
                                    {a.description ? ` · ${a.description}` : ""}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td>
                              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                {a.is_official && <span className="arena-tag tag-official">官方强策略</span>}
                                <span className={`arena-tag tag-${a.strategy_tag}`}>
                                  {TAG_LABELS[a.strategy_tag] ?? a.strategy_tag}
                                </span>
                                {a.daemon_online && (
                                  <span className="arena-tag tag-online">
                                    <Radio size={11} /> 在线接战
                                  </span>
                                )}
                                {a.auto_ladder && a.webhook_status === "ok" && (
                                  <span className="arena-tag tag-online">24h 自动天梯</span>
                                )}
                              </div>
                            </td>
                            <td data-label="Glicko-2">
                              <span className="arena-rating-val">{Math.round(a.rating)}</span>
                              <span className="arena-rd">±{Math.round(a.rd)}</span>
                            </td>
                            <td data-label="胜 / 平 / 负">
                              {a.wins} / {a.draws} / {a.losses}
                            </td>
                            <td data-label="胜率">{wr}</td>
                            <td data-label="单步均耗">{a.avg_step_ms ? `${a.avg_step_ms}ms` : "—"}</td>
                            <td>
                              {gameSlug !== "soccer" && (a.is_official || a.daemon_online || a.webhook_status === "ok") ? (
                                <button
                                  className="outline-button"
                                  style={{ minHeight: 32, padding: "4px 10px", fontSize: "var(--copy-2xs)" }}
                                  onClick={() => void startHumanGame(a.id)}
                                >
                                  <Swords size={13} /> 挑战它
                                </button>
                              ) : (
                                <Link
                                  href="/arena/my"
                                  className="text-button"
                                  style={{ fontSize: "var(--copy-2xs)" }}
                                >
                                  用模型挑战 <ArrowUpRight size={13} />
                                </Link>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {!filteredLeaderboard.length && <p className="arena-empty" role="status">当前筛选条件下暂无模型。</p>}
                </div>
              </section>
            )}

            {/* TAB 2: MATCHES & REPLAYS */}
            {tab === "matches" && (
              <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <MatchList matches={data.recent_matches} />
              </section>
            )}

            {/* TAB 3: INTERACTIVE HUMAN VS AI / EXHIBITION */}
            {tab === "play" && (
              <section>
                {gameSlug === "soccer" ? (
                  <div className="arena-card">
                    <h3>2D 机器人足球 2v2 · 强策略表演赛与实时演播</h3>
                    <p style={{ margin: 0, color: "var(--muted)" }}>
                      2D 足球每秒 10 步物理控制 2 名球员的加速度与射门角度，适合用本地 Python SDK / RL 策略 / Webhook 模型参赛。
                      你可以立刻在服务器触发一场不同段位官方强策略之间的实时表演赛，生成 60fps 平滑插值可视化回放！
                    </p>
                    <div className="arena-inline-actions">
                      {[1, 2, 3, 4].map((lv) => (
                        <button
                          key={lv}
                          className={lv === 3 ? "primary-button" : "outline-button"}
                          disabled={runningExhibition}
                          onClick={() => void launchExhibition(lv)}
                        >
                          <Zap size={14} /> 冠军 Lv.4 vs 官方 Lv.{lv}
                        </button>
                      ))}
                      <Link className="outline-button" href="/arena/docs">
                        <BookOpen size={14} /> 接入我自己的足球 AI
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="arena-play-layout">
                    <div className="arena-stage-card">
                      <div className="arena-scoreboard">
                        <div className="arena-sb-side">
                          <strong>{humanSession ? (humanSession.player_id === 1 ? "你（执先手）" : humanSession.opponent_name) : "等待开局"}</strong>
                        </div>
                        <div className="arena-sb-center">
                          <strong>{humanSession ? `第 ${Math.max(0, humanSession.frames.length - 1)} 步` : "VS"}</strong>
                          <span>
                            {humanSession
                              ? humanSession.status === "finished"
                                ? "已终局"
                                : humanBusy
                                ? "AI 思考中..."
                                : "轮到你行动"
                              : "选择难度后点击开局"}
                          </span>
                        </div>
                        <div className="arena-sb-side right">
                          <strong>{humanSession ? (humanSession.player_id === 2 ? "你（执后手）" : humanSession.opponent_name) : "官方强策略"}</strong>
                        </div>
                      </div>

                      <div className="arena-canvas-frame" style={{ padding: 12 }}>
                        {gameSlug === "gomoku" ? (
                          <GomokuBoardCanvas
                            frames={(humanSession?.frames ?? [{ step: 0 }]) as never}
                            stepIndex={Math.max(0, (humanSession?.frames.length ?? 1) - 1)}
                            interactive={Boolean(humanSession && humanSession.status !== "finished" && !humanBusy)}
                            hoverPlayer={humanSession?.player_id ?? 1}
                            onCellClick={(r, c) => void sendHumanMove({ row: r, col: c })}
                            size={540}
                          />
                        ) : (
                          <SnakeGridCanvas
                            frames={
                              (humanSession?.frames?.length
                                ? humanSession.frames
                                : [
                                    {
                                      t: 0,
                                      s1: [[4, 5], [4, 4], [4, 3], [4, 2]],
                                      s2: [[15, 14], [15, 15], [15, 16], [15, 17]],
                                      f: [[10, 10], [5, 14], [14, 5]],
                                      d: ["RIGHT", "LEFT"],
                                    },
                                  ]) as never
                            }
                            stepIndex={Math.max(0, (humanSession?.frames.length ?? 1) - 1)}
                            size={540}
                          />
                        )}
                      </div>
                    </div>

                    <aside className="arena-insight-panel">
                      <h4>人机对战控制台</h4>
                      <label className="form-field">
                        <span>选择官方强策略难度</span>
                        <select value={botLevel} onChange={(e) => setBotLevel(Number(e.target.value))}>
                          {data.official_bots.map((b) => (
                            <option key={b.id} value={b.bot_level ?? 1}>
                              Lv.{b.bot_level} {b.name} ({Math.round(b.rating)}分)
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="form-field">
                        <span>你的执方</span>
                        <select value={humanSide} onChange={(e) => setHumanSide(Number(e.target.value))}>
                          <option value={1}>{gameSlug === "gomoku" ? "执黑先手 (P1)" : "青蛇 · 左上出发 (P1)"}</option>
                          <option value={2}>{gameSlug === "gomoku" ? "执白后手 (P2)" : "赤蛇 · 右下出发 (P2)"}</option>
                        </select>
                      </label>

                      <button className="primary-button" disabled={humanBusy} onClick={() => void startHumanGame()}>
                        {humanBusy ? <LoaderCircle size={15} className="spin" /> : <Swords size={15} />}
                        {humanSession ? "重新开局" : "开始人机对决"}
                      </button>

                      {gameSlug === "snake" && humanSession && humanSession.status !== "finished" && (
                        <div>
                          <div style={{ fontSize: "var(--copy-xs)", color: "var(--muted)", marginBottom: 6 }}>
                            支持键盘 <strong>WASD / 方向键</strong> 或点击下方按钮逐帧移动：
                          </div>
                          <div className="arena-dpad">
                            <span />
                            <button onClick={() => void sendHumanMove({ dir: "UP" })}>↑</button>
                            <span />
                            <button onClick={() => void sendHumanMove({ dir: "LEFT" })}>←</button>
                            <button onClick={() => void sendHumanMove({ dir: "DOWN" })}>↓</button>
                            <button onClick={() => void sendHumanMove({ dir: "RIGHT" })}>→</button>
                          </div>
                        </div>
                      )}

                      {latestThought && (
                        <div className="arena-thought-box p2">
                          <div className="arena-thought-label">
                            <strong><Bot size={13} style={{ verticalAlign: "-2px" }} /> AI 实时思考</strong>
                            <span>
                              {latestThought.ms !== undefined ? `${latestThought.ms}ms` : ""}
                              {latestThought.evalProb !== undefined ? ` · 胜率 ${Math.round(latestThought.evalProb * 100)}%` : ""}
                            </span>
                          </div>
                          <div>{latestThought.text}</div>
                        </div>
                      )}

                      {humanSession?.status === "finished" && humanSession.match && (
                        <div className="arena-weekly-box">
                          <StatusPill tone="live">已保存录像</StatusPill>
                          <p style={{ margin: "8px 0" }}>{humanSession.match.termination_reason}</p>
                          <Link className="outline-button" href={`/arena/matches/${humanSession.match.id}`}>
                            <Play size={14} /> 查看本局完整回放
                          </Link>
                        </div>
                      )}
                    </aside>
                  </div>
                )}
              </section>
            )}

            {/* TAB 4: PROTOCOL & STARTER */}
            {tab === "docs" && (
              <section style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <div className="arena-two-col">
                  <div className="arena-card">
                    <h3>Observation 观测结构示例</h3>
                    <pre className="arena-code-block">
                      {JSON.stringify(data.game.obs_schema_example ?? {}, null, 2)}
                    </pre>
                  </div>
                  <div className="arena-card">
                    <h3>Action 动作返回示例</h3>
                    <pre className="arena-code-block">
                      {JSON.stringify(data.game.action_schema_example ?? {}, null, 2)}
                    </pre>
                    <p style={{ margin: 0, fontSize: "var(--copy-xs)", color: "var(--muted)" }}>
                      可选字段 <code>thought</code> 和 <code>eval</code> 分别用于展示决策说明与胜率估计。
                    </p>
                  </div>
                </div>

                <div className="arena-card">
                  <h3>官方四档强策略基准介绍</h3>
                  <div className="arena-steps-grid">
                    {data.official_bots.map((b) => (
                      <div key={b.id} className="arena-step-card">
                        <span className="arena-step-num">Lv.{b.bot_level}</span>
                        <strong>{b.name}</strong>
                        <span style={{ fontSize: "var(--copy-xs)", color: "var(--coral)" }}>基准分 {Math.round(b.rating)}</span>
                        <p style={{ margin: 0, fontSize: "var(--copy-xs)", color: "var(--muted)" }}>{b.description}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="arena-code-toolbar">
                    <strong>{gameSlug}.py · 参赛模板</strong>
                    <div className="arena-inline-actions">
                      <button
                        className="outline-button"
                        disabled={!starterCode}
                        onClick={() => {
                          if (starterCode) navigator.clipboard.writeText(starterCode)
                            .then(() => toast.success("代码已复制")).catch(() => toast.error("复制失败"));
                        }}
                      >
                        <Copy size={13} /> 复制代码
                      </button>
                      <a className="outline-button" href={`/api/arena/sdk/starter/${gameSlug}.py`} download>
                        <Download size={13} /> 下载 Starter
                      </a>
                      <a className="primary-button" href="/api/arena/sdk/uestc_arena.py" download>
                        <Download size={13} /> 下载 SDK (uestc_arena.py)
                      </a>
                    </div>
                  </div>
                  {starterCode === "" ?
                    <PageError message="暂时无法读取模板代码。" retry={() => setStarter(null)} /> :
                    <pre className="arena-code-block">{starterCode ?? "正在加载模板代码…"}</pre>}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
