import { isValidElement, useState } from "react";
import { preload } from "react-dom";
import { MissingCover } from "@/app/home/HomeCover";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import { Check, Copy, ZoomIn, ZoomOut } from "lucide-react";
import { ReadingDialog } from "./ReadingDialog";
import { articleImageSources, isUploadedImage } from "@/app/lib/catalog";
import { resolveMarkdownUrl } from "@/app/lib/api";
import { markdownRehypePlugins, markdownRemarkPlugins } from "@/app/lib/markdownMathPlugins";
import { rehypeHeadingIds, rehypeLeadFigure } from "@/app/lib/markdownHeadings";

function ImageDialog({ src, alt, preview, close }: {
  src: string; alt: string; preview?: HTMLImageElement; close: () => void;
}) {
  const [zoom, setZoom] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const toggle = () => setZoom(!zoom);
  // Private images are no-store. Paint the already decoded preview in the
  // dialog while the original arrives, without requesting that preview again.
  const paint = (canvas: HTMLCanvasElement | null) => {
    if (!canvas || !preview?.naturalWidth) return;
    const scale = Math.min(1, 1920 / Math.max(preview.naturalWidth, preview.naturalHeight));
    canvas.width = Math.max(1, Math.round(preview.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(preview.naturalHeight * scale));
    canvas.getContext("2d")?.drawImage(preview, 0, 0, canvas.width, canvas.height);
  };
  return <ReadingDialog title={alt || "查看图片"} close={close} wide>
    <div className="reader-image-stage" data-zoomed={zoom}>
      {preview && state !== "ready" && <canvas ref={paint} onClick={toggle} role="img" aria-label={alt || "预览图"} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} onClick={toggle} hidden={state !== "ready"} fetchPriority="high"
        onLoad={() => setState("ready")} onError={() => setState("failed")} />
    </div>
    <footer>
      {state === "loading" && <span role="status">正在加载原图…</span>}
      {state === "failed" && <a href={src} target="_blank" rel="noreferrer">原图加载失败，重新打开</a>}
      <button type="button" onClick={toggle}>
        {zoom ? <><ZoomOut size={16} />适应窗口</> : <><ZoomIn size={16} />放大查看</>}
      </button>
    </footer>
  </ReadingDialog>;
}

// Do not let a small OS zoom step (e.g. 112.5%) turn every desktop figure
// into the largest download. The final <img> remains the high-density fallback.
const pictureSizes = [
  { media: "(max-width: 600px)", max: "card" },
  { media: "(width > 600px) and (max-resolution: 1.5dppx)", max: "reader" },
  { media: "(width > 600px) and (resolution > 1.5dppx)", max: "article" },
] as const;

function MarkdownImage({ src, alt, zoomable, preview, ...props }: React.ComponentPropsWithoutRef<"img"> & {
  zoomable?: boolean; preview?: boolean;
}) {
  const url = typeof src === "string" ? resolveMarkdownUrl(src) : undefined;
  const [failed, setFailed] = useState<{ url: string; original: boolean }>();
  const [view, setView] = useState<HTMLImageElement | null>(null);
  if (!url || (failed?.url === url && failed.original)) return <span className="lab-cover markdown-missing" role="img"
    aria-label={alt ? `图片未找到，${alt}` : "图片未找到"}><MissingCover broken /></span>;
  const optimized = preview && typeof src === "string" && isUploadedImage(src) && failed?.url !== url;
  const sources = optimized ? pictureSizes.map(({ media, max }) => ({ media, ...articleImageSources(url, max) })) : [];
  // React skips automatic preloads inside <picture>. Match each source exactly
  // so the browser fetches just its selected variant, before the JS modules.
  if (props.loading === "eager") {
    for (const { src, media, srcSet, sizes } of sources) {
      preload(src, { as: "image", fetchPriority: "high", media, imageSrcSet: srcSet, imageSizes: sizes });
    }
  }
  const fallback = sources.at(-1);
  const action = zoomable ? {
    role: "button", tabIndex: 0, "aria-label": "放大图片 " + (alt ?? ""),
    onClick: (event: React.MouseEvent<HTMLImageElement>) => {
      if (!event.currentTarget.closest("a")) setView(event.currentTarget);
    },
    onKeyDown: (event: React.KeyboardEvent<HTMLImageElement>) => {
      if ((event.key === "Enter" || event.key === " ") && !event.currentTarget.closest("a")) {
        event.preventDefault();
        setView(event.currentTarget);
      }
    },
  } : {};
  // eslint-disable-next-line @next/next/no-img-element
  const image = <img {...props} {...action} src={fallback?.src ?? url}
    srcSet={fallback?.srcSet} sizes={fallback?.sizes} alt={alt ?? ""}
    loading={props.loading ?? "lazy"} decoding="async" fetchPriority={props.loading === "eager" ? "high" : "auto"}
    onError={() => setFailed({ url, original: !optimized })} />;
  return <>
    {fallback ? <picture>
      {sources.slice(0, -1).map(({ media, srcSet, sizes }) =>
        <source key={media} media={media} srcSet={srcSet} sizes={sizes} />)}
      {image}
    </picture> : image}
    {view && <ImageDialog src={url} alt={alt ?? ""} preview={optimized ? view : undefined} close={() => setView(null)} />}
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

export function ReaderCode({ children }: { children?: React.ReactNode }) {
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

const articleComponents: Components = {
  ...readerComponents,
  img: ({ src, alt, title, loading }) => <MarkdownImage src={src} alt={alt} title={title} loading={loading} zoomable preview />,
};

export function Markdown({ children, className = "markdown-body", reading = false, leadImage, hasCover = false, components }: {
  children: string; className?: string; reading?: boolean; leadImage?: string; hasCover?: boolean;
  components?: Components;
}) {
  const defaults = reading ? articleComponents : markdownComponents;
  return (
    <article className={className}>
      <ReactMarkdown components={components ? { ...defaults, ...components } : defaults}
        remarkPlugins={markdownRemarkPlugins} rehypePlugins={[...markdownRehypePlugins, rehypeHeadingIds, [rehypeLeadFigure, leadImage, reading && !hasCover]]}>
        {children}
      </ReactMarkdown>
    </article>
  );
}
