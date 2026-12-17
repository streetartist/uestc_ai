import type { Options } from "react-markdown";
import rehypeKatex from "rehype-katex";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { rehypeReadingFormats } from "./markdownHeadings";

export const markdownRemarkPlugins: NonNullable<Options["remarkPlugins"]> = [remarkGfm, remarkMath];

export const markdownRehypePlugins: NonNullable<Options["rehypePlugins"]> = [
  // Sanitize author input first; only KaTeX may generate the math markup afterwards.
  [rehypeSanitize, {
    ...defaultSchema,
    attributes: {
      ...defaultSchema.attributes,
      code: [["className", /^language-./, "math-inline", "math-display"]],
    },
  }],
  rehypeReadingFormats,
  [rehypeKatex, { trust: false, strict: "ignore", maxExpand: 200, maxSize: 20 }],
];
