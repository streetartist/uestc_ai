/** Keep sticky content below the active navigation, including wrapped headers. */
export function bindHeaderOffset(shell: HTMLElement) {
  const desktop = shell.querySelector<HTMLElement>(".app-sidebar");
  const mobile = shell.querySelector<HTMLElement>(".app-topbar");
  const property = "--sticky-header-height";
  const previous = shell.style.getPropertyValue(property);
  let frame = 0;
  let disposed = false;
  const update = () => {
    frame = 0;
    if (disposed) return;
    const header = window.innerWidth > 820 ? desktop : mobile;
    const height = Math.ceil(header?.getBoundingClientRect().height ?? 0);
    const value = `${height}px`;
    if (shell.style.getPropertyValue(property) !== value) shell.style.setProperty(property, value);
  };
  const schedule = () => {
    if (!frame && !disposed) frame = window.requestAnimationFrame(update);
  };
  const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(schedule);
  if (desktop) observer?.observe(desktop);
  if (mobile) observer?.observe(mobile);
  window.addEventListener("resize", schedule);
  update();
  return () => {
    disposed = true;
    window.cancelAnimationFrame(frame);
    window.removeEventListener("resize", schedule);
    observer?.disconnect();
    if (previous) shell.style.setProperty(property, previous);
    else shell.style.removeProperty(property);
  };
}
