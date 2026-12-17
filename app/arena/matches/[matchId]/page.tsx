"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useArenaLoad } from "@/app/arena/useArenaLoad";
import { useParams } from "next/navigation";
import { Gamepad2, Trophy } from "lucide-react";
import { AppShell } from "@/app/components/AppShell";
import { PageError, PageLoading, StatusPill } from "@/app/components/ui";
import { api, formatApiError } from "@/app/lib/api";
import {
  type ArenaMatchSummary,
  type ArenaReplay,
  GAME_LABELS,
  MODE_LABELS,
  formatDateShort,
} from "@/app/arena/types";
import { ArenaReplayPlayer } from "@/app/arena/components/ArenaVisualizers";

type MatchResp = {
  match: ArenaMatchSummary;
  replay: ArenaReplay;
};

export default function ArenaMatchReplayPage() {
  const params = useParams<{ matchId: string }>();
  const matchId = params?.matchId ?? "";
  const [data, setData] = useState<MatchResp | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<MatchResp>(`/arena/matches/${matchId}`, { signal });
      setData(res);
    } catch (err) {
      if (signal?.aborted) return;
      setError(formatApiError(err));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [matchId]);
  useArenaLoad(load, Boolean(matchId));

  const gameSlug = data?.replay.game_slug ?? "";

  return (
    <AppShell
      title={data ? `${GAME_LABELS[gameSlug] ?? gameSlug} · 对局回放` : "对局回放"}
      back={{ href: "/arena", label: "AI 竞技场" }}
      variant="detail"
      actions={<>
          {gameSlug && <Link href={"/arena/" + gameSlug} className="text-button">
            <Trophy size={15} />查看天梯
          </Link>}
          {gameSlug &&
            <Link className="primary-button" href={"/arena/" + gameSlug + "?tab=play"}>
              <Gamepad2 size={15} />{gameSlug === "soccer" ? "观看表演赛" : "我也来一局"}
            </Link>}
      </>}
    >
      <div className="arena-page">
        {loading ? (
          <PageLoading label="正在解压对局帧录像" />
        ) : error || !data ? (
          <PageError message={error ?? "未找到对局回放"} retry={() => void load()} />
        ) : (
          <>
            <div className="arena-replay-meta">
              <StatusPill tone={data.match.rated ? "live" : "warm"}>{data.match.rated ? "排位赛" : "非排位赛"}</StatusPill>
              <span>{MODE_LABELS[data.match.mode] ?? data.match.mode}</span>
              <span>共 {data.match.total_steps} 步</span>
              {data.match.duration_ms ? <span>耗时 {(data.match.duration_ms / 1000).toFixed(2)} s</span> : null}
              <time dateTime={data.match.created_at}>{formatDateShort(data.match.created_at)}</time>
            </div>
            <ArenaReplayPlayer replay={data.replay} />
          </>
        )}
      </div>
    </AppShell>
  );
}
