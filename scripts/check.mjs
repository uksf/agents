#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const usage = `Usage: node scripts/check.mjs

Runs every *.selfcheck.mjs file under skills/ and scripts/, checks that every
skill CLI prints usage and exits 0 for --help, then runs scripts/privacy-gate.mjs.
Prints PASS or FAIL for each. Exits 0 only when all of them pass.`;

if (process.argv.length > 2) {
  console.log(usage);
  process.exit(process.argv.includes("--help") ? 0 : 2);
}

const root = join(import.meta.dirname, "..");
const python = process.platform === "win32" ? "python" : "python3";

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else yield path;
  }
}

const all = [...files(join(root, "skills")), ...files(join(root, "scripts"))];
const selfchecks = all.filter((file) => file.endsWith(".selfcheck.mjs"));
const clis = all.filter((file) => /\.(mjs|py)$/.test(file) && !file.endsWith(".selfcheck.mjs") && file.includes(join(root, "skills")))
  .filter((file) => /process\.argv|sys\.argv|argparse/.test(readFileSync(file, "utf8")));

const runs = [
  ...selfchecks.map((file) => [relative(root, file), process.execPath, [file]]),
  ...clis.map((file) => [`${relative(root, file)} --help`, file.endsWith(".py") ? python : process.execPath, [file, "--help"]]),
  [join("scripts", "privacy-gate.mjs"), process.execPath, [join(root, "scripts", "privacy-gate.mjs")]],
];

let failed = 0;
for (const [label, command, args] of runs) {
  const run = spawnSync(command, args, { cwd: root, encoding: "utf8" });
  const ok = run.status === 0;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${label}`);
  if (!ok) console.log(((run.stdout ?? "") + (run.stderr ?? "") + (run.error ?? "")).trim().split(/\r?\n/).slice(-15).join("\n"));
}
console.log(failed ? `${failed} check(s) failed` : "all checks passed");
process.exit(failed ? 1 : 0);
