/** Keep each preview local to its card and preserve an explicit user pause. */
export function bindTrackVideoPlayback(video: HTMLVideoElement, onPendingChange: (pending: boolean) => void = () => {}) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  let pausedByUser = false;
  let manualPlayback = false;
  let disposed = false;
  let requested = false;
  let request = 0;
  const sync = () => {
    if (!disposed && visible && !document.hidden && !pausedByUser && (!reducedMotion.matches || manualPlayback)) {
      if (requested) return;
      requested = true;
      const current = ++request;
      onPendingChange(true);
      void video.play().then(() => {
        if (!requested) video.pause();
        if (current === request) onPendingChange(false);
      }, () => {
        if (current !== request) return;
        requested = false;
        onPendingChange(false);
      });
    } else {
      requested = false;
      ++request;
      video.pause();
      onPendingChange(false);
    }
  };
  const waiting = () => { if (requested) onPendingChange(true); };
  const playing = () => onPendingChange(false);
  video.addEventListener("waiting", waiting);
  video.addEventListener("playing", playing);
  const preferenceChanged = () => { manualPlayback = false; sync(); };
  const observer = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
    // A rapid scroll or resize can queue both exit and entry for the same video.
    const entry = entries[entries.length - 1];
    if (!entry || disposed) return;
    visible = entry.isIntersecting && entry.intersectionRatio >= .2;
    sync();
  }, { threshold: [0, .2] }) : null;
  if (observer) observer.observe(video);
  else { visible = true; sync(); }
  document.addEventListener("visibilitychange", sync);
  reducedMotion.addEventListener("change", preferenceChanged);
  return {
    toggle() {
      if (disposed) return;
      if (requested || !video.paused) pausedByUser = true;
      else { pausedByUser = false; manualPlayback = true; }
      sync();
    },
    dispose() {
      disposed = true;
      requested = false;
      ++request;
      observer?.disconnect();
      document.removeEventListener("visibilitychange", sync);
      reducedMotion.removeEventListener("change", preferenceChanged);
      video.removeEventListener("waiting", waiting);
      video.removeEventListener("playing", playing);
      video.pause();
    },
  };
}
