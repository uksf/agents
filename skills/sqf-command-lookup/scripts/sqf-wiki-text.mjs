const entities = { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " ", "&amp;": "&" };
const decode = (text) => text.replace(/&(lt|gt|quot|#39|nbsp|amp);/g, (entity) => entities[entity]);
const opaque = /<sqf\b[^>]*>[\s\S]*?<\/sqf>|<nowiki>[\s\S]*?<\/nowiki>|<!--[\s\S]*?-->/y;

function splitTemplate(text) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let at = 0; at < text.length; at++) {
    opaque.lastIndex = at;
    const skipped = opaque.exec(text);
    if (skipped) {
      at += skipped[0].length - 1;
      continue;
    }
    const pair = text.slice(at, at + 2);
    if (pair === "{{" || pair === "[[") { depth++; at++; }
    else if (pair === "}}" || pair === "]]") {
      if (--depth === 0) return { parts: [...parts, text.slice(start, at)], end: at + 2 };
      at++;
    } else if (text[at] === "|" && depth === 1) {
      parts.push(text.slice(start, at));
      start = at + 1;
    }
  }
  return { parts: [...parts, text.slice(start)], end: text.length };
}

export function parseFields(wikitext) {
  const start = wikitext.search(/\{\{\s*RV\s*\|/);
  if (start < 0) return {};
  const fields = {};
  for (const part of splitTemplate(wikitext.slice(start)).parts.slice(1)) {
    const match = part.match(/^\s*(\w+)\s*=([\s\S]*)$/);
    if (match) fields[match[1]] = match[2].trim();
  }
  return fields;
}

function template(inner) {
  const [name, ...args] = inner.split("|").map((part) => part.trim());
  const values = args.map((arg) => arg.replace(/^\w+\s*=\s*/, ""));
  switch (name.toLowerCase()) {
    case "=": return "=";
    case "!": return "|";
    case "feature": return `[${values[0]}] ${values.slice(1).join("|")}`;
    case "gvi": return `${values[0]} ${values[1] ?? ""}`.trim();
    case "cc": return `// ${values.join("|")}`;
    case "link": return values[1] ?? values[0]?.replace(/^#/, "") ?? "";
    case "name": return values[0] ?? "";
    default: return values.at(-1) ?? name;
  }
}

function plain(text) {
  let out = text.replace(/\[\[(?:Category|File|Image):[^\]]*\]\]/gi, "")
    .replace(/\[\[:?([^\[\]|]*)\|([^\[\]]*)\]\]/g, "$2")
    .replace(/\[\[:?([^\[\]]*)\]\]/g, "$1")
    .replace(/\[(https?:\/\/[^\s\]]+) ([^\]]+)\]/g, "$2");
  for (let previous = ""; previous !== out;) {
    previous = out;
    out = out.replace(/\{\{([^{}]*)\}\}/g, (_, inner) => template(inner));
  }
  return out.replace(/'''|''/g, "").replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?(code|nowiki|span|small|big|b|i|u|s|tt|sup|sub|div|pre|ref|syntaxhighlight|spoiler|p|ul|ol|li|references)\b[^>]*>/gi, "");
}

export function strip(text = "") {
  const pieces = text.replace(/<!--[\s\S]*?-->/g, "").split(/(<sqf\b[^>]*>[\s\S]*?<\/sqf>)/);
  const out = pieces.map((piece, index) => {
    if (index % 2 === 0) return plain(piece);
    const code = piece.replace(/^<sqf\b[^>]*>/, "").replace(/<\/sqf>$/, "");
    return code.includes("\n") ? `\n${code.trim()}\n` : code.trim();
  }).join("");
  return decode(out).replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

const indent = (text, pad) => text.split("\n").map((line) => (line ? pad + line : line)).join("\n");
const block = (label, text, pad = "") => (text.includes("\n") ? `${pad}${label}:\n${indent(text, `${pad}  `)}` : `${pad}${label}: ${text}`);

export function formatPage(title, entry, wikitext) {
  const fields = parseFields(wikitext);
  const lines = [`${title} (${entry.kind}, revid ${entry.revid}, edited ${entry.timestamp.slice(0, 10)})`];
  if (fields.descr) lines.push(block("Description", strip(fields.descr)));
  for (let syntax = 1; fields[`s${syntax}`] !== undefined; syntax++) {
    lines.push(`Syntax ${syntax}: ${strip(fields[`s${syntax}`])}`);
    for (let param = 1; param <= 20; param++) {
      const value = fields[`p${(syntax - 1) * 20 + param}`];
      if (value) lines.push(indent(strip(value), "    ").replace(/^ {4}/, "  - "));
    }
    if (fields[`r${syntax}`]) lines.push(block("Returns", strip(fields[`r${syntax}`]), "  "));
  }
  if (fields.arg || fields.eff) lines.push(`Locality: argument ${fields.arg || "not stated"}, effect ${fields.eff || "not stated"}`);
  if (fields.serverExec) lines.push(`Server execution: ${strip(fields.serverExec)}`);
  if (fields.mp) lines.push(block("Multiplayer", strip(fields.mp)));
  if (fields.x1) lines.push(block("Example 1", strip(fields.x1)));
  return lines.join("\n");
}
