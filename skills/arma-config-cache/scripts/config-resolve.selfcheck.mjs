import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createResolver, parseConfig } from "./config-resolve.mjs";

const script = fileURLToPath(new URL("./config-resolve.mjs", import.meta.url));

const config = `
/* dump header */
class CfgVehicles
{
\tclass All {};
\tclass Air: All
\t{
\t\tarmor = 10;
\t\tdisplayName = "Air ""base""";
\t\tweapons[] = {"Horn"};
\t\tclass Turrets {};
\t};
\tclass Heli_Base: Air
\t{
\t\tweapons[] += {"Flares"};
\t\tclass Turrets: Turrets
\t\t{
\t\t\tclass MainTurret
\t\t\t{
\t\t\t\tgunnerType = "B_Pilot";
\t\t\t\tminElev = -20;
\t\t\t\tclass ViewOptics { initFov = 0.75; };
\t\t\t};
\t\t\tclass CopilotTurret: MainTurret { gunnerType = "B_Copilot"; };
\t\t};
\t};
\tclass Heli_Attack: Heli_Base
\t{
\t\tclass Turrets: Turrets
\t\t{
\t\t\tclass MainTurret: MainTurret
\t\t\t{
\t\t\t\tminElev = -60;
\t\t\t\tclass ViewOptics: ViewOptics {};
\t\t\t};
\t\t\tdelete CopilotTurret;
\t\t};
\t};
\tclass Heli_Plain: Heli_Base { armor = 25; };
\tclass Loop_A: Loop_B {};
\tclass Loop_B: Loop_A {};
\tclass Orphan: Missing { armor = 1; };
};
class CfgPatches
{
\tclass demo { units[] = {"Heli_Attack", "Heli_Plain"}; requiredVersion = 2.18; };
};
`;

const r = createResolver(parseConfig(config));
const cases = [
  ["own scalar", "CfgVehicles/Air", "armor", 10],
  ["inherited scalar", "CfgVehicles/Heli_Attack", "armor", 10],
  ["override", "CfgVehicles/Heli_Plain", "armor", 25],
  ["quoted string escape", "CfgVehicles/Heli_Attack", "displayName", 'Air "base"'],
  ["array append", "CfgVehicles/Heli_Attack", "weapons", ["Horn", "Flares"]],
  ["nested override", "CfgVehicles/Heli_Attack/Turrets/MainTurret", "minElev", -60],
  ["nested inherited", "CfgVehicles/Heli_Attack/Turrets/MainTurret", "gunnerType", "B_Pilot"],
  ["two-level nested", "CfgVehicles/Heli_Attack/Turrets/MainTurret/ViewOptics", "initFov", 0.75],
  ["inherited nested class", "CfgVehicles/Heli_Plain/Turrets/CopilotTurret", "gunnerType", "B_Copilot"],
  ["sibling base", "CfgVehicles/Heli_Plain/Turrets/CopilotTurret", "minElev", -20],
  ["case-insensitive", "cfgvehicles/HELI_ATTACK", "ARMOR", 10],
  ["missing base keeps own", "CfgVehicles/Orphan", "armor", 1],
  ["missing property", "CfgVehicles/All", "armor", undefined],
];
for (const [label, path, prop, expected] of cases) {
  const hits = r.select(path);
  assert.equal(hits.length, 1, `${label}: ${path} not found`);
  assert.deepEqual(r.prop(hits[0].cls, prop), expected, label);
}

assert.deepEqual(r.select("CfgVehicles/Heli_Attack/Turrets/CopilotTurret"), []);
assert.deepEqual(r.select("CfgVehicles/*/Turrets/*").map((h) => h.path), [
  "CfgVehicles/Heli_Base/Turrets/MainTurret",
  "CfgVehicles/Heli_Base/Turrets/CopilotTurret",
  "CfgVehicles/Heli_Attack/Turrets/MainTurret",
  "CfgVehicles/Heli_Plain/Turrets/MainTurret",
  "CfgVehicles/Heli_Plain/Turrets/CopilotTurret",
]);
assert.deepEqual(r.chain(r.select("CfgVehicles/Heli_Attack/Turrets/MainTurret")[0].cls).map((c) => c.path), [
  "CfgVehicles/Heli_Attack/Turrets/MainTurret",
  "CfgVehicles/Heli_Base/Turrets/MainTurret",
]);
assert.equal(r.prop(r.select("CfgVehicles/Loop_A")[0].cls, "armor"), undefined);
assert.ok([...r.problems].some((p) => p.includes("inheritance cycle")), [...r.problems].join("\n"));
assert.ok(r.problems.has("CfgVehicles/Orphan: base class Missing not found"), [...r.problems].join("\n"));

