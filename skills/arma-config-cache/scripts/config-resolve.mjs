import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseConfig } from "./config-parse.mjs";

export { parseConfig };

export function createResolver(root) {
  const parents = new Map();
  const chains = new Map();
  const resolving = new Set();
  const problems = new Set();

  function member(scope, key, exclude) {
    const seen = new Set();
    for (let s = scope; s && !seen.has(s); s = parentOf(s)) {
      seen.add(s);
      const c = s.classes.get(key);
      if (c && c !== exclude) return c;
      if (s.deleted.has(key)) return null;
    }
    return null;
  }

  function parentOf(cls) {
    if (parents.has(cls)) return parents.get(cls);
    if (!cls.base) {
      parents.set(cls, null);
      return null;
    }
    if (resolving.has(cls)) {
      problems.add(`inheritance cycle while resolving ${cls.path}`);
      return null;
    }
    resolving.add(cls);
    const key = cls.base.toLowerCase();
    let found = null;
    for (let scope = cls.outer; scope && !found; scope = scope.outer) found = member(scope, key, cls);
    resolving.delete(cls);
    if (!found) problems.add(`${cls.path}: base class ${cls.base} not found`);
    parents.set(cls, found);
    return found;
  }

  function chain(cls) {
    if (chains.has(cls)) return chains.get(cls);
    const list = [];
    const seen = new Set();
    for (let c = cls; c; c = parentOf(c)) {
      if (seen.has(c)) {
        problems.add(`inheritance cycle: ${[...list.map((x) => x.path), c.path].join(" -> ")}`);
        break;
      }
      seen.add(c);
      list.push(c);
    }
    chains.set(cls, list);
    return list;
  }

  function prop(cls, name) {
    const key = name.toLowerCase();
    const updates = [];
    for (const node of chain(cls)) {
      const p = node.props.get(key);
      if (!p) continue;
      updates.unshift(...p.ops);
      if (!p.ops[0].append) break;
    }
    if (!updates.length) return undefined;
    let result;
    for (const op of updates) {
      result = op.append ? [...(result === undefined ? [] : [result].flat(1)), ...[op.value].flat(1)] : op.value;
    }
    return result;
  }

  function props(cls) {
    const names = new Map();
    for (const node of chain(cls)) {
      for (const [key, p] of node.props) if (!names.has(key)) names.set(key, p.name);
    }
    const out = {};
    for (const name of names.values()) out[name] = prop(cls, name);
    return out;
  }

  function children(cls) {
    const found = new Map();
    const hidden = new Set();
    for (const node of chain(cls)) {
      for (const [key, c] of node.classes) if (!found.has(key) && !hidden.has(key)) found.set(key, c);
      for (const key of node.deleted) hidden.add(key);
    }
    return [...found.values()];
  }

  function select(path) {
    let hits = [{ cls: root, path: "" }];
    for (const seg of path.split("/").filter(Boolean)) {
      const next = [];
      for (const hit of hits) {
        const found = seg === "*" ? children(hit.cls) : [member(hit.cls, seg.toLowerCase(), null)].filter(Boolean);
        for (const c of found) next.push({ cls: c, path: hit.path ? `${hit.path}/${c.name}` : c.name });
      }
      hits = next;
    }
    return hits;
  }

  function describe(hit, wanted = []) {
    const out = { path: hit.path, inherits: chain(hit.cls).slice(1).map((c) => c.path) };
    if (!wanted.length) return { ...out, props: props(hit.cls), classes: children(hit.cls).map((c) => c.name) };
    const picked = {};
    for (const name of wanted) picked[name] = prop(hit.cls, name) ?? null;
    return { ...out, props: picked };
  }

  return { parentOf, chain, prop, props, children, select, describe, problems };
}

const USAGE = "usage: node config-resolve.mjs <config.cpp> <Class/Path/*> [property ...]\n";

function main(argv) {
  if (argv.some((arg) => arg === "--help" || arg === "-h")) {
    process.stdout.write(USAGE);
    return 0;
  }
  if (argv.length < 2 || argv.slice(0, 2).some((arg) => arg.startsWith("-"))) {
    process.stderr.write(USAGE);
    return 2;
  }
  const [file, path, ...wanted] = argv;
  const resolver = createResolver(parseConfig(readFileSync(file, "utf8")));
  const hits = resolver.select(path);
  for (const hit of hits) process.stdout.write(`${JSON.stringify(resolver.describe(hit, wanted))}\n`);
  for (const problem of resolver.problems) process.stderr.write(`warning: ${problem}\n`);
  if (hits.length) return 0;
  process.stderr.write(`no class ${path} in ${file}\n`);
  return 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
