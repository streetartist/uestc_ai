import type { CSSProperties } from "react";
import { AudioLines, FoldHorizontal, Map as MapIcon, Signpost } from "lucide-react";
import { StatusMascot } from "@/app/components/StatusMascot";
import type { PaperPoster } from "@/app/lib/catalog";
import "./posters.css";

const trackIcons = { fold: FoldHorizontal, sound: AudioLines, neon: Signpost, map: MapIcon };

function SoundBars() {
  return <span className="poster-bars">
    {Array.from({ length: 48 }, (_, i) => {
      const height = 4 + Math.abs(Math.sin(i * .54) * Math.cos(i * .12)) * 74;
      return <i key={i} style={{ height: Math.round(height) + "%" }} />;
    })}
  </span>;
}

function Print(props: PaperPoster) {
  switch (props.poster) {
    case "notice":
      return Array.from({ length: 28 }, (_, i) => <i key={i} style={{ "--n": i } as CSSProperties} />);
    case "postcard":
      return <span className="postcard"><StatusMascot mood="love" still /></span>;
    case "walk":
      return <SoundBars />;
    case "festival":
      return <><b>PAPER<br />CITY</b><StatusMascot mood="go" still /></>;
    case "challenge": {
      const Icon = trackIcons[props.series];
      return <>
        {props.series === "sound" && <SoundBars />}
        <small>{props.code}</small>
        <Icon strokeWidth={1.6} />
        <StatusMascot mood={props.mood} still />
      </>;
    }
  }
}

// Titles and metadata remain live text in the surrounding link.
export function PaperCover(props: PaperPoster) {
  return <span className={`lab-cover-image paper-poster poster-${props.poster}`} aria-hidden="true"
    data-series={props.poster === "challenge" ? props.series : undefined}>
    <Print {...props} />
  </span>;
}
