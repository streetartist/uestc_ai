import type { Root, RootContent } from "hast";

type Node = Root | RootContent;

function textContent(node: Node): string {
  if (node.type === "text") return node.value;
  if (node.type === "element" && node.tagName === "img") return String(node.properties.alt ?? "");
  if (node.type === "element" && node.tagName === "br") return " ";
  return "children" in node ? node.children.map(textContent).join("") : "";
}

const callouts = new Map([
  ["NOTE", "说明"], ["TIP", "提示"], ["IMPORTANT", "重点"],
  ["WARNING", "注意"], ["CAUTION", "警告"],
]);

// Only decorate already-sanitized Markdown. Keep the sanitizer's ID prefix
// and point generated footnote links at the resulting document IDs.
export function rehypeReadingFormats() {
  return (tree: Root) => {
    function visit(node: Node) {
      if (node.type === "element") {
        const props = node.properties;
        if (node.tagName === "a" && (props.dataFootnoteRef != null || props.dataFootnoteBackref != null)
          && typeof props.href === "string" && props.href.startsWith("#")) {
          props.href = "#user-content-" + props.href.slice(1);
          if (props.dataFootnoteBackref != null) props.ariaLabel = "返回引用处";
        }
        if (node.tagName === "h2" && props.id === "user-content-footnote-label") {
          props.className = ["reading-footnotes-title"];
          node.children = [{ type: "text", value: "注释" }];
        }
        if (node.tagName === "blockquote") {
          const paragraph = node.children.find(child => child.type === "element" && child.tagName === "p");
          const first = paragraph?.type === "element" ? paragraph.children[0] : undefined;
          if (first?.type === "text") {
            const marker = first.value.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:\s+|$)/i);
            if (marker) {
              const kind = marker[1].toUpperCase();
              first.value = first.value.slice(marker[0].length);
              props.dataCallout = kind.toLowerCase();
              node.children.unshift({ type: "element", tagName: "strong", properties: {},
                children: [{ type: "text", value: callouts.get(kind)! }] });
            }
          }
        }
      }
      if ("children" in node) node.children.forEach(visit);
    }
    visit(tree);
  };
}

// Runs after sanitization. Only plain heading text becomes an ID; no raw HTML or
// user-provided attributes are reintroduced. Each document owns its ID sequence.
export function rehypeHeadingIds() {
  return (tree: Root) => {
    const used = new Set<string>();
    function visit(node: Node) {
      if (node.type === "element" && /^h[1-6]$/.test(node.tagName) && !node.properties.id) {
        const base = textContent(node).trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "section";
        let id = base;
        let suffix = 2;
        while (used.has(id)) id = `${base}-${suffix++}`;
        used.add(id);
        node.properties.id = id;
      }
      if ("children" in node) node.children.forEach(visit);
    }
    visit(tree);
  };
}

// Series essays can promote the opening illustration to the masthead. Move
// the sanitized node, keeping its caption and zoom target, never a second URL.
export function rehypeLeadFigure(src?: string, prioritizeOpening = false) {
  return (tree: Root) => {
    if (!src) {
      // An ordinary essay may start with a figure too. Do not move it or
      // compete with a separate cover, and leave later images lazy.
      if (!prioritizeOpening) return;
      const first = tree.children.find(node => node.type === "element");
      if (first?.tagName === "p" && first.children.length === 1) {
        const image = first.children[0];
        if (image.type === "element" && image.tagName === "img") image.properties.loading = "eager";
      }
      return;
    }
    let sections = 0;
    for (const [index, node] of tree.children.entries()) {
      if (node.type !== "element") continue;
      if (/^h[12]$/.test(node.tagName) && ++sections > 1) break;
      if (node.tagName !== "p" || node.children.length !== 1) continue;
      const image = node.children[0];
      if (image.type !== "element" || image.tagName !== "img") continue;
      if (image.properties.src !== src) break;
      image.properties.loading = "eager";
      tree.children.splice(index, 1);
      tree.children.unshift(node);
      break;
    }
  };
}
