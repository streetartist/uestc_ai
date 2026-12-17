import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, CalendarDays, ChevronRight, Clock3, Flag, RotateCw } from "lucide-react";
import type { Competition, ContentItem, Track } from "@/app/lib/domain";
import { competitionArt, problemPreview, problemStatus } from "@/app/lib/catalog";
import { articleHeading } from "@/app/lib/markdownDisplay";
import { beijingDateTimeLocal, formatBeijing } from "@/app/lib/time";
import { useApiResource } from "@/app/lib/useApiResource";
import { RevealSection } from "@/app/components/RevealSection";
import { TrackVideo } from "@/app/components/TrackVideo";
import { ArticleCover, HomeCover } from "./HomeCover";

const kinds: Record<string, string> = { announcement: "公告", blog: "文章", research: "调研", event: "活动" };

function Info({ children, retry }: { children: React.ReactNode; retry?: () => void }) {
  return <div className="lab-info" role={retry ? "alert" : "status"}>
    {children}
    {retry && <button onClick={retry} type="button"><RotateCw size={15} />重新加载</button>}
  </div>;
}

function Heading({ children, href, label }: { children: string; href: string; label: string }) {
  return <header className="lab-heading">
    <h2>{children}</h2>
    <Link href={href}>{label}</Link>
  </header>;
}

// The heading and lead share a sticky grid cell. Measure only when the card
// changes size (for instance when the headline wraps), never on scroll.
function measureFeature(link: HTMLAnchorElement | null) {
  const grid = link?.closest<HTMLElement>(".lab-featured");
  if (!link || !grid) return;
  syncLeadBackdrop(link); // A cached image may have loaded before mount.
  let frame = 0;
  const measure = () => {
    frame = 0;
    const height = `${link.offsetHeight}px`;
    if (grid.style.getPropertyValue("--feature-height") !== height) {
      grid.style.setProperty("--feature-height", height);
    }
  };
  measure();
  // Changing the header also resizes the page. Write outside resize delivery.
  const observer = new ResizeObserver(() => {
    if (!frame) frame = requestAnimationFrame(measure);
  });
  observer.observe(link);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}

// Reuse the browser's chosen responsive source, including any fallback image.
function syncLeadBackdrop(link: HTMLAnchorElement) {
  const image = link.querySelector<HTMLImageElement>(".lab-cover > img.lab-cover-image");
  if (image?.naturalWidth && image.currentSrc) {
    image.parentElement?.style.setProperty("--lead-image", `url(${JSON.stringify(image.currentSrc)})`);
  }
}

function Story({ item, layout = "row" }: { item: ContentItem; layout?: "lead" | "side" | "card" | "row" }) {
  const feature = layout === "lead" || layout === "side";
  const { headline, subtitle } = articleHeading(item.title, item.excerpt);
  return <Link ref={layout === "lead" ? measureFeature : undefined}
    onLoadCapture={layout === "lead" ? event => syncLeadBackdrop(event.currentTarget) : undefined}
    aria-label={feature ? item.title : undefined} prefetch={false}
    className="lab-article" href={`/news/${item.slug}`} data-reveal-item>
    {layout !== "row" && <div className="lab-cover">
      <ArticleCover item={item} preview={layout === "side" ? "card" : "article"} />
    </div>}
    <div className="lab-caption">
      {feature && <div className="lab-news-summary">
        <h3>{headline}</h3>
        {subtitle && subtitle !== headline && <p>{subtitle}</p>}
      </div>}
      <div className="lab-story-details">
        <h3>{item.title}</h3>
        <div className="lab-meta">
          <span>{kinds[item.kind] ?? "资讯"}</span>
          {item.published_at && <time dateTime={item.published_at}>
            {formatBeijing(item.published_at, { dateStyle: "long" })}
          </time>}
        </div>
      </div>
    </div>
  </Link>;
}

function News({ data, loading, error, reload }: ReturnType<typeof useApiResource<ContentItem[]>>) {
  const articles = data?.filter((item) => item.kind !== "work") ?? [];
  const illustrated = articles.slice(0, 5);
  const remaining = articles.slice(5, 8);
  const heading = <Heading href="/news" label="全部资讯">最新动态</Heading>;
  const featured = !loading && !error && illustrated.length >= 3;

  return <RevealSection className="lab-news" aria-label="最新动态" id="discover">
    {!featured && heading}
    {loading ? <Info>正在读取动态…</Info> : error ? <Info retry={reload}>{error}</Info>
      : !articles.length ? <Info>还没有新动态。<Link href="/contribute">分享一篇文章 <ArrowRight size={15} /></Link></Info>
      : featured ? <>
        <div className="lab-stories lab-featured">
          <div className="lab-news-focus">
            {heading}
            <Story item={illustrated[0]} layout="lead" />
          </div>
          <div className="lab-news-stream">
            {illustrated.slice(1).map(item => <Story key={item.id} item={item} layout="side" />)}
          </div>
        </div>
        {remaining.length > 0 && <div className="lab-headlines">
          {remaining.map(item => <Story key={item.id} item={item} />)}
        </div>}
        <Link className="lab-news-more" href="/news">全部资讯 <ArrowRight size={17} aria-hidden="true" /></Link>
      </> : <div className="lab-stories">
        {illustrated.map(item => <Story key={item.id} item={item} layout="card" />)}
      </div>}
  </RevealSection>;
}

