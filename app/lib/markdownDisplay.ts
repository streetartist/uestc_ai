export function stripRepeatedLead(markdown: string, title: string, summary?: string): string {
  const leadingHeading = markdown.match(/^\s*#\s+([^\r\n]+)(?:\r?\n|$)/);
  const heading = leadingHeading?.[1].replace(/\s+#+\s*$/, "").trim();
  const withoutHeading = leadingHeading && heading === title.trim()
    ? markdown.slice(leadingHeading[0].length).trimStart()
    : markdown;
  if (!summary) return withoutHeading;

  const firstLine = withoutHeading.match(/^([^\r\n]+)(?:\r?\n|$)/);
  return firstLine?.[1].trim() === summary.trim()
    ? withoutHeading.slice(firstLine[0].length).trimStart()
    : withoutHeading;
}

// The editorial series uses "系列 第N期 | 主题：副题". Leave ordinary titles
// (including project names, code and URLs with punctuation) intact.
export function articleHeading(title: string, excerpt?: string | null) {
  const series = title.match(/^(.{1,32}第\s*\d+\s*期)\s*[|｜]\s*(.+)$/u);
  const headline = series?.[2] ?? title;
  const colon = series ? headline.indexOf("：") : -1;
  const split = colon > 0 && colon < headline.length - 1;
  return {
    series: series?.[1],
    headline: split ? headline.slice(0, colon) : headline,
    subtitle: split ? headline.slice(colon + 1).trim() : excerpt?.trim(),
  };
}
