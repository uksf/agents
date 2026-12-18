import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export const categories = { command: "Category:Arma 3: Scripting Commands", function: "Category:Arma 3: Functions" };

export const cacheDir = () => process.env.SQF_WIKI_CACHE || join(homedir(), ".cache", "sqf-wiki");

export function writeAtomic(path, text, mode = 0o644) {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  rmSync(temporary, { force: true });
  writeFileSync(temporary, text, { mode, flag: "wx" });
  renameSync(temporary, path);
}

export function readJson(name, fallback) {
  const path = join(cacheDir(), name);
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : fallback;
}

export const writeJson = (name, value, mode) => writeAtomic(join(cacheDir(), name), `${JSON.stringify(value, null, 1)}\n`, mode);

export function pagePath(title) {
  const safe = encodeURIComponent(title.replaceAll(" ", "_")).replace(/[*!'()]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  const hash = createHash("sha1").update(title).digest("hex").slice(0, 8);
  return join(cacheDir(), "pages", `${safe}.${hash}.wiki`);
}

export const readPage = (title) => readFileSync(pagePath(title), "utf8");

export function kindOf(page) {
  const names = (page.categories ?? []).map((category) => category.title);
  return Object.keys(categories).find((kind) => names.includes(categories[kind]));
}

export function storePage(index, page, kind = kindOf(page)) {
  const revision = page.revisions?.[0];
  const content = revision?.slots?.main?.content ?? revision?.content;
  if (!kind || content === undefined) return false;
  writeAtomic(pagePath(page.title), content);
  index[page.title] = { revid: revision.revid, timestamp: revision.timestamp, kind, fetched: new Date().toISOString() };
  return true;
}

export function readCookie() {
  try {
    const cookie = readJson("cookie.json", null);
    return typeof cookie?.ua === "string" && typeof cookie?.cf_clearance === "string" ? cookie : null;
  } catch {
    return null;
  }
}

export function saveCookie(cookie) {
  const path = join(cacheDir(), "cookie.json");
  mkdirSync(cacheDir(), { recursive: true });
  rmSync(path, { force: true });
  writeFileSync(path, `${JSON.stringify(cookie)}\n`, { mode: 0o600, flag: "wx" });
}