function EventPoster({ competition }: { competition: Competition }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const events = [
    { label: "报名开放", value: competition.registration_opens_at },
    { label: "报名截止", value: competition.registration_closes_at },
    { label: "比赛开始", value: competition.starts_at },
    { label: "比赛结束", value: competition.ends_at },
  ].map(({ label, value }) => {
    const timestamp = value ? Date.parse(value) : NaN;
    const [day, time] = Number.isFinite(timestamp) ? beijingDateTimeLocal(value).split("T") : [];
    return { label, value, timestamp, day, time };
  });
  const next = events.filter((event) => event.timestamp > now).sort((a, b) => a.timestamp - b.timestamp)[0];
  const remaining = next && next.timestamp - now;
  const status = next
    ? remaining < 86_400_000 ? "不足 1 天" : `${Math.floor(remaining / 86_400_000)} 天`
    : events[3].timestamp <= now ? "赛事已结束" : "赛事已发布";

  const { isSample, name, summary, cover, alternates } = competitionArt(competition);
  const path = `/competitions/${competition.slug}`;
  const year = isSample && events[2].day?.slice(0, 4);
  const periods = [
    { label: "报名时间", icon: CalendarDays, start: events[0], end: events[1] },
    { label: "比赛时间", icon: Flag, start: events[2], end: events[3], featured: true },
  ];

  return <article className="lab-poster">
    <header className="lab-event-copy" data-reveal-item>
      <h2>本期赛事{isSample && <span>（虚构样例）</span>}</h2>
      <h3>{name}{year && <span className="lab-event-year"> [<span>{year}</span>]</span>}</h3>
      {summary && <p>{summary}</p>}
      <div className="lab-event-actions">
        <Link className="lab-event-action" href={path} aria-label={`查看${competition.name}赛事详情`}>
          赛事详情<ArrowUpRight size={15} />
        </Link>
        <Link href="/competitions">全部赛事<ChevronRight size={15} /></Link>
      </div>
    </header>
    <figure data-reveal-item>
      <Link href={path} className="lab-cover lab-event-art" tabIndex={-1} aria-label={competition.name}>
        <HomeCover src={cover} alternates={alternates} />
      </Link>
      <figcaption>
        <dl className="lab-dates" aria-label="赛事时间表（北京时间）">
          <div className="lab-countdown">
            <dt><Clock3 aria-hidden="true" />{next ? `距${next.label}` : "赛事状态"}</dt>
            <dd>{status}</dd>
          </div>
          {periods.map(({ label, icon: Icon, start, end, featured }) => (
            <div key={label} className={featured ? "lab-match-period" : undefined}>
              <dt><Icon aria-hidden="true" />{label}</dt>
              <dd>{[start, end].map((event) => (
                <span key={event.label}>
                  {event === end && <span className="lab-until">至</span>}
                  {event.day && event.value ? <time dateTime={event.value} aria-current={event === next ? "step" : undefined}>
                    {(event === end && start.day?.slice(0, 4) === end.day?.slice(0, 4)
                      ? event.day.slice(5) : event.day).replaceAll("-", ".")} <span>{event.time}</span>
                  </time> : "待公布"}
                </span>
              ))}</dd>
            </div>
          ))}
        </dl>
      </figcaption>
    </figure>
  </article>;
}

