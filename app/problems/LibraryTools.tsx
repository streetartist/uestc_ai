import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { CatalogViews } from "@/app/catalog/CatalogTools";
import { problemStatus, type LibrarySettings, type ProblemListing } from "@/app/lib/catalog";
import type { Competition } from "@/app/lib/domain";

const orders = [
  ["code", "按题号排序"],
  ["easiest", "难度从低到高"],
  ["hardest", "难度从高到低"],
] as const;

type ToolProps = {
  items: ProblemListing[];
  events: Competition[];
  filters: LibrarySettings;
  update: (changes: Partial<LibrarySettings>) => void;
};

function toggle<T>(values: T[], choice: T) {
  return values.includes(choice) ? values.filter(value => value !== choice) : [...values, choice];
}

export function LibraryTools({ items, events, filters, update }: ToolProps) {
  const [panel, setPanel] = useState<"filters" | "sort" | null>(null);
  const tools = useRef<HTMLDivElement>(null);
  const { competition, track, statuses, difficulties, order, view } = filters;
  const filterCount = statuses.length + difficulties.length + Number(Boolean(competition));
  const { tracks, states, levels } = useMemo(() => {
    const scoped = items.filter(item => !competition || item.competition_slug === competition);
    scoped.sort((a, b) => a.track.position - b.track.position);
    return {
      tracks: [...new Set(scoped.map(item => item.track.name))],
      states: [...new Set(scoped.map(item => item.status))],
      levels: [...new Set(scoped.flatMap(item => item.difficulty == null ? [] : [item.difficulty]))].sort((a, b) => a - b),
    };
  }, [items, competition]);

  function closePanel() {
    tools.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus({ preventScroll: true });
    setPanel(null);
  }

  useEffect(() => {
    if (!panel) return;
    const dismiss = (event: Event) => {
      if (event.target instanceof Node && !tools.current?.contains(event.target)) setPanel(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePanel();
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [panel]);

  return <div className="library-tools">
    <div role="group" className="library-tracks" aria-label="按赛道浏览">
      {["", ...tracks].map(name => (
        <button type="button" key={name} aria-pressed={track === name} onClick={event => {
          event.currentTarget.scrollIntoView({ inline: "nearest", block: "nearest" });
          update({ track: name });
        }}>
          {name || "全部"}
        </button>
      ))}
    </div>
    <div className="library-options" ref={tools}>
      <button type="button" className="library-control" aria-expanded={panel === "filters"}
        onClick={() => setPanel(panel === "filters" ? null : "filters")}>
        筛选{filterCount > 0 && ` (${filterCount})`}{panel === "filters" ? <X size={15} /> : <SlidersHorizontal size={15} />}
      </button>
      {panel === "filters" && <div className="library-popover">
        {events.length > 1 && <label className="library-events">比赛
          <select value={competition} onChange={event => update({ competition: event.target.value, track: "", statuses: [], difficulties: [] })}>
            <option value="">全部比赛</option>
            {events.map(event => <option key={event.id} value={event.slug}>{event.name}</option>)}
          </select>
        </label>}
        {states.length > 0 && <fieldset>
          <legend>题目状态</legend>
          {states.map(status => <label key={status} className="library-check">
            <input type="checkbox" checked={statuses.includes(status)} onChange={() => update({ statuses: toggle(statuses, status) })} />
            {problemStatus(status)}
          </label>)}
          <p>候选赛题用于社内调研。<br />正式赛题按赛程开放提交。</p>
        </fieldset>}
        {levels.length > 0 && <fieldset>
          <legend>难度</legend>
          {levels.map(level => <label key={level} className="library-check">
            <input type="checkbox" checked={difficulties.includes(level)} onChange={() => update({ difficulties: toggle(difficulties, level) })} />
            {level} / 5
          </label>)}
        </fieldset>}
        <div className="library-reset">
          <button type="button" onClick={() => update({ competition: "", statuses: [], difficulties: [] })}>清除筛选</button>
          <button type="button" onClick={closePanel}>完成</button>
        </div>
      </div>}
      {levels.length > 0 && <button type="button" className="library-control" aria-expanded={panel === "sort"}
        onClick={() => setPanel(panel === "sort" ? null : "sort")}>
        排序<ChevronDown size={15} />
      </button>}
      {levels.length > 0 && panel === "sort" && <div className="library-popover library-sort" role="group" aria-label="题目排序">
        {orders.map(([value, name]) => <button type="button" key={value} aria-pressed={order === value}
          onClick={() => { update({ order: value }); closePanel(); }}>
          {name}{order === value && <Check size={15} />}
        </button>)}
      </div>}
      <CatalogViews label="题库视图" view={view} change={view => { update({ view }); setPanel(null); }} />
    </div>
  </div>;
}
