import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const script = join(here, "config_resolve.py");
const python = (await import(pathToFileURL(join(here, "../../../scripts/python-command.mjs")).href)).pythonCommand();
assert.ok(python, "python 3.9+ not found");

function run(args, cwd) {
  return spawnSync(python[0], [...python.slice(1), script, ...args], { cwd, encoding: "utf8" });
}

function withTmp(fn) {
  const tmp = mkdtempSync(join(tmpdir(), "config-resolve-"));
  try {
    fn(tmp);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

for (const args of [[], ["--bogus"], ["a", "b"]]) {
  withTmp((tmp) => {
    const r = run(args, tmp);
    assert.equal(r.status, 2, `${args}: ${r.stderr}`);
    assert.ok(r.stderr.startsWith("usage: python3 config_resolve.py <config.cpp>"), r.stderr);
    assert.ok(!r.stderr.includes("Traceback"), r.stderr);
    assert.equal(r.stdout, "");
    assert.deepEqual(readdirSync(tmp), []);
  });
}

withTmp((tmp) => {
  const cfg = join(tmp, "config.cpp");
  writeFileSync(cfg, "\t\tclass launch_NLAW_F : Base {\n\t\t\tace_overpressure_range = 2;\n\t\t};\n\t\tclass Base {\n\t\t\tace_overpressure_angle = 60;\n\t\t};\n");
  const r = run([cfg], tmp);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("launch_NLAW_F"), r.stdout);
  assert.ok(r.stdout.includes("angle    = 60"), r.stdout);
});

console.log("config_resolve selfcheck passed");
