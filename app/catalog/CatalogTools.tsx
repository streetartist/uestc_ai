import { useRef } from "react";
import { ChevronDown, LayoutGrid, List, Search, X } from "lucide-react";

// Back returns to the same selection without adding one history entry per keystroke.
export function changeCatalog(changes: Record<string, string>) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  window.history.replaceState(window.history.state, "", url);
}

export function CatalogSearch({ label, placeholder, value, change }: {
  label: string; placeholder: string; value: string; change: (value: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return <div className="library-search" role="search">
    <Search size={18} aria-hidden="true" />
    <input ref={input} type="search" value={value} autoComplete="off" aria-label={label}
      placeholder={placeholder} onChange={event => change(event.target.value)} />
    {value && <button type="button" aria-label="清除搜索" onClick={() => { change(""); input.current?.focus(); }}>
      <X size={16} />
    </button>}
  </div>;
}

export function CatalogViews({ label, view, change }: {
  label: string; view: "grid" | "list"; change: (view: "grid" | "list") => void;
}) {
  return <div className="library-views" role="group" aria-label={label}>
    <button type="button" aria-pressed={view === "grid"} aria-label="图文视图" title="图文视图"
      onClick={() => change("grid")}><LayoutGrid size={17} /></button>
    <button type="button" aria-pressed={view === "list"} aria-label="列表视图" title="列表视图"
      onClick={() => change("list")}><List size={19} /></button>
  </div>;
}

export function CatalogSelect({ label, value, options, change }: {
  label: string; value: string; options: [string, string][]; change: (value: string) => void;
}) {
  return <label className="catalog-select">
    <select aria-label={label} value={value} onChange={event => change(event.target.value)}>
      {options.map(([key, name]) => <option value={key} key={key}>{name}</option>)}
    </select>
    <ChevronDown size={15} aria-hidden="true" />
  </label>;
}
