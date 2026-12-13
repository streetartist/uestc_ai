/** Keep the current section in view without scrolling the article or page. */
export function keepOutlineEntryVisible(container: HTMLElement, entry: HTMLElement) {
  if (!container.clientHeight) return;
  const bounds = container.getBoundingClientRect();
  const item = entry.getBoundingClientRect();
  const padding = 12;
  const top = bounds.top + container.clientTop + padding;
  const bottom = bounds.top + container.clientTop + container.clientHeight - padding;
  const delta = item.top < top ? item.top - top : item.bottom > bottom ? item.bottom - bottom : 0;
  if (delta) container.scrollTop = Math.max(0, Math.min(container.scrollHeight - container.clientHeight, container.scrollTop + delta));
}
