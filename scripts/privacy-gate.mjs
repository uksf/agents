#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const usage = `Usage: node scripts/privacy-gate.mjs [--patterns <file>] [path]

Scans path when it is a file, or every text file under path when it is a
directory (default: repository root), for personal setup details: IP
addresses, emails, remote shell targets, credentials, local drive, home,
and server paths, and privileged commands. Prints file:line: rule: text for
each hit.

--patterns adds rules from a file you keep outside this repository, one per
line as "<rule name><TAB><regular expression>", matched case-sensitively.
Use it for names that are personal to you, such as your host names.

Exits 0 when nothing matched, 1 when something matched, 2 on bad arguments.`;

const rules = [
  ["ip address", /(?<![\d.])(?!127\.0\.0\.1\b|0\.0\.0\.0\b)(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}\b(?!\.\d)/],
  ["ipv6 address", /(?<![\w:])(?:(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}|(?=[0-9a-f:]*\d)(?:(?:[0-9a-f]{1,4}:){1,6}:(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4})*)?|::(?!1(?![\w:]))[0-9a-f]{1,4}(?::[0-9a-f]{1,4})*))(?![\w:])/i],
  ["email", /\b[\w.+-]+@[\w-]+(\.[\w-]+)+\b/],
  ["remote shell", /\b(ssh|sftp)\s+(-\w+(\s+(?!-)\S+)?\s+)*(?!-)[\w.@-]*\w|\b(scp|rsync)\s+(.*\s)?[\w.@-]+:\S/],
  ["credential uri", /\b[a-z][\w+.-]*:\/\/[^\s:@/]+:[^\s@/]+@/i],
  ["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["drive path", /\b[A-Za-z]:[\\/](?![\\/])/],
  ["server path", /(?<![\w.<>-])\/(srv|opt|var|etc)\/\w/],
  ["home path", /(^|[\s`'"(=:])~([A-Za-z_][\w-]*)?\/|\/Users\/|\/home\/|\/root\//],
  ["private notes", /(\.\.\/)+work\//],
  ["privilege", /\bsudo\b/],
  ["secret marker", /(api[_-]?key|password|secret|token)\s*[:=]\s*["']?[A-Za-z0-9_\-.]{20,}/i],
];

const skipDirs = new Set([".git", "node_modules", "target"]);
const skipFiles = new Set(["scripts/privacy-gate.mjs", "scripts/privacy-gate.selfcheck.mjs"]);

function* walk(dir) {
  if (!statSync(dir).isDirectory()) {
    yield dir;
    return;
  }
  for (const name of readdirSync(dir)) {
    if (skipDirs.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* walk(path);
    else if (![...skipFiles].some((name) => path.split("\\").join("/").endsWith(name))) yield path;
  }
}

function parseArgs(args) {
  const options = { paths: [] };
  for (let index = 0; index < args.length; index++) {
    if (args[index] === "--help" || args[index] === "-h") return { help: true };
    if (args[index] === "--patterns") options.patterns = args[++index];
    else if (args[index].startsWith("-")) return { error: `unknown option ${args[index]}` };
    else options.paths.push(args[index]);
  }
  if (options.paths.length > 1 || ("patterns" in options && !options.patterns)) return { error: "bad arguments" };
  return options;
}

function extraRules(file) {
  return readFileSync(file, "utf8").split(/\r?\n/).filter((line) => line.trim() && !line.startsWith("#")).map((line) => {
    const [name, source] = line.split("\t");
    if (!name || !source) throw new Error(`patterns line is not "<name><TAB><regex>": ${line}`);
    return [name, new RegExp(source)];
  });
}

const options = parseArgs(process.argv.slice(2));
if (options.help) {
  console.log(usage);
  process.exit(0);
}
if (options.error) {
  console.error(`${options.error}\n\n${usage}`);
  process.exit(2);
}
const allRules = options.patterns ? [...rules, ...extraRules(options.patterns)] : rules;
const root = resolve(options.paths[0] ?? join(import.meta.dirname, ".."));
let hits = 0;
for (const file of walk(root)) {
  const text = readFileSync(file, "utf8");
  if (text.includes("\u0000")) continue;
  text.split(/\r?\n/).forEach((line, index) => {
    for (const [rule, pattern] of allRules) {
      if (!pattern.test(line)) continue;
      hits++;
      console.log(`${relative(root, file) || file}:${index + 1}: ${rule}: ${line.trim().slice(0, 160)}`);
    }
  });
}
console.log(hits ? `privacy gate: ${hits} hit(s)` : "privacy gate: clean");
process.exit(hits ? 1 : 0);
