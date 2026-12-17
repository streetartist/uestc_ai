"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { CatalogState } from "@/app/catalog/CatalogState";
import { RevealSection } from "@/app/components/RevealSection";
import { HomeCover } from "@/app/home/HomeCover";
import { competitionArt, competitionPhase, trackCover } from "@/app/lib/catalog";
import type { Competition } from "@/app/lib/domain";
import { beijingDateTimeLocal } from "@/app/lib/time";
import { useApiResource } from "@/app/lib/useApiResource";
import "./competitions.css";

function Schedule({ label, start, end }: {
  label: string;
  start?: string | null;
  end?: string | null;
}) {
  const from = beijingDateTimeLocal(start);
  const until = beijingDateTimeLocal(end);
  return <div>
    <dt>{label}</dt>
    <dd>{!from && !until ? "待公布" : [from, until].map((value, index) => {
      const short = index === 1 && from.slice(0, 4) === value.slice(0, 4);
      return <span key={index}>{value
        ? <time dateTime={value + "+08:00"}>{value.slice(short ? 5 : 0).replaceAll("-", ".").replace("T", " ")}</time>
        : "待公布"}</span>;
    })}</dd>
  </div>;
}

function CompetitionFeature({ event, now }: { event: Competition; now: number }) {
  const { cover, alternates, isSample, name, summary } = competitionArt(event);
  const year = isSample && beijingDateTimeLocal(event.starts_at).slice(0, 4);
  const href = `/competitions/${event.slug}`;
  return <article className="event-feature" data-reveal-item>
    <Link className="lab-cover lab-event-art" href={href} tabIndex={-1} aria-label={event.name}>
      <HomeCover src={cover} alternates={alternates} />
    </Link>
    <div>
      <div className="event-phase">{competitionPhase(event, now)}{isSample && <span>虚构样例</span>}</div>
      <h2>{name}{year && <span className="lab-event-year"> [<span>{year}</span>]</span>}</h2>
      {summary && <p className="event-summary">{summary}</p>}
      <dl className="event-schedule" aria-label="赛事时间表（北京时间）">
        <Schedule label="报名时间" start={event.registration_opens_at} end={event.registration_closes_at} />
        <Schedule label="比赛时间" start={event.starts_at} end={event.ends_at} />
      </dl>
      <div className="lab-event-actions">
        <Link href={href} className="lab-event-action" aria-label={`查看${event.name}赛事详情`}>
          赛事详情<ArrowUpRight size={15} aria-hidden="true" />
        </Link>
        <Link href={`/problems?competition=${encodeURIComponent(event.slug)}`} aria-label={`浏览${event.name}赛题`}>
          浏览赛题<ChevronRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </div>
  </article>;
}

function TrackGallery({ slug }: { slug: string }) {
  const { data, loading, error, reload } = useApiResource<Competition>(`/competitions/${slug}`);
  const tracks = data?.tracks ?? [];
  return <RevealSection className="event-tracks" aria-labelledby="tracks-title">
    <header className="lab-heading">
      <h2 id="tracks-title">赛道一览</h2>
      <Link href="/problems">全部题库</Link>
    </header>
    {loading || error || !tracks.length
      ? <CatalogState loading={loading} error={error} reload={reload} label="赛道" empty="赛道尚未公布" />
      : <div className="event-track-grid">
        {tracks.map(track => {
          const problems = track.problems ?? [];
          const cover = trackCover(slug, problems);
          return <Link className="lab-article" key={track.id} href={`/competitions/${slug}/tracks/${track.slug}`} data-reveal-item>
            <span className="lab-cover"><HomeCover src={cover} /></span>
            <h3>{track.name}<span>{problems.length} 道题</span></h3>
            {track.description && <p>{track.description}</p>}
          </Link>;
        })}
      </div>}
  </RevealSection>;
}

export function CompetitionList() {
  const { data, loading, error, reload } = useApiResource<Competition[]>("/competitions");
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  if (loading || error || !data?.length) {
    return <CatalogState loading={loading} error={error} reload={reload} label="赛事" empty="暂无公开赛事" />;
  }
  return <>
    <RevealSection className="event-directory" aria-label="全部赛事">
      {data.map(event => <CompetitionFeature key={event.id} event={event} now={now} />)}
    </RevealSection>
    {data.length === 1 && <TrackGallery slug={data[0].slug} />}
  </>;
}
