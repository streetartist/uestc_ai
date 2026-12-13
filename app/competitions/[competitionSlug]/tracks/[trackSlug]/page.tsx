"use client";

import { PrefetchLink as Link } from "@/app/components/PrefetchLink";
import { useParams } from "next/navigation";
import { HomeCover } from "@/app/home/HomeCover";
import { problemCover, problemStatus } from "@/app/lib/catalog";
import { ArrowUpRight } from "lucide-react";
import { AppShell } from "@/app/components/AppShell";
import { EmptyState, PageError, PageLoading, StatusPill } from "@/app/components/ui";
import type { Track } from "@/app/lib/domain";
import { useApiResource } from "@/app/lib/useApiResource";

export default function TrackPage() {
  const params = useParams<{ competitionSlug: string; trackSlug: string }>();
  const { competitionSlug, trackSlug } = params;
  const { data, loading, error, reload } = useApiResource<Track>(competitionSlug && trackSlug ? `/competitions/${competitionSlug}/tracks/${trackSlug}` : null);
  return <AppShell variant="detail" title={data?.name ?? "赛道"} eyebrow={data?.config?.short}
    back={{ href: `/competitions/${competitionSlug}`, label: "返回赛事" }}>
    {loading ? <PageLoading /> : error || !data ? <PageError message={error || "赛道不存在。"} retry={reload} /> : <>
      <p className="track-intro">{data.description}</p>
      <section className="detail-section">
        <header className="section-header">
          <h2>赛道题目</h2><span className="section-note">{data.problems?.length ?? 0} 题 · 个人或组队参赛</span>
        </header>
        {!data.problems?.length ? <EmptyState title="暂无公开题目" description="赛题发布后会显示在这里。" /> :
          <div className="problem-directory">
            {data.problems.map(problem => <Link className="lab-article" key={problem.id}
              href={`/competitions/${competitionSlug}/tracks/${trackSlug}/problems/${problem.slug}`}>
              <span className="lab-cover"><HomeCover src={problemCover(competitionSlug, problem)} /></span>
              <div className="problem-meta">
                <span>{problem.code}</span>
                <StatusPill tone={problem.status === "published" ? "live" : "warm"}>{problemStatus(problem.status)}</StatusPill>
              </div>
              <h3>{problem.title}<ArrowUpRight size={18} strokeWidth={1.5} /></h3>
              <p>{problem.summary}</p>
              {(problem.difficulty != null || problem.compute_note) && <div className="problem-facts">
                {[problem.difficulty != null && "难度 " + problem.difficulty + "/5", problem.compute_note].filter(Boolean).join(" · ")}
              </div>}
            </Link>)}
          </div>}
      </section>
    </>}
  </AppShell>;
}
