"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight, Download, Pause, Play } from "lucide-react";
import { StatusMascot } from "@/app/components/StatusMascot";
import { clubStickers, clubStickerNames, mascotMoods, moodNames } from "@/app/lib/mascot";
import { changeCatalog } from "@/app/catalog/CatalogTools";

const choices = [
  ...moodNames.map(mood => ({ id: mood, name: mascotMoods[mood], pose: { mood } })),
  ...clubStickerNames.map(extra => ({ id: extra, name: clubStickers[extra].name, pose: { extra } })),
];

export function MascotCollection() {
  const params = useSearchParams();
  const extra = clubStickerNames.find(key => key === params.get("extra"));
  const selected = extra ?? moodNames.find(key => key === params.get("mood")) ?? "idea";
  const index = choices.findIndex(item => item.id === selected);
  const current = choices[index];
  const [paused, setPaused] = useState(false);

  function select({ pose }: typeof choices[number]) {
    changeCatalog("extra" in pose ? { extra: pose.extra, mood: "" } : { mood: pose.mood, extra: "" });
  }
  function step(delta: number) {
    select(choices[(index + delta + choices.length) % choices.length]);
  }

  return (
    <section className="emote-collection" aria-label="表情浏览">
      <div className="emote-focus">
        <div className="emote-current">
          <button type="button" onClick={() => step(-1)} aria-label="上一个表情"><ChevronLeft size={22} /></button>
          <StatusMascot {...current.pose} key={selected} still={paused} />
          <button type="button" onClick={() => step(1)} aria-label="下一个表情"><ChevronRight size={22} /></button>
        </div>
        <h2 aria-live="polite">{current.name}</h2>
        <div className="emote-controls">
          <span>{String(index + 1).padStart(2, "0")} / {choices.length}</span>
          <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? "播放动图" : "暂停动图"}>
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
          {extra ? <a href={`/mascot/extras/${extra}.webp`} download={`AI娘-${current.name}.webp`}>
            下载动图<Download size={14} />
          </a> : (selected === "idea" || selected === "waiting") &&
            <Link href={selected === "idea" ? "/works" : "/leaderboard"}>
              {selected === "idea" ? "作品" : "榜单"}页<ArrowUpRight size={14} />
            </Link>}
        </div>
      </div>
      <div role="group" className="emote-choices" aria-label="选择表情">
        {choices.map(item => <button type="button" aria-pressed={selected === item.id}
          key={item.id} onClick={() => select(item)}>
          <StatusMascot {...item.pose} still size="compact" />
          <span>{item.name}</span>
        </button>)}
      </div>
    </section>
  );
}
