"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { CatalogGuide, CatalogScene } from "@/app/catalog/CatalogScene";
import { CatalogState } from "@/app/catalog/CatalogState";
import { CatalogSearch, CatalogSelect, CatalogViews, changeCatalog } from "@/app/catalog/CatalogTools";
import { UserLink } from "@/app/components/UserLink";
import { HomeCover } from "@/app/home/HomeCover";
import type { ContentItem, PublicWork } from "@/app/lib/domain";
import { formatBeijing } from "@/app/lib/time";
import { collectWorks, filterWorks, type WorkEntry } from "@/app/lib/workCatalog";
import { useApiResource } from "@/app/lib/useApiResource";
import "./works.css";

const kinds = { "": "全部作品", competition: "参赛作品", community: "社区作品" };
const guideMoods = { "": "roger", competition: "go", community: "love" } as const;
const contribute = "/contribute?kind=work";

function Invitation({ kind }: { kind: string }) {
  if (kind === "competition") return <CatalogScene scene="competition" title="从一道赛题出发"
    primary={["/competitions", "探索赛事"]} secondary={["/problems", "浏览题库"]}>
    找到感兴趣的问题，和队友一起解答。<br />正式提交后，作品会在这里展出。
  </CatalogScene>;
  if (kind === "community") return <CatalogScene scene="community" title="分享你的创作"
    primary={[contribute, "分享作品"]} secondary={["/about", "了解 AI 社"]}>
    独立完成的项目也有自己的展台。<br />写下你的灵感，邀请大家来体验。
  </CatalogScene>;
  return <CatalogScene scene="works" title="让想法成为作品"
    primary={[contribute, "分享第一件作品"]} secondary={["/competitions", "探索赛事"]}>
    从一段代码到一场展览，<br />和成电的伙伴分享你的 AI 创作。
  </CatalogScene>;
}

function WorkCard({ item, grid }: { item: WorkEntry; grid: boolean }) {
  return <article className="gallery-item">
    <Link href={item.href} className="lab-article">
      {grid && <span className="lab-cover"><HomeCover src={item.cover} /></span>}
      <div className="gallery-meta">{kinds[item.kind]}
        {item.date && <time dateTime={item.date}>{formatBeijing(item.date, { dateStyle: "long" })}</time>}
      </div>
      <div>
        <h2>{item.title}</h2>
        {item.summary && <p>{item.summary}</p>}
      </div>
    </Link>
    <div className="gallery-credit">
      {item.authors.map(({ id, name }, i) => <span key={id || name}>{i > 0 && "、"}<UserLink id={id} name={name} /></span>)}
    </div>
  </article>;
}

export function WorkGallery() {
  const params = useSearchParams();
  const competition = useApiResource<PublicWork[]>("/works");
  const community = useApiResource<ContentItem[]>("/content?kind=work");
  const items = useMemo(() => collectWorks(competition.data ?? [], community.data ?? []), [competition.data, community.data]);
  const { list, kind, query, track, oldest } = filterWorks(items, params);
  const tracks = new Map(competition.data?.map(work => [work.track_slug, work.track_name]));
  const filtered = Boolean(query || track);
  const resources = kind === "community" ? [community] : kind === "competition" || track ? [competition] : [competition, community];
  const loading = resources.some(resource => resource.loading);
  const failed = resources.filter(resource => resource.error || resource.refreshError);
  const error = failed[0]?.error || failed[0]?.refreshError || "";
  const retry = () => failed.forEach(resource => void resource.reload());
  const reset = () => changeCatalog({ query: "", track: "" });
  const mode = params.get("view");
  const grid = mode === "grid" || (mode !== "list" && items.some(item => item.cover));
  const view = grid ? "grid" : "list";
  const hasWorks = items.length > 0;

  return <>
    <header className="catalog-title library-title">
      <h1>作品</h1>
      <CatalogSearch label="搜索作品" placeholder="搜索作品、队伍或作者" value={params.get("query") ?? ""}
        change={query => changeCatalog({ query })} />
    </header>
    <div className="library-tools gallery-tools">
      <div className="library-tracks" role="group" aria-label="作品分类">
        {Object.entries(kinds).map(([key, label]) => <button type="button" key={key} aria-pressed={kind === key}
          onClick={() => changeCatalog({ kind: key, track: "" })}>{label}</button>)}
      </div>
      <div className="library-options">
        {hasWorks ? <>
          {kind !== "community" && tracks.size > 0 &&
            <CatalogSelect label="筛选赛道" value={track} options={[["", "全部赛道"], ...tracks]}
              change={track => changeCatalog({ track })} />}
          <CatalogSelect label="作品排序" value={oldest ? "oldest" : ""} options={[["", "最新发布"], ["oldest", "最早发布"]]}
            change={order => changeCatalog({ order })} />
          <CatalogViews label="作品视图" view={view} change={view => changeCatalog({ view })} />
          <Link className="catalog-shortcut" href={contribute}>分享作品<ArrowUpRight size={15} /></Link>
        </> : <Link className="catalog-shortcut" href="#contribution">投稿说明<ArrowDown size={15} /></Link>}
      </div>
    </div>
    {error && list.length > 0 && <div className="gallery-notice" role="alert">
      部分作品暂未更新，已保留可用内容。<button onClick={retry} type="button">重新载入</button>
    </div>}
    {!loading && !error && <div className={filtered && list.length ? "library-summary" : "sr-only"}>
      <span role="status">共 {list.length} 件作品</span>
      {filtered && list.length > 0 && <button type="button" onClick={reset}>清除搜索和筛选</button>}
    </div>}
    {!list.length && (loading || error || filtered) ?
      <CatalogState loading={loading} error={error} reload={retry} label="作品" empty="没有找到匹配作品" onReset={reset} />
      : !list.length ? <Invitation kind={kind} />
      : <section className="library-results work-results" aria-label="作品档案" data-view={view} key={JSON.stringify([kind, view, track, oldest])}>
        {list.map(item => <WorkCard key={item.href} item={item} grid={grid} />)}
      </section>}
    <CatalogGuide title="投稿说明" id="contribution" initial={guideMoods[kind]} questions={[
      { question: "没有参加比赛，也能分享作品吗？", mood: "hug",
        answer: <>可以。独立开发的工具、研究项目、音乐和影像都欢迎投稿。登录后点击<Link href={contribute}>分享作品</Link>，选择「作品」，就可以开始写了。</> },
      { question: "怎样向大家介绍我的作品？", mood: "thinking",
        answer: "可以从一个具体问题写起，讲讲你做了什么、怎样使用 AI、别人怎么体验。你还可以在正文里加上图片、代码仓库或演示链接。" },
      { question: "作品什么时候会公开？", mood: "found",
        answer: "参赛作品须在比赛结束后由管理员审核并选入展示。社区作品提交审核，通过后会出现在这里和你的个人主页。保存的草稿不会公开。" },
    ]} />
  </>;
}
