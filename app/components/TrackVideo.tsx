"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Pause, Play } from "lucide-react";
import { bindTrackVideoPlayback } from "@/app/lib/trackVideoPlayback";

export function TrackVideo({ src, poster, alt, label, className, source }: {
  src: string;
  poster: string;
  alt: string;
  label: string;
  className: string;
  source?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const toggle = useRef<(() => void) | null>(null);
  const [playing, setPlaying] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video || failed) return;
    const playback = bindTrackVideoPlayback(video, setPending);
    toggle.current = playback.toggle;
    return () => {
      toggle.current = null;
      playback.dispose();
    };
  }, [src, failed]);

  return <>
    <figure className={className}>
      {failed
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={poster} alt={alt} loading="lazy" />
        : <video ref={ref} src={src} poster={poster} muted loop playsInline preload="none" aria-label={alt}
          onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setFailed(true)} />}
      {source && <figcaption><a href={source} target="_blank" rel="noreferrer">{label} 项目原页 ↗</a></figcaption>}
    </figure>
    {!failed && <button type="button" className="track-video-toggle" data-pending={pending || undefined}
      aria-label={`${playing || pending ? "暂停" : "播放"}${label}演示视频${pending ? "（正在缓冲）" : ""}`}
      onClick={() => toggle.current?.()}>{pending ? <LoaderCircle className="track-video-spinner" size={16} aria-hidden="true" />
        : playing ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}</button>}
  </>;
}
