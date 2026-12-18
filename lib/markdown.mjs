import { remark } from "remark";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkDirective from "remark-directive";
import { markdownExtensions } from "./markdown-extensions.mjs";
import remarkRehype from "remark-rehype";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import rehypeStringify from "rehype-stringify";

const markdown = remark()
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkDirective)
  .use(markdownExtensions)
  .use(remarkRehype, {
    footnoteLabel: "각주",
    footnoteBackLabel: "본문으로 돌아가기",
    handlers: {
      html: (_state, node) => /^<br\s*\/?\s*>$/i.test(node.value)
        ? { type: "element", tagName: "br", properties: {}, children: [] }
        : undefined,
    },
  })
  .use(rehypeSanitize, {
    ...defaultSchema,
    // remark-rehype already prefixes the footnote IDs and links together.
    clobberPrefix: "",
    attributes: {
      ...defaultSchema.attributes,
      div: [...(defaultSchema.attributes.div || []), ["className", /^admonition(?:-(?:note|tip|important|warning|caution|title))?$/]],
      a: defaultSchema.attributes.a.map(attribute => Array.isArray(attribute) && attribute[0] === "className"
        ? [...attribute, "repo-card"] : attribute),
      code: [["className", /^language-./, "math-inline", "math-display"]],
    },
  })
  .use(resolvePostImages)
  .use(collectHeadings)
  .use(collectSearchText)
  .use(rehypeKatex, { trust: false })
  .use(rehypeHighlight, { aliases: { bash: ["sh", "zsh"] }, plainText: ["text", "txt", "plain"] })
  .use(formatCodeBlocks)
  .use(rehypeStringify);

function resolvePostImages() {
  return (tree, file) => {
    file.data.localImages = [];
    function visit(node) {
      if (node.tagName === "img") {
        const src = node.properties.src;
        if (src && !/^(?:[a-z][a-z\d+.-]*:|[/#])/i.test(src)) {
          file.data.localImages.push(src);
          node.properties.src = file.data.imageBase + src.replace(/^\.\//, "");
        }
      }
      node.children?.forEach(visit);
    }
    visit(tree);
  };
}

function splitCodeLines(nodes) {
  const lines = [[]];
  for (const node of nodes) {
    const parts = node.type === "text"
      ? node.value.split("\n").map(value => value ? [{ ...node, value }] : [])
      : splitCodeLines(node.children).map(children => children.length ? [{ ...node, children }] : []);
    lines.at(-1).push(...parts[0]);
    lines.push(...parts.slice(1));
  }
  return lines;
}

function formatCodeBlocks() {
  return function transform(node) {
    const code = node.tagName === "pre" && node.children.find(child => child.tagName === "code");
    if (!code) {
      if (node.children) node.children = node.children.map(transform);
      return node;
    }
    const lines = splitCodeLines(code.children);
    if (lines.length > 1 && !lines.at(-1).length) lines.pop();
    code.children = lines.flatMap((children, index) => {
      const indentText = children.map(headingText).join("").match(/^[ \t]*/)[0];
      let indent = 0;
      for (const char of indentText) indent += char === "\t" ? 4 - indent % 4 : 1;
      const line = {
        type: "element", tagName: "span",
        properties: { className: ["code-line"], style: "--indent:" + indent + "ch" },
        children,
      };
      return index ? [{ type: "text", value: "\n" }, line] : [line];
    });
    const language = code.properties.className?.find(name => name.startsWith("language-"))?.slice(9);
    const meta = code.data?.meta || "";
    const title = /(?:^|\s)(?:title|filename)=(?:"([^"]*)"|'([^']*)'|([^\s]+))/.exec(meta);
    const label = (title?.[1] ?? title?.[2] ?? title?.[3]) || language || "text";
    return {
      type: "element", tagName: "div", properties: { className: ["code-block"] },
      children: [{
        type: "element", tagName: "div", properties: { className: ["code-header"] },
        children: [
          { type: "element", tagName: "span", properties: { className: ["code-label"] }, children: [{ type: "text", value: label }] },
          { type: "element", tagName: "button", properties: { className: ["code-copy"], type: "button",
            ariaLabel: "코드 복사", title: "코드 복사" }, children: [] },
          { type: "element", tagName: "span", properties: { className: ["code-copy-status"], role: "status" }, children: [] },
        ],
      }, node],
    };
  };
}

function headingText(node) {
  if (node.type === "text") return node.value;
  if (node.tagName === "img") return node.properties.alt || "";
  return (node.children || []).map(headingText).join("");
}

function collectSearchText() {
  return (tree, file) => {
    function readText(node) {
      if (!node.children) return headingText(node);
      if (node.tagName === "img") return node.properties.alt || "";
      const text = node.children.map(readText).join("");
      return /^(?:root|p|h[1-6]|div|section|li|pre|t[dh]|blockquote)$/.test(node.tagName || node.type)
        ? " " + text + " " : text;
    }
    file.data.searchText = readText(tree).replace(/\s+/g, " ").trim();
  };
}

function collectHeadings() {
  return (tree, file) => {
    const headings = [];
    const usedIds = new Set();
    for (const node of tree.children) {
      if (node.type !== "element" || !/^h[1-6]$/.test(node.tagName)) continue;
      const label = headingText(node).trim();
      if (!label) continue;
      const slug = label.normalize("NFKC").toLowerCase()
        .replace(/[^\p{L}\p{N}\p{M}]+/gu, "-").replace(/^-|-$/g, "");
      const base = "section-" + (slug || "heading");
      let id = base;
      for (let suffix = 2; usedIds.has(id); suffix++) id = base + "-" + suffix;
      usedIds.add(id);
      node.properties.id = id;
      headings.push({ id, label, level: Number(node.tagName[1]) });
    }
    file.data.headings = headings;
  };
}

export const renderMarkdown = (value, imageBase = "") => markdown.process({ value, data: { imageBase } });
