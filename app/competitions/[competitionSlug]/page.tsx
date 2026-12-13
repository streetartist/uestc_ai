"use client";

import { PrefetchLink as Link } from "@/app/components/PrefetchLink";
import { CompetitionFacts } from "@/app/components/CompetitionFacts";
import { ruleSummary } from "@/app/lib/teamRules";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { HomeCover } from "@/app/home/HomeCover";
import { competitionArt, competitionPhase, hasInlineCover } from "@/app/lib/catalog";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { AppShell } from "@/app/components/AppShell";
import { Markdown } from "@/app/components/Markdown";
import { EmptyState, PageError, PageLoading, StatusPill } from "@/app/components/ui";
import type { Competition } from "@/app/lib/domain";
import { formatBeijing } from "@/app/lib/time";
import { useApiResource } from "@/app/lib/useApiResource";

function date(value?: string | null) {
  return value ? formatBeijing(value, { dateStyle: "medium", timeStyle: "short" }) : "待公布";
}

export default function CompetitionPage() {
  const params = useParams<{ competitionSlug: string }>();
  const slug = params.competitionSlug;
  const { data, loading, error, reload } = useApiResource<Competition>(slug ? `/competitions/${slug}` : null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const art = data && competitionArt(data);
  const inlineCover = hasInlineCover(art?.cover, data?.config.overview_md);
  const phase = data && competitionPhase(data, now);
  return <AppShell variant="detail" title={art?.name ?? "赛事详情"} back={{ href: "/competitions", label: "全部比赛" }}
    actions={data && <Link className="primary-button" href="/dashboard">组队与报名<ArrowRight size={16} /></Link>}>
    {loading ? <PageLoading /> : error || !data ? <PageError message={error || "赛事不存在。"} retry={reload} /> : <>
      <section className="competition-overview" data-inline-cover={inlineCover} aria-label="赛事概况">
        {!inlineCover && <div className="lab-cover"><HomeCover src={art?.cover} alternates={art?.alternates} /></div>}
        <div>
          <div className="event-label">
            <StatusPill tone={phase === "比赛中" || phase === "报名中" ? "live" : "neutral"}>{phase}</StatusPill>
            {art?.isSample && <span>虚构样例</span>}
          </div>
          {data.summary && <p>{data.summary}</p>}
          <dl className="date-grid">
            <div><dt>报名开放</dt><dd>{date(data.registration_opens_at)}</dd></div>
            <div><dt>报名截止</dt><dd>{date(data.registration_closes_at)}</dd></div>
            <div><dt>比赛开始</dt><dd>{date(data.starts_at)}</dd></div>
            <div><dt>比赛结束</dt><dd>{date(data.ends_at)}</dd></div>
          </dl>
          <small>以上均为北京时间</small>
          <CompetitionFacts competition={data} showDates={false} />
          {data.config.overview_md && <a className="text-button" href="#competition-rules">了解参赛细则 <ArrowRight size={15} /></a>}
        </div>
      </section>
      <section className="detail-section">
        <header className="section-header">
          <h2>选择赛道</h2>
          <Link className="text-button" href={`/problems?competition=${encodeURIComponent(data.slug)}`}>查看赛题<ArrowUpRight size={16} /></Link>
        </header>
        {!data.tracks?.length ? <EmptyState title="赛道尚未公布" description="赛道发布后会显示在这里。" /> :
          <div className="track-directory">
            {data.tracks.map((track, index) =>
              <Link key={track.id} href={`/competitions/${data.slug}/tracks/${track.slug}`}>
                <span className="track-number">{track.config?.short || String(index + 1).padStart(2, "0")}</span>
                <div><h3>{track.name}</h3><p>{track.description}</p></div>
                <span className="track-count">{track.problems?.length ?? 0} 题</span>
                <ArrowRight size={19} strokeWidth={1.6} />
              </Link>)}
          </div>}
      </section>
      {data.config.overview_md && <section id="competition-rules" className="detail-section competition-rules" aria-label="赛事介绍与细则">
        <Markdown>{data.config.overview_md}</Markdown>
      </section>}
      <section className="rule-band">
        <div><h2>如何参赛</h2><p>在工作台创建队伍并报名赛道。选定赛题后，按要求提交 README 和作品材料，等待评审。{ruleSummary(data.config) && <><br />{ruleSummary(data.config)}，同一账号只能在一支队伍里。</>}</p></div>
        <Link className="outline-button" href="/dashboard">打开工作台<ArrowRight size={16} /></Link>
      </section>
    </>}
  </AppShell>;
}
