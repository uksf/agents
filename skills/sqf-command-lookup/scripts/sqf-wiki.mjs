#!/usr/bin/env node
import { categories, kindOf, readJson, readPage, storePage, writeJson } from "./sqf-wiki-cache.mjs";
import { CookieError, cookieHelp, requestAll } from "./sqf-wiki-net.mjs";
import { formatPage } from "./sqf-wiki-text.mjs";

const usage = `Usage: node sqf-wiki.mjs get <name>...   print Arma 3 SQF command or function pages from the BI wiki
       node sqf-wiki.mjs sync [--full]   refresh the local cache (--full: every page, about an hour)
       node sqf-wiki.mjs --help

get prints, for each command or function: title, kind, revid and edit date,
description, each syntax with its parameters and return value, argument and
effect locality, server execution, multiplayer notes, and the first example.
The last line says how many days ago the cache was synced. When the cache is
more than 7 days old, get refetches the requested pages live and asks you to
run sync detached. A name that is not in the cache is fetched live and cached.

Cache: $SQF_WIKI_CACHE, else .cache/sqf-wiki in your home directory.
The wiki sits behind Cloudflare. The script reads the cf_clearance cookie
from a running Chrome that has --remote-debugging-port (override the port
with SQF_WIKI_CDP_PORT=<port>, or none). Each wiki API call takes about
40 seconds. SQF_WIKI_API overrides the API URL.

Exit codes: 0 ok, 1 page missing or error, 2 bad arguments,
3 Cloudflare clearance cookie needed (open the wiki in your agent browser).`;

const day = 86_400_000;
const catList = Object.values(categories).join("|");
const contentParams = { prop: "revisions|categories", rvprop: "ids|timestamp|content", rvslots: "main", clcategories: catList, cllimit: "max" };

function syncedAt(index, meta) {
  const fetched = Object.values(index).map((entry) => entry.fetched).sort();
  return meta.lastSync ?? fetched[0] ?? null;
}

async function fetchPages(titles, index) {
  const result = { pages: new Map(), aliases: new Map() };
  for (let at = 0; at < titles.length; at += 50) {
    await requestAll({ action: "query", titles: titles.slice(at, at + 50).join("|"), redirects: "1", ...contentParams }, (pages, body) => {
      for (const alias of [...(body.query?.normalized ?? []), ...(body.query?.redirects ?? [])]) result.aliases.set(alias.from, alias.to);
      for (const page of pages) {
        const known = result.pages.get(page.title) ?? { title: page.title, categories: [] };
        result.pages.set(page.title, { ...known, ...page, categories: [...known.categories, ...(page.categories ?? [])] });
      }
    });
  }
  for (const page of result.pages.values()) storePage(index, page, kindOf(page) ?? index[page.title]?.kind);
  return result;
}

async function syncIncremental() {
  const meta = readJson("meta.json", {});
  const index = readJson("index.json", {});
  const since = syncedAt(index, meta);
  if (!since) throw new Error("the cache is empty: run `node <skill-dir>/scripts/sqf-wiki.mjs sync --full`");
  const started = new Date().toISOString();
  const changed = new Map();
  await requestAll({ action: "query", generator: "recentchanges", grcstart: started, grcend: since, grcnamespace: "0", grclimit: "500", grctype: "edit|new", prop: "categories|info", clcategories: catList, cllimit: "max" }, (pages) => {
    for (const page of pages) {
      const known = changed.get(page.title) ?? { categories: [] };
      changed.set(page.title, { ...known, ...page, categories: [...known.categories, ...(page.categories ?? [])] });
    }
  });
  const stale = [...changed.values()].filter((page) => !page.missing && (index[page.title] || kindOf(page)) && index[page.title]?.revid !== page.lastrevid);
  console.error(`sync: ${changed.size} pages changed on the wiki since ${since}, ${stale.length} to refetch`);
  await fetchPages(stale.map((page) => page.title), index);
  writeJson("index.json", index);
  writeJson("meta.json", { ...meta, lastSync: started });
  return { changed: changed.size, refetched: stale.map((page) => page.title), since };
}

async function syncFull() {
  const meta = readJson("meta.json", {});
  const index = readJson("index.json", {});
  const started = new Date().toISOString();
  const seen = new Set();
  for (const [kind, category] of Object.entries(categories)) {
    await requestAll({ action: "query", generator: "categorymembers", gcmtitle: category, gcmlimit: "50", prop: "revisions", rvprop: contentParams.rvprop, rvslots: "main" }, (pages) => {
      for (const page of pages) if (storePage(index, page, kind)) seen.add(page.title);
      writeJson("index.json", index);
      console.error(`full sync: ${seen.size} pages cached (${kind}s in progress)`);
    });
  }
  for (const title of Object.keys(index)) if (!seen.has(title)) delete index[title];
  writeJson("index.json", index);
  writeJson("meta.json", { ...meta, lastSync: started, lastFull: started });
  console.log(`full sync done: ${seen.size} pages`);
}

