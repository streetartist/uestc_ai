"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown, Link2, Moon, Sun } from "lucide-react";
import { StatusMascot } from "@/app/components/StatusMascot";
import { PaperCover } from "@/app/home/PaperCover";
import { releases, type Artwork, type Change, type ReleaseDay } from "./updates";
import "./release.css";

const months = [...new Set(releases.map(day => day.date.slice(0, 7)))];

function Preview({ art }: { art: Artwork }) {
  switch (art) {
    case "friends":
      return <span className="release-friends">
        <StatusMascot mood="hug" still /><Link2 /><StatusMascot mood="love" still />
      </span>;
    case "theme":
      return <span className="release-theme"><Sun /><Moon /></span>;
    case "stickers":
      return <span className="release-stickers">
        {(["morning", "idea", "go", "roger", "tea", "yay"] as const).map(mood =>
          <StatusMascot key={mood} mood={mood} still />)}
      </span>;
    case "event":
      return <PaperCover poster="festival" />;
    case "covers":
      return <span className="release-covers">
        <span><StatusMascot mood="empty" /><span>图片未上传</span></span>
        <span><StatusMascot mood="fixing" /><span>图片未找到</span></span>
      </span>;
    case "brand":
      return <span className="release-brand">UESTC AI</span>;
  }
}

function Entry({ change, selected, select }: {
  change: Change;
  selected: boolean;
  select: () => void;
}) {
  const { kind, topic, title, description, href, art, details } = change;
  const text = <div className="release-text">
    <span className="release-label" data-major={kind === "大更新"}>{kind}<span>{topic}</span></span>
    <h3>{title}</h3>
    <p>{description}</p>
    {href && <ArrowUpRight size={19} aria-hidden="true" />}
  </div>;

  return <article>
    {href ? <Link href={href} className="release-entry" data-preview={selected}
      onMouseEnter={select} onFocus={select}>
      {art && <span className="release-art" aria-hidden="true"><Preview art={art} /></span>}
      {text}
    </Link> : text}
    {details && <details className="release-details">
      <summary>查看当时的更新说明<span className="sr-only"> · {title}</span><ChevronDown size={16} aria-hidden="true" /></summary>
      <dl>{details.map(([label, body]) =>
        <div key={label}><dt>{label}</dt><dd>{body}</dd></div>)}</dl>
    </details>}
  </article>;
}

function Day({ day }: { day: ReleaseDay }) {
  const [selected, setSelected] = useState(day.changes[0].art);
  const [expanded, setExpanded] = useState(false);
  const [year, month, date] = day.date.split("-");
  const id = "release-" + day.date;
  return <section className="release-day" aria-labelledby={id}>
    <div className="release-date">
      <h2 id={id}><time dateTime={day.date}><span className="release-year">{year} 年 </span>{Number(month)} 月 {Number(date)} 日</time></h2>
      <button className="release-toggle" type="button" aria-expanded={expanded}
        aria-controls={id + "-changes"} aria-labelledby={id + " " + id + "-headline"}
        onClick={() => setExpanded(open => !open)}>
        <span id={id + "-headline"}>{day.headline}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>
    </div>
    <div className="release-content" id={id + "-changes"}>
      {day.changes.map(change => <Entry key={change.title} change={change}
        selected={!!change.art && selected === change.art}
        select={() => { if (change.art) setSelected(change.art); }} />)}
      {day.tweaks && <div className="release-tweaks">
        <h3 className="release-label">小更新</h3>
        <ul>{day.tweaks.map(item => <li key={item}>{item}</li>)}</ul>
      </div>}
    </div>
  </section>;
}

function MonthLinks() {
  const navigation = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState(months[0]);

  useEffect(() => {
    const archive = navigation.current?.parentElement;
    if (!archive || !("IntersectionObserver" in window)) return;

    // Track the first month still visible below the header and the mobile month bar.
    const groups = Array.from(archive.querySelectorAll(".release-month"));
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      const index = groups.findIndex(group => visible.has(group));
      if (index >= 0) setCurrent(months[index]);
    }, { rootMargin: "-132px 0px 0px" });
    groups.forEach(group => observer.observe(group));
    return () => observer.disconnect();
  }, []);

  return <nav ref={navigation} className="release-months" aria-label="按月份浏览更新">
    {months.map(month => <a key={month} href={"#month-" + month}
      aria-current={current === month ? "location" : undefined}>
      <span className="release-year">{month.slice(0, 4)} 年 </span>{Number(month.slice(5))} 月
    </a>)}
  </nav>;
}

export function Release() {
  return <div className="about-release">
    <MonthLinks />
    {months.map(month => <div key={month} id={"month-" + month} className="release-month">
      {releases.filter(day => day.date.startsWith(month)).map(day => <Day key={day.date} day={day} />)}
    </div>)}
  </div>;
}
