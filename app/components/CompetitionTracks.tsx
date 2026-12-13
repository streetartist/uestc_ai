"use client";

import { ArrowUpRight } from "lucide-react";
import { PrefetchLink as Link } from "@/app/components/PrefetchLink";
import { TrackVisual, trackVisualKey } from "@/app/components/ClubVisuals";
import { EmptyState, PageLoading } from "@/app/components/ui";
import type { Competition, Track } from "@/app/lib/domain";

const accents = ["coral", "ink", "sage", "sand"];
const trackHighlights: Record<string, { headline: string[]; project: string }> = {
  "deep-learning": { headline: ["从动作里，", "读懂日常。"], project: "CUHK-X" },
  "world-exploration": { headline: ["进入世界，", "学会探索。"], project: "MineDojo" },
  "embodied-agent": { headline: ["看得懂，", "也做得到。"], project: "LIBERO" },
};
function trackAccent(track: Track, index: number) {
  const value = track.config?.accent;
  return value && accents.includes(value) ? value : accents[index % accents.length];
}

export function CompetitionTracks({ competition, loading = false }: { competition?: Competition | null; loading?: boolean }) {
  const tracks = competition?.tracks ?? [];

  if (loading) return <PageLoading label="正在读取赛道" />;
  if (!competition || !tracks.length) return <EmptyState title="赛道正在整理" description="公开赛道会在这里显示。" />;

  return <div className="competition-track-gallery">
    <div className="track-grid" role="group" aria-label="赛事赛道">
      {tracks.map((track, index) => {
        const visual = trackVisualKey(`${track.name} ${track.slug}`);
        const highlight = visual ? trackHighlights[visual] : undefined;
        return <article data-reveal-item data-track={visual}
          className={`track-card track-card-showcase track-${trackAccent(track, index)}`} key={track.id}>
          <header className="track-card-copy">
            <small>{track.name}</small>
            <h3>{highlight ? highlight.headline.map(line => <span key={line}>{line}</span>) : track.name}</h3>
            <p>{track.description}</p>
          </header>
          <TrackVisual value={`${track.name} ${track.slug}`} motion />
          <footer><span>{highlight && <b>{highlight.project} · </b>}{track.problems?.length ?? 0} 道题目</span><span className="track-card-action-label">赛道详情</span><ArrowUpRight size={18} aria-hidden="true" /></footer>
          <Link className="track-card-destination" href={`/competitions/${competition.slug}/tracks/${track.slug}`}
            aria-label={`${track.name}，查看 ${track.problems?.length ?? 0} 道题目`} />
        </article>;
      })}
    </div>
  </div>;
}
