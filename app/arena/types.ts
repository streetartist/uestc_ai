export type ArenaSeason = {
  id: string;
  slug: string;
  name: string;
  description: string;
  status: string;
  weekly_event_note: string;
  next_live_window_at: string | null;
  starts_at: string;
  ends_at: string | null;
};

export type ArenaAgent = {
  id: string;
  user_id: string | null;
  owner_name?: string | null;
  game_slug: string;
  name: string;
  version: string;
  strategy_tag: string;
  description: string;
  is_official: boolean;
  bot_level: number | null;
  bot_key: string | null;
  mode: string;
  webhook_url?: string;
  webhook_secret?: string;
  auto_ladder: boolean;
  webhook_status: string;
  webhook_last_latency_ms?: number | null;
  daemon_online?: boolean;
  rating: number;
  rd: number;
  best_rating: number;
  games_played: number;
  wins: number;
  losses: number;
  draws: number;
  current_streak: number;
  avg_step_ms: number;
};

export type ArenaGame = {
  slug: string;
  name: string;
  subtitle: string;
  category: string;
  step_timeout_ms: number;
  max_steps: number;
  players_count: number;
  rules_summary: string;
  description_md: string;
  status: string;
  agents_count?: number;
  matches_count?: number;
  top_agent?: ArenaAgent | null;
  sample_match_id?: string | null;
  obs_schema_example?: Record<string, unknown>;
  action_schema_example?: Record<string, unknown>;
};

export type ArenaMatchSummary = {
  id: string;
  game_slug: string;
  mode: string;
  rated: boolean;
  p1_agent_id?: string | null;
  p2_agent_id?: string | null;
  p1_name: string;
  p2_name: string;
  p1_tag: string;
  p2_tag: string;
  p1_rating_before: number | null;
  p2_rating_before: number | null;
  p1_rating_after: number | null;
  p2_rating_after: number | null;
  winner: number;
  p1_score: number;
  p2_score: number;
  total_steps: number;
  duration_ms?: number;
  termination_reason: string;
  highlight_score?: number;
  created_at: string;
};

export type ArenaReplay = {
  match_id: string;
  game_slug: string;
  mode: string;
  rated: boolean;
  p1: {
    agent_id?: string | null;
    name: string;
    tag: string;
    rating_before: number;
    rating_after: number;
  };
  p2: {
    agent_id?: string | null;
    name: string;
    tag: string;
    rating_before: number;
    rating_after: number;
  };
  winner: number;
  p1_score: number;
  p2_score: number;
  total_steps: number;
  termination_reason: string;
  frames: Record<string, unknown>[];
};

export type ArenaToken = {
  id: string;
  name: string;
  token_prefix: string;
  token?: string;
  last_used_at: string | null;
  created_at: string;
};

export type ArenaProposal = {
  id: string;
  user_id: string;
  author_name?: string;
  title: string;
  slug: string;
  category: string;
  summary: string;
  protocol_spec: string;
  repo_url: string;
  status: string;
  reviewer_note: string;
  created_at: string;
};

export const TAG_LABELS: Record<string, string> = {
  rule: "规则启发",
  search: "博弈搜索",
  rl: "强化学习",
  llm: "LLM Agent",
  hybrid: "混合策略",
  human: "人类玩家",
};

export const CATEGORY_LABELS: Record<string, string> = {
  turn_based: "回合制棋类",
  lockstep_realtime: "离散步进物理竞技",
  simultaneous: "同时决策网格博弈",
};

export const MODE_LABELS: Record<string, string> = {
  pve: "PvE 闯关",
  pvp_live: "实时 PvP",
  pvp_webhook: "Webhook 对战",
  pvp_daemon: "在线接战",
  auto_ladder: "24h 自动天梯",
  exhibition: "官方表演赛",
  human_vs_ai: "人机实战",
};

export const GAME_LABELS: Record<string, string> = {
  gomoku: "五子棋大师赛",
  soccer: "2D 机器人足球 2v2",
  snake: "双蛇领地争霸 1v1",
};

export function formatDelta(before: number | null, after: number | null): string | null {
  if (before === null || after === null) return null;
  const d = Math.round(after - before);
  if (d === 0) return "±0";
  return d > 0 ? `+${d}` : `${d}`;
}

export function formatDateShort(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
