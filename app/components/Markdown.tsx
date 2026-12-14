import { isValidElement, useState } from "react";
import { MissingCover } from "@/app/home/HomeCover";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import { Check, Copy, ZoomIn, ZoomOut } from "lucide-react";
import { ReadingDialog } from "./ReadingDialog";
import { resolveMarkdownUrl } from "@/app/lib/api";
import { markdownRehypePlugins, markdownRemarkPlugins } from "@/app/lib/markdownMathPlugins";
import { rehypeHeadingIds, rehypeLeadFigure } from "@/app/lib/markdownHeadings";

function MarkdownImage({ src, alt, zoomable, ...props }: React.ComponentPropsWithoutRef<"img"> & { zoomable?: boolean }) {
  const url = typeof src === "string" ? resolveMarkdownUrl(src) : src;
  const [broken, setBroken] = useState<typeof url>();
  const [view, setView] = useState<"fit" | "zoom" | null>(null);
  if (!url || broken === url) return <span className="lab-cover markdown-missing" role="img"
    aria-label={alt ? `图片未找到，${alt}` : "图片未找到"}><MissingCover broken /></span>;
  const toggle = () => setView(view === "zoom" ? "fit" : "zoom");
  const action = zoomable ? {
    role: "button", tabIndex: 0, "aria-label": "放大图片 " + (alt ?? ""),
    onClick: (event: React.MouseEvent) => {
      if (!(event.target as Element).closest("a")) setView("fit");
    },
    onKeyDown: (event: React.KeyboardEvent) => {
      if ((event.key === "Enter" || event.key === " ") && !(event.target as Element).closest("a")) {
        event.preventDefault();
        setView("fit");
      }
    },
  } : {};
  return <>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img {...props} {...action} src={url} alt={alt ?? ""} loading={props.loading ?? "lazy"} onError={() => setBroken(url)} />
    {view && <ReadingDialog title={alt || "查看图片"} close={() => setView(null)} wide>
      <div className="reader-image-stage" data-zoomed={view === "zoom"}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={alt ?? ""} onClick={toggle} />
      </div>
      <footer><button type="button" onClick={toggle}>
        {view === "zoom" ? <><ZoomOut size={16} />适应窗口</> : <><ZoomIn size={16} />放大查看</>}
      </button></footer>
    </ReadingDialog>}
  </>;
}

function slugifyHeading(text: string) {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

function extractText(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (isValidElement<{ children?: React.ReactNode }>(node)) return extractText(node.props.children);
  return "";
}

function ReaderCode({ children }: { children?: React.ReactNode }) {
  const [result, setResult] = useState("");
  const language = isValidElement<{ className?: string }>(children)
    ? children.props.className?.match(/language-([\w+#.-]+)/)?.[1] : undefined;
  async function copy() {
    try {
      await navigator.clipboard.writeText(extractText(children).replace(/\n$/, ""));
      setResult("已复制");
    } catch { setResult("请手动复制"); }
  }
  return <div className="reader-code-block">
    <header><span>{language || "代码"}</span><button type="button" onClick={copy} aria-live="polite"
      onBlur={() => setResult("")}>{result === "已复制" ? <Check size={14} /> : <Copy size={14} />}{result || "复制代码"}</button></header>
    <pre>{children}</pre>
  </div>;
}

const ReaderLink: Components["a"] = ({ node, href, children, ...props }) => {
  const [note, setNote] = useState("");
  if (node?.properties.dataFootnoteRef == null || !href) {
    return <a href={resolveMarkdownUrl(href)} rel="noreferrer" {...props}>{children}</a>;
  }
  return <>
    <a {...props} href={href} aria-label={"查看注释 " + extractText(children)} onClick={event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const scope = event.currentTarget.closest(".markdown-body, .wmde-markdown");
      const target = scope?.querySelector("#" + CSS.escape(href.slice(1)));
      const text = target?.textContent?.replace(/↩\uFE0E?\d*/g, "").trim();
      if (text) { event.preventDefault(); setNote(text); }
    }}>{children}</a>
    {note && <ReadingDialog title={"注释 " + extractText(children)} close={() => setNote("")}>
      <p className="reading-footnote-copy">{note}</p>
      <footer><a href={href} onClick={() => setNote("")}>前往文末注释</a></footer>
    </ReadingDialog>}
  </>;
};

function createHeading(Tag: "h1" | "h2" | "h3" | "h4" | "h5" | "h6"): Components["h1"] {
  return function Heading({ children, id, node, ...props }) {
    const resolvedId = (id ?? (typeof node?.properties.id === "string" ? node.properties.id : slugifyHeading(extractText(children)))) || undefined;
    return (
      <Tag id={resolvedId} {...props}>
        {children}
      </Tag>
    );
  };
}

export const markdownComponents: Components = {
  a: ({ href, children, ...props }) => <a href={resolveMarkdownUrl(href)} rel="noreferrer" {...props}>{children}</a>,
  img: MarkdownImage,
  table: ({ children }) => <div className="markdown-table-scroll"><table>{children}</table></div>,
  h1: createHeading("h1"),
  h2: createHeading("h2"),
  h3: createHeading("h3"),
  h4: createHeading("h4"),
  h5: createHeading("h5"),
  h6: createHeading("h6"),
};

export const readerComponents: Components = {
  ...markdownComponents,
  a: ReaderLink,
  p: ({ node, children }) => {
    const only = node?.children.length === 1 ? node.children[0] : null;
    if (only?.type !== "element" || only.tagName !== "img") return <p>{children}</p>;
    const caption = String(only.properties.title || only.properties.alt || "").trim();
    return <figure className="reading-figure">
      {children}
      {caption && !/^(?:image|图片|截图|图像)\s*\d*$|\.(?:png|jpe?g|gif|webp)$/i.test(caption) &&
        <figcaption>{caption}</figcaption>}
    </figure>;
  },
  img: ({ src, alt, title, loading }) => <MarkdownImage src={src} alt={alt} title={title} loading={loading} zoomable />,
  pre: ReaderCode,
};

export function Markdown({ children, className = "markdown-body", reading = false, leadImage }: {
  children: string; className?: string; reading?: boolean; leadImage?: string;
}) {
  return (
    <article className={className}>
      <ReactMarkdown components={reading ? readerComponents : markdownComponents}
        remarkPlugins={markdownRemarkPlugins} rehypePlugins={[...markdownRehypePlugins, rehypeHeadingIds, [rehypeLeadFigure, leadImage]]}>
        {children}
      </ReactMarkdown>
    </article>
  );
}
