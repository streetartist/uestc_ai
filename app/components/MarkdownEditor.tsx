"use client";

import { ChangeEvent, ClipboardEvent, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { getActiveTheme, subscribeThemePreference } from "@/app/lib/theme";
import MDEditor, { type ContextStore } from "@uiw/react-md-editor/nohighlight";
import * as commands from "@uiw/react-md-editor/commands-cn";
import "@uiw/react-md-editor/markdown-editor.css";
import { Check, LoaderCircle, Paperclip } from "lucide-react";
import { markdownRehypePlugins, markdownRemarkPlugins } from "@/app/lib/markdownMathPlugins";
import { inlineMathCommand, displayMathCommand } from "@/app/lib/markdownMathCommands";
import { readerComponents } from "@/app/components/Markdown";
import { api, formatApiError } from "@/app/lib/api";

const MAX_ASSET_SIZE = 8 * 1024 * 1024;
const ACCEPTED_ASSETS = ".png,.jpg,.jpeg,.gif,.webp,.pdf,.md,.txt,.csv,.json,.docx,.xlsx,.pptx,.zip";

type MarkdownAsset = {
  id: string;
  original_name: string;
  size: number;
  kind: "image" | "file";
  url: string;
};

type MarkdownEditorProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  height?: number;
  minHeight?: number;
  help?: string;
  name?: string;
  scope?: "contribution";
};

function insertAtSelection(value: string, insertion: string, textarea?: HTMLTextAreaElement) {
  const start = textarea?.selectionStart ?? value.length;
  const end = textarea?.selectionEnd ?? start;
  const before = value.slice(0, start);
  const after = value.slice(end);
  const leading = before && !before.endsWith("\n") ? "\n\n" : "";
  const trailing = after && !after.startsWith("\n") ? "\n\n" : "";
  const text = `${leading}${insertion}${trailing}`;
  return { value: `${before}${text}${after}`, cursor: start + text.length };
}

function markdownLabel(value: string) {
  return value.replace(/([\\[\]])/g, "\\$1");
}

export function MarkdownEditor({ label, value, onChange, required = false, height = 500, minHeight = 360, help, name, scope }: MarkdownEditorProps) {
  const generatedId = useId();
  const editorId = name ?? `markdown-${generatedId.replace(/:/g, "")}`;
  const editorRef = useRef<ContextStore | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const selectionRef = useRef<{ start: number; end: number } | null>(null);
  const theme = useSyncExternalStore(subscribeThemePreference, getActiveTheme, () => "dark" as const);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadedName, setUploadedName] = useState("");

  function rememberSelection() {
    const textarea = editorRef.current?.textarea;
    selectionRef.current = textarea ? { start: textarea.selectionStart, end: textarea.selectionEnd } : null;
  }

  async function uploadAsset(file: File) {
    setUploadError("");
    setUploadedName("");
    if (file.size > MAX_ASSET_SIZE) {
      setUploadError("附件不能超过 8 MB。");
      return;
    }

    setUploading(true);
    try {
      const form = new FormData();
      form.set("file", file);
      if (scope) form.set("scope", scope);
      const asset = await api<MarkdownAsset>("/markdown-assets", { method: "POST", body: form });
      const label = markdownLabel(asset.original_name);
      const markdown = asset.kind === "image"
        ? `![${label}](${asset.url})`
        : `[${label}](${asset.url})`;
      const textarea = editorRef.current?.textarea;
      if (textarea && selectionRef.current) {
        textarea.setSelectionRange(selectionRef.current.start, selectionRef.current.end);
      }
      const inserted = insertAtSelection(value, markdown, textarea);
      onChange(inserted.value);
      setUploadedName(asset.original_name);
      requestAnimationFrame(() => {
        editorRef.current?.textarea?.focus();
        editorRef.current?.textarea?.setSelectionRange(inserted.cursor, inserted.cursor);
      });
    } catch (error) {
      setUploadError(formatApiError(error));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function pickAsset(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void uploadAsset(file);
  }

  function pasteAsset(event: ClipboardEvent<HTMLTextAreaElement>) {
    const file = Array.from(event.clipboardData.files).find((item) => item.type.startsWith("image/"));
    if (!file) return;
    event.preventDefault();
    rememberSelection();
    void uploadAsset(file);
  }

  const toolbarCommands = useMemo(() => {
    return [...commands.getCommands().filter((command) => command.name !== "image" && command.name !== "help"), commands.divider, inlineMathCommand, displayMathCommand];
  }, []);

  return (
    <div className="form-field markdown-editor-field">
      <div className="markdown-editor-label">
        <label htmlFor={editorId}>{label}{required && <span aria-hidden="true"> *</span>}</label>
        <div>
          <span>Markdown · 公式</span>
          <button type="button" onClick={() => { rememberSelection(); inputRef.current?.click(); }} disabled={uploading}>
            {uploading ? <LoaderCircle className="spin" size={13} /> : <Paperclip size={13} />}
            {uploading ? "上传中" : "插入附件"}
          </button>
        </div>
      </div>
      <div className="markdown-editor-shell" data-color-mode={theme}>
        <MDEditor
          ref={editorRef}
          value={value}
          onChange={(next) => onChange(next ?? "")}
          commands={toolbarCommands}
          extraCommands={[commands.codeEdit, commands.codeLive, commands.codePreview, commands.divider, commands.fullscreen]}
          height={height}
          minHeight={minHeight}
          maxHeight={900}
          preview="live"
          visibleDragbar
          highlightEnable={false}
          data-color-mode={theme}
          textareaProps={{
            id: editorId,
            name,
            required,
            "aria-label": label,
            onPaste: pasteAsset,
            spellCheck: true,
          }}
          previewOptions={{
            components: readerComponents,
            pluginsFilter: (type) => type === "remark" ? markdownRemarkPlugins : markdownRehypePlugins,
          }}
        />
      </div>
      <input ref={inputRef} className="visually-hidden" type="file" accept={ACCEPTED_ASSETS} onChange={pickAsset} tabIndex={-1} />
      <details className="markdown-formula-help">
        <summary>Markdown 格式与公式写法</summary>
        <p>用二级、三级标题生成文章目录。第一张正文图片可用作文章或赛事封面。</p>
        <pre>{["## 章节标题", "### 小节标题", "", "> [!TIP]", "> 在这里写提示，可换成 NOTE、IMPORTANT、WARNING 或 CAUTION。", "", "带脚注的句子。[^1]", "", "[^1]: 在这里补充解释或来源。", "", "- [x] 已完成", "- [ ] 待办事项", "", "| 项目 | 结果 |", "| --- | ---: |", "| 实验 A | 96% |"].join("\n")}</pre>
        <p>点击预览中的脚注编号可查看解释。用 <code>{"$E=mc^2$"}</code> 插入行内公式，独立公式上下各写一行 <code>$$</code>。也可以用工具栏的 𝑓 或 ∑ 插入。</p>
        <pre>{"$$\n\\frac{a}{b} = \\sqrt{x}\n$$"}</pre>
      </details>
      <div className="markdown-editor-meta" aria-live="polite">
        <small>{help ?? "可粘贴图片，或用回形针插入图片与附件；单个文件不超过 8 MB。"}</small>
        {uploading && <span><LoaderCircle className="spin" size={13} />正在上传</span>}
        {!uploading && uploadedName && <span className="upload-success"><Check size={13} />已插入 {uploadedName}</span>}
        {uploadError && <span className="upload-error">{uploadError}</span>}
      </div>
    </div>
  );
}
