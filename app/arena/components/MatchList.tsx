import Link from "next/link";
import { Play } from "lucide-react";
import { GAME_LABELS, MODE_LABELS, TAG_LABELS, formatDateShort, formatDelta, type ArenaMatchSummary } from "../types";

function Side({ name, tag, delta }: { name: string; tag: string; delta: string | null }) {
  return <div className="arena-match-side">
    <strong>{name}</strong>
    <small>{TAG_LABELS[tag] ?? tag}
      {delta && delta !== "±0" && <span className={delta.startsWith("+") ? "arena-delta-pos" : "arena-delta-neg"}> {delta}</span>}
    </small>
  </div>;
}

export function MatchList({ matches }: { matches: ArenaMatchSummary[] }) {
  if (!matches.length) return <p className="arena-empty" role="status">还没有可观看的对局。</p>;
  return <div className="arena-matches">
    {matches.map(m => <Link key={m.id} href={"/arena/matches/" + m.id} className="arena-match-card">
      <div className="arena-match-top">
        <strong>{GAME_LABELS[m.game_slug] ?? m.game_slug}</strong>
        <small>{MODE_LABELS[m.mode] ?? m.mode} · {formatDateShort(m.created_at)}</small>
      </div>
      <div className="arena-match-vs">
        <Side name={m.p1_name} tag={m.p1_tag} delta={formatDelta(m.p1_rating_before, m.p1_rating_after)} />
        <span className="arena-match-score">{m.p1_score} : {m.p2_score}</span>
        <Side name={m.p2_name} tag={m.p2_tag} delta={formatDelta(m.p2_rating_before, m.p2_rating_after)} />
      </div>
      <small className="arena-match-reason">{m.termination_reason} <span>· {m.total_steps} 步</span></small>
      <span className="arena-play-link"><Play size={14} fill="currentColor" /><span className="visually-hidden">观看回放</span></span>
    </Link>)}
  </div>;
}
