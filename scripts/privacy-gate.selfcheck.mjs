import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const gate = join(import.meta.dirname, "privacy-gate.mjs");

const mustHit = [
  ["email", "mail someone@example.org for access"],
  ["ip address", "connect to 10.20.30.40"],
  ["ipv6 address", "listen on fe80:0:0:0:1:2:3:4"],
  ["ipv6 address", "listen on fe80::1"],
  ["ipv6 address", "listen on 2001:db8::8a2e:370:7334"],
  ["ipv6 address", "listen on ::1234"],
  ["ipv6 address", "listen on abcd:efab:cdef:abcd:efab:cdef:abcd:efab"],
  ["remote shell", "run scp examplehost:remote.txt ./local.txt"],
  ["remote shell", "run ssh deploy@build-host uptime"],
  ["remote shell", "run ssh build-host uptime"],
  ["remote shell", "run ssh -p 2222 build-host"],
  ["remote shell", "run sftp files.example.org"],
  ["remote shell", "run scp notes.txt build-host:/data/"],
  ["credential uri", "mongodb://reader:hunter2@db.example.org/prod"],
  ["private key", "-----BEGIN OPENSSH PRIVATE KEY-----"],
  ["server path", "logs live in /srv/game/logs"],
  ["server path", "logs live in /var/log/game"],
  ["server path", "installed in /opt/game"],
  ["home path", "copy it to ~/.config/tool"],
  ["home path", "copy it to ~/dev/tool"],
  ["home path", "copy it to ~someone/dev"],
  ["home path", "copy it to /home/someone"],
  ["drive path", "open X:/Games/Arma"],
  ["private notes", "see ../../work/some-plan/index.md"],
  ["privilege", "run it with sudo"],
];
const mustPass = [
  "modpack version 5.23.10 shipped, build 1.2.3.4.5",
  "the server listens on 127.0.0.1 and ::1",
  "use <arma>/@cache, <repos>/modpack, and /path/to/scratch",
  "the doc is at Modpack > Releases",
  "slot names Jarvis and TheVision are mission roles",
  "the hit rate was borderline (~13/80 events)",
  "the Doppler filter is the brain of the seeker",
  "a C++ name such as std::string or Foo::Bar",
];

function scan(text, extra = []) {
  const dir = mkdtempSync(join(tmpdir(), "privacy-gate-"));
  try {
    writeFileSync(join(dir, "sample.md"), text + "\n");
    writeFileSync(join(dir, "..", `${dir.split(/[\\/]/).at(-1)}.patterns`), "personal host\t\\bmy-box\\b\n");
    return spawnSync(process.execPath, [gate, ...extra.map((a) => a.replace("PATTERNS", `${dir}.patterns`)), dir], { encoding: "utf8" });
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(`${dir}.patterns`, { force: true });
  }
}

for (const [rule, text] of mustHit) {
  const run = scan(text);
  assert.equal(run.status, 1, `${rule} not caught: ${text}\n${run.stdout}${run.stderr}`);
  assert.ok(run.stdout.includes(`: ${rule}:`), `${rule} reported as ${run.stdout}`);
}
for (const text of mustPass) {
  const run = scan(text);
  assert.equal(run.status, 0, `false hit: ${text}\n${run.stdout}${run.stderr}`);
}
assert.equal(scan("deploy to my-box").status, 0);
const withPatterns = scan("deploy to my-box", ["--patterns", "PATTERNS"]);
assert.equal(withPatterns.status, 1, withPatterns.stdout + withPatterns.stderr);
assert.ok(withPatterns.stdout.includes(": personal host:"));
assert.equal(spawnSync(process.execPath, [gate, "--patterns"], { encoding: "utf8" }).status, 2);
assert.equal(spawnSync(process.execPath, [gate, "--help"], { encoding: "utf8" }).status, 0);
console.log("privacy-gate selfcheck ok");
