const NAME_END = new Set([..." \t\r\n:;{}=[],+\"'/"]);
const NUMBER = /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$|^0x[0-9a-f]+$/i;

function newClass(name, base, outer) {
  const path = outer && outer.path ? `${outer.path}/${name}` : name;
  return { name, base, outer, path, props: new Map(), classes: new Map(), deleted: new Set() };
}

export function parseConfig(text) {
  let i = 0;
  const n = text.length;

  function fail(message) {
    const line = text.slice(0, i).split("\n").length;
    throw new Error(`${message} at line ${line}`);
  }

  function skip() {
    while (i < n) {
      const c = text[i];
      if (c === " " || c === "\t" || c === "\r" || c === "\n") i++;
      else if (c === "/" && text[i + 1] === "/") {
        while (i < n && text[i] !== "\n") i++;
      } else if (c === "/" && text[i + 1] === "*") {
        const end = text.indexOf("*/", i + 2);
        i = end < 0 ? n : end + 2;
      } else if (c === "#") {
        while (i < n && text[i] !== "\n") i++;
      } else return;
    }
  }

  function word() {
    skip();
    const start = i;
    while (i < n && !NAME_END.has(text[i])) i++;
    if (start === i) fail(`expected a name, found ${JSON.stringify(text[i] ?? "end of file")}`);
    return text.slice(start, i);
  }

  function expect(ch) {
    skip();
    if (text[i] !== ch) fail(`expected ${JSON.stringify(ch)}, found ${JSON.stringify(text[i] ?? "end of file")}`);
    i++;
  }

  function quoted() {
    const q = text[i++];
    let out = "";
    for (;;) {
      if (i >= n) fail("unterminated string");
      const c = text[i++];
      if (c === q) {
        if (text[i] === q) {
          out += q;
          i++;
        } else return out;
      } else out += c;
    }
  }

  function scalar() {
    const start = i;
    while (i < n && text[i] !== ";" && text[i] !== "," && text[i] !== "}" && text[i] !== "\n") i++;
    const raw = text.slice(start, i).trim();
    return NUMBER.test(raw) ? Number(raw) : raw;
  }

  function value() {
    skip();
    if (text[i] === '"' || text[i] === "'") return quoted();
    if (text[i] !== "{") return scalar();
    i++;
    const items = [];
    skip();
    if (text[i] === "}") {
      i++;
      return items;
    }
    for (;;) {
      items.push(value());
      skip();
      if (text[i] === ",") {
        i++;
        skip();
        if (text[i] === "}") {
          i++;
          return items;
        }
      } else if (text[i] === "}") {
        i++;
        return items;
      } else fail(`expected "," or "}" in array`);
    }
  }

  function body(cls) {
    for (;;) {
      skip();
      if (i >= n) {
        if (cls.outer) fail(`class ${cls.path} is not closed`);
        return;
      }
      if (text[i] === "}") {
        if (!cls.outer) fail(`unexpected "}"`);
        i++;
        skip();
        if (text[i] === ";") i++;
        return;
      }
      if (text[i] === ";") {
        i++;
        continue;
      }
      const name = word();
      if (name === "class") classEntry(cls);
      else if (name === "delete") {
        const key = word().toLowerCase();
        cls.classes.delete(key);
        cls.deleted.add(key);
        expect(";");
      } else propEntry(cls, name);
    }
  }

  function classEntry(cls) {
    const name = word();
    skip();
    let base = null;
    if (text[i] === ":") {
      i++;
      base = word();
      skip();
    }
    if (text[i] === ";") {
      i++;
      return;
    }
    const child = newClass(name, base, cls);
    const key = name.toLowerCase();
    cls.deleted.delete(key);
    cls.classes.delete(key);
    cls.classes.set(key, child);
    expect("{");
    body(child);
  }

  function propEntry(cls, name) {
    skip();
    let array = false;
    if (text[i] === "[") {
      i++;
      expect("]");
      array = true;
      skip();
    }
    let append = false;
    if (text[i] === "+" && text[i + 1] === "=") {
      append = true;
      i += 2;
    } else expect("=");
    const v = value();
    skip();
    if (text[i] === ";") i++;
    const key = name.toLowerCase();
    const op = { value: v, append: append && array };
    const prior = cls.props.get(key);
    if (prior && op.append) prior.ops.push(op);
    else cls.props.set(key, { name: prior ? prior.name : name, ops: [op] });
  }

  const root = newClass("", null, null);
  root.path = "";
  body(root);
  return root;
}