function Problems({ track, competitionSlug, grouped = false }: { track: Track; competitionSlug: string; grouped?: boolean }) {
  const problems = track.problems ?? [];
  const path = `/competitions/${competitionSlug}/tracks/${track.slug}`;

  return <div className={grouped ? "lab-track-group" : "lab-track-content"}>
    {grouped && <div className="lab-track-intro">
      <h3><Link href={path}>{track.name}<ArrowUpRight size={17} aria-hidden="true" /></Link></h3>
      {track.description && <p>{track.description}</p>}
    </div>}
    {problems.length ? <div className="lab-cards">
      {problems.slice(0, 6).map((problem) => {
        const { cover, video } = problemPreview(competitionSlug, problem);
        return <article key={problem.id} className="lab-problem">
          {video !== undefined
            ? <TrackVideo key={video} src={video} poster={cover} label={track.name} alt={problem.title} className="lab-cover" />
            : <div className="lab-cover"><HomeCover src={cover} /></div>}
          <div className="lab-problem-copy">
            {grouped ? <h4>{problem.title}</h4> : <h3>{problem.title}</h3>}
            {problem.summary && <p>{problem.summary}</p>}
          </div>
          <div className="lab-problem-meta">
            <span>{problem.code}</span>
            <span>{problemStatus(problem.status)}</span>
            {problem.difficulty != null && <span>难度 {problem.difficulty}/5</span>}
          </div>
          <Link className="lab-problem-cta" href={`${path}/problems/${problem.slug}`}
            aria-label={`查看赛题 ${problem.title}`}>查看赛题</Link>
        </article>;
      })}
    </div> : <Info>本赛道还没有公开题目</Info>}
    {(!grouped || problems.length > 6) && <div className="lab-track-detail">
      {!grouped && track.description && <p>{track.description}</p>}
      <div className="lab-event-actions">
        <Link className="lab-event-action" href={path}>
          {problems.length > 6 ? `查看全部 ${problems.length} 道赛题` : "进入赛道"}<ArrowUpRight size={15} />
        </Link>
        {!grouped && <Link href="/problems">全部题库<ChevronRight size={15} /></Link>}
      </div>
    </div>}
  </div>;
}

function CompetitionPreview({ competition, catalog }: {
  competition: Competition;
  catalog: ReturnType<typeof useApiResource<Competition>>;
}) {
  const { data, loading, error, reload } = catalog;
  const [trackId, setTrackId] = useState("");
  const tracks = data?.tracks ?? [];
  const current = tracks.find(({ id }) => id === trackId) ?? tracks[0];
  return <>
    <EventPoster competition={data ?? competition} />
    <section className="lab-catalog" id="tracks" data-reveal-item aria-labelledby="catalog-title">
      <h2 id="catalog-title">赛道与题库</h2>
      {loading || (!data && !error) ? <Info>正在读取赛道…</Info> : error ? <Info retry={reload}>{error}</Info>
        : !current ? <Info>赛道尚未公布<Link href="/problems">全部题库<ArrowRight size={15} /></Link></Info>
        : tracks.length <= 3 ? <>
          <div className="lab-track-groups">
            {tracks.map(track => <Problems key={track.id} track={track} competitionSlug={competition.slug} grouped />)}
          </div>
          <div className="lab-event-actions">
            <Link href="/problems">全部题库<ChevronRight size={15} /></Link>
          </div>
        </> : <>
          <div className="lab-filters" aria-label="选择赛道" role="group">
            {tracks.map((track) => (
              <button key={track.id} type="button" aria-pressed={track.id === current.id}
                aria-label={`${track.name} ${track.problems?.length ?? 0} 题`}
                onClick={() => setTrackId(track.id)}>
                {track.name}
              </button>
            ))}
          </div>
          <div aria-live="polite">
            <Problems key={current.id} track={current} competitionSlug={competition.slug} />
          </div>
        </>}
    </section>
  </>;
}

export function HomeSections() {
  const news = useApiResource<ContentItem[]>("/content");
  const { data, loading, error, reload } = useApiResource<Competition[]>("/competitions?status=published");
  const featured = data?.[0];
  const catalog = useApiResource<Competition>(featured ? `/competitions/${featured.slug}` : null);
  const footerReady = !loading && (!featured || Boolean(catalog.data || catalog.error));
  const positioned = useRef(false);

  // Position anchors after the sections above them have finished laying out.
  useEffect(() => {
    if (news.loading || positioned.current) return;
    const id = window.location.hash.slice(1);
    if (id === "discover" || (id === "competitions" && !loading) || (["tracks", "footer"].includes(id) && footerReady)) {
      const target = document.getElementById(id);
      if (!target) return;
      // View-timeline animations translate and scale offscreen sections. Anchor
      // to the settled layout, independent of the current animation frame.
      let top = 0;
      for (let node: HTMLElement | null = target; node; node = node.offsetParent as HTMLElement | null) {
        top += node.offsetTop;
      }
      const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
      window.scrollTo({ top: top - margin, behavior: "instant" });
      positioned.current = true;
    }
  }, [news.loading, loading, footerReady]);

  return <div className="lab-wrap lab-content">
    <News {...news} />
    <RevealSection className="lab-board" aria-label="赛事与题库" id="competitions">
      {featured && !loading && !error ? <CompetitionPreview competition={featured} catalog={catalog} key={featured.id} /> : <>
        <Heading href="/competitions" label="全部赛事">本期赛事</Heading>
        {loading ? <Info>正在读取赛事…</Info> : error ? <Info retry={reload}>{error}</Info> : <Info>暂无公开赛事</Info>}
      </>}
    </RevealSection>
  </div>;
}
