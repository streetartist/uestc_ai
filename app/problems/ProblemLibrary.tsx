"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CatalogSearch } from "@/app/catalog/CatalogTools";
import { X } from "lucide-react";
import { CatalogState } from "@/app/catalog/CatalogState";
import { HomeCover } from "@/app/home/HomeCover";
import {
  filterProblems, librarySettings, problemCover, problemStatus, updateLibraryParams,
  type LibrarySettings, type ProblemFilters, type ProblemListing,
} from "@/app/lib/catalog";
import type { Competition } from "@/app/lib/domain";
import { useApiResource } from "@/app/lib/useApiResource";
import { LibraryTools } from "./LibraryTools";
import "./problems.css";

const defaults: ProblemFilters = {
  query: "", competition: "", track: "", statuses: [], difficulties: [], order: "code",
};

function ProblemEntry({ item, grid }: { item: ProblemListing; grid: boolean }) {
  const href = `/competitions/${item.competition_slug}/tracks/${item.track.slug}/problems/${item.slug}`;
  return <Link className={`library-problem ${grid ? "lab-article" : "library-row"}`} href={href}>
    {grid && <span className="lab-cover"><HomeCover src={problemCover(item.competition_slug, item)} /></span>}
    <div className="problem-copy">
      <h2>{item.title}</h2>
      {item.summary && <p>{item.summary}</p>}
    </div>
    <div className="problem-byline">
      <span>{item.track.name}<small>{item.code}</small></span>
      <span>{problemStatus(item.status)}{item.difficulty != null && <small>难度 {item.difficulty}/5</small>}</span>
    </div>
  </Link>;
}

export function ProblemLibrary() {
  const { data, loading, error, reload } = useApiResource<ProblemListing[]>("/problems");
  const filters = librarySettings(useSearchParams());
  const { competition, query, statuses, difficulties, track, view } = filters;
  const needNames = competition || data?.some(item => item.competition_slug !== data[0].competition_slug);
  const { data: events } = useApiResource<Competition[]>(needNames ? "/competitions" : null);
  const scope = events?.find(event => event.slug === competition);
  const results = filterProblems(data ?? [], filters);
  const hasProblemFilters = Boolean(query.trim() || track || statuses.length || difficulties.length);
  const narrowed = Boolean(competition) || hasProblemFilters;

  function update(changes: Partial<LibrarySettings>) {
    // Keep the current results on Back without a separate history entry per keystroke.
    const url = new URL(window.location.href);
    updateLibraryParams(url.searchParams, changes);
    window.history.replaceState(window.history.state, "", url);
  }

  return <>
    <header className="catalog-title library-title">
      <h1>题库</h1>
      <CatalogSearch label="搜索题目" placeholder="搜索编号、题目或赛道" value={query} change={query => update({ query })} />
    </header>
    {data && !error && !loading && <>
      <LibraryTools items={data} events={events ?? []} filters={filters} update={update} />
      <div className={narrowed ? "library-summary" : "sr-only"}>
        <span role="status">{results.length} 道题</span>
        {competition && <button type="button" onClick={() => update({ competition: "" })}>
          {scope?.name || competition}<X size={14} aria-hidden="true" /><span className="sr-only">取消赛事筛选</span>
        </button>}
        {hasProblemFilters && results.length > 0 && <button type="button" onClick={() => update(defaults)}>清除全部</button>}
      </div>
    </>}
    {loading || error || !results.length
      ? <CatalogState loading={loading} error={error} reload={reload} label="赛题"
          empty={narrowed ? "没有匹配题目" : "暂无公开赛题"} onReset={narrowed ? () => update(defaults) : undefined} />
      : <section className="library-results" data-view={view} key={JSON.stringify([view, competition, track, statuses, difficulties, filters.order])} aria-label="赛题">
        {results.map(item => <ProblemEntry key={item.id} item={item} grid={view === "grid"} />)}
      </section>}
  </>;
}
