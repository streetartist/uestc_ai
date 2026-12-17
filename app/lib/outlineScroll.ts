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

// Only replace a chapter number when it matches the original heading.
// Keep the source label (and the document anchor) intact for navigation.
export function outlineLabel(text: string, chapter: number) {
  const chinese = "一二三四五六七八九十"[chapter - 1];
  const prefix = [chapter + ". ", chapter + "、", ...(chinese ? [chinese + "、"] : [])]
    .find(marker => text.startsWith(marker));
  const title = (prefix ? text.slice(prefix.length).trim() : text) || text;
  const parts = title.match(/^(.{1,28}?)(?:：|\s+[|｜]\s+)\s*(\S.*)$/u);
  return {
    number: String(chapter).padStart(2, "0"),
    title: parts?.[1].trim() || title,
    detail: parts?.[2],
  };
}

// Keep leading ungrouped h3s, and highlight the parent while its subsections are hidden.
export function chapterView<T extends { id: string; level: 2 | 3 }>(items: T[], activeId: string) {
  let parent: T | undefined;
  let current = activeId;
  const chapters = items.filter(item => {
    if (item.level === 2) parent = item;
    if (!parent || item.level === 2) return true;
    if (item.id === activeId) current = parent.id;
    return false;
  });
  return { chapters, current };
}
