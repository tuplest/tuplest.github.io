const titles = {
  note: "참고",
  tip: "팁",
  important: "중요",
  warning: "경고",
  caution: "주의",
};

function admonition(kind, title, body) {
  return {
    type: "blockquote",
    data: { hName: "div", hProperties: { className: ["admonition", "admonition-" + kind] } },
    children: [
      { type: "paragraph", data: { hName: "div", hProperties: { className: ["admonition-title"] } }, children: title },
      ...body,
    ],
  };
}

function transform(node, source) {
  if (node.type === "containerDirective" && Object.hasOwn(titles, node.name)) {
    const [first, ...rest] = node.children;
    const hasTitle = first?.data?.directiveLabel;
    return admonition(node.name, hasTitle ? first.children : [{ type: "text", value: titles[node.name] }],
      (hasTitle ? rest : node.children).map(child => transform(child, source)));
  }
  if (node.type === "blockquote") {
    const [first, ...rest] = node.children;
    const marker = first?.type === "paragraph" && first.children[0];
    const match = marker?.type === "text" && /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:\r?\n|$)/i.exec(marker.value);
    if (match && (match[0].endsWith("\n") || first.children.length === 1)) {
      const kind = match[1].toLowerCase();
      const value = marker.value.slice(match[0].length);
      const children = first.children.slice(1);
      if (value) children.unshift({ ...marker, value });
      const body = children.length ? [{ ...first, children }, ...rest] : rest;
      return admonition(kind, [{ type: "text", value: titles[kind] }], body.map(child => transform(child, source)));
    }
  }
  if (node.type === "leafDirective" && node.name === "github") {
    const repo = node.attributes?.repo;
    if (typeof repo === "string" && /^[a-z\d](?:[a-z\d-]{0,38})\/[a-z\d_.-]+$/i.test(repo) && !/\/\.{1,2}$/.test(repo)) {
      return {
        type: "paragraph",
        children: [{
          type: "link", url: "https://github.com/" + repo,
          data: { hProperties: { className: ["repo-card"] } },
          children: [{ type: "text", value: repo }],
        }],
      };
    }
  }
  if (node.type.endsWith("Directive")) {
    const { start, end } = node.position;
    const literal = { type: "text", value: source.slice(start.offset, end.offset) };
    return node.type === "textDirective" ? literal : { type: "paragraph", children: [literal] };
  }
  if (node.children) node.children = node.children.map(child => transform(child, source));
  return node;
}

export function markdownExtensions() {
  return (tree, file) => transform(tree, String(file));
}
