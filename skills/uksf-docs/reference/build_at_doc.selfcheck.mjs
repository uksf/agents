import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const script = join(here, "build_at_doc.py");
const python = (await import(pathToFileURL(join(here, "../../../scripts/python-command.mjs")).href)).pythonCommand();
assert.ok(python, "python 3.9+ not found");

function run(args, cwd) {
  return spawnSync(python[0], [...python.slice(1), script, ...args], { cwd, encoding: "utf8" });
}

function withTmp(fn) {
  const tmp = mkdtempSync(join(tmpdir(), "build-at-doc-"));
  try {
    fn(tmp);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

for (const args of [["--bogus"], ["a", "b"]]) {
  withTmp((tmp) => {
    const r = run(args, tmp);
    assert.equal(r.status, 2, `${args}: ${r.stderr}`);
    assert.ok(r.stderr.startsWith("usage: python3 build_at_doc.py [out.json]"), r.stderr);
    assert.equal(r.stdout, "");
    assert.deepEqual(readdirSync(tmp), []);
  });
}

withTmp((tmp) => {
  const r = run([join(tmp, "out.json")], tmp);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(join(tmp, "out.json")));
  assert.ok(existsSync(join(tmp, "svg", "anatomy.svg")));
});

console.log("build_at_doc selfcheck passed");
