"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useArenaLoad } from "@/app/arena/useArenaLoad";
import { ArrowUpRight, BookOpen, ChevronDown, Play } from "lucide-react";
import { MiniGamePreview } from "./components/ArenaVisualizers";
import { MatchList } from "./components/MatchList";
import { AppShell } from "@/app/components/AppShell";
import { PageError, PageLoading } from "@/app/components/ui";
import { api, ApiError, formatApiError } from "@/app/lib/api";
import {
  type ArenaGame,
  type ArenaMatchSummary,
  type ArenaSeason,
  GAME_LABELS,
  formatDateShort,
} from "@/app/arena/types";
import { StatusMascot } from "@/app/components/StatusMascot";

type OverviewResponse = {
  season: ArenaSeason | null;
  stats: {
    games: number;
    agents: number;
    community_agents: number;
    matches: number;
    live_matches: number;
  };
  games: ArenaGame[];
  featured_matches: ArenaMatchSummary[];
};

export default function ArenaLobbyPage() {
  const [game, setGame] = useState("");
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<OverviewResponse>("/arena/overview", { signal });
      setData(res);
    } catch (err) {
      if (signal?.aborted) return;
      setError(err instanceof ApiError && err.status === 404 ? "unavailable" : formatApiError(err));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);
  useArenaLoad(load);
  const featured = data?.featured_matches.filter(match => !game || match.game_slug === game) ?? [];

  return (
    <AppShell
      title="AI 竞技场"
      actions={<>
        <Link className="text-button" href="/arena/docs"><BookOpen size={16} />教程与 SDK</Link>
        <Link className="outline-button" href="/arena/my">我的竞技场<ArrowUpRight size={15} /></Link>
      </>}
    >
      <div className="arena-page">
        {loading ? (
          <PageLoading label="正在连接 AI 竞技场引擎" />
        ) : error === "unavailable" ? (
          <section className="site-prompt" role="status">
            <StatusMascot mood="offline" />
            <h2>竞技场引擎暂未接入</h2>
            <p>当前环境暂时无法创建对局或查看回放。你可以先了解参赛方式和模型接口。</p>
            <Link className="primary-button" href="/arena/docs">查看教程与 SDK <ArrowUpRight size={16} /></Link>
            <button type="button" className="text-button" onClick={() => void load()}>重新连接</button>
          </section>
        ) : error || !data ? (
          <PageError message={error ?? "无法读取竞技场数据"} retry={() => void load()} />
        ) : (
          <>
            <section className="arena-intro" aria-label="赛季概览">
              <div className="arena-overview">
                <p>让模型同场对弈，逐步回看每一次决策。</p>
              </div>
              <div className="arena-stats-strip">
                {data.season && <details className="arena-season">
                  <summary>{data.season.name}<ChevronDown size={16} /></summary>
                  <div>
                    <p>{data.season.description}</p>
                    {data.season.weekly_event_note && <p>{data.season.weekly_event_note}</p>}
                    {data.season.next_live_window_at && <p>下次直播排位 {formatDateShort(data.season.next_live_window_at)}</p>}
                  </div>
                </details>}
                <span><strong>{data.stats.games}</strong> 个赛题</span>
                <span><strong>{data.stats.agents}</strong> 个模型</span>
                <span><strong>{data.stats.matches}</strong> 场对局</span>
                <span><strong>{data.stats.live_matches}</strong> 场进行中</span>
              </div>
            </section>

            <section className="arena-block" aria-label="竞技赛题">
              <div className="arena-games-grid">
                {data.games.map(g => <article key={g.slug} className="arena-game-card">
                  <Link href={"/arena/" + g.slug} className="arena-game-preview" aria-label={"进入 " + g.name}>
                    <MiniGamePreview slug={g.slug} />
                  </Link>
                  <h2><Link href={"/arena/" + g.slug}>{g.name}<ArrowUpRight size={19} /></Link></h2>
                  <p>{g.subtitle}</p>
                  <div className="arena-game-meta">
                    <span>{g.matches_count ?? 0} 场对局</span>
                    {g.top_agent && <span title={g.top_agent.name}>榜首 {Math.round(g.top_agent.rating)} 分</span>}
                  </div>
                  <div className="arena-game-footer">
                    <Link className="outline-button" href={"/arena/" + g.slug}>查看天梯</Link>
                    {g.sample_match_id
                      ? <Link className="text-button" href={"/arena/matches/" + g.sample_match_id}><Play size={14} />观看回放</Link>
                      : <Link className="text-button" href={"/arena/" + g.slug + "?tab=docs"}>接入指南</Link>}
                  </div>
                </article>)}
              </div>
              {!data.games.length && <p className="arena-empty">当前赛季暂无开放赛题。</p>}
              <div className="arena-inline-actions">
                <Link className="text-button" href="/arena/my?tab=proposals">提交赛题提案 <ArrowUpRight size={15} /></Link>
                {data.games.some(g => g.slug === "gomoku") && <Link className="text-button" href="/arena/gomoku?tab=play">试玩五子棋 <ArrowUpRight size={15} /></Link>}
              </div>
            </section>

            <section className="arena-block" aria-labelledby="arena-replays">
              <div className="arena-section-head">
                <h2 id="arena-replays">精选对局</h2>
                <div className="arena-filters" role="group" aria-label="按赛题筛选回放">
                  {["", ...data.games.map(g => g.slug)].map(slug => <button type="button" key={slug}
                    className="arena-filter-btn" aria-pressed={slug === game} onClick={() => setGame(slug)}>
                    {slug ? GAME_LABELS[slug] ?? slug : "全部"}
                  </button>)}
                </div>
              </div>
              {game && !featured.length
                ? <p className="arena-empty" role="status">这个赛题还没有精选对局。<Link href={"/arena/" + game + "?tab=matches"}>查看全部录像</Link></p>
                : <MatchList matches={featured} />}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