const snippets = [
  ["assign then append", "class A { a[] = {1}; a[] += {2}; };", "A", "a", [1, 2]],
  ["two appends over base", "class B { a[] = {0}; }; class A: B { a[] += {1}; a[] += {2}; };", "A", "a", [0, 1, 2]],
  ["empty append", "class A { a[] += {}; };", "A", "a", []],
  ["assign after append", "class A { a[] += {1}; a[] = {3}; };", "A", "a", [3]],
  ["defined after delete", "class A { delete Gone; class Gone { x = 1; }; };", "A/Gone", "x", 1],
];
for (const [label, text, path, prop, expected] of snippets) {
  const s = createResolver(parseConfig(text));
  const hits = s.select(path);
  assert.equal(hits.length, 1, `${label}: ${path} not found`);
  assert.deepEqual(s.prop(hits[0].cls, prop), expected, label);
}

const selects = [
  ["deleted after definition", "class A { class Gone { x = 1; }; delete Gone; };", []],
  ["defined after delete", "class A { delete Gone; class Gone { x = 1; }; };", ["A/Gone"]],
];
for (const [label, text, expected] of selects) {
  const s = createResolver(parseConfig(text));
  assert.deepEqual(s.select("A/Gone").map((h) => h.path), expected, `${label}: exact`);
  assert.deepEqual(s.select("A/*").map((h) => h.path), expected, `${label}: wildcard`);
}

assert.throws(() => parseConfig("class A { x = 1;"), /class A is not closed at line 1/);
assert.throws(() => parseConfig("class A { x 1; };"), /expected "=", found "1" at line 1/);

const root = mkdtempSync(join(tmpdir(), "config-resolve-"));
try {
  const file = join(root, "config.cpp");
  writeFileSync(file, config);
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: "utf8", timeout: 10000 });

  const picked = run(file, "CfgVehicles/Heli_Attack/Turrets/*", "gunnerType", "minElev", "nope");
  assert.equal(picked.status, 0, picked.stderr);
  assert.equal(picked.stdout,
    `${JSON.stringify({ path: "CfgVehicles/Heli_Attack/Turrets/MainTurret", inherits: ["CfgVehicles/Heli_Base/Turrets/MainTurret"], props: { gunnerType: "B_Pilot", minElev: -60, nope: null } })}\n`);

  const all = run(file, "CfgPatches/demo");
  assert.equal(all.status, 0, all.stderr);
  assert.deepEqual(JSON.parse(all.stdout), {
    path: "CfgPatches/demo", inherits: [], props: { units: ["Heli_Attack", "Heli_Plain"], requiredVersion: 2.18 }, classes: [],
  });

  const loop = run(file, "CfgVehicles/Loop_A", "armor");
  assert.equal(loop.status, 0);
  assert.match(loop.stderr, /^warning: inheritance cycle/m);

  const none = run(file, "CfgVehicles/Nope");
  assert.equal(none.status, 1);
  assert.equal(none.stdout, "");
  assert.equal(none.stderr, `no class CfgVehicles/Nope in ${file}\n`);

  for (const args of [[], [file], ["-x", "CfgVehicles"]]) {
    const usage = run(...args);
    assert.equal(usage.status, 2, `${args}: ${usage.stderr}`);
    assert.equal(usage.stdout, "");
    assert.match(usage.stderr, /^usage: node config-resolve\.mjs/);
  }
  for (const args of [["--help"], ["--help", "CfgVehicles"], [file, "-h"]]) {
    const help = run(...args);
    assert.equal(help.status, 0, `${args}: ${help.stderr}`);
    assert.equal(help.stderr, "");
    assert.match(help.stdout, /^usage: node config-resolve\.mjs/);
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}

console.log("config-resolve selfcheck ok");
