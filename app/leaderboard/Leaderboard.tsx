"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { CatalogGuide, CatalogScene } from "@/app/catalog/CatalogScene";
import { CatalogSelect, changeCatalog } from "@/app/catalog/CatalogTools";
import { CatalogState } from "@/app/catalog/CatalogState";
import { UserLinks } from "@/app/components/UserLink";
import type { Competition, LeaderboardRow } from "@/app/lib/domain";
import { useApiResource } from "@/app/lib/useApiResource";
import { formatBeijing } from "@/app/lib/time";
import "./leaderboard.css";

function Rankings({ rows }: { rows: LeaderboardRow[] }) {
  return <table className="rank-table">
    <caption className="sr-only">公开排名与作品</caption>
    <thead><tr>
      <th scope="col">排名</th><th scope="col">队伍与作品</th>
      <th scope="col">赛题</th><th scope="col">评分来源</th><th scope="col">成绩</th>
    </tr></thead>
    <tbody>
      {rows.map((row, index) => <tr key={row.submission_id + "-" + row.batch + "-" + index}>
        <th scope="row" className="rank-place"><span className="ranking-position" data-place={row.rank}>{row.rank ?? "—"}</span></th>
        <td>
          <Link className="rank-work" href={`/works/${row.submission_id}`}>{row.work}<ArrowUpRight size={15} aria-hidden="true" /></Link>
          <small>{row.team} · v{row.version}</small>
          {Boolean(row.team_members?.length) && <small><UserLinks users={row.team_members ?? []} /></small>}
        </td>
        <td>{row.problem}<small>{row.track}</small></td>
        <td>{row.batch === "online-review" ? "在线评审" : row.batch}
          {row.source !== row.batch && <small>{row.source === "online-review" ? "在线评审" : row.source === "external" ? "外部评分" : ["combined", "external+online-review"].includes(row.source) ? "综合评分" : row.source}</small>}
        </td>
        <td className="rank-score">{row.total_score?.toFixed(2) ?? "—"}</td>
      </tr>)}
    </tbody>
  </table>;
}

type BoardRequest = ReturnType<typeof useApiResource<LeaderboardRow[]>>;
type EventRequest = ReturnType<typeof useApiResource<Competition>>;

function Results({ event, track, board }: { event: Competition; track: string; board: BoardRequest }) {
  const [now] = useState(Date.now);
  const { data, error, loading, reload } = board;
  if (loading || error) return <CatalogState label="榜单" empty="" loading={loading} error={error} reload={reload}
    loadingMood="waiting" />;
  if (data?.length) return <Rankings rows={data} />;

  const ended = event.ends_at && Date.parse(event.ends_at) <= now;
  const date = !ended && formatBeijing(event.ends_at, { year: "numeric", month: "long", day: "numeric" });
  const address = `/competitions/${event.slug}`;
  return <CatalogScene scene="ranking" title="榜单尚未公布"
    primary={track ? [`${address}/tracks/${track}`, "查看赛道"] : [address, "赛事详情"]}
    secondary={["/works?kind=competition", "参赛作品"]}>
    {date ? <>比赛将于 {date}结束。<br /></> : null}
    {event.config?.leaderboard?.visible === false ? "本场赛事暂未开放成绩查询。" :
      track ? "赛道成绩公布后，排名会显示在这里。" : "各项评分完成后，排名会显示在这里。"}
  </CatalogScene>;
}

function CompetitionBoard({ summary, events, detail, board, track }: {
  summary: Competition; events: Competition[]; detail: EventRequest; board: BoardRequest; track: string;
}) {
  const { data: event } = detail;
  const tracks = event?.tracks ?? [];
  return <>
    <div className="library-tools rank-tools">
      <div className="library-tracks" role="group" aria-label="榜单赛道">
        {[{ slug: "", name: "全部" }, ...tracks].map(item =>
          <button type="button" key={item.slug} aria-pressed={item.slug === track}
            onClick={click => {
              click.currentTarget.scrollIntoView({ inline: "nearest", block: "nearest" });
              changeCatalog({ track: item.slug });
            }}>{item.name}</button>)}
      </div>
      <div className="library-options">
        {events.length > 1
          ? <CatalogSelect label="选择赛事" value={summary.slug} options={events.map(item => [item.slug, item.name])}
              change={slug => changeCatalog({ competition: slug, track: "" })} />
          : <Link className="catalog-shortcut" href={`/competitions/${summary.slug}`}>{summary.name}<ArrowUpRight size={15} /></Link>}
      </div>
    </div>
    <Results key={track} event={event ?? summary} track={track} board={board} />
    <CatalogGuide id="ranking" title="排名规则" initial="thinking" questions={[
      { question: "什么时候能看到排名？", mood: "waiting",
        answer: "比赛结束后，系统会汇总赛事要求的评分。各项评分齐全的作品会进入公开榜单，具体公布时间以赛事通知为准。" },
      { question: "不同赛道一起排名吗？", mood: "searching",
        answer: event?.config?.leaderboard?.rank_scope === "track"
          ? "本次比赛按赛道分别排名。选择「全部赛道」时，你会看到多个赛道的第一名。"
          : "本次比赛按总成绩从高到低排列。选择赛道，可以单独查看这条赛道的名次。" },
      { question: "如何查看上榜作品？", mood: "found",
        answer: <>点击榜单中的作品名，查看团队介绍和提交内容。你也可以在<Link href="/works?kind=competition">参赛作品</Link>里按队名、作者或赛题编号查找。</> },
    ]} />
  </>;
}

export function Leaderboard() {
  const params = useSearchParams();
  const requested = params.get("competition");
  const track = params.get("track") ?? "";
  const catalog = useApiResource<Competition[]>("/competitions?status=published");
  const { data, loading, error } = catalog;
  const [refreshing, setRefreshing] = useState(false);
  const events = data ?? [];
  const current = events.find(event => event.slug === requested) ?? events[0];
  const detail = useApiResource<Competition>(current ? '/competitions/' + current.slug : null);
  const board = useApiResource<LeaderboardRow[]>(current
    ? '/leaderboards/' + current.slug + (track ? '?track=' + encodeURIComponent(track) : '') : null);
  const refreshError = catalog.refreshError || detail.error || detail.refreshError || board.refreshError;
  async function refresh() {
    if (refreshing) return;
    setRefreshing(true);
    try { await Promise.all([catalog.reload(), detail.reload(), board.reload()]); }
    finally { setRefreshing(false); }
  }
  return <>
    <header className="catalog-title">
      <h1>榜单</h1>
      <button type="button" className="catalog-shortcut" onClick={refresh} disabled={loading || refreshing}>
        <RefreshCw size={15} aria-hidden="true" />{refreshing ? "正在刷新" : "刷新"}
      </button>
    </header>
    {refreshError && !error && <p role="status">部分数据更新失败，已保留可用内容。<button className="text-button" onClick={refresh}>重试</button></p>}
    {loading || error || !current
      ? <CatalogState loading={loading} error={error} label="榜单" reload={refresh} empty="暂无已发布的赛事"
          loadingMood={refreshing ? "reconnect" : "waiting"} emptyMood="thinking" />
      : <CompetitionBoard key={current.slug} summary={current} events={events} track={track} detail={detail} board={board} />}
  </>;
}