const norm = (name) => name.replaceAll("_", " ").toLowerCase();

function resolve(index, name) {
  if (index[name]) return name;
  if (index[name.replaceAll("_", " ")]) return name.replaceAll("_", " ");
  return Object.keys(index).find((title) => norm(title) === norm(name));
}

function distance(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

function closeMatches(index, name) {
  const limit = Math.max(2, Math.floor(name.length / 3));
  return Object.keys(index).map((title) => [distance(norm(name), norm(title)), title])
    .filter(([score, title]) => score <= limit || norm(title).includes(norm(name))).sort((a, b) => a[0] - b[0]).slice(0, 5).map(([, title]) => title);
}

async function get(names) {
  const index = readJson("index.json", {});
  const meta = readJson("meta.json", {});
  const notes = [];
  const since = syncedAt(index, meta);
  const stale = since && Date.now() - Date.parse(since) > 7 * day;
  let cookieFailed = false;
  if (stale) {
    const known = names.map((name) => resolve(index, name)).filter(Boolean);
    console.error("the cache is more than 7 days old: refetching the requested pages (about 40 seconds)");
    try {
      if (known.length) await fetchPages(known, index);
      writeJson("index.json", index);
      notes.push("cache older than 7 days: these pages were refetched now. Run `node <skill-dir>/scripts/sqf-wiki.mjs sync` detached to refresh the rest.");
    } catch (error) {
      cookieFailed = error instanceof CookieError;
      notes.push(`refresh failed: ${cookieFailed ? "the wiki needs a Cloudflare clearance cookie" : error.message}`);
    }
  }
  const unknown = names.filter((name) => !resolve(index, name));
  let live = { pages: new Map(), aliases: new Map() };
  if (unknown.length) {
    try {
      live = await fetchPages(unknown, index);
      writeJson("index.json", index);
    } catch (error) {
      if (!(error instanceof CookieError)) throw error;
      cookieFailed = true;
    }
  }
  const blocks = [];
  let missing = 0;
  for (const name of names) {
    let title = resolve(index, name);
    if (title) {
      blocks.push(formatPage(title, index[title], readPage(title)));
      continue;
    }
    if (cookieFailed) continue;
    missing++;
    const alias = (from) => live.aliases.get(from) ?? from;
    title = alias(alias(name));
    const page = live.pages.get(title);
    const reason = page && !page.missing ? `${title} is not in the Arma 3 commands or functions category` : `no wiki page ${name}`;
    const matches = closeMatches(index, name);
    blocks.push(`${reason}\n${matches.length ? `close matches: ${matches.join(", ")}` : "no close matches in the cache"}`);
  }
  const synced = syncedAt(index, readJson("meta.json", {}));
  const age = synced ? `cache synced ${Math.floor((Date.now() - Date.parse(synced)) / day)} days ago` : "cache never synced";
  if (blocks.length) console.log([...blocks, ...notes, age].join("\n\n"));
  if (!readJson("meta.json", {}).lastFull) console.error("note: no full sync on this machine yet. Run `node <skill-dir>/scripts/sqf-wiki.mjs sync --full` detached once (about an hour).");
  if (cookieFailed) console.error(cookieHelp);
  process.exitCode = cookieFailed ? 3 : missing ? 1 : 0;
}

async function main(args) {
  if (args.includes("--help") || args.includes("-h")) return console.log(usage);
  const [command, ...rest] = args;
  if (command === "get" && rest.length) return get(rest);
  if (command === "sync" && rest.length === 0) {
    const result = await syncIncremental();
    const names = result.refetched.slice(0, 10).join(", ") + (result.refetched.length > 10 ? `, and ${result.refetched.length - 10} more` : "");
    return console.log(`synced: ${result.changed} pages changed on the wiki since ${result.since}; refetched ${result.refetched.length}${names ? `: ${names}` : ""}`);
  }
  if (command === "sync" && rest.length === 1 && rest[0] === "--full") return syncFull();
  console.error(usage);
  process.exitCode = 2;
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error instanceof CookieError ? error.message : `sqf-wiki: ${error.message}`);
  process.exitCode = error instanceof CookieError ? 3 : 1;
});
